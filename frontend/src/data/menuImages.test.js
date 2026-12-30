import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { it, expect } from 'vitest';
import { createSeedDatabase } from './seedData';

it('ships a distinct WebP file for each menu item', () => {
  const { menuItems } = createSeedDatabase();
  const photos = new Set();
  for (const item of menuItems) {
    expect(item.imageUrl).toMatch(/^\/images\/[\w-]+\.webp$/);
    const image = readFileSync(resolve('public', item.imageUrl.slice(1)));
    expect(image.toString('ascii', 8, 12)).toBe('WEBP');
    expect(photos.has(image.toString('base64')), item.name).toBe(false);
    photos.add(image.toString('base64'));
  }
});
