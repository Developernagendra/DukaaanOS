import { Prisma, PaymentMethod, DiscountType, Unit } from '@prisma/client';
import { prisma } from '../../config/prisma.js';

const roundPaise = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100;

export async function searchPosProducts(
  shopId: string,
  query: { search?: string; categoryId?: string; limit?: number }
) {
  const limit = Math.min(Math.max(Number(query.limit) || 40, 1), 100);

  const where: Prisma.ProductWhereInput = {
    shopId,
    isActive: true,
  };

  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    where.OR = [
      { name: { contains: s, mode: 'insensitive' } },
      { sku: { contains: s, mode: 'insensitive' } },
      { barcode: { contains: s, mode: 'insensitive' } },
    ];
  }

  return await prisma.product.findMany({
    where,
    select: {
      id: true,
      name: true,
      sku: true,
      barcode: true,
      unit: true,
      purchaseCost: true,
      sellingPrice: true,
      currentStock: true,
      lowStockThreshold: true,
      category: {
        select: { id: true, name: true },
      },
    },
    orderBy: { name: 'asc' },
    take: limit,
  });
}

export async function createSale(
  shopId: string,
  userId: string,
  input: {
    items: Array<{
      productId: string;
      quantity: number;
      discount?: number;
      taxRate?: number;
    }>;
    discountType?: 'PERCENT' | 'FIXED' | null;
    discountValue?: number;
    taxRate?: number;
    paymentMethod: PaymentMethod;
    payments?: Array<{
      method: PaymentMethod;
      amount: number;
      referenceNumber?: string | null;
      notes?: string | null;
    }>;
    customerId?: string | null;
    notes?: string | null;
    idempotencyKey?: string | null;
  }
) {
  // 1. Idempotency Check
  if (input.idempotencyKey) {
    const existingKey = await prisma.idempotencyKey.findUnique({
      where: {
        shopId_key: {
          shopId,
          key: input.idempotencyKey,
        },
      },
    });

    if (existingKey) {
      return { sale: existingKey.responseBody, isCached: true };
    }
  }


  // 2. Fetch authoritative products from database
  const productIds = Array.from(new Set(input.items.map((i) => i.productId)));
  const products = await prisma.product.findMany({
    where: {
      id: { in: productIds },
      shopId,
      isActive: true,
    },
  });

  const productMap = new Map(products.map((p) => [p.id, p]));

  // Verify all products exist and check stock availability
  for (const item of input.items) {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new Error(`Product with ID "${item.productId}" not found or inactive in this shop.`);
    }

    const availableStock = Number(product.currentStock);
    if (item.quantity > availableStock) {
      throw new Error(
        `Insufficient stock for "${product.name}". Requested: ${item.quantity} ${product.unit}, Available: ${availableStock} ${product.unit}.`
      );
    }
  }

  // 3. Authoritative Calculations (Server-side price protection)
  let subtotal = 0;
  let totalLineDiscounts = 0;

  const processedItems = input.items.map((item) => {
    const product = productMap.get(item.productId)!;
    const unitPrice = Number(product.sellingPrice);
    const costPrice = Number(product.purchaseCost);
    const lineDiscount = roundPaise(item.discount || 0);

    const lineSubtotal = roundPaise(unitPrice * item.quantity);
    const lineTaxRate = Number(item.taxRate || 0);
    const taxableLineAmount = Math.max(0, lineSubtotal - lineDiscount);
    const lineTaxAmount = roundPaise(taxableLineAmount * (lineTaxRate / 100));
    const lineTotal = roundPaise(taxableLineAmount + lineTaxAmount);

    subtotal += lineSubtotal;
    totalLineDiscounts += lineDiscount;

    return {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      unit: product.unit,
      quantity: item.quantity,
      unitPrice,
      costPriceSnapshot: costPrice,
      discount: lineDiscount,
      taxRate: lineTaxRate,
      taxAmount: lineTaxAmount,
      totalPrice: lineTotal,
    };
  });

  subtotal = roundPaise(subtotal);
  totalLineDiscounts = roundPaise(totalLineDiscounts);

  // Bill-level discount calculation
  let billDiscount = 0;
  if (input.discountType && input.discountValue && input.discountValue > 0) {
    if (input.discountType === 'PERCENT') {
      const discountableAmount = Math.max(0, subtotal - totalLineDiscounts);
      billDiscount = roundPaise(discountableAmount * (input.discountValue / 100));
    } else {
      billDiscount = roundPaise(input.discountValue);
    }
  }

  const totalDiscountAmount = roundPaise(totalLineDiscounts + billDiscount);
  const taxableSubtotal = Math.max(0, subtotal - totalDiscountAmount);

  // Bill-level tax calculation
  const billTaxRate = Number(input.taxRate || 0);
  const billTaxAmount = roundPaise(taxableSubtotal * (billTaxRate / 100));

  const grandTotal = roundPaise(Math.max(0, taxableSubtotal + billTaxAmount));

  // 4. Payment & Credit Reconciliation Validation
  let totalPaid = 0;
  let paymentRecords: Array<{
    method: PaymentMethod;
    amount: number;
    referenceNumber?: string | null;
    notes?: string | null;
  }> = [];

  if (input.payments && input.payments.length > 0) {
    totalPaid = roundPaise(
      input.payments.reduce((acc, p) => acc + Number(p.amount), 0)
    );

    paymentRecords = input.payments.map((p) => ({
      method: p.method,
      amount: roundPaise(p.amount),
      referenceNumber: p.referenceNumber || null,
      notes: p.notes || null,
    }));
  } else if (input.paymentMethod !== 'CREDIT') {
    totalPaid = grandTotal;
    paymentRecords = [
      {
        method: input.paymentMethod,
        amount: grandTotal,
        referenceNumber: null,
        notes: null,
      },
    ];
  }

  const dueAmount = roundPaise(Math.max(0, grandTotal - totalPaid));
  let paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' = 'PAID';

  if (dueAmount > 0) {
    // Ordinary cash/UPI/card sales cannot silently convert to credit without explicit CREDIT payment method
    const isExplicitCredit =
      input.paymentMethod === 'CREDIT' ||
      (input.payments && input.payments.some((p) => p.method === 'CREDIT'));

    if (!isExplicitCredit) {
      throw new Error(
        `Payment amount mismatch. Total payable: ₹${grandTotal.toFixed(2)}, Recorded payments total: ₹${totalPaid.toFixed(2)}.`
      );
    }

    if (!input.customerId) {
      throw new Error('A customer must be selected to record a credit (Udhaar) sale.');
    }
    paymentStatus = totalPaid > 0 ? 'PARTIAL' : 'UNPAID';
  } else if (totalPaid > grandTotal + 0.05) {
    throw new Error(
      `Payment amount mismatch. Total payable: ₹${grandTotal.toFixed(2)}, Recorded payments total: ₹${totalPaid.toFixed(2)}.`
    );
  }

  // 5. Atomic Checkout Database Transaction
  const createdSaleResult = await prisma.$transaction(
    async (tx) => {
      // Validate customer & credit limit if credit is involved
      if (dueAmount > 0 && input.customerId) {
        const customer = await tx.customer.findFirst({
          where: { id: input.customerId, shopId },
        });

        if (!customer) {
          throw new Error('Customer not found in this shop.');
        }

        const balanceBefore = Number(customer.currentBalance);
        const balanceAfter = roundPaise(balanceBefore + dueAmount);

        if (customer.creditLimit && balanceAfter > Number(customer.creditLimit)) {
          throw new Error(
            `Credit limit of ₹${Number(customer.creditLimit).toFixed(2)} exceeded for ${customer.name}. New outstanding balance would be ₹${balanceAfter.toFixed(2)}.`
          );
        }
      }

      // Fetch shop and generate sequential invoice number atomically
      const shop = await tx.shop.findUnique({
        where: { id: shopId },
      });

      if (!shop) {
        throw new Error('Shop not found.');
      }

      const invoiceSeq = shop.nextInvoiceNumber;
      const invoiceNumber = `${shop.invoicePrefix}${invoiceSeq}`;

      // Increment next invoice number for shop
      await tx.shop.update({
        where: { id: shopId },
        data: { nextInvoiceNumber: invoiceSeq + 1 },
      });

      // Create Sale Record
      const sale = await tx.sale.create({
        data: {
          shopId,
          invoiceNumber,
          customerId: input.customerId || null,
          subtotal,
          discountType: input.discountType as DiscountType | null,
          discountValue: input.discountValue || 0,
          discountAmount: totalDiscountAmount,
          taxRate: billTaxRate,
          taxAmount: billTaxAmount,
          totalAmount: grandTotal,
          paidAmount: totalPaid,
          dueAmount: dueAmount,
          paymentStatus: paymentStatus,
          paymentMethod: input.paymentMethod,
          status: 'COMPLETED',
          notes: input.notes || null,
          createdByUserId: userId,
          items: {
            create: processedItems.map((item) => ({
              productId: item.productId,
              productName: item.productName,
              sku: item.sku,
              unit: item.unit as Unit,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              costPriceSnapshot: item.costPriceSnapshot,
              discount: item.discount,
              taxRate: item.taxRate,
              taxAmount: item.taxAmount,
              totalPrice: item.totalPrice,
            })),
          },
          payments: {
            create: paymentRecords.map((p) => ({
              shopId,
              customerId: input.customerId || null,
              amount: p.amount,
              method: p.method,
              referenceNumber: p.referenceNumber,
              notes: p.notes,
              recordedByUserId: userId,
            })),
          },
        },
        include: {
          items: true,
          payments: true,
          customer: {
            select: { id: true, name: true, phone: true },
          },
          createdByUser: {
            select: { id: true, name: true },
          },
        },
      });

      // Update customer balance & create CustomerLedgerEntry if credit is involved
      if (dueAmount > 0 && input.customerId) {
        const customer = await tx.customer.findUnique({
          where: { id: input.customerId },
        });

        if (customer) {
          const balanceBefore = Number(customer.currentBalance);
          const balanceAfter = roundPaise(balanceBefore + dueAmount);

          await tx.customer.update({
            where: { id: customer.id },
            data: { currentBalance: balanceAfter },
          });

          await tx.customerLedgerEntry.create({
            data: {
              shopId,
              customerId: customer.id,
              type: 'CREDIT_SALE',
              amount: dueAmount,
              balanceBefore,
              balanceAfter,
              referenceType: 'SALE',
              referenceId: sale.id,
              notes: `Credit invoice #${invoiceNumber}`,
              createdByUserId: userId,
            },
          });
        }
      }

      // 6. Atomically deduct inventory & record StockMovement for each item
      for (const item of input.items) {
        const product = productMap.get(item.productId)!;
        const currentStock = Number(product.currentStock);
        const newStock = roundPaise(currentStock - item.quantity);

        if (newStock < 0) {
          throw new Error(
            `Concurrent sale conflict: Stock depleted for "${product.name}". Available: ${currentStock}, Requested: ${item.quantity}.`
          );
        }

        await tx.product.update({
          where: { id: product.id },
          data: { currentStock: newStock },
        });

        await tx.stockMovement.create({
          data: {
            shopId,
            productId: product.id,
            type: 'SALE_OUT',
            quantity: -item.quantity,
            previousStock: currentStock,
            newStock,
            reason: `POS Sale Invoice #${invoiceNumber}`,
            referenceType: 'SALE',
            referenceId: sale.id,
            createdByUserId: userId,
          },
        });
      }

      // 7. Audit Log
      await tx.auditLog.create({
        data: {
          shopId,
          userId,
          action: 'SALE_COMPLETED',
          entity: 'Sale',
          entityId: sale.id,
          details: {
            invoiceNumber,
            totalAmount: grandTotal,
            itemCount: processedItems.length,
            paymentMethod: input.paymentMethod,
          },
        },
      });

      return sale;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );

  // Record Idempotency Key if provided
  if (input.idempotencyKey) {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 1); // 24 hours expiry

    await prisma.idempotencyKey.create({
      data: {
        key: input.idempotencyKey,
        shopId,
        endpoint: '/api/v1/sales',
        requestPayloadHash: 'hash',
        responseStatusCode: 201,
        responseBody: createdSaleResult as any,
        expiresAt,
      },
    }).catch(() => {});
  }

  return { sale: createdSaleResult, isCached: false };
}


export async function listSales(
  shopId: string,
  query: {
    page?: number;
    limit?: number;
    search?: string;
    startDate?: string;
    endDate?: string;
    paymentMethod?: PaymentMethod;
    status?: 'COMPLETED' | 'CANCELLED';
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const where: Prisma.SaleWhereInput = {
    shopId,
  };

  if (query.status) {
    where.status = query.status;
  }

  if (query.paymentMethod) {
    where.paymentMethod = query.paymentMethod;
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    where.OR = [
      { invoiceNumber: { contains: s, mode: 'insensitive' } },
      { customer: { name: { contains: s, mode: 'insensitive' } } },
      { customer: { phone: { contains: s } } },
    ];
  }

  if (query.startDate || query.endDate) {
    where.createdAt = {};
    if (query.startDate) {
      where.createdAt.gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }

  const [sales, total] = await Promise.all([
    prisma.sale.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        createdByUser: { select: { id: true, name: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.sale.count({ where }),
  ]);

  return {
    items: sales,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getSaleById(shopId: string, saleId: string) {
  const sale = await prisma.sale.findFirst({
    where: { id: saleId, shopId },
    include: {
      items: true,
      payments: true,
      customer: true,
      createdByUser: { select: { id: true, name: true } },
    },
  });

  if (!sale) {
    throw new Error('Sale invoice not found.');
  }

  return sale;
}

export async function getSaleReceipt(shopId: string, saleId: string) {
  const [sale, shop] = await Promise.all([
    prisma.sale.findFirst({
      where: { id: saleId, shopId },
      include: {
        items: true,
        payments: true,
        customer: true,
        createdByUser: { select: { id: true, name: true } },
      },
    }),
    prisma.shop.findUnique({
      where: { id: shopId },
      select: {
        id: true,
        name: true,
        legalName: true,
        phone: true,
        email: true,
        address: true,
        gstNumber: true,
        currency: true,
        language: true,
      },
    }),
  ]);

  if (!sale) {
    throw new Error('Sale invoice not found.');
  }

  return {
    shop,
    sale,
  };
}

export async function cancelSale(
  shopId: string,
  userId: string,
  saleId: string,
  reason: string
) {
  return await prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({
      where: { id: saleId, shopId },
      include: { items: true },
    });

    if (!sale) {
      throw new Error('Sale invoice not found.');
    }

    if (sale.status === 'CANCELLED') {
      throw new Error('This sale invoice has already been cancelled.');
    }

    // 1. Mark sale as CANCELLED
    const updatedSale = await tx.sale.update({
      where: { id: sale.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancellationReason: reason.trim(),
      },
    });

    // 2. Restore stock for each item & write RETURN_IN StockMovement
    for (const item of sale.items) {
      if (item.productId) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
        });

        if (product) {
          const prevStock = Number(product.currentStock);
          const restoredStock = roundPaise(prevStock + Number(item.quantity));

          await tx.product.update({
            where: { id: product.id },
            data: { currentStock: restoredStock },
          });

          await tx.stockMovement.create({
            data: {
              shopId,
              productId: product.id,
              type: 'RETURN_IN',
              quantity: item.quantity,
              previousStock: prevStock,
              newStock: restoredStock,
              reason: `Sale Cancelled Invoice #${sale.invoiceNumber}: ${reason.trim()}`,
              referenceType: 'SALE_CANCEL',
              referenceId: sale.id,
              createdByUserId: userId,
            },
          });
        }
      }
    }

    // 3. Reverse customer credit in ledger if sale had outstanding credit
    if (sale.customerId && Number(sale.dueAmount) > 0) {
      const customer = await tx.customer.findUnique({
        where: { id: sale.customerId },
      });

      if (customer) {
        const balanceBefore = Number(customer.currentBalance);
        const creditReversed = Number(sale.dueAmount);
        const balanceAfter = roundPaise(Math.max(0, balanceBefore - creditReversed));

        await tx.customer.update({
          where: { id: customer.id },
          data: { currentBalance: balanceAfter },
        });

        await tx.customerLedgerEntry.create({
          data: {
            shopId,
            customerId: customer.id,
            type: 'RETURN_CREDIT',
            amount: creditReversed,
            balanceBefore,
            balanceAfter,
            referenceType: 'SALE_CANCEL',
            referenceId: sale.id,
            notes: `Credit reversed for cancelled invoice #${sale.invoiceNumber}: ${reason.trim()}`,
            createdByUserId: userId,
          },
        });
      }
    }

    // 4. Audit log
    await tx.auditLog.create({
      data: {
        shopId,
        userId,
        action: 'SALE_CANCELLED',
        entity: 'Sale',
        entityId: sale.id,
        details: {
          invoiceNumber: sale.invoiceNumber,
          totalAmount: Number(sale.totalAmount),
          reason: reason.trim(),
        },
      },
    });

    return updatedSale;
  });
}
