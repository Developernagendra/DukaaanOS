import { Router } from 'express';
import * as categoriesController from './categories.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';

export const categoriesRouter = Router();

// All category routes require authentication and tenant context
categoriesRouter.use(requireAuth);
categoriesRouter.use(requireShopAccess());

categoriesRouter.get('/', requirePermission('categories:view'), categoriesController.listCategories);
categoriesRouter.post('/', requirePermission('categories:write'), categoriesController.createCategory);
categoriesRouter.patch('/:id', requirePermission('categories:write'), categoriesController.updateCategory);
categoriesRouter.delete('/:id', requirePermission('categories:write'), categoriesController.deleteCategory);
