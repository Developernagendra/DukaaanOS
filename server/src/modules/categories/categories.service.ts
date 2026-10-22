import { prisma } from '../../config/prisma.js';

export async function listCategories(shopId: string) {
  return await prisma.productCategory.findMany({
    where: { shopId },
    include: {
      _count: {
        select: {
          products: {
            where: { isActive: true },
          },
        },
      },
    },
    orderBy: { name: 'asc' },
  });
}

export async function createCategory(
  shopId: string,
  input: { name: string; description?: string | null }
) {
  const normalizedName = input.name.trim();

  // Check case-insensitive duplicate in this shop
  const existing = await prisma.productCategory.findFirst({
    where: {
      shopId,
      name: {
        equals: normalizedName,
        mode: 'insensitive',
      },
    },
  });

  if (existing) {
    throw new Error(`Category "${normalizedName}" already exists in this shop.`);
  }

  return await prisma.productCategory.create({
    data: {
      shopId,
      name: normalizedName,
      description: input.description || null,
    },
  });
}

export async function updateCategory(
  shopId: string,
  categoryId: string,
  input: { name?: string; description?: string | null }
) {
  const category = await prisma.productCategory.findFirst({
    where: { id: categoryId, shopId },
  });

  if (!category) {
    throw new Error('Category not found.');
  }

  if (input.name) {
    const normalizedName = input.name.trim();
    const existing = await prisma.productCategory.findFirst({
      where: {
        shopId,
        id: { not: categoryId },
        name: {
          equals: normalizedName,
          mode: 'insensitive',
        },
      },
    });

    if (existing) {
      throw new Error(`Another category named "${normalizedName}" already exists.`);
    }

    return await prisma.productCategory.update({
      where: { id: categoryId },
      data: {
        name: normalizedName,
        description: input.description !== undefined ? input.description : category.description,
      },
    });
  }

  return await prisma.productCategory.update({
    where: { id: categoryId },
    data: {
      description: input.description !== undefined ? input.description : category.description,
    },
  });
}

export async function deleteCategory(shopId: string, categoryId: string) {
  const category = await prisma.productCategory.findFirst({
    where: { id: categoryId, shopId },
    include: {
      _count: {
        select: {
          products: {
            where: { isActive: true },
          },
        },
      },
    },
  });

  if (!category) {
    throw new Error('Category not found.');
  }

  if (category._count.products > 0) {
    throw new Error(
      `Cannot delete category "${category.name}" because it is in use by ${category._count.products} active product(s). Please reassign or archive those products first.`
    );
  }

  await prisma.productCategory.delete({
    where: { id: categoryId },
  });

  return { success: true, message: `Category "${category.name}" deleted successfully.` };
}
