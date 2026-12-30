import { createSeedDatabase } from '../data/seedData';
import { FLOOR_TABLES } from '../data/cafeTables';
import {
  OPTION_CATALOG,
  TIME_SLOTS,
  MAX_CAPACITY_PER_SLOT,
  ORDER_NEXT_STATUSES,
  FREE_DELIVERY_THRESHOLD,
} from '../data/options';
import {
  calculateUnitPrice,
  computeOptionsHash,
  summarizeOptions,
  calculateOrderTotals,
  normalizeSelectedOptions,
  roundMoney,
} from '../utils/pricing';
import { slugify } from '../utils/format';
import { ApiError } from './httpClient';

const DB_KEY = 'kova_mock_db_v1';

const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

export function createMockServer({ delayMs = 140 } = {}) {
  const loadDb = () => {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.menuItems) && parsed.menuItems.length > 0) {
          for (const item of parsed.menuItems) {
            if (item.slug === 'yuzu-honey-cold-brew' && item.imageUrl === '/images/citrus-cold-brew.webp') {
              item.imageUrl = '/images/yuzu-honey-cold-brew.webp';
            }
            if (item.slug === 'smashed-avocado-poached-egg-toast' && item.imageUrl === '/images/akuri-sourdough.webp') {
              item.imageUrl = '/images/avocado-poached-toast.webp';
            }
          }
          return parsed;
        }
      }
    } catch {
      /* reset */
    }
    const seeded = createSeedDatabase();
    saveDb(seeded);
    return seeded;
  };

  const saveDb = (db) => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      /* ignore quota */
    }
  };

  const sanitizeUser = (u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    enabled: u.enabled !== false,
    createdAt: u.createdAt,
  });

  const makeToken = (u) => `mock:${u.id}:${u.role}`;

  const requireUser = (db, token, requireAdmin = false) => {
    if (!token || !String(token).startsWith('mock:')) {
      throw new ApiError(401, 'Please sign in to continue.');
    }
    const id = Number(String(token).split(':')[1]);
    const user = db.users.find((u) => u.id === id);
    if (!user || user.enabled === false) {
      throw new ApiError(401, 'Your session is invalid or your account is disabled.');
    }
    if (requireAdmin && user.role !== 'ADMIN') {
      throw new ApiError(403, 'Admin privileges are required.');
    }
    return user;
  };

  const enrichMenuItem = (db, item) => {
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

  const buildCartResponse = (db, userId) => {
    const rawItems = db.carts[userId] || [];
    const items = rawItems.map((line) => {
      const m = db.menuItems.find((x) => x.id === line.menuItemId);
      if (!m) return null;
      const cat = db.categories.find((c) => c.id === m.categoryId);
      return {
        id: line.id,
        menuItemId: m.id,
        slug: m.slug,
        name: m.name,
        imageUrl: m.imageUrl,
        categoryName: cat?.name || '',
        basePrice: m.price,
        unitPrice: line.unitPrice,
        quantity: line.quantity,
        lineTotal: roundMoney(line.unitPrice * line.quantity),
        selectedOptions: line.selectedOptions,
        optionsSummary: summarizeOptions(line.selectedOptions),
        notes: line.notes || '',
        available: m.available,
        stockQuantity: m.stockQuantity,
      };
    }).filter(Boolean);

    const subtotal = roundMoney(items.reduce((s, x) => s + x.lineTotal, 0));
    const totals = calculateOrderTotals({ subtotal, discountAmount: 0, orderType: 'DELIVERY' });
    return {
      items,
      itemCount: items.reduce((s, x) => s + x.quantity, 0),
      subtotal,
      estimatedTax: totals.taxAmount,
      freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
      deliveryFeePreview: totals.deliveryFee,
    };
  };

  const evaluatePromo = (db, userId, codeRaw, subtotal, orderType = 'PICKUP') => {
    const code = String(codeRaw || '').trim().toUpperCase();
    if (!code) {
      const totals = calculateOrderTotals({ subtotal, discountAmount: 0, orderType });
      return { valid: false, code: '', description: '', message: 'Enter a promo code.', ...totals };
    }
    const promo = db.promos.find((p) => p.code.toUpperCase() === code);
    const invalid = (message) => {
      const totals = calculateOrderTotals({ subtotal, discountAmount: 0, orderType });
      return { valid: false, code, description: promo?.description || '', message, ...totals };
    };
    if (!promo || !promo.active) return invalid('Promo code is invalid or inactive.');
    if (promo.expiresAt && promo.expiresAt < new Date().toISOString().slice(0, 10)) {
      return invalid('This promo code has expired.');
    }
    if (promo.usageLimit && promo.timesUsed >= promo.usageLimit) {
      return invalid('This promo code has reached its usage limit.');
    }
    if (promo.firstOrderOnly) {
      const hasPrior = db.orders.some((o) => o.userId === userId && o.status !== 'CANCELLED');
      if (hasPrior) {
        return invalid('FIRSTBREW is only valid on your first order.');
      }
    }
    if (subtotal < promo.minOrderAmount) {
      return invalid(`Add ₹${roundMoney(promo.minOrderAmount - subtotal)} more to use ${promo.code}.`);
    }

    let discount =
      promo.discountType === 'PERCENTAGE'
        ? (subtotal * promo.discountValue) / 100
        : promo.discountValue;
    if (promo.maxDiscountAmount != null) {
      discount = Math.min(discount, promo.maxDiscountAmount);
    }
    discount = roundMoney(discount);
    const totals = calculateOrderTotals({ subtotal, discountAmount: discount, orderType });
    return {
      valid: true,
      code: promo.code,
      description: promo.description,
      message: `${promo.code} applied — you save ₹${totals.discountAmount}!`,
      ...totals,
    };
  };

  const enrichReview = (db, r) => ({
    ...r,
    verifiedPurchase: db.orders.some(
      (o) =>
        o.userId === r.userId &&
        o.status === 'COMPLETED' &&
        o.items.some((i) => i.menuItemId === r.menuItemId)
    ),
  });

  const addItemInternal = (db, userId, payload) => {
    const m = db.menuItems.find((x) => x.id === Number(payload.menuItemId));
    if (!m) throw new ApiError(404, 'Menu item not found.');
    if (!m.available || m.stockQuantity <= 0) {
      throw new ApiError(409, `${m.name} is currently sold out.`);
    }
    const qty = Number(payload.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      throw new ApiError(400, 'Quantity must be between 1 and 20.');
    }
    const cleanNotes = String(payload.notes || '').trim();
    if (cleanNotes.length > 200) {
      throw new ApiError(400, 'Notes cannot exceed 200 characters.');
    }
    const normOpts = normalizeSelectedOptions(payload.selectedOptions);
    const unitPrice = calculateUnitPrice(m.price, m.customizationType, normOpts);
    const optionsHash = computeOptionsHash(normOpts);

    if (!db.carts[userId]) db.carts[userId] = [];
    const existing = db.carts[userId].find(
      (l) => l.menuItemId === m.id && l.optionsHash === optionsHash
    );
    const totalForItem = db.carts[userId]
      .filter((l) => l.menuItemId === m.id)
      .reduce((s, l) => s + l.quantity, 0);

    if (existing && existing.quantity + qty > 20) {
      throw new ApiError(400, 'Maximum 20 units per customized line.');
    }
    if (totalForItem + qty > m.stockQuantity) {
      throw new ApiError(409, `Only ${m.stockQuantity} left for ${m.name}.`);
    }

    if (existing) {
      existing.quantity += qty;
      existing.unitPrice = unitPrice;
      if (cleanNotes) existing.notes = cleanNotes;
    } else {
      db.carts[userId].push({
        id: db.counters.cartItem++,
        menuItemId: m.id,
        quantity: qty,
        selectedOptions: normOpts,
        optionsHash,
        unitPrice,
        notes: cleanNotes,
      });
    }
  };

  return {
    auth: {
      async register(payload) {
        await sleep(delayMs);
        const db = loadDb();
        const email = String(payload.email || '').trim().toLowerCase();
        if (!payload.name?.trim() || !email || !payload.password) {
          throw new ApiError(400, 'Please fill in name, email, and password.');
        }
        if (payload.password.length < 6) {
          throw new ApiError(400, 'Password must be at least 6 characters.');
        }
        if (db.users.some((u) => u.email.toLowerCase() === email)) {
          throw new ApiError(409, 'An account with this email already exists.');
        }
        const user = {
          id: db.counters.user++,
          name: payload.name.trim(),
          email,
          phone: payload.phone?.trim() || '',
          password: payload.password,
          role: 'USER',
          enabled: true,
          createdAt: new Date().toISOString(),
        };
        db.users.push(user);
        saveDb(db);
        return { token: makeToken(user), expiresIn: 86400, user: sanitizeUser(user) };
      },
      async login({ email, password }) {
        await sleep(delayMs);
        const db = loadDb();
        const normalized = String(email || '').trim().toLowerCase();
        const user = db.users.find((u) => u.email.toLowerCase() === normalized);
        if (!user || user.password !== password) {
          throw new ApiError(401, 'Invalid email or password.');
        }
        if (user.enabled === false) {
          throw new ApiError(403, 'This account has been disabled.');
        }
        return { token: makeToken(user), expiresIn: 86400, user: sanitizeUser(user) };
      },
      async me(token) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const orderCount = db.orders.filter((o) => o.userId === user.id).length;
        const upcomingReservationCount = db.reservations.filter(
          (r) => r.userId === user.id && ['PENDING', 'CONFIRMED', 'SEATED'].includes(r.status)
        ).length;
        const favoriteCount = db.favorites.filter((f) => f.userId === user.id).length;
        return {
          ...sanitizeUser(user),
          orderCount,
          upcomingReservationCount,
          favoriteCount,
        };
      },
      async updateMe(token, payload) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        if (!payload.name?.trim()) throw new ApiError(400, 'Name cannot be empty.');
        user.name = payload.name.trim();
        user.phone = payload.phone?.trim() || '';
        saveDb(db);
        return sanitizeUser(user);
      },
    },

    menu: {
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
    },

    cart: {
      async get(token) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        return buildCartResponse(db, user.id);
      },
      async addItem(token, payload) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        addItemInternal(db, user.id, payload);
        saveDb(db);
        return buildCartResponse(db, user.id);
      },
      async merge(token, guestItems = []) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const skippedMessages = [];
        if (guestItems.some((item) => item == null)) throw new ApiError(400, 'Cart items must not be null.');
        for (const gi of guestItems) {
          try {
            addItemInternal(db, user.id, gi);
          } catch (err) {
            skippedMessages.push(err.message);
          }
        }
        saveDb(db);
        return { cart: buildCartResponse(db, user.id), skippedMessages };
      },
      async updateQuantity(token, itemId, quantity) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const lines = db.carts[user.id] || [];
        const line = lines.find((l) => l.id === Number(itemId));
        if (!line) throw new ApiError(404, 'Cart item not found.');
        const qty = Number(quantity);
        if (qty <= 0) {
          db.carts[user.id] = lines.filter((l) => l.id !== line.id);
        } else {
          const m = db.menuItems.find((x) => x.id === line.menuItemId);
          if (!m || !m.available) throw new ApiError(409, 'This item is no longer available.');
          const othersQty = lines
            .filter((l) => l.menuItemId === line.menuItemId && l.id !== line.id)
            .reduce((s, l) => s + l.quantity, 0);
          if (othersQty + qty > m.stockQuantity) {
            throw new ApiError(409, `Only ${m.stockQuantity} left for ${m.name}.`);
          }
          line.quantity = qty;
        }
        saveDb(db);
        return buildCartResponse(db, user.id);
      },
      async removeItem(token, itemId) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const lines = db.carts[user.id] || [];
        const exists = lines.some((l) => l.id === Number(itemId));
        if (!exists) throw new ApiError(404, 'Cart item not found.');
        db.carts[user.id] = lines.filter((l) => l.id !== Number(itemId));
        saveDb(db);
        return buildCartResponse(db, user.id);
      },
      async clear(token) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        db.carts[user.id] = [];
        saveDb(db);
        return buildCartResponse(db, user.id);
      },
    },

    promos: {
      async validate(token, { code, orderType = 'PICKUP' }) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const cart = buildCartResponse(db, user.id);
        return evaluatePromo(db, user.id, code, cart.subtotal, orderType);
      },
    },

    orders: {
      async placeOrder(token, payload) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const cart = buildCartResponse(db, user.id);
        if (cart.items.length === 0) throw new ApiError(409, 'Your bag is empty. Check your orders before trying again.');

        if (payload.orderType === 'DINE_IN' && !payload.tableNumber?.trim()) {
          throw new ApiError(400, 'Please enter your table number for Dine-In.');
        }
        if (payload.orderType === 'DELIVERY' && !payload.deliveryAddress?.trim()) {
          throw new ApiError(400, 'Please enter a delivery address.');
        }

        // Atomic stock validation
        for (const ci of cart.items) {
          const m = db.menuItems.find((x) => x.id === ci.menuItemId);
          if (!m || !m.available || m.stockQuantity < ci.quantity) {
            throw new ApiError(409, `${ci.name} does not have enough stock left.`);
          }
        }

        let promoResult = calculateOrderTotals({
          subtotal: cart.subtotal,
          discountAmount: 0,
          orderType: payload.orderType,
        });
        let appliedPromo = null;
        if (payload.promoCode?.trim()) {
          const check = evaluatePromo(db, user.id, payload.promoCode, cart.subtotal, payload.orderType);
          if (!check.valid) throw new ApiError(400, check.message);
          promoResult = check;
          appliedPromo = db.promos.find((p) => p.code === check.code);
          if (appliedPromo) appliedPromo.timesUsed += 1;
        }

        const orderItems = cart.items.map((ci) => {
          const m = db.menuItems.find((x) => x.id === ci.menuItemId);
          m.stockQuantity -= ci.quantity;
          return {
            id: db.counters.orderItem++,
            menuItemId: m.id,
            itemNameSnapshot: m.name,
            itemImageSnapshot: m.imageUrl,
            selectedOptionsSummary: ci.optionsSummary,
            unitPrice: ci.unitPrice,
            quantity: ci.quantity,
            lineTotal: ci.lineTotal,
          };
        });

        const now = new Date().toISOString();
        const seq = 1000 + db.counters.order;
        const order = {
          id: db.counters.order++,
          orderNumber: `KV-${new Date().getFullYear()}-${seq}`,
          userId: user.id,
          customerName: user.name,
          customerEmail: user.email,
          orderType: payload.orderType,
          tableNumber: payload.tableNumber?.trim() || null,
          pickupTime: payload.pickupTime?.trim() || null,
          deliveryAddress: payload.deliveryAddress?.trim() || null,
          paymentMethod: payload.paymentMethod || 'UPI',
          paymentStatus: payload.paymentMethod === 'PAY_AT_COUNTER' ? 'PAY_AT_COUNTER' : 'SIMULATED_PAID',
          status: 'PLACED',
          promoCode: appliedPromo ? appliedPromo.code : null,
          subtotal: promoResult.subtotal,
          discountAmount: promoResult.discountAmount,
          taxAmount: promoResult.taxAmount,
          deliveryFee: promoResult.deliveryFee,
          totalAmount: promoResult.totalAmount,
          customerNotes: payload.customerNotes?.trim() || '',
          createdAt: now,
          updatedAt: now,
          items: orderItems,
        };
        db.orders.unshift(order);
        db.carts[user.id] = [];
        saveDb(db);
        return order;
      },
      async mine(token) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        return db.orders
          .filter((o) => o.userId === user.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async getByNumber(token, orderNumber) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const order = db.orders.find((o) => o.orderNumber === orderNumber);
        if (!order) throw new ApiError(404, 'Order not found.');
        if (order.userId !== user.id && user.role !== 'ADMIN') {
          throw new ApiError(403, 'You cannot view this order.');
        }
        return order;
      },
      async cancelOrder(token, orderNumber) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const order = db.orders.find((o) => o.orderNumber === orderNumber);
        if (!order) throw new ApiError(404, 'Order not found.');
        if (order.userId !== user.id && user.role !== 'ADMIN') {
          throw new ApiError(403, 'You cannot cancel this order.');
        }
        if (order.status !== 'PLACED') {
          throw new ApiError(409, 'Only newly placed orders can be cancelled.');
        }
        order.status = 'CANCELLED';
        order.updatedAt = new Date().toISOString();
        for (const oi of order.items) {
          const m = db.menuItems.find((x) => x.id === oi.menuItemId);
          if (m) m.stockQuantity += oi.quantity;
        }
        saveDb(db);
        return order;
      },
    },

    favorites: {
      async list(token) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const ids = db.favorites.filter((f) => f.userId === user.id).map((f) => f.menuItemId);
        return db.menuItems.filter((m) => ids.includes(m.id)).map((m) => enrichMenuItem(db, m));
      },
      async toggle(token, menuItemId) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const id = Number(menuItemId);
        const idx = db.favorites.findIndex((f) => f.userId === user.id && f.menuItemId === id);
        let favorited;
        if (idx >= 0) {
          db.favorites.splice(idx, 1);
          favorited = false;
        } else {
          db.favorites.push({ userId: user.id, menuItemId: id });
          favorited = true;
        }
        saveDb(db);
        return { menuItemId: id, favorited };
      },
    },

    reviews: {
      async listByItem(menuItemId) {
        await sleep(delayMs);
        const db = loadDb();
        const id = Number(menuItemId);
        return db.reviews
          .filter((r) => r.menuItemId === id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((r) => enrichReview(db, r));
      },
      async upsert(token, menuItemId, { rating, comment }) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const id = Number(menuItemId);
        const rNum = Number(rating);
        if (rNum < 1 || rNum > 5) throw new ApiError(400, 'Rating must be between 1 and 5.');
        const cleanComment = String(comment || '').trim();
        if (!cleanComment) throw new ApiError(400, 'Please share a short comment.');
        const existing = db.reviews.find((r) => r.menuItemId === id && r.userId === user.id);
        let saved;
        if (existing) {
          existing.rating = rNum;
          existing.comment = cleanComment;
          existing.createdAt = new Date().toISOString();
          saved = existing;
        } else {
          saved = {
            id: db.counters.review++,
            menuItemId: id,
            userId: user.id,
            userName: user.name,
            rating: rNum,
            comment: cleanComment,
            createdAt: new Date().toISOString(),
          };
          db.reviews.unshift(saved);
        }
        saveDb(db);
        return enrichReview(db, saved);
      },
      async remove(token, reviewId) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const idx = db.reviews.findIndex((r) => r.id === Number(reviewId));
        if (idx < 0) throw new ApiError(404, 'Review not found.');
        if (db.reviews[idx].userId !== user.id && user.role !== 'ADMIN') {
          throw new ApiError(403, 'You cannot delete this review.');
        }
        db.reviews.splice(idx, 1);
        saveDb(db);
        return null;
      },
    },

    reservations: {
      async getAvailability(date) {
        await sleep(delayMs);
        const db = loadDb();
        const slots = TIME_SLOTS.map((slot) => {
          const active = db.reservations
            .filter(
              (r) =>
                r.reservationDate === date &&
                r.timeSlot === slot &&
                ['PENDING', 'CONFIRMED', 'SEATED'].includes(r.status)
            );
          const used = active.reduce((s, r) => s + r.partySize, 0);
          const reservedTables = active.map(r => r.tableCode).filter(Boolean).sort();
          const remainingSeats = Math.max(0, MAX_CAPACITY_PER_SLOT - used);
          return { timeSlot: slot, remainingSeats, available: remainingSeats > 0, reservedTables };
        });
        return { date, maxCapacityPerSlot: MAX_CAPACITY_PER_SLOT, slots };
      },
      async mine(token) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        return db.reservations
          .filter((r) => r.userId === user.id)
          .sort((a, b) => b.reservationDate.localeCompare(a.reservationDate));
      },
      async create(token, payload) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const party = Number(payload.partySize);
        if (!payload.reservationDate || !payload.timeSlot) {
          throw new ApiError(400, 'Please pick a date and time slot.');
        }
        const today = new Date().toISOString().slice(0, 10);
        if (payload.reservationDate < today) {
          throw new ApiError(400, 'Reservation date cannot be in the past.');
        }
        if (party < 1 || party > 8) {
          throw new ApiError(400, 'Party size must be between 1 and 8 guests.');
        }
        if (payload.tableCode != null && !FLOOR_TABLES.some(t =>
          t.code === payload.tableCode && t.zone === payload.seatingZone && t.seats >= party)) {
          throw new ApiError(400, 'Choose a table that fits your group and seating zone.');
        }
        const active = db.reservations
          .filter(
            (r) =>
              r.reservationDate === payload.reservationDate &&
              r.timeSlot === payload.timeSlot &&
              ['PENDING', 'CONFIRMED', 'SEATED'].includes(r.status)
          );
        if (active.some(r => r.userId === user.id || (payload.tableCode && r.tableCode === payload.tableCode))) {
          throw new ApiError(409, 'You already have a booking at this time or the selected table is taken.');
        }
        const used = active.reduce((s, r) => s + r.partySize, 0);
        if (used + party > MAX_CAPACITY_PER_SLOT) {
          throw new ApiError(
            409,
            `Only ${Math.max(0, MAX_CAPACITY_PER_SLOT - used)} seats remaining for ${payload.timeSlot}.`
          );
        }
        const now = new Date().toISOString();
        const reservation = {
          id: db.counters.reservation++,
          reservationCode: `RSV-${4100 + db.counters.reservation}`,
          userId: user.id,
          guestName: payload.guestName?.trim() || user.name,
          guestPhone: payload.guestPhone?.trim() || user.phone || '',
          reservationDate: payload.reservationDate,
          timeSlot: payload.timeSlot,
          tableCode: payload.tableCode ?? null,
          partySize: party,
          seatingZone: payload.seatingZone || 'WINDOW_SEAFACE',
          occasion: payload.occasion?.trim() || '',
          notes: payload.notes?.trim() || '',
          status: 'PENDING',
          createdAt: now,
          updatedAt: now,
        };
        db.reservations.unshift(reservation);
        saveDb(db);
        return reservation;
      },
      async cancel(token, id) {
        await sleep(delayMs);
        const db = loadDb();
        const user = requireUser(db, token);
        const r = db.reservations.find((x) => x.id === Number(id));
        if (!r) throw new ApiError(404, 'Reservation not found.');
        if (r.userId !== user.id && user.role !== 'ADMIN') {
          throw new ApiError(403, 'You cannot cancel this reservation.');
        }
        if (!['PENDING', 'CONFIRMED'].includes(r.status)) {
          throw new ApiError(409, 'This reservation can no longer be cancelled.');
        }
        r.status = 'CANCELLED';
        r.updatedAt = new Date().toISOString();
        saveDb(db);
        return r;
      },
    },

    admin: {
      async getAnalytics(token, days = 7) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        const validOrders = db.orders.filter((o) => o.status !== 'CANCELLED');
        const totalRevenue = roundMoney(validOrders.reduce((s, o) => s + o.totalAmount, 0));
        const totalOrders = validOrders.length;
        const averageOrderValue = totalOrders > 0 ? roundMoney(totalRevenue / totalOrders) : 0;
        const pendingOrders = db.orders.filter((o) =>
          ['PLACED', 'CONFIRMED', 'PREPARING', 'READY'].includes(o.status)
        ).length;
        const activeReservations = db.reservations.filter((r) =>
          ['PENDING', 'CONFIRMED', 'SEATED'].includes(r.status)
        ).length;
        const lowStockCount = db.menuItems.filter((m) => m.stockQuantity <= 10).length;

        const dailyRevenue = [];
        for (let i = days - 1; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const iso = d.toISOString().slice(0, 10);
          const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
          const dayOrders = validOrders.filter((o) => o.createdAt.slice(0, 10) === iso);
          dailyRevenue.push({
            date: iso,
            label,
            revenue: roundMoney(dayOrders.reduce((s, o) => s + o.totalAmount, 0)),
            orders: dayOrders.length,
          });
        }

        const catMap = {};
        const itemMap = {};
        for (const o of validOrders) {
          for (const oi of o.items) {
            const m = db.menuItems.find((x) => x.id === oi.menuItemId);
            const cat = m ? db.categories.find((c) => c.id === m.categoryId) : null;
            const cName = cat?.name || 'Other';
            if (!catMap[cName]) catMap[cName] = { name: cName, revenue: 0, count: 0 };
            catMap[cName].revenue = roundMoney(catMap[cName].revenue + oi.lineTotal);
            catMap[cName].count += oi.quantity;

            const key = oi.menuItemId || oi.itemNameSnapshot;
            if (!itemMap[key]) {
              itemMap[key] = {
                menuItemId: oi.menuItemId,
                name: oi.itemNameSnapshot,
                quantitySold: 0,
                revenue: 0,
              };
            }
            itemMap[key].quantitySold += oi.quantity;
            itemMap[key].revenue = roundMoney(itemMap[key].revenue + oi.lineTotal);
          }
        }

        return {
          totalRevenue,
          totalOrders,
          averageOrderValue,
          pendingOrders,
          activeReservations,
          lowStockCount,
          dailyRevenue,
          categoryBreakdown: Object.values(catMap).sort((a, b) => b.revenue - a.revenue),
          topItems: Object.values(itemMap)
            .sort((a, b) => b.quantitySold - a.quantitySold)
            .slice(0, 5),
        };
      },
      async getOrders(token, status = '') {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        let list = [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        if (status) list = list.filter((o) => o.status === status);
        return list;
      },
      async updateOrderStatus(token, orderId, status) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        const o = db.orders.find((x) => x.id === Number(orderId));
        if (!o) throw new ApiError(404, 'Order not found.');
        const allowed = ORDER_NEXT_STATUSES[o.status] || [];
        if (!allowed.includes(status)) {
          throw new ApiError(409, `Cannot move order from ${o.status} to ${status}.`);
        }
        o.status = status;
        o.updatedAt = new Date().toISOString();
        if (status === 'CANCELLED') {
          for (const oi of o.items) {
            const m = db.menuItems.find((x) => x.id === oi.menuItemId);
            if (m) m.stockQuantity += oi.quantity;
          }
        }
        saveDb(db);
        return o;
      },
      async createMenuItem(token, payload) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        const baseSlug = slugify(payload.name);
        const uniqueSlug = db.menuItems.some((m) => m.slug === baseSlug)
          ? `${baseSlug}-${db.counters.menuItem}`
          : baseSlug;
        const item = {
          id: db.counters.menuItem++,
          categoryId: Number(payload.categoryId),
          name: payload.name.trim(),
          slug: uniqueSlug,
          description: payload.description?.trim() || '',
          tastingNotes: payload.tastingNotes?.trim() || '',
          origin: payload.origin?.trim() || '',
          price: roundMoney(Number(payload.price)),
          imageUrl: payload.imageUrl?.trim() || '',
          dietaryTags: payload.dietaryTags || [],
          iced: Boolean(payload.iced),
          caffeineFree: Boolean(payload.caffeineFree),
          bestseller: Boolean(payload.bestseller),
          available: payload.available !== false,
          stockQuantity: Number(payload.stockQuantity ?? 20),
          customizable: payload.customizable !== false,
          customizationType: payload.customizationType || 'COFFEE',
        };
        db.menuItems.push(item);
        saveDb(db);
        return enrichMenuItem(db, item);
      },
      async updateMenuItem(token, id, payload) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        const item = db.menuItems.find((m) => m.id === Number(id));
        if (!item) throw new ApiError(404, 'Menu item not found.');
        Object.assign(item, {
          categoryId: Number(payload.categoryId ?? item.categoryId),
          name: payload.name?.trim() || item.name,
          description: payload.description ?? item.description,
          tastingNotes: payload.tastingNotes ?? item.tastingNotes,
          origin: payload.origin ?? item.origin,
          price: payload.price !== undefined ? roundMoney(Number(payload.price)) : item.price,
          imageUrl: payload.imageUrl ?? item.imageUrl,
          dietaryTags: payload.dietaryTags ?? item.dietaryTags,
          iced: payload.iced !== undefined ? Boolean(payload.iced) : item.iced,
          caffeineFree:
            payload.caffeineFree !== undefined ? Boolean(payload.caffeineFree) : item.caffeineFree,
          bestseller:
            payload.bestseller !== undefined ? Boolean(payload.bestseller) : item.bestseller,
          available: payload.available !== undefined ? Boolean(payload.available) : item.available,
          stockQuantity:
            payload.stockQuantity !== undefined ? Number(payload.stockQuantity) : item.stockQuantity,
          customizable:
            payload.customizable !== undefined ? Boolean(payload.customizable) : item.customizable,
          customizationType: payload.customizationType || item.customizationType,
        });
        saveDb(db);
        return enrichMenuItem(db, item);
      },
      async updateAvailability(token, id, { available, stockQuantity }) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        const item = db.menuItems.find((m) => m.id === Number(id));
        if (!item) throw new ApiError(404, 'Menu item not found.');
        if (available !== undefined) item.available = Boolean(available);
        if (stockQuantity !== undefined) item.stockQuantity = Math.max(0, Number(stockQuantity));
        saveDb(db);
        return enrichMenuItem(db, item);
      },
      async deleteMenuItem(token, id) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        const targetId = Number(id);
        const idx = db.menuItems.findIndex((m) => m.id === targetId);
        if (idx < 0) throw new ApiError(404, 'Menu item not found.');
        db.menuItems.splice(idx, 1);
        db.favorites = db.favorites.filter((f) => f.menuItemId !== targetId);
        db.reviews = db.reviews.filter((r) => r.menuItemId !== targetId);
        Object.keys(db.carts).forEach((uid) => {
          db.carts[uid] = (db.carts[uid] || []).filter((l) => l.menuItemId !== targetId);
        });
        saveDb(db);
        return null;
      },
      async getReservations(token, status = '') {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        let list = [...db.reservations].sort((a, b) =>
          b.reservationDate.localeCompare(a.reservationDate)
        );
        if (status) list = list.filter((r) => r.status === status);
        return list;
      },
      async updateReservationStatus(token, id, status) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        const r = db.reservations.find((x) => x.id === Number(id));
        if (!r) throw new ApiError(404, 'Reservation not found.');
        r.status = status;
        r.updatedAt = new Date().toISOString();
        saveDb(db);
        return r;
      },
      async getPromos(token) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        return [...db.promos];
      },
      async createPromo(token, payload) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        const code = String(payload.code || '').trim().toUpperCase();
        if (!code) throw new ApiError(400, 'Promo code is required.');
        if (db.promos.some((p) => p.code === code)) {
          throw new ApiError(409, 'A promo code with that name already exists.');
        }
        const promo = {
          id: db.counters.promo++,
          code,
          description: payload.description?.trim() || '',
          discountType: payload.discountType || 'PERCENTAGE',
          discountValue: Number(payload.discountValue || 0),
          minOrderAmount: Number(payload.minOrderAmount || 0),
          maxDiscountAmount:
            payload.maxDiscountAmount !== '' && payload.maxDiscountAmount != null
              ? Number(payload.maxDiscountAmount)
              : null,
          firstOrderOnly: Boolean(payload.firstOrderOnly),
          active: true,
          expiresAt: payload.expiresAt || null,
          usageLimit: Number(payload.usageLimit || 200),
          timesUsed: 0,
        };
        db.promos.push(promo);
        saveDb(db);
        return promo;
      },
      async togglePromo(token, id) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        const p = db.promos.find((x) => x.id === Number(id));
        if (!p) throw new ApiError(404, 'Promo not found.');
        p.active = !p.active;
        saveDb(db);
        return p;
      },
      async getUsers(token) {
        await sleep(delayMs);
        const db = loadDb();
        requireUser(db, token, true);
        return db.users.map(sanitizeUser);
      },
      async toggleUserEnabled(token, id, enabled) {
        await sleep(delayMs);
        const db = loadDb();
        const admin = requireUser(db, token, true);
        const target = db.users.find((u) => u.id === Number(id));
        if (!target) throw new ApiError(404, 'User not found.');
        if (target.id === admin.id) {
          throw new ApiError(409, 'You cannot disable your own admin account.');
        }
        target.enabled = Boolean(enabled);
        saveDb(db);
        return sanitizeUser(target);
      },
      async deleteUser(token, id) {
        await sleep(delayMs);
        const db = loadDb();
        const admin = requireUser(db, token, true);
        const targetId = Number(id);
        if (targetId === admin.id) {
          throw new ApiError(409, 'You cannot delete your own admin account.');
        }
        const idx = db.users.findIndex((u) => u.id === targetId);
        if (idx < 0) throw new ApiError(404, 'User not found.');
        const hasOrders = db.orders.some((o) => o.userId === targetId);
        const hasRes = db.reservations.some((r) => r.userId === targetId);
        if (hasOrders || hasRes) {
          throw new ApiError(
            409,
            'This customer has order or reservation history. Disable the account instead.'
          );
        }
        db.users.splice(idx, 1);
        delete db.carts[targetId];
        db.favorites = db.favorites.filter((f) => f.userId !== targetId);
        db.reviews = db.reviews.filter((r) => r.userId !== targetId);
        saveDb(db);
        return null;
      },
    },
  };
}
