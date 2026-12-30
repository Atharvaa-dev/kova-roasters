import { useEffect, useState } from 'react';
import { adminApi } from '../../api/client';
import { ORDER_NEXT_STATUSES } from '../../data/options';
import { formatINR, formatDateTime } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import { statusBadgeClass } from '../OrderTracker';

const FILTERS = ['', 'PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'];

export default function AdminOrdersTab() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  const load = () => {
    setLoading(true);
    adminApi
      .getOrders(statusFilter)
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const move = async (id, nextStatus) => {
    try {
      await adminApi.updateOrderStatus(id, nextStatus);
      showToast(`Order moved to ${nextStatus}.`);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
        {FILTERS.map((f) => (
          <button
            key={f || 'ALL'}
            type="button"
            className={`chip ${statusFilter === f ? 'active' : ''}`}
            onClick={() => setStatusFilter(f)}
          >
            {f || 'All Orders'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 240, borderRadius: 16 }} />
      ) : orders.length === 0 ? (
        <div className="empty-state"><h3>No matching orders</h3></div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Type</th>
                <th>Total</th>
                <th>Status</th>
                <th>Advance</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const nextOptions = ORDER_NEXT_STATUSES[o.status] || [];
                return (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.orderNumber}</strong>
                      <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                        {formatDateTime(o.createdAt)}
                      </div>
                    </td>
                    <td>
                      {o.customerName}
                      <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{o.customerEmail}</div>
                    </td>
                    <td style={{ maxWidth: 260 }}>
                      <div style={{ display: 'grid', gap: 4 }}>
                        {o.items.map((i) => (
                          <div key={i.id || `${i.menuItemId}-${i.itemNameSnapshot}`}>
                            <strong>{i.quantity}× {i.itemNameSnapshot}</strong>
                            {i.selectedOptionsSummary && (
                              <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                                {i.selectedOptionsSummary}
                              </div>
                            )}
                          </div>
                        ))}
                        {o.customerNotes && (
                          <div style={{ fontSize: '0.74rem', color: 'var(--warning)', fontStyle: 'italic' }}>
                            Note: {o.customerNotes}
                          </div>
                        )}
                      </div>
                    </td>
                    <td>
                      {o.orderType.replace('_', ' ')}
                      {o.tableNumber ? ` (${o.tableNumber})` : ''}
                    </td>
                    <td><strong>{formatINR(o.totalAmount)}</strong></td>
                    <td><span className={`badge ${statusBadgeClass(o.status)}`}>{o.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {nextOptions.map((st) => (
                          <button
                            key={st}
                            type="button"
                            className={`btn btn-sm ${st === 'CANCELLED' ? 'btn-danger' : 'btn-soft'}`}
                            onClick={() => move(o.id, st)}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
