import { describe, it, expect } from 'vitest';
import { formatINR, formatDate, formatDateTime, slugify } from './format';

describe('format utilities', () => {
  it('formats Indian Rupee integers without trailing decimals', () => {
    expect(formatINR(290)).toBe('₹290');
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(125000)).toBe('₹1,25,000');
  });

  it('formats fractional rupee amounts to two decimals', () => {
    expect(formatINR(1250.5)).toBe('₹1,250.50');
    expect(formatINR(14.5)).toBe('₹14.50');
  });

  it('handles non-finite input safely as ₹0', () => {
    expect(formatINR(NaN)).toBe('₹0');
    expect(formatINR(undefined)).toBe('₹0');
  });

  it('slugifies menu item names cleanly', () => {
    expect(slugify('Akuri Scramble on Sourdough')).toBe('akuri-scramble-on-sourdough');
    expect(slugify('Turkish Eggs (Çılbır) & Toast!')).toBe('turkish-eggs-clbr-toast');
  });

  it('formats ISO date and datetime strings cleanly', () => {
    expect(formatDate('2026-12-21')).toMatch(/21/);
    expect(formatDateTime('2026-12-21T10:30:00Z')).toMatch(/2026/);
  });
});
