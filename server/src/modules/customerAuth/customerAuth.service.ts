import bcrypt from 'bcryptjs';
import { uuidv4 } from '../../config/database.js';
import {
  MarketplaceOrderModel,
  ShopMemberModel,
  UserModel,
} from '../../models/index.js';
import { generateToken } from '../../utils/jwt.js';
import { normalizeEmail, normalizePhone } from '../auth/auth.validation.js';
import { getMsg91Status, isMsg91Configured, verifyMsg91AccessToken } from './msg91.service.js';

export function getCustomerAuthStatus() {
  const msg91 = getMsg91Status();
  const allowLegacyMobileOnly =
    !msg91.configured &&
    process.env.NODE_ENV !== 'production' &&
    process.env.ALLOW_UNVERIFIED_CUSTOMER_MOBILE_LOGIN !== 'false';

  return {
    mode: msg91.configured ? 'MSG91_OTP' : allowLegacyMobileOnly ? 'MOBILE_ONLY' : 'MSG91_UNCONFIGURED',
    otpRequired: msg91.configured || process.env.NODE_ENV === 'production',
    msg91: {
      configured: msg91.configured,
      missingVariables: msg91.missingVariables,
      widgetId: msg91.widgetId,
      widgetToken: msg91.widgetToken,
    },
  };
}

async function assertPhoneNotMerchantOrAdmin(phone: string) {
  const existingUser = await UserModel.findOne({ phone }).lean();
  if (!existingUser) return null;

  if (existingUser.isSuperAdmin || existingUser.accountType === 'ADMIN') {
    const err: any = new Error('This mobile number belongs to an Admin account. Please use Platform Admin login.');
    err.statusCode = 409;
    throw err;
  }

  if (existingUser.accountType === 'MERCHANT') {
    const err: any = new Error('This mobile number is registered to a Shopkeeper account. Please use Merchant Login.');
    err.statusCode = 409;
    throw err;
  }

  const membership = await ShopMemberModel.findOne({ userId: existingUser._id, status: 'ACTIVE' }).lean();
  if (membership) {
    const err: any = new Error('This mobile number belongs to a shop staff account. Please use Merchant Login.');
    err.statusCode = 409;
    throw err;
  }

  return existingUser;
}

function serializeVerifiedCustomer(user: any) {
  return {
    id: user._id || user.id,
    name: user.name,
    email: user.email || null,
    phone: user.phone || null,
    isPhoneVerified: Boolean(user.isPhoneVerified),
    hasSecurityPin: Boolean(user.customerPinHash),
    authScope: 'VERIFIED' as const,
    accountType: user.accountType || 'CUSTOMER',
    isSuperAdmin: false,
    savedAddresses: user.savedAddresses || [],
  };
}

function serializeRestrictedGuestSession(user: any) {
  return {
    id: user._id || user.id,
    // Privacy guard: do not expose existing customer PII to unverified mobile-only sessions
    name: 'Customer',
    email: null,
    phone: user.phone || null,
    isPhoneVerified: Boolean(user.isPhoneVerified),
    hasSecurityPin: Boolean(user.customerPinHash),
    authScope: 'MOBILE_GUEST' as const,
    accountType: user.accountType || 'CUSTOMER',
    isSuperAdmin: false,
    savedAddresses: [],
  };
}

export async function verifyMsg91AndAuthenticate(input: {
  accessToken: string;
  name?: string;
}) {
  // Server-side verification against MSG91 official verifyAccessToken API
  const { verifiedPhone } = await verifyMsg91AccessToken(input.accessToken);

  const existingUser = await assertPhoneNotMerchantOrAdmin(verifiedPhone);

  if (existingUser) {
    if (existingUser.isSuspended) {
      const err: any = new Error('Your customer account has been suspended. Please contact support.');
      err.statusCode = 403;
      throw err;
    }

    // Upgrade verified flag if this existing customer previously signed in unverified
    let userDoc: any = existingUser;
    if (!existingUser.isPhoneVerified) {
      userDoc =
        (await UserModel.findOneAndUpdate(
          { _id: existingUser._id },
          { $set: { isPhoneVerified: true } },
          { returnDocument: 'after' }
        ).lean()) || existingUser;
    }

    const token = generateToken({
      userId: String(userDoc._id),
      isSuperAdmin: false,
      tokenVersion: userDoc.tokenVersion || 0,
      authScope: 'VERIFIED',
    });

    return {
      authenticated: true,
      isNewCustomer: false,
      needsProfileName: !userDoc.name || userDoc.name === 'Guest Shopper' || userDoc.name === 'Customer',
      authScope: 'VERIFIED' as const,
      token,
      user: serializeVerifiedCustomer(userDoc),
      shops: [],
    };
  }

  // Create new customer account atomically with duplicate race protection
  const trimmedName = input.name?.trim() || '';
  const initialName = trimmedName.length >= 2 ? trimmedName : 'DukaanOS Customer';

  let createdUser: any;
  try {
    createdUser = await UserModel.create({
      _id: uuidv4(),
      name: initialName,
      phone: verifiedPhone,
      email: null,
      passwordHash: null,
      customerPinHash: null,
      isPhoneVerified: true,
      accountType: 'CUSTOMER',
      isSuperAdmin: false,
      savedAddresses: [],
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      const raceUser = await assertPhoneNotMerchantOrAdmin(verifiedPhone);
      if (!raceUser) {
        const dupErr: any = new Error('Account already exists. Please try logging in again.');
        dupErr.statusCode = 409;
        throw dupErr;
      }
      const token = generateToken({
        userId: String(raceUser._id),
        isSuperAdmin: false,
        tokenVersion: raceUser.tokenVersion || 0,
        authScope: 'VERIFIED',
      });
      return {
        authenticated: true,
        isNewCustomer: false,
        needsProfileName: !raceUser.name || raceUser.name === 'Guest Shopper' || raceUser.name === 'Customer',
        authScope: 'VERIFIED' as const,
        token,
        user: serializeVerifiedCustomer(raceUser),
        shops: [],
      };
    }
    throw err;
  }

  const token = generateToken({
    userId: String(createdUser._id || createdUser.id),
    isSuperAdmin: false,
    tokenVersion: createdUser.tokenVersion || 0,
    authScope: 'VERIFIED',
  });

  return {
    authenticated: true,
    isNewCustomer: true,
    needsProfileName: trimmedName.length < 2,
    authScope: 'VERIFIED' as const,
    token,
    user: serializeVerifiedCustomer(createdUser.toObject ? createdUser.toObject() : createdUser),
    shops: [],
  };
}

export async function refreshCustomerSession(userId: string) {
  const user = await UserModel.findById(userId).lean();
  if (!user || user.isSuspended) {
    const err: any = new Error('Session invalid or suspended.');
    err.statusCode = 401;
    throw err;
  }
  if (user.accountType !== 'CUSTOMER') {
    const err: any = new Error('Customer session refresh is only for customer accounts.');
    err.statusCode = 403;
    throw err;
  }
  const token = generateToken({
    userId: String(user._id),
    isSuperAdmin: false,
    tokenVersion: user.tokenVersion || 0,
    authScope: 'VERIFIED',
  });
  return {
    token,
    user: serializeVerifiedCustomer(user),
  };
}

export async function loginOrRegisterWithMobile(input: {
  phone: string;
  name?: string;
  email?: string;
  securityPin?: string;
}) {
  // Security enforcement: once MSG91 OTP is configured or in production,
  // never accept a plain mobile number as proof of identity.
  if (
    isMsg91Configured() ||
    process.env.NODE_ENV === 'production' ||
    process.env.ALLOW_UNVERIFIED_CUSTOMER_MOBILE_LOGIN === 'false'
  ) {
    const err: any = new Error(
      'OTP verification is required for customer login. Please verify your mobile number using OTP.'
    );
    err.statusCode = 403;
    throw err;
  }

  const phone = normalizePhone(input.phone);
  if (!/^[6-9]\d{9}$/.test(phone)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number.');
  }

  const existingUser = await assertPhoneNotMerchantOrAdmin(phone);

  if (existingUser) {
    if (existingUser.isSuspended) {
      const err: any = new Error('Your customer account has been suspended. Please contact support.');
      err.statusCode = 403;
      throw err;
    }

    // Existing customer: issue restricted MOBILE_GUEST session (no OTP required for shopping,
    // but private history/addresses/account edits stay locked until identity verification).
    const guestSessionId = uuidv4();
    const token = generateToken({
      userId: existingUser._id,
      isSuperAdmin: false,
      tokenVersion: existingUser.tokenVersion || 0,
      authScope: 'MOBILE_GUEST',
      guestSessionId,
    });

    return {
      authenticated: true,
      isNewCustomer: false,
      needsName: false,
      authScope: 'MOBILE_GUEST' as const,
      token,
      user: serializeRestrictedGuestSession(existingUser),
      shops: [],
    };
  }

  // New customer: collect Customer Name before creating profile (Email and PIN are optional)
  const trimmedName = input.name?.trim() || '';
  if (trimmedName.length < 2) {
    return {
      authenticated: false,
      isNewCustomer: true,
      needsName: true,
      phone,
    };
  }

  const normEmail = input.email ? normalizeEmail(input.email) : '';
  if (normEmail) {
    const emailConflict = await UserModel.findOne({ email: normEmail }).lean();
    if (emailConflict) {
      const err: any = new Error('This email address is already linked to another account. Leave email blank or use another email.');
      err.statusCode = 409;
      throw err;
    }
  }

  const hasInitialPin = Boolean(input.securityPin && input.securityPin.trim().length >= 4);
  const customerPinHash = hasInitialPin
    ? await bcrypt.hash(input.securityPin!.trim(), 10)
    : null;

  const newUser = await UserModel.create({
    _id: uuidv4(),
    name: trimmedName,
    phone,
    email: normEmail || null,
    passwordHash: null,
    customerPinHash,
    isPhoneVerified: false,
    accountType: 'CUSTOMER',
    isSuperAdmin: false,
    savedAddresses: [],
  });

  // Brand-new customer with explicit Security PIN starts VERIFIED; otherwise starts MOBILE_GUEST
  const guestSessionId = uuidv4();
  const authScope = hasInitialPin ? 'VERIFIED' : 'MOBILE_GUEST';
  const token = generateToken({
    userId: newUser.id,
    isSuperAdmin: false,
    tokenVersion: newUser.tokenVersion || 0,
    authScope,
    ...(authScope === 'MOBILE_GUEST' ? { guestSessionId } : {}),
  });

  return {
    authenticated: true,
    isNewCustomer: true,
    needsName: false,
    authScope,
    token,
    user: hasInitialPin ? serializeVerifiedCustomer(newUser) : serializeRestrictedGuestSession(newUser),
    shops: [],
  };
}

export async function verifyCustomerSecurityPin(userId: string, pin: string) {
  const user = await UserModel.findById(userId);
  if (!user || user.accountType !== 'CUSTOMER') {
    const err: any = new Error('Customer account not found.');
    err.statusCode = 404;
    throw err;
  }

  if (!user.customerPinHash) {
    const err: any = new Error(
      'No Security PIN is configured on this customer account. You can continue guest shopping and place new orders.'
    );
    err.statusCode = 400;
    throw err;
  }

  const valid = await bcrypt.compare(pin.trim(), user.customerPinHash);
  if (!valid) {
    const err: any = new Error('Incorrect Security PIN. Please check and try again.');
    err.statusCode = 401;
    throw err;
  }

  const token = generateToken({
    userId: user.id,
    isSuperAdmin: false,
    tokenVersion: user.tokenVersion || 0,
    authScope: 'VERIFIED',
  });

  return {
    authenticated: true,
    authScope: 'VERIFIED' as const,
    token,
    user: serializeVerifiedCustomer(user),
    shops: [],
  };
}

export async function setCustomerSecurityPin(
  userId: string,
  pin: string,
  authScope: 'VERIFIED' | 'MOBILE_GUEST',
  guestSessionId?: string
) {
  const user = await UserModel.findById(userId);
  if (!user || user.accountType !== 'CUSTOMER') {
    const err: any = new Error('Customer account not found.');
    err.statusCode = 404;
    throw err;
  }

  if (authScope !== 'VERIFIED') {
    if (user.customerPinHash) {
      const err: any = new Error('Verify your existing Security PIN before changing it.');
      err.statusCode = 403;
      throw err;
    }

    // Security safeguard: do not allow unverified session to claim an existing account
    // that already has saved addresses or prior historical orders outside this session.
    const priorOrdersFilter: any = { customerId: userId };
    if (guestSessionId) {
      priorOrdersFilter.sessionTag = { $ne: guestSessionId };
    }
    const [priorOrdersCount] = await Promise.all([
      MarketplaceOrderModel.countDocuments(priorOrdersFilter),
    ]);

    if (priorOrdersCount > 0 || (user.savedAddresses && user.savedAddresses.length > 0)) {
      const err: any = new Error(
        'Additional identity verification is required before securing an existing account with prior records.'
      );
      err.statusCode = 403;
      throw err;
    }
  }

  user.customerPinHash = await bcrypt.hash(pin.trim(), 10);
  await user.save();

  const token = generateToken({
    userId: user.id,
    isSuperAdmin: false,
    tokenVersion: user.tokenVersion || 0,
    authScope: 'VERIFIED',
  });

  return {
    authenticated: true,
    authScope: 'VERIFIED' as const,
    token,
    user: serializeVerifiedCustomer(user),
    shops: [],
  };
}
