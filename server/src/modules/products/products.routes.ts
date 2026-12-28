import { Router } from 'express';
import * as productsController from './products.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';

export const productsRouter = Router();

// All product routes require auth and tenant scope
productsRouter.use(requireAuth);
productsRouter.use(requireShopAccess());

productsRouter.get('/', requirePermission('products:view'), productsController.listProducts);
productsRouter.post('/', requirePermission('products:write'), productsController.createProduct);
productsRouter.get('/:id', requirePermission('products:view'), productsController.getProduct);
productsRouter.patch('/:id', requirePermission('products:write'), productsController.updateProduct);
productsRouter.delete('/:id', requirePermission('products:archive'), productsController.archiveProduct);
