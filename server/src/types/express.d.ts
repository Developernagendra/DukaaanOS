import { ShopMember, User, Shop, Role } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: User;
      shop?: Shop;
      shopMember?: ShopMember & { shop: Shop };
      membership?: ShopMember & { shop: Shop };
      activeRole?: Role;
      params: Record<string, string>;
    }
  }
}

export { };
