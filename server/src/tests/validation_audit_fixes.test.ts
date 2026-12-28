import { describe, it, expect } from 'vitest';
import { createShopSchema, updateShopSchema, addStaffSchema as shopAddStaffSchema } from '../modules/shops/shops.validation.js';
import { createCustomerSchema } from '../modules/customers/customers.validation.js';
import { createSupplierSchema } from '../modules/suppliers/suppliers.validation.js';
import { createExpenseSchema } from '../modules/expenses/expenses.validation.js';
import { createPurchaseSchema } from '../modules/purchases/purchases.validation.js';
import { checkoutSchema } from '../modules/sales/sales.validation.js';
import { createShopCouponSchema } from '../modules/orders/orders.validation.js';
import { createProductSchema } from '../modules/products/products.validation.js';

describe('Codebase Audit — Validation & Security Hardening Regressions', () => {
  it('1. Shops validation normalizes +91 phone, clears empty email, blocks javascript: URLs, and aligns staff roles', () => {
    const parsed = updateShopSchema.parse({
      name: '  Sharma Kirana  ',
      phone: '+91 98765-43210',
      email: '',
      gstNumber: ' 27aaaaa0000a1z5 ',
      logoUrl: '/api/v1/media/files/shop-1/shop-logos/logo.webp',
    });
    expect(parsed.name).toBe('Sharma Kirana');
    expect(parsed.phone).toBe('9876543210');
    expect(parsed.email).toBeNull();
    expect(parsed.gstNumber).toBe('27AAAAA0000A1Z5');

    expect(
      updateShopSchema.safeParse({ logoUrl: 'javascript:alert(1)' }).success
    ).toBe(false);

    expect(
      createShopSchema.safeParse({ name: '  ', phone: '9876543210' }).success
    ).toBe(false);

    expect(
      shopAddStaffSchema.safeParse({
        name: 'Stock Helper',
        phone: '+91 9876543211',
        role: 'INVENTORY_STAFF',
        password: 'password123',
      }).success
    ).toBe(true);
  });

  it('2. Customer and Supplier validation normalize phones and GSTIN case cleanly', () => {
    const cust = createCustomerSchema.parse({
      name: '  Ramesh Gupta ',
      phone: '+91 98765 43210',
      email: '',
    });
    expect(cust.name).toBe('Ramesh Gupta');
    expect(cust.phone).toBe('9876543210');
    expect(cust.email).toBeNull();

    const sup = createSupplierSchema.parse({
      name: '  Bharat Traders ',
      phone: '09876543210',
      gstNumber: '27aaaaa0000a1z5',
    });
    expect(sup.phone).toBe('9876543210');
    expect(sup.gstNumber).toBe('27AAAAA0000A1Z5');
  });

  it('3. Expense and Purchase validation safely coerce empty optional selects and dates to null', () => {
    const exp = createExpenseSchema.parse({
      title: 'Electricity Bill',
      category: 'Electricity',
      amount: '450.50',
      supplierId: '',
      expenseDate: '',
      receiptUrl: '',
    });
    expect(exp.amount).toBe(450.5);
    expect(exp.supplierId).toBeNull();
    expect(exp.expenseDate).toBeNull();
    expect(exp.receiptUrl).toBeNull();

    expect(
      createExpenseSchema.safeParse({
        title: 'Bad',
        category: 'Other',
        amount: -10,
      }).success
    ).toBe(false);

    const pur = createPurchaseSchema.parse({
      supplierId: '',
      purchaseDate: '',
      items: [
        {
          productId: '',
          productName: 'Rice 10kg',
          quantity: '5',
          unitCost: '450',
        },
      ],
    });
    expect(pur.supplierId).toBeNull();
    expect(pur.purchaseDate).toBeNull();
    expect(pur.items[0].productId).toBeNull();
  });

  it('4. Checkout and Coupon validation reject >100% percentage discounts and accept date strings', () => {
    expect(
      checkoutSchema.safeParse({
        items: [{ productId: 'prod-1', quantity: 1 }],
        discountType: 'PERCENT',
        discountValue: 150,
      }).success
    ).toBe(false);

    expect(
      createShopCouponSchema.safeParse({
        code: 'SAVE150',
        title: 'Invalid discount',
        discountType: 'PERCENT',
        discountValue: 150,
      }).success
    ).toBe(false);

    const validCoupon = createShopCouponSchema.parse({
      code: ' fest10 ',
      title: 'Festival Offer',
      discountType: 'PERCENT',
      discountValue: '10',
      minOrderAmount: '200',
      expiresAt: '2027-01-31',
    });
    expect(validCoupon.code).toBe('FEST10');
    expect(validCoupon.discountValue).toBe(10);
    expect(validCoupon.expiresAt).toBeTruthy();
  });

  it('5. Product validation blocks unsafe javascript: image URLs', () => {
    expect(
      createProductSchema.safeParse({
        name: 'Safe Item',
        sellingPrice: 100,
        imageUrl: 'javascript:alert(1)',
      }).success
    ).toBe(false);

    expect(
      createProductSchema.safeParse({
        name: 'Safe Item',
        sellingPrice: 100,
        images: ['https://res.cloudinary.com/demo/image/upload/sample.jpg'],
      }).success
    ).toBe(true);
  });
});
