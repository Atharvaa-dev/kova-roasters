import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { visibleFrames } from './visibleFrames';

let intersect;
let pending;
let frames;

beforeEach(() => {
  pending = new Map();
  let id = 0;
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) {
      intersect = (isIntersecting) => callback([{ isIntersecting }]);
    }
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal('requestAnimationFrame', (draw) => {
    pending.set(++id, draw);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (key) => pending.delete(key));
});

afterEach(() => {
  frames?.dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function tick(now) {
  const callbacks = [...pending.values()];
  pending.clear();
  callbacks.forEach((draw) => draw(now));
}

it('stops scheduling offscreen and hidden frames and resumes only once', () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const draw = vi.fn();
  frames = visibleFrames(document.body, draw);
  expect(pending.size).toBe(0);
  intersect(true);
  tick(0);
  expect(draw).toHaveBeenCalledTimes(1);
  expect(pending.size).toBe(1);
  intersect(false);
  expect(pending.size).toBe(0);
  hidden.mockReturnValue(true);
  intersect(true);
  expect(pending.size).toBe(0);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  intersect(true);
  expect(pending.size).toBe(1);
  frames.dispose();
  intersect(true);
  expect(pending.size).toBe(0);
});

it('draws only on demand with reduced motion', () => {
  const draw = vi.fn();
  frames = visibleFrames(document.body, draw, { reduced: true });
  intersect(true);
  tick(0);
  expect(pending.size).toBe(0);
  frames.request();
  frames.request();
  tick(10);
  expect(draw).toHaveBeenCalledTimes(2);
  expect(pending.size).toBe(0);
});

it('limits idle rendering on lower-power devices', () => {
  const draw = vi.fn();
  frames = visibleFrames(document.body, draw, { fps: 30 });
  intersect(true);
  for (let i = 0; i < 60; i++) tick(i * 1000 / 60);
  expect(draw).toHaveBeenCalledTimes(30);
});
