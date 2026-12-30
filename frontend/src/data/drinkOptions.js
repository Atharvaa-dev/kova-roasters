// Base recipes never preselect a paid upgrade.
const BLACK_COFFEES = new Set(['double-espresso', 'classic-americano']);
const MILK_FREE_BREWS = new Set([
  'citrus-cold-brew',
  'elderflower-tonic-cold-brew',
  'cucumber-mint-cold-brew',
  'yuzu-honey-cold-brew',
]);

export function offersMilk(item) {
  return item?.customizationType === 'COFFEE' && !BLACK_COFFEES.has(item.slug);
}

export function defaultOptionsFor(item) {
  if (!item || item.customizable === false) return { extras: [] };
  if (item.customizationType === 'COFFEE') {
    const noMilk = !offersMilk(item) || MILK_FREE_BREWS.has(item.slug) || item.dietaryTags?.includes('VEGAN');
    return {
      size: 'REGULAR',
      milk: noMilk ? null : 'WHOLE',
      sweetness: item.slug === 'citrus-cold-brew' ? 'LIGHT' : 'REGULAR',
      iceLevel: item.iced ? 'REGULAR_ICE' : null,
      extras: [],
    };
  }
  if (item.customizationType === 'POUR_OVER') {
    return { brewMethod: 'ORIGAMI', sweetness: 'NO_SUGAR', extras: [] };
  }
  return { extras: [] };
}
