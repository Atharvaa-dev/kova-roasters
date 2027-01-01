import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('serves the sample menu until Java has data and never replays an order', async () => {
  vi.useFakeTimers();
  vi.stubEnv('VITE_INSTANT_MENU', 'true');
  vi.stubEnv('VITE_API_MODE', 'http');
  const reply = (content) => new Response(JSON.stringify({ content }), {
    headers: { 'Content-Type': 'application/json' },
  });
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response('Starting up'))
    .mockResolvedValueOnce(reply([]))
    .mockImplementation(async () => reply([{ slug: 'live' }]));
  vi.stubGlobal('fetch', fetch);

  const { menuApi, orderApi } = await import('./client');
  const { isReady } = await import('./startup');
  expect((await menuApi.getMenu({ size: 50 })).content).toHaveLength(42);
  const mocha = await menuApi.getBySlug('sea-salt-mocha');
  expect((await menuApi.quote(mocha.id, { quantity: 1 })).estimated).toBe(true);
  await expect(orderApi.placeOrder({})).rejects.toMatchObject({ status: 503 });
  await vi.advanceTimersByTimeAsync(8100);
  expect(isReady()).toBe(false);
  await vi.advanceTimersByTimeAsync(8100);
  expect(isReady()).toBe(true);
  expect((await menuApi.getMenu()).content[0].slug).toBe('live');
  await vi.advanceTimersByTimeAsync(300000);
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(fetch.mock.calls.every(([url]) => url.startsWith('/api/v1/menu'))).toBe(true);
});
