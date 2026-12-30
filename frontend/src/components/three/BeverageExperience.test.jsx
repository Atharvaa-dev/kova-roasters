import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../../context/ThemeContext';
import { ToastProvider } from '../../context/ToastContext';
import { AuthProvider } from '../../context/AuthContext';
import { CartProvider } from '../../context/CartContext';
import BeverageExperience from './BeverageExperience';

// Force deterministic WebGL unavailable fallback in jsdom to verify 100% non-WebGL accessibility
vi.mock('../../three/beverage/createBeverageScene', () => ({
  createBeverageScene: () => {
    throw new Error('WebGL disabled in jsdom');
  },
}));

function renderExperience(props = {}) {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <BeverageExperience variant="full" {...props} />
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('BeverageExperience (V5)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('keeps the Citrus Cold Brew milk-free and flags optional dairy toppings', async () => {
    renderExperience({ initialDrinkKey: 'coldbrew' });
    await screen.findByText('₹260');
    const cream = screen.getByRole('button', { name: /Whipped Cream/ });
    fireEvent.click(cream);
    expect(screen.getByText(/contains dairy/i)).toBeInTheDocument();
    await screen.findByText('₹305');
    fireEvent.click(cream);
    await screen.findByText('₹260');
    expect(screen.queryByText(/contains dairy/i)).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Add to Bag/i }));
    });
    expect(JSON.parse(localStorage.getItem('kova_guest_cart_v1'))).toMatchObject([{
      slug: 'citrus-cold-brew', unitPrice: 260,
      selectedOptions: { milk: null, sweetness: 'LIGHT', iceLevel: 'REGULAR_ICE', extras: [] },
    }]);
  });

  it('loads real backend product pricing, updates live on customization, and switches drinks cleanly', async () => {
    renderExperience();

    // Sea Salt Mocha base price ₹290 from mockServer
    await waitFor(() => {
      expect(screen.getByText('₹290')).toBeInTheDocument();
    });

    // Upgrade to Large (+₹60) -> ₹350
    fireEvent.click(screen.getByRole('button', { name: /Large/i }));
    await waitFor(() => {
      expect(screen.getByText('₹350')).toBeInTheDocument();
    });

    // Add Chocolate Drizzle (+₹35) -> ₹385
    fireEvent.click(screen.getByRole('button', { name: /Chocolate Drizzle/i }));
    await waitFor(() => {
      expect(screen.getByText('₹385')).toBeInTheDocument();
    });

    // Switch to Iced Strawberry Matcha Cloud (base ₹350 + default Oat ₹60 = ₹410)
    fireEvent.click(screen.getByRole('tab', { name: /Iced Strawberry Matcha Cloud/i }));
    await waitFor(() => {
      expect(screen.getByText('₹410')).toBeInTheDocument();
    });
    expect(screen.getByText(/Ice Level/i)).toBeInTheDocument();
  });

  it('keeps customization and Add to Bag functional without WebGL', async () => {
    renderExperience();
    await waitFor(() => {
      expect(screen.getByText(/Static preview/i)).toBeInTheDocument();
      expect(screen.getByText('₹290')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Add to Bag/i })).toBeEnabled();

    // Select the ingredient layer pill (scoped away from the "+₹50" add-on chip)
    const layerStrip = screen.getByLabelText('Inspect drink layers');
    fireEvent.click(within(layerStrip).getByRole('button', { name: /Sea Salt Cream/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Sea Salt Cream/i);
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Add to Bag/i })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Add to Bag/i }));
    await waitFor(() => {
      expect(localStorage.getItem('kova_guest_cart_v1')).toContain('sea-salt-mocha');
    });
  });
});
