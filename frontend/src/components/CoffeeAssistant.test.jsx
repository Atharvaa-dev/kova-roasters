import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { menuApi } from '../api/client';
import CoffeeAssistant from './CoffeeAssistant';

const drink = {
  id: 1, name: 'Elderflower Tonic Cold Brew', slug: 'elderflower-tonic-cold-brew',
  price: 290, categorySlug: 'cold-brew', available: true, iced: true, dietaryTags: ['VEGAN'],
};

function openFinder() {
  const add = vi.fn();
  render(<MemoryRouter><CoffeeAssistant onSelectAdd={add} /></MemoryRouter>);
  return add;
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: /Recommend drinks/i }));
afterEach(() => vi.restoreAllMocks());

it('shows matching drinks, supports adding one and clears old matches when preferences change', async () => {
  vi.spyOn(menuApi, 'getMenu').mockResolvedValue({ content: [
    drink, { ...drink, id: 2, name: 'Over budget', price: 420 },
    { ...drink, id: 3, name: 'Dairy drink', dietaryTags: [] },
  ] });
  const add = openFinder();
  fireEvent.click(screen.getByRole('radio', { name: 'Iced' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Plant-based' }));
  submit();
  const matches = await screen.findByRole('region', { name: 'Your matches' });
  await waitFor(() => expect(matches).toHaveFocus());
  expect(screen.getAllByRole('article')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Add Elderflower Tonic Cold Brew to bag' }));
  expect(add).toHaveBeenCalledWith(drink);
  fireEvent.change(screen.getByRole('slider', { name: 'Max budget' }), { target: { value: '200' } });
  expect(screen.queryByRole('article')).toBeNull();
  submit();
  expect(await screen.findByText('No matches yet')).toBeInTheDocument();
});

it('distinguishes menu errors from empty results and allows a retry', async () => {
  vi.spyOn(menuApi, 'getMenu').mockRejectedValueOnce(new Error()).mockResolvedValue({ content: [drink] });
  openFinder();
  submit();
  expect(await screen.findByText('Menu unavailable')).toBeInTheDocument();
  submit();
  expect(await screen.findByRole('link', { name: drink.name })).toHaveAttribute('href', '/menu/' + drink.slug);
});
