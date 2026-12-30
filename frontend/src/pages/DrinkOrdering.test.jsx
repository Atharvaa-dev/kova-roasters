import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, GUEST_CART_KEY } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { ToastProvider } from '../context/ToastContext';
import MenuPage from './MenuPage';
import MenuDetailPage from './MenuDetailPage';
import AssistantPage from './AssistantPage';

function renderShop(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <Routes>
              <Route path="/menu" element={<MenuPage />} />
              <Route path="/menu/:slug" element={<MenuDetailPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
            </Routes>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

const bag = () => JSON.parse(localStorage.getItem(GUEST_CART_KEY));
const citrus = {
  slug: 'citrus-cold-brew',
  unitPrice: 260,
  selectedOptions: { size: 'REGULAR', milk: null, iceLevel: 'REGULAR_ICE', sweetness: 'LIGHT', extras: [] },
};

describe('Drink ordering', () => {
  beforeEach(() => localStorage.clear());

  it('merges a quick add and an unchanged customization into the same milk-free drink', async () => {
    renderShop('/menu?category=cold-brew&dietary=VEGAN');
    const link = await screen.findByText('Citrus Cold Brew');
    expect(screen.queryByText('Yuzu Honey Cold Brew')).not.toBeInTheDocument();
    const card = within(link.closest('article'));
    fireEvent.click(card.getByRole('button', { name: 'Add' }));
    expect(bag()).toMatchObject([{ ...citrus, quantity: 1 }]);

    fireEvent.click(card.getByRole('button', { name: 'Customize Citrus Cold Brew' }));
    const panel = within(await screen.findByRole('dialog'));
    expect(panel.getByRole('button', { name: 'No milk', pressed: true })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(panel.getByRole('button', { name: 'Add to bag · ₹260' }));
    });
    expect(bag()).toMatchObject([{ ...citrus, quantity: 2 }]);
  });

  it('uses the same recipe on the detail page and lets guests undo an explicit milk choice', async () => {
    renderShop('/menu/citrus-cold-brew');
    const noMilk = await screen.findByRole('button', { name: 'No milk', pressed: true });
    fireEvent.click(screen.getByRole('button', { name: 'Whole Milk' }));
    expect(screen.getByText(/contains dairy/i).closest('[role="status"]')).toBeInTheDocument();
    fireEvent.click(noMilk);
    expect(screen.queryByText(/contains dairy/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add to bag · ₹260' }));
    expect(bag()).toMatchObject([citrus]);
  });

  it.each([
    ['cucumber-mint-cold-brew', 'Cucumber Mint Cold Brew', 'cucumber-cold-brew'],
    ['yuzu-honey-cold-brew', 'Yuzu Honey Cold Brew', 'yuzu-honey-cold-brew'],
    ['french-press-pot', 'French Press Pot', 'french-press'],
  ])('shows the correct photo and no unrelated latte model for %s', async (slug, name, image) => {
    renderShop('/menu/' + slug);
    const photo = await screen.findByRole('img', { name });
    expect(photo).toHaveAttribute('src', '/images/' + image + '.webp');
    expect(screen.queryByRole('button', { name: 'View in 3D' })).toBeNull();
  });

  it('preserves a paid milk substitution on a milk-based coffee', async () => {
    renderShop('/menu/sea-salt-mocha');
    await screen.findByRole('button', { name: 'Whole Milk', pressed: true });
    fireEvent.click(screen.getByRole('button', { name: /Oat Milk/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add to bag · ₹350' }));
    expect(bag()).toMatchObject([{ unitPrice: 350, selectedOptions: { milk: 'OAT' } }]);
  });

  it('never fills a vegan recommendation list with dairy drinks when the budget is tight', async () => {
    renderShop('/assistant');
    fireEvent.click(screen.getByRole('radio', { name: 'Plant-based' }));
    fireEvent.change(screen.getByRole('slider'), { target: { value: '230' } });
    fireEvent.click(screen.getByRole('button', { name: 'Recommend drinks' }));
    await screen.findByText('Double Espresso');
    expect(screen.getByText('Classic Americano')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Add .+ to bag$/ })).toHaveLength(2);
  });
});
