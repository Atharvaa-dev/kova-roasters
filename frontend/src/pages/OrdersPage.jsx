import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, ArrowRight } from 'lucide-react';
import { orderApi } from '../api/client';
import { formatINR, formatDateTime } from '../utils/format';
import { statusBadgeClass } from '../components/OrderTracker';
import './FlowPages.css';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orderApi
      .mine()
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="container page-shell">
      <div className="page-header">
        <div>
          <div className="eyebrow">History &amp; Tracking</div>
          <h1>My orders</h1>
          <p>Follow live preparation progress or reorder past favorites.</p>
        </div>
      </div>

      {loading ? (
        <div className="order-list">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 120, borderRadius: 18 }} />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <ClipboardList size={24} />
          </div>
          <h3>No orders yet</h3>
          <p>When you place an order, you can track every step right here.</p>
          <Link to="/menu" className="btn btn-primary">
            Explore Menu
          </Link>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((o) => (
            <Link key={o.id} to={`/orders/${o.orderNumber}`} className="order-card">
              <div className="order-card-head">
                <div>
                  <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>
                    {o.orderNumber}
                  </strong>
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                    {formatDateTime(o.createdAt)} · {o.orderType.replace('_', ' ')}
                  </div>
                </div>
                <span className={`badge ${statusBadgeClass(o.status)}`}>{o.status}</span>
              </div>
              <div style={{ fontSize: '0.9rem', color: 'var(--ink-soft)' }}>
                {o.items.map((i) => `${i.quantity}× ${i.itemNameSnapshot}`).join(', ')}
              </div>
              <div className="order-card-head">
                <strong style={{ fontSize: '1.08rem', color: 'var(--brand-deep)' }}>
                  {formatINR(o.totalAmount)}
                </strong>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.88rem', color: 'var(--brand)', fontWeight: 600 }}>
                  Track order <ArrowRight size={15} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
