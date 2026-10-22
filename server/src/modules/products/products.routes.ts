import { Router } from 'express';
import * as productsController from './products.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';

export const productsRouter = Router();

// All product routes require auth and tenant scope
productsRouter.use(requireAuth);
productsRouter.use(requireShopAccess());

productsRouter.get('/', productsController.listProducts);
productsRouter.post('/', productsController.createProduct);
productsRouter.get('/:id', productsController.getProduct);
productsRouter.patch('/:id', productsController.updateProduct);
productsRouter.delete('/:id', productsController.archiveProduct);
