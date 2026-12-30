import { useEffect, useState, useCallback } from 'react';
import { Flame, Clock, CheckCircle2, RefreshCw, Coffee, UtensilsCrossed } from 'lucide-react';
import { kitchenApi, subscribeAuthorizedSse } from '../api/client';
import { useToast } from '../context/ToastContext';
import './AdminPage.css';

const NEXT_STEP = {
  PLACED: { next: 'CONFIRMED', label: 'Confirm Order', tone: 'btn-soft' },
  CONFIRMED: { next: 'PREPARING', label: 'Start Preparing', tone: 'btn-primary' },
  PREPARING: { next: 'READY', label: 'Mark Ready', tone: 'btn-brass' },
  READY: { next: 'COMPLETED', label: 'Complete & Hand Off', tone: 'btn-primary' },
};

function elapsedLabel(iso, nowMs) {
  const diff = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  const m = Math.floor(diff / 60);
  const s = diff % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export default function KitchenPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [liveMode, setLiveMode] = useState('CONNECTING');
  const { showToast } = useToast();

  const loadQueue = useCallback(async () => {
    try {
      const data = await kitchenApi.getQueue();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadQueue();
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    const poll = setInterval(loadQueue, 20000);
    const stopSse = subscribeAuthorizedSse(
      '/kitchen/stream',
      () => {
        setLiveMode('LIVE SSE');
        loadQueue();
      },
      () => setLiveMode('POLLING')
    );
    setLiveMode('LIVE SSE');
    return () => {
      clearInterval(timer);
      clearInterval(poll);
      stopSse();
    };
  }, [loadQueue]);

  const advanceOrder = async (order, nextStatus) => {
    setBusyId(order.id);
    try {
      await kitchenApi.updateStatus(order.id, nextStatus);
      showToast(`${order.orderNumber} → ${nextStatus}`);
      await loadQueue();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const columns = ['PLACED', 'CONFIRMED', 'PREPARING', 'READY'];

  return (
    <main className="container page-shell" style={{ maxWidth: 1440 }}>
      <div className="page-header" style={{ marginBottom: 22 }}>
        <div>
          <div className="eyebrow">
            <Flame size={13} /> Barista &amp; Kitchen Display System
          </div>
          <h1>Live Prep Queue</h1>
          <p>Tablet-ready ticket board synced over Server-Sent Events with polling fallback.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="badge badge-success">{liveMode}</span>
          <button type="button" className="btn btn-soft btn-sm" onClick={loadQueue}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="kds-grid">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="skeleton" style={{ height: 280, borderRadius: 18 }} />
          ))}
        </div>
      ) : (
        <div className="kds-grid">
          {columns.map((status) => {
            const list = orders.filter((o) => o.status === status);
            return (
              <section key={status} className="kds-col">
                <header className="kds-col-head">
                  <strong>{status}</strong>
                  <span className="badge badge-neutral">{list.length}</span>
                </header>
                {list.length === 0 ? (
                  <div className="kds-empty">No {status.toLowerCase()} tickets</div>
                ) : (
                  <div style={{ display: 'grid', gap: 12 }}>
                    {list.map((o) => {
                      const mins = Math.floor((nowMs - new Date(o.createdAt).getTime()) / 60000);
                      const urgent = mins >= 10 && status !== 'READY';
                      const action = NEXT_STEP[o.status];
                      return (
                        <article
                          key={o.id}
                          className={`kds-ticket ${urgent ? 'urgent' : ''}`}
                        >
                          <div className="kds-ticket-top">
                            <strong>{o.orderNumber}</strong>
                            <span className={`kds-timer ${urgent ? 'hot' : ''}`}>
                              <Clock size={12} /> {elapsedLabel(o.createdAt, nowMs)}
                            </span>
                          </div>
                          <div className="kds-meta">
                            <span>{o.orderType.replace('_', ' ')}</span>
                            {o.tableNumber && <span className="badge badge-brass">Table {o.tableNumber}</span>}
                            <span>{o.customerName}</span>
                          </div>
                          <ul className="kds-items">
                            {o.items.map((it) => (
                              <li key={it.id}>
                                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                  {it.selectedOptionsSummary ? (
                                    <Coffee size={13} />
                                  ) : (
                                    <UtensilsCrossed size={13} />
                                  )}
                                  <strong>
                                    {it.quantity}× {it.itemNameSnapshot}
                                  </strong>
                                </div>
                                {it.selectedOptionsSummary && (
                                  <small>{it.selectedOptionsSummary}</small>
                                )}
                              </li>
                            ))}
                          </ul>
                          {o.customerNotes && (
                            <div className="kds-note">Note: {o.customerNotes}</div>
                          )}
                          {action && (
                            <button
                              type="button"
                              className={`btn ${action.tone} btn-block btn-sm`}
                              disabled={busyId === o.id}
                              onClick={() => advanceOrder(o, action.next)}
                            >
                              {status === 'READY' && <CheckCircle2 size={14} />}
                              {busyId === o.id ? 'Updating…' : action.label}
                            </button>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
