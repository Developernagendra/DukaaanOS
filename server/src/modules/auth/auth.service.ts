import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { withTransaction, uuidv4 } from '../../config/database.js';
import {
  UserModel,
  ShopModel,
  ShopMemberModel,
  CategoryModel,
  AuditLogModel,
} from '../../models/index.js';
import { generateToken } from '../../utils/jwt.js';
import { dispatchNotification } from '../notifications/notifications.service.js';

export const LEGACY_KIRANA_CATEGORY_NAMES = new Set<string>([
  'General Kirana',
  'Grains, Atta & Dal',
  'Spices & Masala',
  'Edible Oils & Ghee',
  'Dairy & Bread',
  'Snacks & Namkeen',
  'Beverages & Cold Drinks',
  'Personal Care & Soaps',
  'Household & Cleaning',
]);

export const DEFAULT_CATEGORIES_BY_SHOP_CATEGORY: Record<string, string[]> = {
  'Kirana & Grocery': [
    'Rice & Grains',
    'Pulses & Dal',
    'Atta & Flour',
    'Cooking Oil & Ghee',
    'Snacks & Biscuits',
    'Beverages',
    'Spices & Masala',
    'Household Essentials',
  ],
  'Clothing & Apparel': [
    "Men's Wear",
    "Women's Wear",
    "Kids' Wear",
    'T-Shirts',
    'Shirts',
    'Jeans & Trousers',
    'Dresses',
    'Traditional Wear',
    'Innerwear',
  ],
  'Mobile & Electronics': [
    'Smartphones',
    'Mobile Accessories',
    'Chargers & Cables',
    'Headphones & Earphones',
    'Computers & Laptops',
    'Home Electronics',
    'Electrical Gadgets',
  ],
  'Pharmacy & Medical': [
    'Prescription Medicines',
    'OTC Medicines',
    'Healthcare Products',
    'Medical Devices',
    'Personal Care',
    'First Aid',
  ],
  'Stationery & Books': [
    'Notebooks & Registers',
    'Pens & Pencils',
    'School Supplies',
    'Books',
    'Office Supplies',
    'Art & Craft',
  ],
  'Footwear & Bags': [
    "Men's Footwear",
    "Women's Footwear",
    "Kids' Footwear",
    'Sports Shoes',
    'Handbags',
    'Backpacks',
    'Travel Bags',
  ],
  'Cosmetics & Beauty': [
    'Skincare',
    'Makeup',
    'Haircare',
    'Fragrances',
    'Beauty Tools',
    'Personal Care',
  ],
  'Hardware & Electricals': [
    'Hand Tools',
    'Power Tools',
    'Electrical Wires',
    'Switches & Sockets',
    'Plumbing Supplies',
    'Paints & Hardware',
    'Lighting',
  ],
  'Bakery & Dairy': [
    'Bread',
    'Cakes & Pastries',
    'Biscuits',
    'Milk',
    'Butter & Cheese',
    'Dairy Products',
    'Sweets',
  ],
  'Fruits & Vegetables': [
    'Fresh Fruits',
    'Fresh Vegetables',
    'Leafy Vegetables',
    'Seasonal Fruits',
    'Seasonal Vegetables',
  ],
  'General Store': [
    'Household Items',
    'Cleaning Products',
    'Personal Care',
    'Kitchen Essentials',
    'Daily Use Products',
    'Miscellaneous',
  ],
};

export function getDefaultCategoriesForShop(shopCategory?: string | null): string[] {
  const key = (shopCategory || '').trim();
  if (key && DEFAULT_CATEGORIES_BY_SHOP_CATEGORY[key]) {
    return DEFAULT_CATEGORIES_BY_SHOP_CATEGORY[key];
  }
  return DEFAULT_CATEGORIES_BY_SHOP_CATEGORY['General Store'];
}

import { normalizePhone, normalizeEmail } from './auth.validation.js';
import { consumeVerifiedOtpToken } from './otp.service.js';

export class DuplicateUserError extends Error {
  statusCode: number;
  field: 'phone' | 'email' | 'both';

  constructor(field: 'phone' | 'email' | 'both', message: string) {
    super(message);
    this.name = 'DuplicateUserError';
    this.statusCode = 409;
    this.field = field;
  }
}

export async function registerUser(input: {
  name: string;
  phone?: string;
  email?: string;
  password: string;
  accountType?: 'MERCHANT' | 'CUSTOMER';
  shopName?: string;
  shopCategory?: string;
  shopAddress?: string;
  city?: string;
  state?: string;
  pincode?: string;
  shopDescription?: string;
  language?: 'en' | 'hi';
  otpVerificationToken?: string;
}) {
  const normEmail = input.email ? normalizeEmail(input.email) : '';
  const normPhone = input.phone ? normalizePhone(input.phone) : '';

  if (!normPhone && !normEmail) {
    throw new Error('Either a valid Indian mobile number or email address is required.');
  }

  // Check email and mobile separately only when their values are provided
  let existingPhoneUser = null;
  let existingEmailUser = null;

  if (normPhone) {
    existingPhoneUser = await UserModel.findOne({ phone: normPhone }).lean();
  }

  if (normEmail) {
    existingEmailUser = await UserModel.findOne({ email: normEmail }).lean();
  }

  if (existingPhoneUser && existingEmailUser) {
    throw new DuplicateUserError(
      'both',
      'A user with this mobile number and email address is already registered.'
    );
  } else if (existingPhoneUser) {
    throw new DuplicateUserError(
      'phone',
      'A user with this mobile number is already registered. Please login or use a different mobile number.'
    );
  } else if (existingEmailUser) {
    throw new DuplicateUserError(
      'email',
      'A user with this email address is already registered. Please login or use a different email address.'
    );
  }

  await consumeVerifiedOtpToken(normPhone, input.otpVerificationToken);

  const passwordHash = await bcrypt.hash(input.password, 10);

  try {
    return await withTransaction(async (session) => {
      const userId = uuidv4();
      const resolvedAccountType =
        input.accountType === 'CUSTOMER' ? 'CUSTOMER' : 'MERCHANT';
      const [user] = await UserModel.create(
        [
          {
            _id: userId,
            name: input.name.trim(),
            email: normEmail || null,
            phone: normPhone || null,
            passwordHash,
            accountType: resolvedAccountType,
            isSuperAdmin: false,
          },
        ],
        session ? { session } : {}
      );

      let shop: any = null;
      if (resolvedAccountType === 'MERCHANT' && input.shopName) {
        const shopId = uuidv4();
        const [newShop] = await ShopModel.create(
          [
            {
              _id: shopId,
              name: input.shopName.trim(),
              category: input.shopCategory?.trim() || 'General Store',
              phone: normPhone || '0000000000',
              email: normEmail || null,
              address: input.shopAddress?.trim() || null,
              city: input.city?.trim() || null,
              state: input.state?.trim() || null,
              pincode: input.pincode?.trim() || null,
              description: input.shopDescription?.trim() || null,
              verificationStatus: 'PENDING',
              isVerified: false,
              language: input.language || 'hi',
              currency: 'INR',
              invoicePrefix: 'INV-',
              nextInvoiceNumber: 1,
              lowStockAlertDefault: '5',
            },
          ],
          session ? { session } : {}
        );
        shop = newShop;

        await ShopMemberModel.create(
          [
            {
              _id: uuidv4(),
              shopId: shop.id,
              userId: user.id,
              role: 'OWNER',
              status: 'ACTIVE',
            },
          ],
          session ? { session } : {}
        );

        const shopCats = getDefaultCategoriesForShop(newShop.category);
        const categoryDocs = shopCats.map((name) => ({
          _id: uuidv4(),
          shopId: shop.id,
          name,
        }));
        await CategoryModel.insertMany(categoryDocs, session ? { session } : {});

        await AuditLogModel.create(
          [
            {
              _id: uuidv4(),
              shopId: shop.id,
              userId: user.id,
              action: 'SHOP_CREATED_ONBOARDING',
              entity: 'Shop',
              entityId: shop.id,
              details: { shopName: input.shopName },
            },
          ],
          session ? { session } : {}
        );
      }

      const token = generateToken({
        userId: user.id,
        isSuperAdmin: user.isSuperAdmin,
      });

      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          accountType: user.accountType || 'MERCHANT',
          isSuperAdmin: user.isSuperAdmin,
          createdAt: user.createdAt,
        },
        token,
        shop: shop ? shop.toJSON() : null,
      };
    }).then(async (result) => {
      if (result.shop) {
        const shopId = result.shop.id || result.shop._id;
        await dispatchNotification({
          recipientRole: 'ADMIN',
          shopId,
          title: `New Shop Registered: ${result.shop.name}`,
          message: `${result.user.name} registered a new ${result.shop.category || 'retail'} shop.`,
          type: 'SHOP',
          soundCategory: 'SHOP_REGISTRATION',
          priority: 'HIGH',
          eventKey: `shop:registered:${shopId}`,
          link: '/founder/shops',
          metadata: {
            shopId,
            shopName: result.shop.name,
            ownerName: result.user.name,
            category: result.shop.category || 'retail',
          },
        }).catch((err) => {
          console.error('[Notifications] Failed to dispatch shop registration alert:', err);
        });
      }
      return result;
    });
  } catch (error: any) {
    if (error.code === 11000) {
      const isPhoneDup =
        Boolean(error.keyPattern?.phone) ||
        (typeof error.message === 'string' && error.message.includes('phone'));
      const isEmailDup =
        Boolean(error.keyPattern?.email) ||
        (typeof error.message === 'string' && error.message.includes('email'));

      if (isPhoneDup && isEmailDup) {
        throw new DuplicateUserError(
          'both',
          'A user with this mobile number and email address is already registered.'
        );
      } else if (isPhoneDup) {
        throw new DuplicateUserError(
          'phone',
          'A user with this mobile number is already registered. Please login or use a different mobile number.'
        );
      } else if (isEmailDup) {
        throw new DuplicateUserError(
          'email',
          'A user with this email address is already registered. Please login or use a different email address.'
        );
      }
      throw new DuplicateUserError(
        'both',
        'A user with this mobile number or email address is already registered.'
      );
    }
    throw error;
  }
}

export async function loginUser(input: { identifier: string; password: string }) {
  const idLower = input.identifier.trim().toLowerCase();
  const idRaw = input.identifier.trim();
  const idNormPhone = normalizePhone(idRaw);

  const lookupConditions: Array<Record<string, string>> = [
    { phone: idRaw },
    { email: idLower },
  ];
  if (idNormPhone && idNormPhone !== idRaw) {
    lookupConditions.push({ phone: idNormPhone });
  }

  const user = await UserModel.findOne({
    $or: lookupConditions,
  });

  if (!user) {
    throw new Error('Invalid mobile number/email or password.');
  }

  if (!user.passwordHash) {
    throw new Error('This customer account uses mobile OTP login. Please sign in with OTP.');
  }

  const isValidPassword = await bcrypt.compare(input.password, user.passwordHash);
  if (!isValidPassword) {
    throw new Error('Invalid mobile number/email or password.');
  }

  if (user.isSuspended) {
    throw new Error('Your user account has been suspended by the platform administrator. Please contact support.');
  }

  const token = generateToken({
    userId: user.id,
    isSuperAdmin: user.isSuperAdmin,
    tokenVersion: user.tokenVersion || 0,
  });

  const memberships = await ShopMemberModel.find({
    userId: user.id,
    status: 'ACTIVE',
  }).lean();

  const shopIds = memberships.map((m) => m.shopId);
  const shops = await ShopModel.find({ _id: { $in: shopIds } }).lean();
  const shopMap = new Map(shops.map((s) => [s._id, { ...s, id: s._id }]));

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      accountType: user.accountType || 'MERCHANT',
      isSuperAdmin: user.isSuperAdmin,
      createdAt: user.createdAt,
    },
    token,
    shops: memberships
      .map((m) => ({
        membershipId: m._id,
        role: m.role,
        shop: shopMap.get(m.shopId),
      }))
      .filter((m) => m.shop != null),
  };
}

export async function getCurrentUserProfile(
  userId: string,
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED'
) {
  const user = await UserModel.findById(userId);

  if (!user) {
    throw new Error('User not found.');
  }

  if (authScope === 'MOBILE_GUEST') {
    return {
      user: {
        id: user.id,
        name: 'Customer',
        email: null,
        phone: user.phone || null,
        isPhoneVerified: Boolean(user.isPhoneVerified),
        hasSecurityPin: Boolean(user.customerPinHash),
        authScope: 'MOBILE_GUEST' as const,
        accountType: user.accountType || 'CUSTOMER',
        isSuperAdmin: false,
        createdAt: user.createdAt,
      },
      shops: [],
    };
  }

  const memberships = await ShopMemberModel.find({
    userId: user.id,
    status: 'ACTIVE',
  }).lean();

  const shopIds = memberships.map((m) => m.shopId);
  const shops = await ShopModel.find({ _id: { $in: shopIds } }).lean();
  const shopMap = new Map(shops.map((s) => [s._id, { ...s, id: s._id }]));

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      isPhoneVerified: Boolean(user.isPhoneVerified),
      hasSecurityPin: Boolean(user.customerPinHash),
      authScope: 'VERIFIED' as const,
      accountType: user.accountType || 'MERCHANT',
      isSuperAdmin: user.isSuperAdmin,
      createdAt: user.createdAt,
    },
    shops: memberships
      .map((m) => ({
        membershipId: m._id,
        role: m.role,
        shop: shopMap.get(m.shopId),
      }))
      .filter((m) => m.shop != null),
  };
}

/**
 * Change Password for authenticated user with instant session invalidation
 */
export async function changePassword(
  userId: string,
  input: { oldPassword: string; newPassword: string }
) {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new Error('User not found.');
  }

  if (!user.passwordHash) {
    throw new Error('OTP-only customer accounts do not use a password.');
  }

  const isMatch = await bcrypt.compare(input.oldPassword, user.passwordHash);
  if (!isMatch) {
    throw new Error('Current password is incorrect.');
  }

  const newHash = await bcrypt.hash(input.newPassword, 10);
  user.passwordHash = newHash;
  // Increment tokenVersion to revoke all other active sessions immediately
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.resetPasswordToken = null;
  user.resetPasswordExpires = null;
  await user.save();

  const newToken = generateToken({
    userId: user.id,
    isSuperAdmin: user.isSuperAdmin,
    tokenVersion: user.tokenVersion,
  });

  return { token: newToken, message: 'Password changed successfully. All previous sessions invalidated.' };
}

/**
 * Request Password Reset with constant-time generic response to prevent user enumeration
 */
export async function requestPasswordReset(identifier: string) {
  const idLower = identifier.trim().toLowerCase();
  const idRaw = identifier.trim();

  const user = await UserModel.findOne({
    $or: [{ phone: idRaw }, { email: idLower }],
  });

  // Always return identical generic message whether user exists or not (prevents account harvesting)
  const genericResponse = {
    message: 'If an account matches this mobile number or email, password reset instructions have been generated.',
  };

  if (!user) {
    return genericResponse;
  }

  // Generate 64-char hex cryptographically secure token
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  // Short 15-minute expiry
  user.resetPasswordToken = tokenHash;
  user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  // In test/development environment, return resetToken in payload to permit automated verification drills
  if (process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development') {
    return {
      ...genericResponse,
      devResetToken: rawToken,
    };
  }

  return genericResponse;
}

/**
 * Complete Password Reset with Single-Use Token Verification and Session Invalidation
 */
export async function resetPassword(token: string, newPassword: string) {
  const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');

  const user = await UserModel.findOne({
    resetPasswordToken: tokenHash,
    resetPasswordExpires: { $gt: new Date() },
  });

  if (!user) {
    throw new Error('Password reset token is invalid or has expired. Please request a new one.');
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  user.passwordHash = newHash;
  // Invalidate any existing sessions
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  // Single-use: immediately clear reset token
  user.resetPasswordToken = null;
  user.resetPasswordExpires = null;
  await user.save();

  return { message: 'Password has been reset successfully. You can now login with your new password.' };
}
