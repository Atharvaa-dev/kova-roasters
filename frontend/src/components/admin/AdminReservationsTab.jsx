import { useEffect, useState } from 'react';
import { adminApi } from '../../api/client';
import { SEATING_ZONES } from '../../data/options';
import { formatDate } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import { statusBadgeClass } from '../OrderTracker';

export default function AdminReservationsTab() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  const load = () => {
    setLoading(true);
    adminApi
      .getReservations()
      .then(setReservations)
      .catch(() => setReservations([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id, status) => {
    try {
      await adminApi.updateReservationStatus(id, status);
      showToast(`Reservation updated to ${status}.`);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <div className="skeleton" style={{ height: 200, borderRadius: 16 }} />;

  if (reservations.length === 0) {
    return <div className="empty-state"><h3>No reservations yet</h3></div>;
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Guest</th>
            <th>When</th>
            <th>Party</th>
            <th>Zone</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {reservations.map((r) => (
            <tr key={r.id}>
              <td><strong>{r.reservationCode}</strong></td>
              <td>
                {r.guestName}
                <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{r.guestPhone}</div>
              </td>
              <td>{formatDate(r.reservationDate)} · {r.timeSlot}</td>
              <td>{r.partySize}</td>
              <td>{SEATING_ZONES.find((z) => z.key === r.seatingZone)?.label || r.seatingZone}{r.tableCode && ` · ${r.tableCode}`}</td>
              <td><span className={`badge ${statusBadgeClass(r.status)}`}>{r.status}</span></td>
              <td>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {r.status === 'PENDING' && (
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => updateStatus(r.id, 'CONFIRMED')}>
                      Confirm
                    </button>
                  )}
                  {r.status === 'CONFIRMED' && (
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => updateStatus(r.id, 'SEATED')}>
                      Seat
                    </button>
                  )}
                  {['CONFIRMED', 'SEATED'].includes(r.status) && (
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => updateStatus(r.id, 'COMPLETED')}>
                      Complete
                    </button>
                  )}
                  {['PENDING', 'CONFIRMED'].includes(r.status) && (
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => updateStatus(r.id, 'CANCELLED')}>
                      Cancel
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
