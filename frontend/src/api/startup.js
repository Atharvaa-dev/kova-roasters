import { useSyncExternalStore } from 'react';

export const instantMenu = import.meta.env.VITE_INSTANT_MENU === 'true';
let state = instantMenu ? 'checking' : 'ready';
const subscribers = new Set();
let pending;

function update(next) {
  state = next;
  subscribers.forEach((listener) => listener());
}

function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

export function useStartup() {
  return useSyncExternalStore(subscribe, () => state);
}

export const isReady = () => state === 'ready';

// A running process can still be loading the demo database. Wait for real menu data.
async function warmUp() {
  const deadline = Date.now() + 300_000;
  const notice = setTimeout(() => update('warming'), 1200);
  try {
    while (Date.now() < deadline) {
      try {
        const response = await fetch('/api/v1/menu?size=1', {
          cache: 'no-store',
          signal: AbortSignal.timeout(12_000),
        });
        if (response.ok && (await response.json())?.content?.length) {
          update('ready');
          return true;
        }
      } catch {
        // Sleeping services can return a proxy page or time out.
      }
      await new Promise((resolve) => setTimeout(resolve, 8000));
    }
    update('offline');
    return false;
  } finally {
    clearTimeout(notice);
  }
}

// Share a single bounded startup check across all components. Stop once ready.
export function waitForServer() {
  if (isReady()) return Promise.resolve(true);
  pending ??= warmUp();
  return pending;
}

if (instantMenu) void waitForServer();
