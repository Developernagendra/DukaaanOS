import { Request, Response, NextFunction } from 'express';
import { Role } from '../models/index.js';
import { sendError } from '../utils/apiResponse.js';

/**
 * DukaanOS Permission Matrix
 * 
 * Permissions follow the pattern: module:action
 * OWNER always has all permissions (bypasses checks).
 */
export type Permission =
  | 'pos:create'
  | 'pos:view'
  | 'sales:view'
  | 'sales:cancel'
  | 'products:view'
  | 'products:write'
  | 'products:archive'
  | 'inventory:view'
  | 'inventory:write'
  | 'inventory:adjust'
  | 'categories:view'
  | 'categories:write'
  | 'customers:view'
  | 'customers:write'
  | 'khata:view'
  | 'khata:collect'
  | 'suppliers:view'
  | 'suppliers:write'
  | 'purchases:view'
  | 'purchases:create'
  | 'purchases:cancel'
  | 'expenses:view'
  | 'expenses:write'
  | 'reports:view'
  | 'reports:export'
  | 'dashboard:view'
  | 'settings:view'
  | 'settings:write'
  | 'staff:view'
  | 'staff:manage'
  | 'orders:view'
  | 'orders:manage';

/**
 * Role → Permissions mapping.
 * OWNER is handled separately (has all permissions).
 */
const ROLE_PERMISSIONS: Record<Exclude<Role, 'OWNER'>, Permission[]> = {
  MANAGER: [
    'pos:create', 'pos:view',
    'sales:view', 'sales:cancel',
    'products:view', 'products:write', 'products:archive',
    'inventory:view', 'inventory:write', 'inventory:adjust',
    'categories:view', 'categories:write',
    'customers:view', 'customers:write',
    'khata:view', 'khata:collect',
    'suppliers:view', 'suppliers:write',
    'purchases:view', 'purchases:create', 'purchases:cancel',
    'expenses:view', 'expenses:write',
    'reports:view', 'reports:export',
    'dashboard:view',
    'settings:view',
    'staff:view',
    'orders:view', 'orders:manage',
  ],
  CASHIER: [
    'pos:create', 'pos:view',
    'sales:view',
    'products:view',
    'customers:view', 'customers:write',
    'khata:view', 'khata:collect',
    'categories:view',
    'dashboard:view',
    'orders:view',
  ],
  STAFF: [
    'pos:create', 'pos:view',
    'sales:view',
    'products:view', 'products:write',
    'inventory:view', 'inventory:write', 'inventory:adjust',
    'categories:view', 'categories:write',
    'customers:view', 'customers:write',
    'khata:view', 'khata:collect',
    'suppliers:view',
    'purchases:view',
    'expenses:view',
    'dashboard:view',
    'orders:view', 'orders:manage',
  ],
  INVENTORY_STAFF: [
    'products:view', 'products:write',
    'inventory:view', 'inventory:write', 'inventory:adjust',
    'categories:view', 'categories:write',
    'suppliers:view',
    'purchases:view', 'purchases:create',
    'dashboard:view',
  ],
  REPORTS_VIEWER: [
    'sales:view',
    'products:view',
    'inventory:view',
    'customers:view',
    'khata:view',
    'suppliers:view',
    'purchases:view',
    'expenses:view',
    'reports:view', 'reports:export',
    'dashboard:view',
  ],
};

/**
 * Check if a role has a specific permission.
 */
export function roleHasPermission(role: Role, permission: Permission): boolean {
  if (role === 'OWNER') return true;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

/**
 * Get all permissions for a given role.
 */
export function getRolePermissions(role: Role): Permission[] {
  if (role === 'OWNER') {
    // Collect all unique permissions
    const allPerms = new Set<Permission>();
    for (const perms of Object.values(ROLE_PERMISSIONS)) {
      for (const p of perms) allPerms.add(p);
    }
    // Add owner-exclusive permissions
    allPerms.add('settings:write');
    allPerms.add('staff:manage');
    allPerms.add('orders:view');
    allPerms.add('orders:manage');
    return Array.from(allPerms);
  }
  return ROLE_PERMISSIONS[role] ?? [];
}

/**
 * Middleware: Requires the authenticated shop member to have ALL of the specified permissions.
 * Must be used AFTER requireAuth + requireShopAccess.
 */
export function requirePermission(...permissions: Permission[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const role = req.activeRole;

    if (!role) {
      return sendError(res, 'Shop membership context required.', 403);
    }

    // OWNER always passes
    if (role === 'OWNER') {
      return next();
    }

    // Check custom permissions override from ShopMember.permissions JSON
    const member = req.membership || req.shopMember;
    const customPermissions = member?.permissions as Permission[] | null;

    for (const perm of permissions) {
      // If custom permissions are set, use those; otherwise use role default
      if (customPermissions && Array.isArray(customPermissions)) {
        if (!customPermissions.includes(perm)) {
          return sendError(
            res,
            `Access denied. You need the "${perm}" permission for this action.`,
            403
          );
        }
      } else {
        if (!roleHasPermission(role, perm)) {
          return sendError(
            res,
            `Access denied. Your role (${role}) does not have the "${perm}" permission.`,
            403
          );
        }
      }
    }

    return next();
  };
}

/**
 * Helper to get role display info for the frontend.
 */
export const ROLE_INFO: Record<Role, { label: string; labelHi: string; description: string; descriptionHi: string }> = {
  OWNER: {
    label: 'Owner',
    labelHi: 'मालिक (Owner)',
    description: 'Full access to all features, settings, and staff management',
    descriptionHi: 'सभी सुविधाओं, सेटिंग्स और स्टाफ प्रबंधन पर पूर्ण अधिकार',
  },
  MANAGER: {
    label: 'Manager',
    labelHi: 'मैनेजर',
    description: 'All operations except owner settings and staff management',
    descriptionHi: 'मालिक सेटिंग्स और स्टाफ प्रबंधन को छोड़कर सभी कार्य',
  },
  CASHIER: {
    label: 'Cashier',
    labelHi: 'कैशियर',
    description: 'POS billing, view sales, manage customers and collect payments',
    descriptionHi: 'बिलिंग काउंटर, बिक्री देखना, ग्राहक प्रबंधन और भुगतान लेना',
  },
  STAFF: {
    label: 'Staff',
    labelHi: 'स्टाफ',
    description: 'POS, products, inventory, customers, and basic operations',
    descriptionHi: 'बिलिंग, सामान, स्टॉक, ग्राहक और बुनियादी कार्य',
  },
  INVENTORY_STAFF: {
    label: 'Inventory Staff',
    labelHi: 'स्टॉक कर्मचारी',
    description: 'Products, inventory, stock adjustments, and purchase recording',
    descriptionHi: 'सामान, स्टॉक, माल एडजस्टमेंट और खरीदारी दर्ज करना',
  },
  REPORTS_VIEWER: {
    label: 'Reports Viewer',
    labelHi: 'रिपोर्ट दर्शक',
    description: 'View-only access to reports, sales history, and analytics',
    descriptionHi: 'रिपोर्ट, बिक्री इतिहास और विश्लेषण केवल देखने के लिए',
  },
};
