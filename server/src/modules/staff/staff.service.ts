import bcrypt from 'bcryptjs';
import { withTransaction, uuidv4 } from '../../config/database.js';
import {
  ShopMemberModel,
  UserModel,
  SaleModel,
  AuditLogModel,
  Role,
  MemberStatus,
} from '../../models/index.js';
import { getRolePermissions, ROLE_INFO } from '../../middleware/permissions.js';

/**
 * List all staff members of a shop with user details.
 */
export async function listStaff(shopId: string) {
  const members = await ShopMemberModel.find({ shopId })
    .sort({ role: 1, joinedAt: 1 })
    .lean();

  const userIds = members.map((m) => m.userId);
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select('_id name phone email createdAt')
    .lean();

  const userMap = new Map(users.map((u) => [u._id, { id: u._id, name: u.name, phone: u.phone, email: u.email, createdAt: u.createdAt }]));

  return members.map((m) => ({
    id: m._id,
    userId: m.userId,
    role: m.role,
    status: m.status,
    permissions: m.permissions,
    joinedAt: m.joinedAt,
    user: userMap.get(m.userId) || null,
    roleInfo: ROLE_INFO[m.role],
  }));
}

/**
 * Get a single staff member detail.
 */
export async function getStaffDetail(shopId: string, memberId: string) {
  const member = await ShopMemberModel.findOne({ _id: memberId, shopId }).lean();

  if (!member) {
    throw new Error('Staff member not found in this shop.');
  }

  const [user, salesCount, lastSale] = await Promise.all([
    UserModel.findById(member.userId).select('_id name phone email createdAt').lean(),
    SaleModel.countDocuments({ shopId, createdByUserId: member.userId, status: 'COMPLETED' }),
    SaleModel.findOne({ shopId, createdByUserId: member.userId }).sort({ createdAt: -1 }).select('createdAt').lean(),
  ]);

  return {
    ...member,
    id: member._id,
    user: user ? { id: user._id, name: user.name, phone: user.phone, email: user.email, createdAt: user.createdAt } : null,
    roleInfo: ROLE_INFO[member.role],
    rolePermissions: getRolePermissions(member.role),
    activityStats: {
      totalSales: salesCount,
      lastActivity: lastSale?.createdAt ?? null,
    },
  };
}

/**
 * Add a new staff member to the shop.
 */
export async function addStaff(
  shopId: string,
  callerUserId: string,
  input: {
    name: string;
    phone: string;
    role: Exclude<Role, 'OWNER'>;
    password: string;
    email?: string;
  }
) {
  const maxAllowed = 10;
  const currentCount = await ShopMemberModel.countDocuments({ shopId, status: 'ACTIVE' });

  if (currentCount >= maxAllowed) {
    throw new Error(
      `Staff limit reached (${maxAllowed} members for your current plan). Upgrade your plan to add more staff.`
    );
  }

  return await withTransaction(async (session) => {
    let user = await UserModel.findOne({ phone: input.phone.trim() });

    if (!user) {
      const passwordHash = await bcrypt.hash(input.password, 10);
      const [newUser] = await UserModel.create(
        [
          {
            _id: uuidv4(),
            name: input.name.trim(),
            phone: input.phone.trim(),
            email: input.email ? input.email.toLowerCase().trim() : null,
            passwordHash,
          },
        ],
        session ? { session } : {}
      );
      user = newUser;
    }

    const existing = await ShopMemberModel.findOne({
      shopId,
      userId: user.id,
    });

    if (existing) {
      if (existing.status === 'SUSPENDED') {
        existing.status = 'ACTIVE';
        existing.role = input.role as Role;
        await existing.save(session ? { session } : {});

        await AuditLogModel.create(
          [
            {
              _id: uuidv4(),
              shopId,
              userId: callerUserId,
              action: 'STAFF_REACTIVATED',
              entity: 'ShopMember',
              entityId: existing.id,
              details: { staffName: user.name, role: input.role },
            },
          ],
          session ? { session } : {}
        );

        return {
          ...existing.toJSON(),
          user: {
            id: user.id,
            name: user.name,
            phone: user.phone,
            email: user.email,
          },
        };
      }
      throw new Error('This person is already an active member of this shop.');
    }

    const membershipId = uuidv4();
    const [membership] = await ShopMemberModel.create(
      [
        {
          _id: membershipId,
          shopId,
          userId: user.id,
          role: input.role as Role,
          status: 'ACTIVE',
        },
      ],
      session ? { session } : {}
    );

    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId: callerUserId,
          action: 'STAFF_ADDED',
          entity: 'ShopMember',
          entityId: membership.id,
          details: { staffName: input.name, role: input.role, phone: input.phone },
        },
      ],
      session ? { session } : {}
    );

    return {
      ...membership.toJSON(),
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
      },
    };
  });
}

/**
 * Update a staff member's role (not OWNER).
 */
export async function updateStaffRole(
  shopId: string,
  memberId: string,
  callerUserId: string,
  newRole: Exclude<Role, 'OWNER'>
) {
  const member = await ShopMemberModel.findOne({ _id: memberId, shopId });

  if (!member) {
    throw new Error('Staff member not found.');
  }

  if (member.role === 'OWNER') {
    throw new Error('Cannot change the role of a shop owner.');
  }

  return await withTransaction(async (session) => {
    const prevRole = member.role;
    member.role = newRole as Role;
    await member.save(session ? { session } : {});

    const user = await UserModel.findById(member.userId).select('_id name phone email').lean();

    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId: callerUserId,
          action: 'STAFF_ROLE_UPDATED',
          entity: 'ShopMember',
          entityId: memberId,
          details: {
            staffName: user?.name,
            previousRole: prevRole,
            newRole,
          },
        },
      ],
      session ? { session } : {}
    );

    return {
      ...member.toJSON(),
      user: user ? { id: user._id, name: user.name, phone: user.phone, email: user.email } : null,
    };
  });
}

/**
 * Suspend or activate a staff member.
 * Last-owner protection: Cannot suspend the last active owner.
 */
export async function updateStaffStatus(
  shopId: string,
  memberId: string,
  callerUserId: string,
  newStatus: MemberStatus
) {
  const member = await ShopMemberModel.findOne({ _id: memberId, shopId });

  if (!member) {
    throw new Error('Staff member not found.');
  }

  // Prevent self-suspension
  if (member.userId === callerUserId && newStatus === 'SUSPENDED') {
    throw new Error('You cannot suspend yourself.');
  }

  // Last owner protection
  if (member.role === 'OWNER' && newStatus === 'SUSPENDED') {
    const activeOwners = await ShopMemberModel.countDocuments({
      shopId,
      role: 'OWNER',
      status: 'ACTIVE',
    });
    if (activeOwners <= 1) {
      throw new Error('Cannot suspend the last active owner. Transfer ownership first.');
    }
  }

  return await withTransaction(async (session) => {
    member.status = newStatus;
    await member.save(session ? { session } : {});

    const user = await UserModel.findById(member.userId).select('_id name phone email').lean();

    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId: callerUserId,
          action: newStatus === 'ACTIVE' ? 'STAFF_ACTIVATED' : 'STAFF_SUSPENDED',
          entity: 'ShopMember',
          entityId: memberId,
          details: { staffName: user?.name, newStatus },
        },
      ],
      session ? { session } : {}
    );

    return {
      ...member.toJSON(),
      user: user ? { id: user._id, name: user.name, phone: user.phone, email: user.email } : null,
    };
  });
}

/**
 * Remove a staff member from the shop.
 * Cannot remove the last owner.
 */
export async function removeStaff(
  shopId: string,
  memberId: string,
  callerUserId: string
) {
  const member = await ShopMemberModel.findOne({ _id: memberId, shopId });

  if (!member) {
    throw new Error('Staff member not found.');
  }

  // Prevent self-removal
  if (member.userId === callerUserId) {
    throw new Error('You cannot remove yourself from the shop.');
  }

  // Last owner protection
  if (member.role === 'OWNER') {
    const activeOwners = await ShopMemberModel.countDocuments({
      shopId,
      role: 'OWNER',
      status: 'ACTIVE',
    });
    if (activeOwners <= 1) {
      throw new Error('Cannot remove the last owner. Transfer ownership first.');
    }
  }

  const user = await UserModel.findById(member.userId).select('_id name').lean();

  await withTransaction(async (session) => {
    await ShopMemberModel.deleteOne({ _id: memberId, shopId }, session ? { session } : {});

    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId: callerUserId,
          action: 'STAFF_REMOVED',
          entity: 'ShopMember',
          entityId: memberId,
          details: { staffName: user?.name, role: member.role },
        },
      ],
      session ? { session } : {}
    );
  });

  return { success: true, removedMemberId: memberId };
}

/**
 * Get role info and permissions list (for UI display).
 */
export function getRolesInfo() {
  const roles = Object.entries(ROLE_INFO).map(([role, info]) => ({
    role,
    ...info,
    permissions: getRolePermissions(role as Role),
  }));
  return roles;
}
