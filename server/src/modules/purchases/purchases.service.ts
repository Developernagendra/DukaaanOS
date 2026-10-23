import { Prisma, PaymentMethod, Unit, StockMovementType, SupplierLedgerType } from '@prisma/client';
import { prisma } from '../../config/prisma.js';

const roundPaise = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100;

export async function listPurchases(
  shopId: string,
  query: {
    supplierId?: string;
    paymentStatus?: 'PAID' | 'PARTIAL' | 'UNPAID';
    status?: 'COMPLETED' | 'CANCELLED';
    startDate?: string;
    endDate?: string;
    search?: string;
    page?: number;
    limit?: number;
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const where: Prisma.PurchaseWhereInput = {
    shopId,
  };

  if (query.supplierId) {
    where.supplierId = query.supplierId;
  }

  if (query.paymentStatus) {
    where.paymentStatus = query.paymentStatus;
  }

  if (query.status) {
    where.status = query.status;
  }

  if (query.startDate || query.endDate) {
    where.purchaseDate = {};
    if (query.startDate) {
      where.purchaseDate.gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      where.purchaseDate.lte = end;
    }
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    where.OR = [
      { invoiceNumber: { contains: s, mode: 'insensitive' } },
      { supplierInvoiceNumber: { contains: s, mode: 'insensitive' } },
      { supplier: { name: { contains: s, mode: 'insensitive' } } },
    ];
  }

  const [purchases, total] = await Promise.all([
    prisma.purchase.findMany({
      where,
      orderBy: { purchaseDate: 'desc' },
      skip,
      take: limit,
      include: {
        supplier: {
          select: { id: true, name: true, phone: true },
        },
        items: true,
        createdByUser: {
          select: { id: true, name: true },
        },
      },
    }),
    prisma.purchase.count({ where }),
  ]);

  // Aggregate shop purchase totals
  const aggregates = await prisma.purchase.aggregate({
    where: { shopId, status: 'COMPLETED' },
    _sum: {
      totalAmount: true,
      paidAmount: true,
      dueAmount: true,
    },
    _count: { id: true },
  });

  return {
    purchases: purchases.map((p) => ({
      ...p,
      subtotal: Number(p.subtotal),
      discountAmount: Number(p.discountAmount),
      taxAmount: Number(p.taxAmount),
      totalAmount: Number(p.totalAmount),
      paidAmount: Number(p.paidAmount),
      dueAmount: Number(p.dueAmount),
      items: p.items.map((it) => ({
        ...it,
        quantity: Number(it.quantity),
        unitCost: Number(it.unitCost),
        discount: Number(it.discount),
        taxRate: Number(it.taxRate),
        taxAmount: Number(it.taxAmount),
        totalCost: Number(it.totalCost),
      })),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    summary: {
      totalCompletedPurchases: aggregates._count.id || 0,
      totalPurchasedAmount: roundPaise(Number(aggregates._sum.totalAmount || 0)),
      totalPaidAmount: roundPaise(Number(aggregates._sum.paidAmount || 0)),
      totalDueAmount: roundPaise(Number(aggregates._sum.dueAmount || 0)),
    },
  };
}

export async function getPurchaseById(shopId: string, purchaseId: string) {
  const purchase = await prisma.purchase.findFirst({
    where: { id: purchaseId, shopId },
    include: {
      supplier: {
        select: {
          id: true,
          name: true,
          contactPerson: true,
          phone: true,
          email: true,
          gstNumber: true,
          currentBalance: true,
        },
      },
      items: {
        include: {
          product: {
            select: { id: true, name: true, sku: true, barcode: true, currentStock: true },
          },
        },
      },
      payments: {
        orderBy: { createdAt: 'desc' },
        include: {
          recordedByUser: {
            select: { id: true, name: true },
          },
        },
      },
      stockMovements: {
        orderBy: { createdAt: 'desc' },
      },
      createdByUser: {
        select: { id: true, name: true },
      },
    },
  });

  if (!purchase) {
    return null;
  }

  return {
    ...purchase,
    subtotal: Number(purchase.subtotal),
    discountAmount: Number(purchase.discountAmount),
    taxAmount: Number(purchase.taxAmount),
    totalAmount: Number(purchase.totalAmount),
    paidAmount: Number(purchase.paidAmount),
    dueAmount: Number(purchase.dueAmount),
    items: purchase.items.map((it) => ({
      ...it,
      quantity: Number(it.quantity),
      unitCost: Number(it.unitCost),
      discount: Number(it.discount),
      taxRate: Number(it.taxRate),
      taxAmount: Number(it.taxAmount),
      totalCost: Number(it.totalCost),
      product: it.product ? {
        ...it.product,
        currentStock: Number(it.product.currentStock),
      } : null,
    })),
    payments: purchase.payments.map((pm) => ({
      ...pm,
      amount: Number(pm.amount),
    })),
    supplier: purchase.supplier ? {
      ...purchase.supplier,
      currentBalance: Number(purchase.supplier.currentBalance),
    } : null,
  };
}

export async function createPurchase(
  shopId: string,
  userId: string,
  input: {
    supplierId?: string | null;
    supplierInvoiceNumber?: string | null;
    purchaseDate?: string | null;
    items: Array<{
      productId?: string | null;
      productName: string;
      sku?: string | null;
      barcode?: string | null;
      unit?: Unit;
      quantity: number;
      unitCost: number;
      sellingPrice?: number | null;
      discount?: number;
      taxRate?: number;
    }>;
    discountAmount?: number;
    taxAmount?: number;
    paymentMethod: PaymentMethod;
    paidAmount?: number;
    notes?: string | null;
    idempotencyKey?: string | null;
  }
) {
  // 1. Idempotency Check
  if (input.idempotencyKey) {
    const existing = await prisma.idempotencyKey.findUnique({
      where: {
        shopId_key: {
          shopId,
          key: input.idempotencyKey,
        },
      },
    });
    if (existing) {
      return existing.responseBody as any;
    }
  }

  // 2. Validate supplier if provided
  let supplier: any = null;
  if (input.supplierId) {
    supplier = await prisma.supplier.findFirst({
      where: { id: input.supplierId, shopId },
    });
    if (!supplier) {
      throw new Error('Supplier not found in this shop.');
    }
  }

  // 3. Authoritative Backend Decimal-Safe Calculations
  let subtotal = 0;
  let itemsDiscount = 0;
  let itemsTax = 0;

  const processedItems = input.items.map((item) => {
    const qty = Number(item.quantity);
    const unitCost = roundPaise(Number(item.unitCost));
    const discount = roundPaise(Number(item.discount || 0));
    const taxRate = Number(item.taxRate || 0);

    const lineGross = roundPaise(qty * unitCost);
    const lineNet = Math.max(0, lineGross - discount);
    const lineTax = roundPaise(lineNet * (taxRate / 100));
    const lineTotal = roundPaise(lineNet + lineTax);

    subtotal = roundPaise(subtotal + lineGross);
    itemsDiscount = roundPaise(itemsDiscount + discount);
    itemsTax = roundPaise(itemsTax + lineTax);

    return {
      productId: item.productId || null,
      productName: item.productName.trim(),
      sku: item.sku?.trim() || null,
      barcode: item.barcode?.trim() || null,
      unit: item.unit || Unit.PCS,
      quantity: qty,
      unitCost,
      sellingPrice: item.sellingPrice ? roundPaise(Number(item.sellingPrice)) : null,
      discount,
      taxRate,
      taxAmount: lineTax,
      totalCost: lineTotal,
    };
  });

  const overallDiscount = roundPaise(Number(input.discountAmount || 0));
  const additionalTax = roundPaise(Number(input.taxAmount || 0));

  const totalDiscount = roundPaise(itemsDiscount + overallDiscount);
  const totalTax = roundPaise(itemsTax + additionalTax);
  const finalPurchaseTotal = roundPaise(Math.max(0, subtotal - totalDiscount + totalTax));

  let paidAmount = roundPaise(Number(input.paidAmount || 0));
  if (paidAmount > finalPurchaseTotal) {
    throw new Error(
      `Paid amount (₹${paidAmount}) cannot exceed purchase total (₹${finalPurchaseTotal}).`
    );
  }

  // If cash purchase without supplier, must be fully paid
  if (!input.supplierId && paidAmount < finalPurchaseTotal) {
    throw new Error(
      `Direct cash purchase without a registered supplier cannot have an unpaid credit balance of ₹${roundPaise(
        finalPurchaseTotal - paidAmount
      )}. Please select or create a supplier for credit purchases.`
    );
  }

  const dueAmount = roundPaise(finalPurchaseTotal - paidAmount);
  let paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' = 'PAID';
  if (dueAmount > 0) {
    paymentStatus = paidAmount > 0 ? 'PARTIAL' : 'UNPAID';
  }

  const purchaseDate = input.purchaseDate ? new Date(input.purchaseDate) : new Date();

  // 4. Single Atomic Database Transaction
  const result = await prisma.$transaction(async (tx) => {
    // Generate sequential purchase invoice number PO-00001
    const purchaseCount = await tx.purchase.count({ where: { shopId } });
    const invoiceNumber = `PO-${String(purchaseCount + 1).padStart(5, '0')}`;

    // Create the Purchase header
    const purchase = await tx.purchase.create({
      data: {
        shopId,
        invoiceNumber,
        supplierInvoiceNumber: input.supplierInvoiceNumber?.trim() || null,
        supplierId: input.supplierId || null,
        subtotal,
        discountAmount: totalDiscount,
        taxAmount: totalTax,
        totalAmount: finalPurchaseTotal,
        paidAmount,
        dueAmount,
        paymentStatus,
        paymentMethod: input.paymentMethod,
        status: 'COMPLETED',
        purchaseDate,
        notes: input.notes?.trim() || null,
        createdByUserId: userId,
      },
    });

    const createdItems = [];
    const stockMovements = [];

    // Process line items & update inventory atomically
    for (const item of processedItems) {
      let productId = item.productId;

      if (!productId) {
        // Create new product on the fly if needed
        const newProd = await tx.product.create({
          data: {
            shopId,
            name: item.productName,
            sku: item.sku,
            barcode: item.barcode,
            unit: item.unit,
            purchaseCost: item.unitCost,
            sellingPrice: item.sellingPrice || roundPaise(item.unitCost * 1.2),
            currentStock: 0,
            isActive: true,
          },
        });
        productId = newProd.id;
      } else {
        // Verify product belongs to shop
        const existingProd = await tx.product.findFirst({
          where: { id: productId, shopId },
        });
        if (!existingProd) {
          throw new Error(`Product ${item.productName} (${productId}) does not belong to this shop.`);
        }
      }

      // 4a. Create purchase item snapshot
      const purchaseItem = await tx.purchaseItem.create({
        data: {
          purchaseId: purchase.id,
          productId,
          productName: item.productName,
          sku: item.sku,
          unit: item.unit,
          quantity: item.quantity,
          unitCost: item.unitCost,
          discount: item.discount,
          taxRate: item.taxRate,
          taxAmount: item.taxAmount,
          totalCost: item.totalCost,
        },
      });
      createdItems.push(purchaseItem);

      // 4b. Inventory Integration:
      // Product Stock Policy: Increase stock by received quantity and update latest purchaseCost
      const currentProd = await tx.product.findUniqueOrThrow({ where: { id: productId } });
      const previousStock = Number(currentProd.currentStock);
      const newStock = previousStock + item.quantity;

      await tx.product.update({
        where: { id: productId },
        data: {
          currentStock: newStock,
          purchaseCost: item.unitCost, // Explicit policy: Latest purchase replacement cost
        },
      });

      // 4c. Create StockMovement record linked to purchase
      const movement = await tx.stockMovement.create({
        data: {
          shopId,
          productId,
          type: StockMovementType.PURCHASE_IN,
          quantity: item.quantity,
          previousStock,
          newStock,
          reason: `Goods received from purchase bill #${invoiceNumber}`,
          referenceType: 'PURCHASE',
          referenceId: purchase.id,
          purchaseId: purchase.id,
          createdByUserId: userId,
        },
      });
      stockMovements.push(movement);
    }

    // 5. Supplier Financial Ledger & Disbursements Integration
    if (input.supplierId && supplier) {
      const balanceBefore = Number(supplier.currentBalance);
      let runningBalance = balanceBefore;

      // 5a. Append PURCHASE_BILL entry for total invoice amount
      runningBalance = roundPaise(runningBalance + finalPurchaseTotal);
      await tx.supplierLedgerEntry.create({
        data: {
          shopId,
          supplierId: supplier.id,
          type: SupplierLedgerType.PURCHASE_BILL,
          amount: finalPurchaseTotal,
          balanceBefore,
          balanceAfter: runningBalance,
          referenceType: 'PURCHASE',
          referenceId: purchase.id,
          notes: `Purchase Bill #${invoiceNumber}${input.supplierInvoiceNumber ? ` (Ref: ${input.supplierInvoiceNumber})` : ''}`,
          createdByUserId: userId,
        },
      });

      // 5b. If paid amount > 0, record SupplierPayment and PAYMENT_MADE entry
      if (paidAmount > 0) {
        const payment = await tx.supplierPayment.create({
          data: {
            shopId,
            supplierId: supplier.id,
            purchaseId: purchase.id,
            amount: paidAmount,
            method: input.paymentMethod,
            referenceNumber: input.supplierInvoiceNumber || null,
            notes: `Payment made on purchase bill #${invoiceNumber}`,
            recordedByUserId: userId,
          },
        });

        const balanceBeforePayment = runningBalance;
        runningBalance = roundPaise(runningBalance - paidAmount);

        await tx.supplierLedgerEntry.create({
          data: {
            shopId,
            supplierId: supplier.id,
            type: SupplierLedgerType.PAYMENT_MADE,
            amount: paidAmount,
            balanceBefore: balanceBeforePayment,
            balanceAfter: runningBalance,
            referenceType: 'PAYMENT',
            referenceId: payment.id,
            notes: `Payment against Bill #${invoiceNumber}`,
            createdByUserId: userId,
          },
        });
      }

      // Update supplier's currentBalance
      await tx.supplier.update({
        where: { id: supplier.id },
        data: { currentBalance: runningBalance },
      });
    }

    // 6. Audit Trail
    await tx.auditLog.create({
      data: {
        shopId,
        userId,
        action: 'PURCHASE_COMPLETED',
        entity: 'Purchase',
        entityId: purchase.id,
        details: {
          invoiceNumber,
          totalAmount: finalPurchaseTotal,
          paidAmount,
          dueAmount,
          itemsCount: processedItems.length,
          supplierId: input.supplierId,
        },
      },
    });

    const responseData = {
      purchase: {
        ...purchase,
        subtotal,
        discountAmount: totalDiscount,
        taxAmount: totalTax,
        totalAmount: finalPurchaseTotal,
        paidAmount,
        dueAmount,
      },
      items: createdItems,
      stockMovementsCount: stockMovements.length,
    };

    if (input.idempotencyKey) {
      await tx.idempotencyKey.create({
        data: {
          key: input.idempotencyKey,
          shopId,
          endpoint: '/api/v1/purchases',
          requestPayloadHash: JSON.stringify(input),
          responseStatusCode: 201,
          responseBody: responseData,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
    }

    return responseData;
  });

  return result;
}

export async function cancelPurchase(
  shopId: string,
  userId: string,
  purchaseId: string,
  reason: string
) {
  const purchase = await prisma.purchase.findFirst({
    where: { id: purchaseId, shopId },
    include: {
      items: true,
      supplier: true,
    },
  });

  if (!purchase) {
    throw new Error('Purchase not found.');
  }

  if (purchase.status === 'CANCELLED') {
    throw new Error('This purchase has already been cancelled.');
  }

  return await prisma.$transaction(async (tx) => {
    // 1. Mark Purchase as CANCELLED
    const updatedPurchase = await tx.purchase.update({
      where: { id: purchaseId },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancellationReason: reason.trim(),
      },
    });

    // 2. Revert inventory stock for each item
    for (const item of purchase.items) {
      if (item.productId) {
        const prod = await tx.product.findUnique({
          where: { id: item.productId },
        });

        if (prod) {
          const prevStock = Number(prod.currentStock);
          const newStock = prevStock - Number(item.quantity);

          await tx.product.update({
            where: { id: prod.id },
            data: { currentStock: newStock },
          });

          await tx.stockMovement.create({
            data: {
              shopId,
              productId: prod.id,
              type: StockMovementType.ADJUSTMENT_DOWN,
              quantity: -Number(item.quantity),
              previousStock: prevStock,
              newStock,
              reason: `Purchase #${purchase.invoiceNumber} cancelled: ${reason.trim()}`,
              referenceType: 'PURCHASE',
              referenceId: purchase.id,
              purchaseId: purchase.id,
              createdByUserId: userId,
            },
          });
        }
      }
    }

    // 3. Reconcile Supplier Ledger
    if (purchase.supplierId && purchase.supplier) {
      const dueAmount = Number(purchase.dueAmount);
      const supplier = await tx.supplier.findUniqueOrThrow({
        where: { id: purchase.supplierId },
      });
      const balanceBefore = Number(supplier.currentBalance);

      if (dueAmount > 0) {
        const balanceAfter = roundPaise(balanceBefore - dueAmount);

        await tx.supplier.update({
          where: { id: supplier.id },
          data: { currentBalance: balanceAfter },
        });

        await tx.supplierLedgerEntry.create({
          data: {
            shopId,
            supplierId: supplier.id,
            type: SupplierLedgerType.RETURN_DEBIT,
            amount: dueAmount,
            balanceBefore,
            balanceAfter,
            referenceType: 'REVERSAL',
            referenceId: purchase.id,
            notes: `Purchase #${purchase.invoiceNumber} cancelled: ${reason.trim()}`,
            createdByUserId: userId,
          },
        });
      }
    }

    // 4. Audit Log
    await tx.auditLog.create({
      data: {
        shopId,
        userId,
        action: 'PURCHASE_CANCELLED',
        entity: 'Purchase',
        entityId: purchase.id,
        details: {
          invoiceNumber: purchase.invoiceNumber,
          reason,
        },
      },
    });

    return updatedPurchase;
  });
}
