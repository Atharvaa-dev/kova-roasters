import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, it, expect, vi } from 'vitest';
import Navbar from './Navbar';
import HomePage from '../pages/HomePage';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: null, favoriteIds: [] }) }));
vi.mock('../context/CartContext', () => ({ useCart: () => ({ cart: { itemCount: 0 } }) }));
vi.mock('../context/ThemeContext', () => ({ useTheme: () => ({ isDark: false }) }));
vi.mock('../api/client', () => ({ menuApi: { getFeatured: async () => [] } }));

afterEach(() => localStorage.removeItem('kova_lang_v1'));

it.each(['hi', 'mr'])('keeps the homepage and both menus in English with a saved %s preference', async (lang) => {
  localStorage.setItem('kova_lang_v1', lang);
  render(
    <MemoryRouter>
      <Navbar />
      <HomePage />
    </MemoryRouter>
  );

  expect(await screen.findByRole('heading', { name: 'Indian coffee. Slow mornings.' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Brew Finder' })).toHaveAttribute('href', '/assistant');
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  expect(screen.getAllByRole('link', { name: 'Reserve' })).toHaveLength(2);
  expect(screen.getAllByRole('link', { name: 'Brew Finder' })).toHaveLength(2);
  expect(screen.queryByRole('button', { name: /language/i })).not.toBeInTheDocument();
});
