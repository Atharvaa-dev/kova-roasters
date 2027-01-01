import { createMockServer } from './mockServer';
import { instantMenu, isReady } from './startup';
import { createLocalMenu } from './localMenu';
import { createMenuSeed } from '../data/seedData';
import { httpRequest, httpDownloadText, getStoredToken, API_BASE_URL } from './httpClient';

const API_MODE = import.meta.env.VITE_API_MODE || 'http';
export const SHOW_DEMO_CREDS =
  API_MODE === 'mock' || import.meta.env.VITE_SHOW_DEMO_CREDS === 'true';

const mock = API_MODE === 'mock' ? createMockServer() : null;

const qs = (params = {}) => {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.append(k, String(v));
  });
  const str = sp.toString();
  return str ? `?${str}` : '';
};

export const authApi =
  API_MODE === 'mock'
    ? {
        register: (p) => mock.auth.register(p),
        login: (p) => mock.auth.login(p),
        me: () => mock.auth.me(getStoredToken()),
        updateMe: (p) => mock.auth.updateMe(getStoredToken(), p),
        forgotPassword: async () => ({
          ok: true,
          channel: 'EMAIL_NOT_CONFIGURED',
          message: 'Mock mode active — SMTP is not configured.',
        }),
        resetPassword: async () => ({ ok: true, message: 'Password reset simulated in mock mode.' }),
        changePassword: async () => ({ ok: true, message: 'Password updated in mock mode.' }),
        logoutCookie: async () => null,
      }
    : {
        register: (p) => httpRequest('/auth/register', { method: 'POST', body: p }),
        login: (p) => httpRequest('/auth/login', { method: 'POST', body: p }),
        me: () => httpRequest('/auth/me'),
        updateMe: (p) => httpRequest('/auth/me', { method: 'PUT', body: p }),
        forgotPassword: (email) =>
          httpRequest('/auth/forgot-password', { method: 'POST', body: { email } }),
        resetPassword: (p) => httpRequest('/auth/reset-password', { method: 'POST', body: p }),
        changePassword: (p) => httpRequest('/account/change-password', { method: 'POST', body: p }),
        logoutCookie: () => httpRequest('/auth/logout', { method: 'POST' }).catch(() => null),
      };

const liveMenu =
  API_MODE === 'mock'
    ? {
        getCategories: () => mock.menu.getCategories(),
        getMenu: (params) => mock.menu.getMenu(params),
        getFeatured: () => mock.menu.getFeatured(),
        getBySlug: (slug) => mock.menu.getBySlug(slug),
        quote: (menuItemId, payload) => mock.menu.quote(menuItemId, payload),
      }
    : {
        getCategories: () => httpRequest('/categories'),
        getMenu: (params) => httpRequest(`/menu${qs(params)}`),
        getFeatured: () => httpRequest('/menu/featured'),
        getBySlug: (slug) => httpRequest(`/menu/${encodeURIComponent(slug)}`),
        quote: (menuItemId, payload, signal) =>
          httpRequest(`/menu/${menuItemId}/quote`, { method: 'POST', body: payload, signal }),
      };

function withInstantMenu(live) {
  const catalog = { ...createMenuSeed(), reviews: [] };
  const local = createLocalMenu(() => catalog);
  return Object.fromEntries(Object.keys(live).map((key) => [
    key, async (...args) => {
      if (isReady()) return live[key](...args);
      const result = await local[key](...args);
      if (key === 'getBySlug') return { ...result, sample: true };
      return key === 'quote' ? { ...result, estimated: true } : result;
    },
  ]));
}

export const menuApi = instantMenu ? withInstantMenu(liveMenu) : liveMenu;

export const cartApi =
  API_MODE === 'mock'
    ? {
        get: () => mock.cart.get(getStoredToken()),
        addItem: (p) => mock.cart.addItem(getStoredToken(), p),
        merge: (items) => mock.cart.merge(getStoredToken(), items),
        updateQuantity: (id, quantity) =>
          mock.cart.updateQuantity(getStoredToken(), id, quantity),
        removeItem: (id) => mock.cart.removeItem(getStoredToken(), id),
        clear: () => mock.cart.clear(getStoredToken()),
      }
    : {
        get: () => httpRequest('/cart'),
        addItem: (p) => httpRequest('/cart/items', { method: 'POST', body: p }),
        merge: (items) => httpRequest('/cart/merge', { method: 'POST', body: { items } }),
        updateQuantity: (id, quantity) =>
          httpRequest(`/cart/items/${id}`, { method: 'PATCH', body: { quantity } }),
        removeItem: (id) => httpRequest(`/cart/items/${id}`, { method: 'DELETE' }),
        clear: () => httpRequest('/cart', { method: 'DELETE' }),
      };

export const promoApi =
  API_MODE === 'mock'
    ? { validate: (p) => mock.promos.validate(getStoredToken(), p) }
    : { validate: (p) => httpRequest('/promos/validate', { method: 'POST', body: p }) };

export const orderApi =
  API_MODE === 'mock'
    ? {
        placeOrder: (p) => mock.orders.placeOrder(getStoredToken(), p),
        mine: () => mock.orders.mine(getStoredToken()),
        getByNumber: (num) => mock.orders.getByNumber(getStoredToken(), num),
        cancelOrder: (num) => mock.orders.cancelOrder(getStoredToken(), num),
      }
    : {
        placeOrder: (p) => httpRequest('/orders', { method: 'POST', body: p }),
        mine: () => httpRequest('/orders/mine'),
        getByNumber: (num) => httpRequest(`/orders/${encodeURIComponent(num)}`),
        cancelOrder: (num) =>
          httpRequest(`/orders/${encodeURIComponent(num)}/cancel`, { method: 'POST' }),
      };

export const favoriteApi =
  API_MODE === 'mock'
    ? {
        list: () => mock.favorites.list(getStoredToken()),
        toggle: (menuItemId) => mock.favorites.toggle(getStoredToken(), menuItemId),
      }
    : {
        list: () => httpRequest('/favorites'),
        toggle: (menuItemId) =>
          httpRequest(`/favorites/${menuItemId}/toggle`, { method: 'POST' }),
      };

export const reviewApi =
  API_MODE === 'mock'
    ? {
        listByItem: (menuItemId) => mock.reviews.listByItem(menuItemId),
        upsert: (menuItemId, p) => mock.reviews.upsert(getStoredToken(), menuItemId, p),
        remove: (reviewId) => mock.reviews.remove(getStoredToken(), reviewId),
      }
    : {
        listByItem: (menuItemId) => httpRequest(`/menu/${menuItemId}/reviews`),
        upsert: (menuItemId, p) =>
          httpRequest(`/menu/${menuItemId}/reviews`, { method: 'POST', body: p }),
        remove: (reviewId) => httpRequest(`/reviews/${reviewId}`, { method: 'DELETE' }),
      };

export const reservationApi =
  API_MODE === 'mock'
    ? {
        getAvailability: (date) => mock.reservations.getAvailability(date),
        mine: () => mock.reservations.mine(getStoredToken()),
        create: (p) => mock.reservations.create(getStoredToken(), p),
        cancel: (id) => mock.reservations.cancel(getStoredToken(), id),
      }
    : {
        getAvailability: (date) => httpRequest(`/reservations/availability${qs({ date })}`),
        mine: () => httpRequest('/reservations/mine'),
        create: (p) => httpRequest('/reservations', { method: 'POST', body: p }),
        cancel: (id) => httpRequest(`/reservations/${id}/cancel`, { method: 'POST' }),
      };

export const loyaltyApi =
  API_MODE === 'mock'
    ? {
        me: async () => ({
          balance: 480,
          lifetimeEarned: 600,
          tier: 'Silver Roast',
          nextTier: 'Gold Espresso',
          pointsToNextTier: 200,
          rewards: [],
          transactions: [],
        }),
        redeem: async () => ({
          newBalance: 360,
          rewardTitle: 'Demo Reward',
          voucherCode: 'KOVA-DEMO-001',
          message: 'Mock mode active.',
        }),
      }
    : {
        me: () => httpRequest('/loyalty/me'),
        redeem: (rewardId) => httpRequest(`/loyalty/redeem/${rewardId}`, { method: 'POST' }),
      };

export const accountApi =
  API_MODE === 'mock'
    ? {
        listAddresses: async () => [],
        createAddress: async (p) => ({ id: Date.now(), ...p }),
        deleteAddress: async () => null,
        notifications: async () => ({ unreadCount: 0, items: [] }),
        markAllRead: async () => null,
      }
    : {
        listAddresses: () => httpRequest('/account/addresses'),
        createAddress: (p) => httpRequest('/account/addresses', { method: 'POST', body: p }),
        deleteAddress: (id) => httpRequest(`/account/addresses/${id}`, { method: 'DELETE' }),
        notifications: () => httpRequest('/notifications'),
        markAllRead: () => httpRequest('/notifications/read-all', { method: 'POST' }),
      };

export const paymentApi =
  API_MODE === 'mock'
    ? {
        status: async () => ({
          configured: false,
          mode: 'DEMO',
          provider: 'RAZORPAY',
          keyId: '',
          note: 'Frontend mock mode active.',
        }),
      }
    : {
        status: () => httpRequest('/payments/status'),
      };

export const publicApi = {
  tables: () =>
    API_MODE === 'mock'
      ? Promise.resolve([])
      : httpRequest('/tables'),
  subscribeNewsletter: (email) =>
    API_MODE === 'mock'
      ? Promise.resolve({ ok: true, message: 'Subscribed in demo mode.' })
      : httpRequest('/newsletter', { method: 'POST', body: { email } }),
};

export const kitchenApi =
  API_MODE === 'mock'
    ? {
        getQueue: async () => [],
        updateStatus: async () => null,
      }
    : {
        getQueue: () => httpRequest('/kitchen/orders'),
        updateStatus: (id, status) =>
          httpRequest(`/kitchen/orders/${id}/status`, { method: 'PATCH', body: { status } }),
      };

export const adminApi =
  API_MODE === 'mock'
    ? {
        getAnalytics: (days = 7) => mock.admin.getAnalytics(getStoredToken(), days),
        getOrders: (status = '') => mock.admin.getOrders(getStoredToken(), status),
        updateOrderStatus: (id, status) =>
          mock.admin.updateOrderStatus(getStoredToken(), id, status),
        createMenuItem: (p) => mock.admin.createMenuItem(getStoredToken(), p),
        updateMenuItem: (id, p) => mock.admin.updateMenuItem(getStoredToken(), id, p),
        updateAvailability: (id, p) => mock.admin.updateAvailability(getStoredToken(), id, p),
        deleteMenuItem: (id) => mock.admin.deleteMenuItem(getStoredToken(), id),
        getReservations: (status = '') => mock.admin.getReservations(getStoredToken(), status),
        updateReservationStatus: (id, status) =>
          mock.admin.updateReservationStatus(getStoredToken(), id, status),
        getPromos: () => mock.admin.getPromos(getStoredToken()),
        createPromo: (p) => mock.admin.createPromo(getStoredToken(), p),
        togglePromo: (id) => mock.admin.togglePromo(getStoredToken(), id),
        getUsers: () => mock.admin.getUsers(getStoredToken()),
        toggleUserEnabled: (id, enabled) =>
          mock.admin.toggleUserEnabled(getStoredToken(), id, enabled),
        updateUserRole: async () => null,
        deleteUser: (id) => mock.admin.deleteUser(getStoredToken(), id),
        getCategories: () => mock.menu.getCategories(),
        createCategory: async () => null,
        getInventory: async () => [],
        createInventory: async () => null,
        adjustInventory: async () => null,
        getReviews: async () => [],
        deleteReview: async () => null,
        getRewards: async () => [],
        createReward: async () => null,
        toggleReward: async () => null,
        getAuditLogs: async () => [],
        getSettingsStatus: async () => ({}),
        downloadSalesCsv: async () => '',
      }
    : {
        getAnalytics: (days = 7) => httpRequest(`/admin/analytics${qs({ days })}`),
        getOrders: (status = '') => httpRequest(`/admin/orders${qs({ status })}`),
        updateOrderStatus: (id, status) =>
          httpRequest(`/admin/orders/${id}/status`, { method: 'PATCH', body: { status } }),
        createMenuItem: (p) => httpRequest('/admin/menu', { method: 'POST', body: p }),
        updateMenuItem: (id, p) => httpRequest(`/admin/menu/${id}`, { method: 'PUT', body: p }),
        updateAvailability: (id, p) =>
          httpRequest(`/admin/menu/${id}/availability`, { method: 'PATCH', body: p }),
        deleteMenuItem: (id) => httpRequest(`/admin/menu/${id}`, { method: 'DELETE' }),
        getReservations: (status = '') =>
          httpRequest(`/admin/reservations${qs({ status })}`),
        updateReservationStatus: (id, status) =>
          httpRequest(`/admin/reservations/${id}/status`, {
            method: 'PATCH',
            body: { status },
          }),
        getPromos: () => httpRequest('/admin/promos'),
        createPromo: (p) => httpRequest('/admin/promos', { method: 'POST', body: p }),
        togglePromo: (id) =>
          httpRequest(`/admin/promos/${id}/toggle`, { method: 'PATCH' }),
        getUsers: () => httpRequest('/admin/users'),
        toggleUserEnabled: (id, enabled) =>
          httpRequest(`/admin/users/${id}/enabled`, { method: 'PATCH', body: { enabled } }),
        updateUserRole: (id, role) =>
          httpRequest(`/admin/users/${id}/role`, { method: 'PATCH', body: { role } }),
        deleteUser: (id) => httpRequest(`/admin/users/${id}`, { method: 'DELETE' }),
        getCategories: () => httpRequest('/admin/categories'),
        createCategory: (p) => httpRequest('/admin/categories', { method: 'POST', body: p }),
        getInventory: () => httpRequest('/admin/inventory'),
        createInventory: (p) => httpRequest('/admin/inventory', { method: 'POST', body: p }),
        adjustInventory: (id, p) =>
          httpRequest(`/admin/inventory/${id}`, { method: 'PATCH', body: p }),
        getReviews: () => httpRequest('/admin/reviews'),
        deleteReview: (id) => httpRequest(`/admin/reviews/${id}`, { method: 'DELETE' }),
        getRewards: () => httpRequest('/admin/rewards'),
        createReward: (p) => httpRequest('/admin/rewards', { method: 'POST', body: p }),
        toggleReward: (id) =>
          httpRequest(`/admin/rewards/${id}/toggle`, { method: 'PATCH' }),
        getAuditLogs: () => httpRequest('/admin/audit-logs'),
        getSettingsStatus: () => httpRequest('/admin/settings/status'),
        downloadSalesCsv: () => httpDownloadText('/admin/reports/sales.csv'),
      };

/**
 * Subscribe to authenticated SSE streams via fetch() so JWT never appears in query params.
 * Returns a cleanup function. Falls back gracefully to polling when streaming is unavailable.
 */
export function subscribeAuthorizedSse(path, onEvent, onFallbackError) {
  if (API_MODE === 'mock' || typeof fetch === 'undefined') return () => {};
  const controller = new AbortController();
  let stopped = false;

  (async () => {
    try {
      const token = getStoredToken();
      const res = await fetch(`${API_BASE_URL}${path}`, {
        headers: {
          Accept: 'text/event-stream',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        onFallbackError?.();
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';
        for (const chunk of parts) {
          const dataLine = chunk
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (dataLine) {
            try {
              onEvent(JSON.parse(dataLine.slice(5).trim()));
            } catch {
              /* ignore non-json heartbeat */
            }
          }
        }
      }
    } catch {
      if (!stopped) onFallbackError?.();
    }
  })();

  return () => {
    stopped = true;
    controller.abort();
  };
}
