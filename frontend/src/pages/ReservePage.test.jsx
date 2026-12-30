import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { authApi, favoriteApi, reservationApi } from '../api/client';
import { AuthProvider } from '../context/AuthContext';
import { ReservationDraftProvider } from '../context/ReservationDraft';
import { ToastProvider } from '../context/ToastContext';
import { LoginPage, RegisterPage } from './AuthPages';
import ReservePage from './ReservePage';

const slots = [{ timeSlot: '09:30', remainingSeats: 12 }, { timeSlot: '18:00', remainingSeats: 10 }];
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const button = (name) => screen.getByRole('button', { name });

async function openForm() {
  render(
    <MemoryRouter initialEntries={['/reserve']}>
      <ToastProvider>
        <AuthProvider>
          <ReservationDraftProvider>
            <Routes>
              <Route path="/reserve" element={<ReservePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Routes>
          </ReservationDraftProvider>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
  await screen.findByText('09:30');
}

function signIn(register = false) {
  fireEvent.click(screen.getByRole('link', { name: 'Sign in' }));
  if (register) {
    fireEvent.click(screen.getByRole('link', { name: 'Create an account' }));
    change('Full name', 'Test Customer');
  }
  change('Email address', 'guest@example.com');
  change(/^Password/, 'TestPass123');
  fireEvent.click(button(register ? 'Create Account' : 'Sign in'));
}

describe('Reservation requests', () => {
  beforeEach(() => {
    localStorage.clear();
    const response = { user: { name: 'Test Customer', phone: '1111111111' }, token: 'test' };
    vi.spyOn(authApi, 'login').mockResolvedValue(response);
    vi.spyOn(authApi, 'register').mockResolvedValue(response);
    vi.spyOn(favoriteApi, 'list').mockResolvedValue([]);
    vi.spyOn(reservationApi, 'getAvailability').mockResolvedValue({ slots });
    vi.spyOn(reservationApi, 'mine').mockResolvedValue([]);
    vi.spyOn(reservationApi, 'create').mockImplementation(async (form) => ({
      ...form, reservationCode: 'TEST', status: 'PENDING',
    }));
  });
  afterEach(() => vi.restoreAllMocks());

  it('clears incompatible table choices and preserves typed notes', async () => {
    await openForm();
    change('Special notes', 'High chair');
    fireEvent.click(button(/Window 1,/));
    expect(screen.getByText(/Preferred table \(T1\)/)).toBeInTheDocument();
    change('Guests', '4');
    expect(button(/Window 1,/)).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText(/Preferred table \(Any\)/)).toBeInTheDocument();
    fireEvent.click(button(/Window 3,/));
    fireEvent.click(button(/Quiet Booth/));
    expect(button(/Window 3,/)).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button(/Booth 2,/));
    change('Guests', '8');
    expect(screen.getByText(/For 8 guests/)).toBeInTheDocument();
    expect(screen.queryByText(/Preferred table/)).toBeNull();
    change('Guests', '2');
    expect(screen.getByText(/Preferred table \(Any\)/)).toBeInTheDocument();
    expect(screen.getByLabelText('Special notes')).toHaveValue('High chair');
  });

  it.each(['login', 'registration'])('returns from %s with preferences and sends them only on request', async (method) => {
    await openForm();
    change('Date', '2099-10-10');
    await screen.findByText('18:00');
    change('Guests', '4');
    fireEvent.click(button(/18:00/));
    fireEvent.click(button(/Booth 2,/));
    change('Guest name', 'Guest');
    change('Phone number', '2222222222');
    change('Occasion (optional)', 'Birthday');
    change('Special notes', 'High chair');
    signIn(method === 'registration');
    await screen.findByText('18:00');
    expect(button(/18:00/)).toHaveAttribute('aria-pressed', 'true');
    expect(button(/Booth 2,/)).toHaveAttribute('aria-pressed', 'true');
    expect(reservationApi.create).not.toHaveBeenCalled();
    fireEvent.click(button('Send table request'));
    await screen.findByText(/Request TEST sent for confirmation/);
    expect(reservationApi.create).toHaveBeenCalledWith({
      guestName: 'Guest', guestPhone: '2222222222', reservationDate: '2099-10-10',
      timeSlot: '18:00', partySize: 4, seatingZone: 'QUIET_BOOTH', occasion: 'Birthday',
      tableCode: 'T6', notes: 'High chair',
    });
  });

  it('requires a fresh choice if availability changes during sign-in', async () => {
    await openForm();
    fireEvent.click(button(/18:00/));
    reservationApi.getAvailability.mockResolvedValue({ slots: [slots[0]] });
    signIn();
    await screen.findByText(/choose another time/);
    expect(button('Send table request')).toBeDisabled();
    fireEvent.click(button(/09:30/));
    expect(button('Send table request')).toBeEnabled();
  });

  it('blocks a lost table after a booking conflict without silently switching to any table', async () => {
    await openForm();
    signIn();
    await screen.findByText('09:30');
    fireEvent.click(button(/Window 1,/));
    reservationApi.create.mockRejectedValueOnce(new Error('Table unavailable'));
    reservationApi.getAvailability.mockResolvedValue({ slots: [{ ...slots[0], reservedTables: ['T1'] }] });
    fireEvent.click(button('Send table request'));
    await screen.findByText(/T1 is already reserved/);
    expect(button(/Window 1, 2 seats, reserved/)).toBeDisabled();
    expect(button('Send table request')).toBeDisabled();
    fireEvent.click(button('Request any table'));
    expect(button('Send table request')).toBeEnabled();
  });

  it('ignores late results from a previous date and supports retry after failure', async () => {
    await openForm();
    let finish;
    reservationApi.getAvailability.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }))
      .mockRejectedValueOnce(new Error('offline'));
    change('Date', '2099-10-10');
    change('Date', '2099-10-11');
    await screen.findByText('Try again');
    finish({ slots: [slots[0]] });
    fireEvent.click(button('Try again'));
    await waitFor(() => expect(button(/18:00/)).toBeEnabled());
  });
});
