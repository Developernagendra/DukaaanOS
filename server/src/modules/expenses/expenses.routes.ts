import { Router } from 'express';
import {
  listExpenses,
  getExpenseSummary,
  getExpense,
  createExpense,
  updateExpense,
  deleteExpense,
} from './expenses.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';

export const expensesRouter = Router();

expensesRouter.use(requireAuth);
expensesRouter.use(requireShopAccess());

expensesRouter.get('/', requirePermission('expenses:view'), listExpenses);
expensesRouter.get('/summary', requirePermission('expenses:view'), getExpenseSummary);
expensesRouter.post('/', requirePermission('expenses:write'), createExpense);
expensesRouter.get('/:id', requirePermission('expenses:view'), getExpense);
expensesRouter.patch('/:id', requirePermission('expenses:write'), updateExpense);
expensesRouter.delete('/:id', requirePermission('expenses:write'), deleteExpense);
