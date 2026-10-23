import { Request, Response } from 'express';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';
import { createExpenseSchema, updateExpenseSchema } from './expenses.validation.js';
import * as expensesService from './expenses.service.js';

export async function listExpenses(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const { startDate, endDate, category, paymentMethod, search, page, limit } = req.query;

    const result = await expensesService.listExpenses(shopId, {
      startDate: startDate as string,
      endDate: endDate as string,
      category: category as string,
      paymentMethod: paymentMethod as any,
      search: search as string,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    return sendSuccess(res, result, 'Expenses retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list expenses', 500);
  }
}

export async function getExpenseSummary(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const summary = await expensesService.getExpenseSummary(shopId);
    return sendSuccess(res, summary, 'Expense summary retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve expense summary', 500);
  }
}

export async function getExpense(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const id = req.params.id as string;

    const expense = await expensesService.getExpenseById(shopId, id);
    if (!expense) {
      return sendError(res, 'Expense not found', 404);
    }

    return sendSuccess(res, expense, 'Expense details retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve expense', 500);
  }
}

export async function createExpense(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const userId = req.user!.id;

    const parsed = createExpenseSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.errors[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.errors }
      );
    }

    const expense = await expensesService.createExpense(shopId, userId, parsed.data);
    return sendSuccess(res, expense, 'Expense recorded successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to record expense', 400);
  }
}

export async function updateExpense(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const id = req.params.id as string;

    const parsed = updateExpenseSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.errors[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.errors }
      );
    }

    const expense = await expensesService.updateExpense(shopId, id, parsed.data);
    if (!expense) {
      return sendError(res, 'Expense not found', 404);
    }

    return sendSuccess(res, expense, 'Expense updated successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update expense', 400);
  }
}

export async function deleteExpense(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const id = req.params.id as string;

    const deleted = await expensesService.deleteExpense(shopId, id);
    if (!deleted) {
      return sendError(res, 'Expense not found', 404);
    }

    return sendSuccess(res, { deleted: true }, 'Expense deleted successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to delete expense', 500);
  }
}
