import { describe, it, expect } from 'vitest';
import {
  calculateUnitPrice,
  computeOptionsHash,
  summarizeOptions,
  calculateOrderTotals,
} from './pricing';

describe('pricing utilities', () => {
  it('charges only once for equivalent extra keys', () => {
    const options = { extras: ['EXTRA_SHOT', ' extra_shot ', 'Extra_Shot'] };
    expect(calculateUnitPrice(290, 'COFFEE', options)).toBe(350);
    expect(computeOptionsHash(options)).toBe(computeOptionsHash({ extras: ['EXTRA_SHOT'] }));
  });

  it('computes coffee unit price including size, milk, and extras', () => {
    const price = calculateUnitPrice(290, 'COFFEE', {
      size: 'LARGE',
      milk: 'OAT',
      sweetness: 'LIGHT',
      extras: ['EXTRA_SHOT'],
    });
    expect(price).toBe(470);
  });

  it('computes pour-over brew method delta accurately', () => {
    const price = calculateUnitPrice(310, 'POUR_OVER', {
      brewMethod: 'CHEMEX',
      extras: [],
    });
    expect(price).toBe(350);
  });

  it('rejects unknown option keys', () => {
    expect(() =>
      calculateUnitPrice(290, 'COFFEE', { size: 'MEGA', milk: 'WHOLE', extras: [] })
    ).toThrow(/unknown/i);
  });

  it('hashes identical option sets equally regardless of extras order', () => {
    const h1 = computeOptionsHash({
      size: 'LARGE',
      milk: 'OAT',
      sweetness: 'LIGHT',
      extras: ['VANILLA_SYRUP', 'EXTRA_SHOT'],
    });
    const h2 = computeOptionsHash({
      size: 'LARGE',
      milk: 'OAT',
      sweetness: 'LIGHT',
      extras: ['EXTRA_SHOT', 'VANILLA_SYRUP'],
    });
    const h3 = computeOptionsHash({
      size: 'REGULAR',
      milk: 'OAT',
      sweetness: 'LIGHT',
      extras: ['EXTRA_SHOT', 'VANILLA_SYRUP'],
    });
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it('summarizes options into human-readable tags', () => {
    const summary = summarizeOptions({
      size: 'LARGE',
      milk: 'OAT',
      sweetness: 'LIGHT',
      extras: ['EXTRA_SHOT'],
    });
    expect(summary).toContain('Large');
    expect(summary).toContain('Oat Milk');
    expect(summary).toContain('Light');
    expect(summary).toContain('Extra Espresso Shot');
  });

  it('computes 5% GST and delivery fee threshold on discounted subtotal', () => {
    const below = calculateOrderTotals({
      subtotal: 400,
      discountAmount: 50,
      orderType: 'DELIVERY',
    });
    expect(below.taxAmount).toBe(17.5);
    expect(below.deliveryFee).toBe(40);
    expect(below.totalAmount).toBe(407.5);

    const free = calculateOrderTotals({
      subtotal: 600,
      discountAmount: 100,
      orderType: 'DELIVERY',
    });
    expect(free.taxAmount).toBe(25);
    expect(free.deliveryFee).toBe(0);
    expect(free.totalAmount).toBe(525);

    const pickup = calculateOrderTotals({
      subtotal: 200,
      discountAmount: 0,
      orderType: 'PICKUP',
    });
    expect(pickup.deliveryFee).toBe(0);
    expect(pickup.taxAmount).toBe(10);
    expect(pickup.totalAmount).toBe(210);
  });

  it('never yields negative totals when discount exceeds subtotal', () => {
    const res = calculateOrderTotals({
      subtotal: 100,
      discountAmount: 250,
      orderType: 'DINE_IN',
    });
    expect(res.discountAmount).toBe(100);
    expect(res.taxAmount).toBe(0);
    expect(res.totalAmount).toBe(0);
  });
});
