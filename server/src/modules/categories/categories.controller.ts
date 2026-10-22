import { Request, Response } from 'express';
import { createCategorySchema, updateCategorySchema } from './categories.validation.js';
import * as categoriesService from './categories.service.js';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';

export async function listCategories(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const categories = await categoriesService.listCategories(shop.id);
    return sendSuccess(res, categories, 'Categories retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list categories', 500);
  }
}

export async function createCategory(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const parseResult = createCategorySchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const category = await categoriesService.createCategory(shop.id, parseResult.data);
    return sendSuccess(res, category, 'Category created successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to create category', 400);
  }
}

export async function updateCategory(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const categoryId = req.params.id as string;
    const parseResult = updateCategorySchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const category = await categoriesService.updateCategory(shop.id, categoryId, parseResult.data);
    return sendSuccess(res, category, 'Category updated successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update category', 400);
  }
}

export async function deleteCategory(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const categoryId = req.params.id as string;
    const result = await categoriesService.deleteCategory(shop.id, categoryId);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to delete category', 400);
  }
}
