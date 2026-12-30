import { useCallback, useContext, useEffect, useState, lazy, Suspense } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarDays, Users, MapPin, CheckCircle2, XCircle, Box, Grid2x2 } from 'lucide-react';
import { reservationApi } from '../api/client';
import { SEATING_ZONES } from '../data/options';
import { formatDate } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { ReservationDraft } from '../context/ReservationDraft';
import { useToast } from '../context/ToastContext';
import { statusBadgeClass } from '../components/OrderTracker';
import FloorPlan2D, { FLOOR_TABLES } from '../components/FloorPlan2D';
import './FlowPages.css';
import './VisitPages.css';

const CafeInterior3D = lazy(() => import('../components/three/CafeInterior3D'));
const maxTableSize = Math.max(...FLOOR_TABLES.map((table) => table.seats));

function localDateIso(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function ReservePage() {
  const { hash } = useLocation();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [draft, setDraft] = useContext(ReservationDraft);
  const [date, setDate] = useState(() => draft?.date ?? localDateIso(1));
  const [availability, setAvailability] = useState(null);
  const [revision, setRevision] = useState(0);
  const [timeSlot, setTimeSlot] = useState(draft?.timeSlot ?? '09:30');
  const [partySize, setPartySize] = useState(draft?.partySize ?? 2);
  const [seatingZone, setSeatingZone] = useState(draft?.seatingZone ?? 'WINDOW_SEAFACE');
  const [table, setTable] = useState(draft?.table ?? null);
  const [viewMode, setViewMode] = useState(hash === '#cafe-3d' ? '3d' : draft?.viewMode ?? '2d');
  const [guestName, setGuestName] = useState(draft?.guestName || user?.name || '');
  const [guestPhone, setGuestPhone] = useState(draft?.guestPhone || user?.phone || '');
  const [occasion, setOccasion] = useState(draft?.occasion ?? '');
  const [notes, setNotes] = useState(draft?.notes ?? '');
  const [mine, setMine] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);

  useEffect(() => {
    if (user) {
      setGuestName((n) => n || user.name || '');
      setGuestPhone((p) => p || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    setDraft?.(user ? null : {
      date, timeSlot, partySize, seatingZone, table, viewMode, guestName, guestPhone, occasion, notes,
    });
  }, [setDraft, user, date, timeSlot, partySize, seatingZone, table, viewMode, guestName, guestPhone, occasion, notes]);

  const loadAvailability = () => setRevision((n) => n + 1);

  const loadMine = () => {
    if (!user) {
      setMine([]);
      return;
    }
    reservationApi.mine().then(setMine).catch(() => setMine([]));
  };

  useEffect(() => {
    if (!date || date < localDateIso()) return;
    let current = true;
    reservationApi.getAvailability(date)
      .then((res) => {
        if (current) setAvailability({ date, revision, slots: res.slots || [] });
      })
      .catch(() => {
        if (current) setAvailability({ date, revision, error: true });
      });
    return () => { current = false; };
  }, [date, revision]);

  useEffect(() => {
    loadMine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const result = availability?.date === date && availability.revision === revision ? availability : null;
  const slots = (result?.slots || []).filter((s) => new Date(`${date}T${s.timeSlot}`) > new Date());
  const fits = (s) => s.available !== false && s.remainingSeats >= partySize;
  const slot = slots.find((s) => s.timeSlot === timeSlot && fits(s));
  const reservedTables = slot?.reservedTables ?? [];
  const tableTaken = table && reservedTables.includes(table.code);
  const alreadyBooked = mine.some(r => r.reservationDate === date && r.timeSlot === timeSlot
    && ['PENDING', 'CONFIRMED', 'SEATED'].includes(r.status));
  const onSelectTable = useCallback((choice) => {
    setTable((prev) => prev === choice ? null : choice);
    setSeatingZone(choice.zone);
  }, []);
  const tableProps = {
    selectedTable: tableTaken ? null : table?.code, partySize, remainingSeats: slot?.remainingSeats ?? 0,
    reservedTables, onSelectTable,
  };
  const excess = notes.trim().length - 300;
  const canSubmit = slot && !tableTaken && !alreadyBooked && !submitting && excess <= 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in to send your request.', 'info');
      return;
    }
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const res = await reservationApi.create({
        guestName,
        guestPhone,
        reservationDate: date,
        timeSlot,
        partySize,
        seatingZone,
        occasion,
        tableCode: table?.code ?? null,
        notes: notes.trim(),
      });
      setConfirmed(res);
      setTable(null);
      showToast(`Table requested (${res.reservationCode})!`);
      loadAvailability();
      loadMine();
    } catch (err) {
      loadAvailability();
      loadMine();
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this reservation?')) return;
    try {
      await reservationApi.cancel(id);
      showToast('Reservation cancelled.', 'info');
      setConfirmed((prev) => prev?.id === id ? null : prev);
      loadAvailability();
      loadMine();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const zoneLabel = SEATING_ZONES.find(zone => zone.key === seatingZone)?.label;
  return (
    <main className="container page-shell visit-layout reserve-page" id="main-content">
      <div className="visit-main">
        <header className="visit-intro">
          <div className="eyebrow">Seaface dining</div>
          <h1>Reserve a table</h1>
          <p>Choose when and where to sit. The café will confirm your table.</p>
        </header>

        <form className="reservation-form" onSubmit={handleSubmit}>
          {confirmed && (
            <div
              style={{
                padding: 16,
                borderRadius: 'var(--r-md)',
                background: 'var(--success-bg)',
                color: 'var(--success)',
                display: 'flex',
                gap: 10,
                alignItems: 'center',
              }}
            >
              <CheckCircle2 size={20} />
              <div>
                <strong role="status">Request {confirmed.reservationCode} sent for confirmation</strong>
                <div style={{ fontSize: '0.84rem' }}>
                  {formatDate(confirmed.reservationDate)} at {confirmed.timeSlot} for {confirmed.partySize} {confirmed.partySize === 1 ? 'guest' : 'guests'}.
                </div>
              </div>
            </div>
          )}

          <div className="option-grid-2 visit-when">
            <div className="field">
              <label htmlFor="res-date">
                <CalendarDays size={14} style={{ verticalAlign: -2 }} /> Date
              </label>
              <input
                id="res-date"
                type="date"
                min={localDateIso(0)}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="res-party">
                <Users size={14} style={{ verticalAlign: -2 }} /> Guests
              </label>
              <select
                id="res-party"
                value={partySize}
                onChange={(e) => {
                  const size = Number(e.target.value);
                  setPartySize(size);
                  if (table && table.seats < size) setTable(null);
                }}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div role="group" aria-labelledby="time-heading">
            <h2 id="time-heading">Choose a time</h2>
            <div className="slot-grid">
              {slots.map((s) => {
                return (
                  <button
                    key={s.timeSlot}
                    type="button"
                    disabled={!fits(s)}
                    aria-pressed={slot === s}
                    className={`slot-btn ${slot === s ? 'active' : ''}`}
                    onClick={() => setTimeSlot(s.timeSlot)}
                  >
                    <strong>{s.timeSlot}</strong>
                    <span>{s.remainingSeats ? `${s.remainingSeats} left` : 'Full'}</span>
                  </button>
                );
              })}
            </div>
            {!slot && (
              <p role="status">
                {!date || date < localDateIso() ? 'Choose today or a future date.'
                  : !result ? 'Checking availability…'
                  : result.error ? <>Couldn’t load times. <button type="button" className="btn btn-soft btn-sm" onClick={loadAvailability}>Try again</button></>
                  : slots.some(fits) ? 'Please choose another time for your group.'
                  : 'No times fit your group on this date. Try another date.'}
              </p>
            )}
          </div>

          {alreadyBooked && <p role="status">You already have a reservation at this time. Choose another slot or manage your existing booking.</p>}
          {partySize > maxTableSize ? (
            <p role="status">For {partySize} guests, choose a seating zone below. The café will check whether tables can be combined.</p>
          ) : slot && <section className="visit-section" id="cafe-3d">
            <div className="plan-heading">
              <h2><MapPin size={18} aria-hidden="true" /> Preferred table ({table?.code || 'Any'})</h2>
              <div className="plan-toggle" role="group" aria-label="Floor plan view">
                <button type="button" aria-pressed={viewMode === '2d'} onClick={() => setViewMode('2d')}>
                  <Grid2x2 size={15} /> 2D plan
                </button>
                <button type="button" aria-pressed={viewMode === '3d'} onClick={() => setViewMode('3d')}>
                  <Box size={15} /> 3D café
                </button>
              </div>
            </div>
            {tableTaken && (
              <p role="alert">
                {table.code} is already reserved. Choose another table or{' '}
                <button type="button" className="btn btn-soft btn-sm" onClick={() => setTable(null)}>Request any table</button>
              </p>
            )}
            {viewMode === '3d' ? (
              <Suspense fallback={<div className="skeleton" style={{ height: 340, borderRadius: 16 }} />}>
                <CafeInterior3D {...tableProps} />
              </Suspense>
            ) : (
              <FloorPlan2D {...tableProps} />
            )}
          </section>}

          <section className="visit-section">
            <h2>Seating zone</h2>
            <div className="option-grid-2">
              {SEATING_ZONES.map((z) => (
                <button
                  key={z.key}
                  type="button"
                  className={`select-tile ${seatingZone === z.key ? 'active' : ''}`}
                  aria-pressed={seatingZone === z.key}
                  onClick={() => {
                    if (table && table.zone !== z.key) setTable(null);
                    setSeatingZone(z.key);
                  }}
                >
                  <strong>{z.label}</strong>
                  <span>{z.desc}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="visit-section">
            <h2>Guest details</h2>
            <div className="option-grid-2">
              <div className="field">
                <label htmlFor="res-name">Guest name</label>
                <input
                  id="res-name"
                  maxLength={120}
                  autoComplete="name"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="res-phone">Phone number</label>
                <input
                  id="res-phone"
                  type="tel"
                  maxLength={30}
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  autoComplete="tel"
                  placeholder="+91"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="res-occasion">Occasion (optional)</label>
                <input
                  id="res-occasion"
                  maxLength={120}
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  placeholder="Birthday or meeting"
                />
              </div>
              <div className="field">
                <label htmlFor="res-notes">Special notes</label>
                <input
                  id="res-notes"
                  maxLength={300}
                  aria-invalid={excess > 0}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="High chair or quiet corner"
                />
                {excess > 0 && <span role="alert">Shorten your notes by {excess} characters.</span>}
              </div>
            </div>
          </section>

          {user ? (
            <button type="submit" className="btn btn-primary btn-lg" disabled={!canSubmit}>
              {submitting ? 'Sending…' : 'Send table request'}
            </button>
          ) : (
            <div className="visit-signin">
              <p>Sign in to send your request. We’ll keep your choices.</p>
              <Link to="/login" state={{ from: '/reserve' }} className="btn btn-primary">
                Sign in
              </Link>
            </div>
          )}
        </form>
      </div>
      <aside className="visit-summary sticky-summary">
        <img src="/images/interior-main.webp" width="960" height="658" alt="Tables and lounge seats beside the café bar" />
        <div className="visit-summary-body">
          <h2>Your visit</h2>
          <dl>
            <div><dt>When</dt><dd>{date ? formatDate(date) : 'Choose a date'}{slot && ` · ${slot.timeSlot}`}</dd></div>
            <div><dt>Guests</dt><dd>{partySize}</dd></div>
            <div><dt>Seating</dt><dd>{zoneLabel}{table && slot && ` · ${table.code}`}</dd></div>
          </dl>
          <h3>Your reservations</h3>
          {!user ? (
            <p style={{ fontSize: '0.9rem' }}>Sign in to view or manage upcoming table bookings.</p>
          ) : mine.length === 0 ? (
            <p style={{ fontSize: '0.9rem' }}>No reservations yet. Your next window seat awaits!</p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {mine.map((r) => (
                <div
                  key={r.id}
                  style={{ padding: 14, borderRadius: 'var(--r-md)', background: 'var(--canvas)', border: '1px solid var(--line)', display: 'grid', gap: 6 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <strong>{r.reservationCode}</strong>
                    <span className={`badge ${statusBadgeClass(r.status)}`}>{r.status}</span>
                  </div>
                  <div style={{ fontSize: '0.86rem', color: 'var(--ink-soft)' }}>
                    {formatDate(r.reservationDate)} at {r.timeSlot} · {r.partySize} {r.partySize === 1 ? 'guest' : 'guests'}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    {SEATING_ZONES.find((z) => z.key === r.seatingZone)?.label || r.seatingZone}
                    {r.tableCode && ` · ${r.tableCode}`}
                  </div>
                  {['PENDING', 'CONFIRMED'].includes(r.status) && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      style={{ justifySelf: 'start', marginTop: 4 }}
                      onClick={() => handleCancel(r.id)}
                    >
                      <XCircle size={13} /> Cancel
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </main>
  );
}
