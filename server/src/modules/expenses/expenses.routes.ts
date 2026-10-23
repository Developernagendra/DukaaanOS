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

export const expensesRouter = Router();

expensesRouter.use(requireAuth);
expensesRouter.use(requireShopAccess());

expensesRouter.get('/', listExpenses);
expensesRouter.get('/summary', getExpenseSummary);
expensesRouter.post('/', createExpense);
expensesRouter.get('/:id', getExpense);
expensesRouter.patch('/:id', updateExpense);
expensesRouter.delete('/:id', deleteExpense);
