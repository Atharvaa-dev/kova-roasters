import { describe, it, expect, beforeEach } from 'vitest';
import { createMockServer } from './mockServer';

describe('mockServer canonical API parity', () => {
  let api;

  beforeEach(() => {
    localStorage.clear();
    api = createMockServer({ delayMs: 0 });
  });

  it('seeds 42 menu items across 8 categories', async () => {
    const cats = await api.menu.getCategories();
    const menu = await api.menu.getMenu({ size: 50 });
    expect(cats).toHaveLength(8);
    expect(menu.totalElements).toBe(42);
    expect(menu.content).toHaveLength(42);
  });

  it('merges duplicate customizations and splits distinct milk choices', async () => {
    const auth = await api.auth.register({
      name: 'Riya',
      email: 'riya@example.com',
      password: 'Password123',
    });
    const menu = await api.menu.getMenu({ q: 'Sea Salt Mocha' });
    const mocha = menu.content[0];

    await api.cart.addItem(auth.token, {
      menuItemId: mocha.id,
      quantity: 1,
      selectedOptions: { size: 'LARGE', milk: 'OAT', sweetness: 'REGULAR', extras: [] },
    });
    await api.cart.addItem(auth.token, {
      menuItemId: mocha.id,
      quantity: 1,
      selectedOptions: { size: 'LARGE', milk: 'OAT', sweetness: 'REGULAR', extras: [] },
    });
    const cart = await api.cart.addItem(auth.token, {
      menuItemId: mocha.id,
      quantity: 1,
      selectedOptions: { size: 'REGULAR', milk: 'WHOLE', sweetness: 'REGULAR', extras: [] },
    });

    expect(cart.items).toHaveLength(2);
    expect(cart.itemCount).toBe(3);
    const largeLine = cart.items.find((i) => i.selectedOptions.size === 'LARGE');
    expect(largeLine.quantity).toBe(2);
  });

  it('blocks adding unavailable or zero-stock items and clamps over-stock updates', async () => {
    const admin = await api.auth.login({
      email: 'admin@kovaroasters.in',
      password: 'Admin@123',
    });
    const user = await api.auth.register({
      name: 'Kabir',
      email: 'kabir@example.com',
      password: 'Password123',
    });
    const menu = await api.menu.getMenu({ size: 5 });
    const item = menu.content[0];

    await api.admin.updateAvailability(admin.token, item.id, { available: false });
    await expect(
      api.cart.addItem(user.token, { menuItemId: item.id, quantity: 1, selectedOptions: {} })
    ).rejects.toMatchObject({ status: 409 });

    await api.admin.updateAvailability(admin.token, item.id, { available: true, stockQuantity: 2 });
    expect((await api.menu.quote(item.id, { quantity: 2 })).available).toBe(true);
    expect((await api.menu.quote(item.id, { quantity: 3 })).available).toBe(false);
    await expect(api.cart.merge(user.token, [null])).rejects.toMatchObject({ status: 400 });
    const cart = await api.cart.addItem(user.token, {
      menuItemId: item.id,
      quantity: 1,
      selectedOptions: {},
    });
    await expect(
      api.cart.updateQuantity(user.token, cart.items[0].id, 5)
    ).rejects.toMatchObject({ status: 409 });
  });

  it('enforces FIRSTBREW firstOrderOnly, WORLI15 cap, and MORNING50 flat discount', async () => {
    const user = await api.auth.register({
      name: 'Aarav',
      email: 'aarav@example.com',
      password: 'Password123',
    });
    const menu = await api.menu.getMenu({ q: 'Akuri' });
    const akuri = menu.content[0];
    await api.cart.addItem(user.token, { menuItemId: akuri.id, quantity: 3, selectedOptions: {} });

    const first = await api.promos.validate(user.token, { code: 'FIRSTBREW', orderType: 'PICKUP' });
    expect(first.valid).toBe(true);
    expect(first.discountAmount).toBeGreaterThan(0);

    const worli = await api.promos.validate(user.token, { code: 'WORLI15', orderType: 'PICKUP' });
    expect(worli.valid).toBe(true);
    expect(worli.discountAmount).toBeLessThanOrEqual(150);

    const morning = await api.promos.validate(user.token, { code: 'MORNING50', orderType: 'PICKUP' });
    expect(morning.valid).toBe(true);
    expect(morning.discountAmount).toBe(50);

    await api.orders.placeOrder(user.token, {
      orderType: 'PICKUP',
      pickupTime: '10:30 AM',
      paymentMethod: 'UPI',
      promoCode: 'FIRSTBREW',
    });

    await api.cart.addItem(user.token, { menuItemId: akuri.id, quantity: 1, selectedOptions: {} });
    const secondTry = await api.promos.validate(user.token, {
      code: 'FIRSTBREW',
      orderType: 'PICKUP',
    });
    expect(secondTry.valid).toBe(false);
    expect(secondTry.message).toMatch(/first/i);
  });

  it('merges guest cart on login and reports skipped unavailable items', async () => {
    const admin = await api.auth.login({
      email: 'admin@kovaroasters.in',
      password: 'Admin@123',
    });
    const user = await api.auth.register({
      name: 'Neha',
      email: 'neha@example.com',
      password: 'Password123',
    });
    const menu = await api.menu.getMenu({ size: 2 });
    const [first, second] = menu.content;
    await api.admin.updateAvailability(admin.token, second.id, { available: false });

    const res = await api.cart.merge(user.token, [
      { menuItemId: first.id, quantity: 2, selectedOptions: {} },
      { menuItemId: second.id, quantity: 1, selectedOptions: {} },
    ]);

    expect(res.cart.items).toHaveLength(1);
    expect(res.cart.items[0].menuItemId).toBe(first.id);
    expect(res.skippedMessages.length).toBe(1);
  });

  it('decrements stock on checkout, restores on PLACED cancel, and rejects double cancel', async () => {
    const user = await api.auth.register({
      name: 'Dev',
      email: 'dev@example.com',
      password: 'Password123',
    });
    const before = (await api.menu.getMenu({ q: 'Cortado' })).content[0];
    await api.cart.addItem(user.token, { menuItemId: before.id, quantity: 2, selectedOptions: {} });

    const order = await api.orders.placeOrder(user.token, {
      orderType: 'DINE_IN',
      tableNumber: 'T4',
      paymentMethod: 'PAY_AT_COUNTER',
    });
    const afterPlace = (await api.menu.getMenu({ q: 'Cortado' })).content[0];
    expect(afterPlace.stockQuantity).toBe(before.stockQuantity - 2);
    expect(order.orderNumber).toMatch(/^KV-\d{4}-\d{4}$/);

    const cancelled = await api.orders.cancelOrder(user.token, order.orderNumber);
    expect(cancelled.status).toBe('CANCELLED');
    const afterCancel = (await api.menu.getMenu({ q: 'Cortado' })).content[0];
    expect(afterCancel.stockQuantity).toBe(before.stockQuantity);

    await expect(
      api.orders.cancelOrder(user.token, order.orderNumber)
    ).rejects.toMatchObject({ status: 409 });
  });

  it('blocks deleting self or users with historical orders', async () => {
    const admin = await api.auth.login({
      email: 'admin@kovaroasters.in',
      password: 'Admin@123',
    });
    const users = await api.admin.getUsers(admin.token);
    const maya = users.find((u) => u.email === 'maya@kovaroasters.in');

    await expect(api.admin.deleteUser(admin.token, admin.user.id)).rejects.toMatchObject({
      status: 409,
    });
    await expect(api.admin.deleteUser(admin.token, maya.id)).rejects.toMatchObject({
      status: 409,
    });
  });

  it('prevents reservation overbooking beyond 20 seats per slot', async () => {
    const user = await api.auth.register({
      name: 'Tara',
      email: 'tara@example.com',
      password: 'Password123',
    });
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    await api.reservations.create(user.token, {
      guestName: 'Tara',
      guestPhone: '9820012345',
      reservationDate: tomorrow,
      timeSlot: '11:00',
      partySize: 8,
      seatingZone: 'WINDOW_SEAFACE',
    });
    const second = await api.auth.register({ name: 'Second', email: 'second@example.com', password: 'Password123' });
    const third = await api.auth.register({ name: 'Third', email: 'third@example.com', password: 'Password123' });
    await api.reservations.create(second.token, {
      guestName: 'Tara Group 2',
      guestPhone: '9820012345',
      reservationDate: tomorrow,
      timeSlot: '11:00',
      partySize: 8,
      seatingZone: 'COFFEE_BAR',
    });
    await expect(
      api.reservations.create(third.token, {
        guestName: 'Tara Overflow',
        guestPhone: '9820012345',
        reservationDate: tomorrow,
        timeSlot: '11:00',
        partySize: 6,
        seatingZone: 'QUIET_BOOTH',
      })
    ).rejects.toMatchObject({ status: 409 });
  });

  it('rejects blank review comments and cleans carts/reviews on menu deletion', async () => {
    const admin = await api.auth.login({
      email: 'admin@kovaroasters.in',
      password: 'Admin@123',
    });
    const user = await api.auth.register({
      name: 'Clean',
      email: 'clean@example.com',
      password: 'Password123',
    });
    const menu = await api.menu.getMenu({ q: 'Cortado' });
    const cortado = menu.content[0];

    await expect(
      api.reviews.upsert(user.token, cortado.id, { rating: 5, comment: '   ' })
    ).rejects.toMatchObject({ status: 400 });

    await expect(
      api.cart.addItem(user.token, { menuItemId: cortado.id, quantity: 25, selectedOptions: {} })
    ).rejects.toMatchObject({ status: 400 });

    await api.cart.addItem(user.token, { menuItemId: cortado.id, quantity: 1, selectedOptions: {} });
    await api.reviews.upsert(user.token, cortado.id, { rating: 5, comment: 'Crisp!' });
    await api.admin.deleteMenuItem(admin.token, cortado.id);

    const cartAfter = await api.cart.get(user.token);
    const revsAfter = await api.reviews.listByItem(cortado.id);
    expect(cartAfter.items).toHaveLength(0);
    expect(revsAfter).toHaveLength(0);
  });
});
