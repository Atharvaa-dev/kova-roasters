import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { accountApi, orderApi, paymentApi } from '../api/client';
import { useCart } from '../context/CartContext';
import CheckoutPage from './CheckoutPage';

vi.mock('../context/CartContext', () => ({ useCart: vi.fn() }));
vi.mock('../context/ToastContext', () => ({ useToast: () => ({ showToast: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

it('refreshes a conflicting cart and lets the customer review it without submitting twice', async () => {
  const refreshCart = vi.fn().mockResolvedValue(undefined);
  const openDrawer = vi.fn();
  useCart.mockReturnValue({
    refreshCart, openDrawer,
    cart: { subtotal: 230, items: [{ id: 1, name: 'Cortado', quantity: 1, lineTotal: 230 }] },
  });
  vi.spyOn(accountApi, 'listAddresses').mockResolvedValue([]);
  vi.spyOn(paymentApi, 'status').mockResolvedValue({ configured: false });
  const checkout = vi.spyOn(orderApi, 'placeOrder')
    .mockRejectedValue({ status: 409, message: 'Cortado does not have enough stock left.' });
  render(<MemoryRouter><CheckoutPage /></MemoryRouter>);

  fireEvent.click(screen.getByRole('button', { name: /Place Order/ }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Cortado does not have enough stock left.');
  expect(refreshCart).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Review bag' }));
  expect(openDrawer).toHaveBeenCalledTimes(1);
  expect(checkout).toHaveBeenCalledTimes(1);
});
