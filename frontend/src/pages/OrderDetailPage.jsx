import { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Printer, RotateCcw, XCircle, Radio } from 'lucide-react';
import { orderApi, menuApi, subscribeAuthorizedSse } from '../api/client';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDateTime } from '../utils/format';
import OrderTracker, { statusBadgeClass } from '../components/OrderTracker';
import CafeImage from '../components/CafeImage';
import './FlowPages.css';

export default function OrderDetailPage() {
  const { orderNumber } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [liveMode, setLiveMode] = useState('LIVE');
  const { addItem, openDrawer } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadOrder = useCallback((silent = false) => {
    if (!silent) setLoading(true);
    orderApi
      .getByNumber(orderNumber)
      .then(setOrder)
      .catch((err) => {
        if (!silent) setError(err.message);
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, [orderNumber]);

  useEffect(() => {
    loadOrder(false);
    const poll = setInterval(() => loadOrder(true), 20000);
    const stopSse = subscribeAuthorizedSse(
      `/orders/${encodeURIComponent(orderNumber)}/stream`,
      () => {
        setLiveMode('LIVE SSE');
        loadOrder(true);
      },
      () => setLiveMode('POLLING')
    );
    return () => {
      clearInterval(poll);
      stopSse();
    };
  }, [orderNumber, loadOrder]);

  const handleCancel = async () => {
    if (!window.confirm('Cancel this order?')) return;
    setBusy(true);
    try {
      const updated = await orderApi.cancelOrder(orderNumber);
      setOrder(updated);
      showToast('Order cancelled.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReorder = async () => {
    setBusy(true);
    try {
      const res = await menuApi.getMenu({ size: 50 });
      const catalog = res.content || [];
      let added = 0;
      for (const oi of order.items) {
        const match = catalog.find((m) => m.id === oi.menuItemId);
        if (match && match.available) {
          await addItem({ item: match, quantity: oi.quantity, selectedOptions: {}, openAfter: false });
          added += 1;
        }
      }
      if (added > 0) openDrawer();
      else showToast('None of those items are currently available.', 'error');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="container page-shell">
        <div className="skeleton" style={{ height: 320, borderRadius: 20 }} />
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="container page-shell">
        <div className="empty-state">
          <h2>Order not found</h2>
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/orders')}>My Orders</button>
        </div>
      </main>
    );
  }

  return (
    <main className="container page-shell" style={{ maxWidth: 920 }}>
      <Link to="/orders" className="breadcrumb no-print">
        <ArrowLeft size={16} /> Back to my orders
      </Link>

      <div className="card card-padded">
        <div className="order-card-head">
          <div>
            <div className="eyebrow plain" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              Digital Invoice &amp; Tracker
              {order.status !== 'COMPLETED' && order.status !== 'CANCELLED' && (
                <span className="badge badge-success no-print" style={{ fontSize: '0.68rem' }}>
                  <Radio size={11} /> {liveMode}
                </span>
              )}
            </div>
            <h1 style={{ fontSize: '2.1rem', marginTop: 4 }}>{order.orderNumber}</h1>
            <p style={{ fontSize: '0.88rem', marginTop: 4 }}>
              Placed {formatDateTime(order.createdAt)} · {order.orderType.replace('_', ' ')}
              {order.tableNumber ? ` · Table ${order.tableNumber}` : ''}
              {order.pickupTime ? ` · ${order.pickupTime}` : ''}
            </p>
          </div>
          <span className={`badge ${statusBadgeClass(order.status)}`}>{order.status}</span>
        </div>

        <OrderTracker status={order.status} />

        {order.deliveryAddress && (
          <p style={{ fontSize: '0.9rem', marginBottom: 16 }}>
            <strong>Delivery address:</strong> {order.deliveryAddress}
          </p>
        )}

        <div style={{ display: 'grid', gap: 14, padding: '18px 0', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)' }}>
          {order.items.map((oi) => (
            <div
              key={oi.id}
              style={{ display: 'grid', gridTemplateColumns: '56px 1fr auto', gap: 14, alignItems: 'center' }}
            >
              <CafeImage src={oi.itemImageSnapshot} alt={oi.itemNameSnapshot} style={{ width: 56, height: 56, borderRadius: 10 }} />
              <div>
                <strong>{oi.quantity}× {oi.itemNameSnapshot}</strong>
                {oi.selectedOptionsSummary && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{oi.selectedOptionsSummary}</div>
                )}
              </div>
              <strong className="num">{formatINR(oi.lineTotal)}</strong>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gap: 8, maxWidth: 340, marginLeft: 'auto', marginTop: 18 }}>
          <div className="summary-line"><span>Subtotal</span><span className="num">{formatINR(order.subtotal)}</span></div>
          {order.discountAmount > 0 && (
            <div className="summary-line" style={{ color: 'var(--success)' }}>
              <span>Promo ({order.promoCode})</span><span className="num">−{formatINR(order.discountAmount)}</span>
            </div>
          )}
          <div className="summary-line"><span>GST (5%)</span><span className="num">{formatINR(order.taxAmount)}</span></div>
          <div className="summary-line"><span>Delivery fee</span><span className="num">{order.deliveryFee === 0 ? 'Free' : formatINR(order.deliveryFee)}</span></div>
          <div className="summary-line total"><span>Total ({order.paymentMethod})</span><span className="num">{formatINR(order.totalAmount)}</span></div>
        </div>

        <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 28 }}>
          <button type="button" className="btn btn-primary" onClick={handleReorder} disabled={busy}>
            <RotateCcw size={16} /> Reorder
          </button>
          <button type="button" className="btn btn-soft" onClick={() => window.print()}>
            <Printer size={16} /> Print / Save Invoice
          </button>
          {order.status === 'PLACED' && (
            <button type="button" className="btn btn-danger" onClick={handleCancel} disabled={busy}>
              <XCircle size={16} /> Cancel Order
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
