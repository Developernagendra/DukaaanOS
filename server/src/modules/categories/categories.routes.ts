import { Router } from 'express';
import * as categoriesController from './categories.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';

export const categoriesRouter = Router();

// All category routes require authentication and tenant context
categoriesRouter.use(requireAuth);
categoriesRouter.use(requireShopAccess());

categoriesRouter.get('/', categoriesController.listCategories);
categoriesRouter.post('/', categoriesController.createCategory);
categoriesRouter.patch('/:id', categoriesController.updateCategory);
categoriesRouter.delete('/:id', categoriesController.deleteCategory);
