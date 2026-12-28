import { Request, Response } from 'express';
import { createProductSchema, updateProductSchema } from './products.validation.js';
import * as productsService from './products.service.js';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';

export async function listProducts(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const query = {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string | undefined,
      categoryId: req.query.categoryId as string | undefined,
      status: req.query.status as any,
      sortBy: req.query.sortBy as any,
      sortOrder: req.query.sortOrder as any,
    };

    const result = await productsService.listProducts(shop.id, query);
    return sendSuccess(res, result, 'Products retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list products', 500);
  }
}

export async function createProduct(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;
    const parseResult = createProductSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const product = await productsService.createProduct(shop.id, user.id, parseResult.data);
    return sendSuccess(res, product, 'Product created successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to create product', 400);
  }
}

export async function getProduct(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const productId = req.params.id as string;
    const product = await productsService.getProductById(shop.id, productId);
    return sendSuccess(res, product, 'Product details retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to get product', 404);
  }
}

export async function updateProduct(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;
    const productId = req.params.id as string;
    const parseResult = updateProductSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const product = await productsService.updateProduct(shop.id, user.id, productId, parseResult.data);
    return sendSuccess(res, product, 'Product updated successfully');
  } catch (error: any) {
    const status = error.message?.toLowerCase().includes('not found') ? 404 : 400;
    return sendError(res, error.message || 'Failed to update product', status);
  }
}

export async function archiveProduct(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;
    const productId = req.params.id as string;
    const result = await productsService.archiveProduct(shop.id, user.id, productId);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    const status = error.message?.toLowerCase().includes('not found') ? 404 : 400;
    return sendError(res, error.message || 'Failed to archive product', status);
  }
}
