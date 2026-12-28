import { IUser, IShop, IShopMember, Role } from '../models/index.js';

declare global {
  namespace Express {
    interface Request {
      user?: IUser | any;
      authScope?: 'VERIFIED' | 'MOBILE_GUEST';
      guestSessionId?: string;
      shop?: IShop | any;
      shopMember?: (IShopMember & { shop?: IShop }) | any;
      membership?: (IShopMember & { shop?: IShop }) | any;
      activeRole?: Role;
      rawBody?: string;
      params: Record<string, string>;
    }
  }
}

export { };
