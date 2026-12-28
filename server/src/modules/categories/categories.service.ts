import { uuidv4 } from '../../config/database.js';
import { CategoryModel, ProductModel, ShopModel } from '../../models/index.js';
import {
  getDefaultCategoriesForShop,
  LEGACY_KIRANA_CATEGORY_NAMES,
} from '../auth/auth.service.js';

export async function listCategories(shopId: string) {
  const [shop, existingCategories, productCounts] = await Promise.all([
    ShopModel.findById(shopId).select('category').lean(),
    CategoryModel.find({ shopId }).sort({ name: 1 }).lean(),
    ProductModel.aggregate([
      { $match: { shopId, isActive: true, categoryId: { $ne: null } } },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map<string, number>(productCounts.map((p) => [p._id, p.count]));
  const shopCategory = shop?.category || 'General Store';
  const isGroceryShop = shopCategory === 'Kirana & Grocery';

  let categories = existingCategories;

  // Safe non-destructive upgrade for existing non-Grocery shops seeded with legacy Kirana categories:
  // Insert missing category-specific subcategories without deleting any category linked to products.
  if (!isGroceryShop) {
    const existingNames = new Set(existingCategories.map((c) => c.name.trim().toLowerCase()));
    const onlyLegacyOrEmpty =
      existingCategories.length === 0 ||
      existingCategories.every((c) => LEGACY_KIRANA_CATEGORY_NAMES.has(c.name));

    if (onlyLegacyOrEmpty) {
      const expected = getDefaultCategoriesForShop(shopCategory);
      const missing = expected.filter((name) => !existingNames.has(name.toLowerCase()));
      if (missing.length > 0) {
        await CategoryModel.insertMany(
          missing.map((name) => ({ _id: uuidv4(), shopId, name })),
          { ordered: false }
        ).catch(() => {
          // Ignore duplicate key races on concurrent loads
        });
        categories = await CategoryModel.find({ shopId }).sort({ name: 1 }).lean();
      }
    }

    // Hide unused legacy Kirana categories from non-Grocery shops (preserve any category that still has products)
    categories = categories.filter(
      (c) => !LEGACY_KIRANA_CATEGORY_NAMES.has(c.name) || (countMap.get(c._id) || 0) > 0
    );
  }

  return categories.map((c) => ({
    ...c,
    id: c._id,
    _count: {
      products: countMap.get(c._id) || 0,
    },
  }));
}

export async function createCategory(
  shopId: string,
  input: { name: string; description?: string | null }
) {
  const normalizedName = input.name.trim();

  // Check case-insensitive duplicate in this shop
  const existing = await CategoryModel.findOne({
    shopId,
    name: { $regex: new RegExp(`^${normalizedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
  });

  if (existing) {
    throw new Error(`Category "${normalizedName}" already exists in this shop.`);
  }

  const category = await CategoryModel.create({
    _id: uuidv4(),
    shopId,
    name: normalizedName,
    description: input.description || null,
  });

  return category.toJSON();
}

export async function updateCategory(
  shopId: string,
  categoryId: string,
  input: { name?: string; description?: string | null }
) {
  const category = await CategoryModel.findOne({ _id: categoryId, shopId });

  if (!category) {
    throw new Error('Category not found.');
  }

  if (input.name) {
    const normalizedName = input.name.trim();
    const existing = await CategoryModel.findOne({
      shopId,
      _id: { $ne: categoryId },
      name: { $regex: new RegExp(`^${normalizedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    });

    if (existing) {
      throw new Error(`Another category named "${normalizedName}" already exists.`);
    }

    category.name = normalizedName;
  }

  if (input.description !== undefined) {
    category.description = input.description;
  }

  await category.save();
  return category.toJSON();
}

export async function deleteCategory(shopId: string, categoryId: string) {
  const category = await CategoryModel.findOne({ _id: categoryId, shopId });

  if (!category) {
    throw new Error('Category not found.');
  }

  const productCount = await ProductModel.countDocuments({
    shopId,
    categoryId,
    isActive: true,
  });

  if (productCount > 0) {
    throw new Error(
      `Cannot delete category "${category.name}" because it is in use by ${productCount} active product(s). Please reassign or archive those products first.`
    );
  }

  await CategoryModel.deleteOne({ _id: categoryId, shopId });

  return { success: true, message: `Category "${category.name}" deleted successfully.` };
}
