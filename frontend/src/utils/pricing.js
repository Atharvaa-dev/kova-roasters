import {
  OPTION_CATALOG,
  GST_RATE,
  DELIVERY_FEE,
  FREE_DELIVERY_THRESHOLD,
} from '../data/options';

const findOption = (list, key, groupName) => {
  const found = list.find((o) => o.key === key);
  if (!found) {
    throw new Error(`Unknown ${groupName} option key: ${key}`);
  }
  return found;
};

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function normalizeSelectedOptions(selectedOptions = {}) {
  const extras = Array.isArray(selectedOptions.extras)
    ? [...new Set(selectedOptions.extras.map((key) => key?.trim().toUpperCase()).filter(Boolean))].sort()
    : [];
  return {
    size: selectedOptions.size || null,
    milk: selectedOptions.milk || null,
    brewMethod: selectedOptions.brewMethod || null,
    sweetness: selectedOptions.sweetness || null,
    iceLevel: selectedOptions.iceLevel || null,
    extras,
  };
}

export function calculateUnitPrice(basePrice, customizationType, selectedOptions = {}) {
  let total = Number(basePrice);
  const norm = normalizeSelectedOptions(selectedOptions);

  if (norm.size) {
    total += findOption(OPTION_CATALOG.sizes, norm.size, 'size').priceDelta;
  }
  if (norm.milk) {
    total += findOption(OPTION_CATALOG.milks, norm.milk, 'milk').priceDelta;
  }
  if (norm.brewMethod) {
    total += findOption(OPTION_CATALOG.brewMethods, norm.brewMethod, 'brew method').priceDelta;
  }
  if (norm.sweetness) {
    total += findOption(OPTION_CATALOG.sweetnessLevels, norm.sweetness, 'sweetness').priceDelta;
  }
  if (norm.iceLevel) {
    total += findOption(OPTION_CATALOG.iceLevels, norm.iceLevel, 'ice level').priceDelta;
  }
  for (const extraKey of norm.extras) {
    total += findOption(OPTION_CATALOG.extras, extraKey, 'extra').priceDelta;
  }
  void customizationType;
  return roundMoney(total);
}

export function computeOptionsHash(selectedOptions = {}) {
  const norm = normalizeSelectedOptions(selectedOptions);
  return JSON.stringify([
    norm.size || '',
    norm.milk || '',
    norm.brewMethod || '',
    norm.sweetness || '',
    norm.iceLevel || '',
    norm.extras,
  ]);
}

export function summarizeOptions(selectedOptions = {}) {
  const norm = normalizeSelectedOptions(selectedOptions);
  const parts = [];
  if (norm.size) {
    const opt = OPTION_CATALOG.sizes.find((o) => o.key === norm.size);
    if (opt) parts.push(opt.label);
  }
  if (norm.brewMethod) {
    const opt = OPTION_CATALOG.brewMethods.find((o) => o.key === norm.brewMethod);
    if (opt) parts.push(opt.label);
  }
  if (norm.milk) {
    const opt = OPTION_CATALOG.milks.find((o) => o.key === norm.milk);
    if (opt) parts.push(opt.label);
  }
  if (norm.iceLevel) {
    const opt = OPTION_CATALOG.iceLevels.find((o) => o.key === norm.iceLevel);
    if (opt) parts.push(opt.label);
  }
  if (norm.sweetness) {
    const opt = OPTION_CATALOG.sweetnessLevels.find((o) => o.key === norm.sweetness);
    if (opt) parts.push(`${opt.label} sweetness`);
  }
  for (const extraKey of norm.extras) {
    const opt = OPTION_CATALOG.extras.find((o) => o.key === extraKey);
    if (opt) parts.push(opt.label);
  }
  return parts.join(' · ');
}

export function calculateOrderTotals({ subtotal = 0, discountAmount = 0, orderType = 'PICKUP' }) {
  const safeSubtotal = Math.max(0, roundMoney(subtotal));
  const clampedDiscount = Math.min(safeSubtotal, Math.max(0, roundMoney(discountAmount)));
  const taxable = Math.max(0, roundMoney(safeSubtotal - clampedDiscount));
  const taxAmount = roundMoney(taxable * GST_RATE);
  const deliveryFee =
    orderType === 'DELIVERY' && taxable > 0 && taxable < FREE_DELIVERY_THRESHOLD
      ? DELIVERY_FEE
      : 0;
  const totalAmount = roundMoney(taxable + taxAmount + deliveryFee);
  return {
    subtotal: safeSubtotal,
    discountAmount: clampedDiscount,
    taxAmount,
    deliveryFee,
    totalAmount,
  };
}
