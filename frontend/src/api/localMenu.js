import { OPTION_CATALOG } from '../data/options';
import { calculateUnitPrice, normalizeSelectedOptions, roundMoney, summarizeOptions } from '../utils/pricing';
import { ApiError } from './httpClient';

export const enrichMenuItem = (db, item) => {
  const category = db.categories.find((c) => c.id === item.categoryId);
  const reviews = db.reviews.filter((r) => r.menuItemId === item.id);
  const avg =
    reviews.length > 0
      ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 100) / 100
      : 0;
  return {
    ...item,
    categorySlug: category?.slug || '',
    categoryName: category?.name || '',
    averageRating: avg,
    reviewCount: reviews.length,
  };
};

// Only catalog reads and local price calculations are available here.
export function createLocalMenu(loadDb, delayMs = 0) {
  const sleep = (ms) => ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
  return {
    async getCategories() {
      await sleep(delayMs);
      const db = loadDb();
      return [...db.categories]
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((c) => ({
          ...c,
          itemCount: db.menuItems.filter((m) => m.categoryId === c.id).length,
        }));
    },
    async getMenu(params = {}) {
      await sleep(delayMs);
      const db = loadDb();
      let list = db.menuItems.map((m) => enrichMenuItem(db, m));
      if (params.category && params.category !== 'all') {
        list = list.filter((m) => m.categorySlug === params.category);
      }
      if (params.q?.trim()) {
        const q = params.q.trim().toLowerCase();
        list = list.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q) ||
            m.tastingNotes.toLowerCase().includes(q) ||
            m.categoryName.toLowerCase().includes(q)
        );
      }
      if (params.dietary) {
        const tag = params.dietary.toUpperCase();
        list = list.filter((m) => m.dietaryTags.includes(tag));
      }
      if (params.iced === true || params.iced === 'true') list = list.filter((m) => m.iced);
      if (params.bestseller === true || params.bestseller === 'true') {
        list = list.filter((m) => m.bestseller);
      }
      if (params.caffeineFree === true || params.caffeineFree === 'true') {
        list = list.filter((m) => m.caffeineFree);
      }
      const sort = params.sort || 'featured';
      if (sort === 'price_asc') list.sort((a, b) => a.price - b.price);
      else if (sort === 'price_desc') list.sort((a, b) => b.price - a.price);
      else if (sort === 'rating') list.sort((a, b) => b.averageRating - a.averageRating);
      else list.sort((a, b) => Number(b.bestseller) - Number(a.bestseller) || a.id - b.id);

      const page = Number(params.page || 0);
      const size = Number(params.size || 30);
      const start = page * size;
      const content = list.slice(start, start + size);
      return {
        content,
        page,
        size,
        totalElements: list.length,
        totalPages: Math.max(1, Math.ceil(list.length / size)),
      };
    },
    async getFeatured() {
      await sleep(delayMs);
      const db = loadDb();
      return db.menuItems.filter((m) => m.bestseller).map((m) => enrichMenuItem(db, m));
    },
    async getBySlug(slug) {
      await sleep(delayMs);
      const db = loadDb();
      const found = db.menuItems.find((m) => m.slug === slug);
      if (!found) throw new ApiError(404, 'Menu item not found.');
      const item = enrichMenuItem(db, found);
      const pairings = db.menuItems
        .filter((m) => m.id !== item.id && m.categoryId !== item.categoryId && m.available)
        .sort((a, b) => Number(b.bestseller) - Number(a.bestseller))
        .slice(0, 3)
        .map((m) => enrichMenuItem(db, m));
      return { ...item, pairings };
    },
    async quote(menuItemId, payload = {}) {
      await sleep(Math.min(delayMs, 40));
      const db = loadDb();
      const item = db.menuItems.find((m) => m.id === Number(menuItemId));
      if (!item) throw new ApiError(404, 'Menu item not found.');
      const qty = Number(payload.quantity ?? 1);
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
        throw new ApiError(400, 'Quantity must be between 1 and 20.');
      }
      const norm = normalizeSelectedOptions(payload.selectedOptions || {});
      const checkGroup = (list, key, group) => {
        if (!key) return;
        const opt = list.find((o) => o.key === key);
        if (!opt) throw new ApiError(400, `Unknown ${group} option key: ${key}`);
        if (item.customizationType && !opt.applicableTypes.includes(item.customizationType)) {
          throw new ApiError(400, `${opt.label} is not available for ${item.customizationType} items.`);
        }
      };
      checkGroup(OPTION_CATALOG.sizes, norm.size, 'size');
      checkGroup(OPTION_CATALOG.milks, norm.milk, 'milk');
      checkGroup(OPTION_CATALOG.brewMethods, norm.brewMethod, 'brew method');
      checkGroup(OPTION_CATALOG.sweetnessLevels, norm.sweetness, 'sweetness');
      checkGroup(OPTION_CATALOG.iceLevels, norm.iceLevel, 'ice level');
      for (const ex of norm.extras) checkGroup(OPTION_CATALOG.extras, ex, 'extra');

      const basePrice = roundMoney(item.price);
      const unitPrice = calculateUnitPrice(basePrice, item.customizationType, norm);
      const extrasDelta = roundMoney(unitPrice - basePrice);
      const lineTotal = roundMoney(unitPrice * qty);
      const appliedExtras = norm.extras
        .map((k) => OPTION_CATALOG.extras.find((o) => o.key === k)?.label)
        .filter(Boolean);
      return {
        menuItemId: item.id,
        slug: item.slug,
        name: item.name,
        basePrice,
        extrasDelta,
        unitPrice,
        quantity: qty,
        lineTotal,
        available: Boolean(item.available && item.stockQuantity >= qty),
        stockQuantity: item.stockQuantity,
        optionsSummary: summarizeOptions(norm),
        appliedExtras,
      };
    },
  };
}
