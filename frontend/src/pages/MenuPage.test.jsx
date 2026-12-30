import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import MenuPage from './MenuPage';
import CafeImage from '../components/CafeImage';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';

function renderMenu() {
  return render(
    <MotionConfig reducedMotion="user">
      <MemoryRouter initialEntries={['/menu']}>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <MenuPage />
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    </MotionConfig>
  );
}

describe('MenuPage & CafeImage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows friendly empty state on nonsense search and restores items when cleared', async () => {
    renderMenu();
    await waitFor(() => {
      expect(screen.getByText('Sea Salt Mocha')).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText(/search coffee/i);
    fireEvent.change(input, { target: { value: 'zzzz-nonexistent' } });

    await waitFor(() => {
      expect(screen.getByText(/no matches/i)).toBeInTheDocument();
    }, { timeout: 3500 });

    const clearButtons = screen.getAllByRole('button', { name: /clear filters/i });
    fireEvent.click(clearButtons[clearButtons.length - 1]);

    await waitFor(() => {
      expect(screen.getByText('Sea Salt Mocha')).toBeInTheDocument();
    });
  });

  it('reveals the selected category when the menu narrows', async () => {
    renderMenu();
    const tab = await screen.findByRole('tab', { name: 'Cold Brew Bar' });
    const row = screen.getByRole('tablist', { name: 'Menu categories' });
    fireEvent.click(tab);
    expect(tab).toHaveAttribute('aria-selected', 'true');
    vi.spyOn(row, 'getBoundingClientRect').mockReturnValue({ left: 16, right: 336, width: 320 });
    vi.spyOn(tab, 'getBoundingClientRect').mockReturnValue({ left: 370, right: 490, width: 120 });
    fireEvent.resize(window);
    expect(row.scrollLeft).toBeGreaterThan(0);
    expect(490 - row.scrollLeft).toBeLessThanOrEqual(336);
    vi.restoreAllMocks();
  });

  it('falls back cleanly when a CafeImage URL errors', () => {
    render(
      <CafeImage
        src="https://invalid.example.com/broken.jpg"
        alt="Citrus Cold Brew"
        categoryName="Cold Brew Bar"
      />
    );
    const img = screen.getByAltText('Citrus Cold Brew');
    fireEvent.error(img);
    expect(screen.getByRole('img', { name: 'Citrus Cold Brew' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Citrus Cold Brew' }).tagName).toBe('DIV');
  });
});
