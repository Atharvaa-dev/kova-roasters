import { useEffect, useState, useCallback } from 'react';
import QRCode from 'qrcode';
import {
  Plus,
  Trash2,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  QrCode,
  FileSpreadsheet,
} from 'lucide-react';
import { adminApi, publicApi } from '../../api/client';
import { formatDateTime } from '../../utils/format';
import { useToast } from '../../context/ToastContext';

/* ---------- Categories ---------- */
export function AdminCategoriesTab() {
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState({ name: '', slug: '', description: '', displayOrder: 9 });
  const { showToast } = useToast();

  const load = useCallback(() => {
    adminApi.getCategories().then(setCats).catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createCategory({ ...form, displayOrder: Number(form.displayOrder) || 0 });
      showToast(`Category "${form.name}" created.`);
      setForm({ name: '', slug: '', description: '', displayOrder: cats.length + 1 });
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <form className="card card-padded" onSubmit={handleCreate} style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ fontSize: '1.4rem' }}>Add Menu Category</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <div className="field">
            <label>Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Seasonal Specials" required />
          </div>
          <div className="field">
            <label>Slug (optional)</label>
            <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="seasonal-specials" />
          </div>
          <div className="field">
            <label>Order</label>
            <input type="number" min="0" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            style={{ flex: 1, minWidth: 220, padding: '10px 12px', border: '1px solid var(--line-strong)', borderRadius: 'var(--r-sm)' }}
            placeholder="Short description..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <button type="submit" className="btn btn-primary"><Plus size={15} /> Add Category</button>
        </div>
      </form>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr><th>Order</th><th>Name</th><th>Slug</th><th>Description</th><th>Items</th></tr>
          </thead>
          <tbody>
            {cats.map((c) => (
              <tr key={c.id}>
                <td>{c.displayOrder}</td>
                <td><strong>{c.name}</strong></td>
                <td><code>{c.slug}</code></td>
                <td>{c.description}</td>
                <td><span className="badge badge-neutral">{c.itemCount ?? 0}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Inventory ---------- */
export function AdminInventoryTab() {
  const [items, setItems] = useState([]);
  const [deltas, setDeltas] = useState({});
  const [newItem, setNewItem] = useState({ sku: '', name: '', unit: 'kg', currentStock: 10, minThreshold: 3 });
  const { showToast } = useToast();

  const load = useCallback(() => {
    adminApi.getInventory().then(setItems).catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createInventory({
        ...newItem,
        currentStock: Number(newItem.currentStock),
        minThreshold: Number(newItem.minThreshold),
      });
      showToast(`Added SKU ${newItem.sku.toUpperCase()}.`);
      setNewItem({ sku: '', name: '', unit: 'kg', currentStock: 10, minThreshold: 3 });
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const adjust = async (item, sign = 1) => {
    const raw = Number(deltas[item.id] ?? 1);
    if (!Number.isFinite(raw) || raw <= 0) return;
    try {
      await adminApi.adjustInventory(item.id, {
        delta: sign * raw,
        reason: sign > 0 ? 'Restock via Admin' : 'Manual usage adjustment',
      });
      showToast(`Updated ${item.name} stock.`);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <form className="card card-padded" onSubmit={handleAdd} style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ fontSize: '1.4rem' }}>Track New Ingredient / Supply</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
          <div className="field"><label>SKU</label><input value={newItem.sku} onChange={(e) => setNewItem({ ...newItem, sku: e.target.value })} placeholder="SYRUP-VAN" required /></div>
          <div className="field"><label>Ingredient</label><input value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} placeholder="Vanilla Bean Syrup" required /></div>
          <div className="field"><label>Unit</label><input value={newItem.unit} onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })} placeholder="L / kg / pcs" required /></div>
          <div className="field"><label>Current</label><input type="number" step="0.1" min="0" value={newItem.currentStock} onChange={(e) => setNewItem({ ...newItem, currentStock: e.target.value })} required /></div>
          <div className="field"><label>Min Alert</label><input type="number" step="0.1" min="0" value={newItem.minThreshold} onChange={(e) => setNewItem({ ...newItem, minThreshold: e.target.value })} required /></div>
        </div>
        <div><button type="submit" className="btn btn-primary"><Plus size={15} /> Add Stock Item</button></div>
      </form>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr><th>SKU</th><th>Ingredient</th><th>Current Stock</th><th>Alert Level</th><th>Status</th><th>Adjust Stock</th></tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id}>
                <td><code>{it.sku}</code></td>
                <td><strong>{it.name}</strong></td>
                <td className="num">{it.currentStock} {it.unit}</td>
                <td className="num">{it.minThreshold} {it.unit}</td>
                <td>
                  {it.lowStock ? (
                    <span className="badge badge-danger"><AlertTriangle size={12} /> Low Stock</span>
                  ) : (
                    <span className="badge badge-success">Healthy</span>
                  )}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input
                      type="number"
                      min="0.1"
                      step="0.5"
                      style={{ width: 72, padding: '6px 8px', borderRadius: 8, border: '1px solid var(--line-strong)' }}
                      value={deltas[it.id] ?? 1}
                      onChange={(e) => setDeltas({ ...deltas, [it.id]: e.target.value })}
                    />
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => adjust(it, 1)}>+</button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => adjust(it, -1)}>−</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Reviews Moderation ---------- */
export function AdminReviewsTab() {
  const [reviews, setReviews] = useState([]);
  const { showToast } = useToast();

  const load = useCallback(() => {
    adminApi.getReviews().then(setReviews).catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const remove = async (id) => {
    if (!window.confirm('Delete this review and recompute product rating?')) return;
    try {
      await adminApi.deleteReview(id);
      showToast('Review removed and item rating recomputed.');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead><tr><th>Item</th><th>Guest</th><th>Rating</th><th>Comment</th><th>Posted</th><th>Action</th></tr></thead>
        <tbody>
          {reviews.map((r) => (
            <tr key={r.id}>
              <td><strong>{r.menuItemName}</strong></td>
              <td>{r.userName}<br /><small className="muted">{r.userEmail}</small></td>
              <td><span className="badge badge-brass">{r.rating} ★</span></td>
              <td style={{ maxWidth: 320 }}>{r.comment}</td>
              <td>{formatDateTime(r.createdAt)}</td>
              <td>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(r.id)}>
                  <Trash2 size={13} /> Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Loyalty Rewards ---------- */
export function AdminRewardsTab() {
  const [rewards, setRewards] = useState([]);
  const [form, setForm] = useState({ code: '', title: '', description: '', pointsCost: 250 });
  const { showToast } = useToast();

  const load = useCallback(() => {
    adminApi.getRewards().then(setRewards).catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const create = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createReward({ ...form, pointsCost: Number(form.pointsCost) });
      showToast('Loyalty reward created.');
      setForm({ code: '', title: '', description: '', pointsCost: 250 });
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggle = async (id) => {
    try {
      await adminApi.toggleReward(id);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <form className="card card-padded" onSubmit={create} style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ fontSize: '1.4rem' }}>Create Redeemable Reward</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          <div className="field"><label>Code</label><input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="FREE-LATTE" required /></div>
          <div className="field"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Complimentary Latte" required /></div>
          <div className="field"><label>Kova Beans Cost</label><input type="number" min="10" value={form.pointsCost} onChange={(e) => setForm({ ...form, pointsCost: e.target.value })} required /></div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            style={{ flex: 1, minWidth: 220, padding: '10px 12px', border: '1px solid var(--line-strong)', borderRadius: 'var(--r-sm)' }}
            placeholder="Reward description..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <button type="submit" className="btn btn-primary"><Plus size={15} /> Add Reward</button>
        </div>
      </form>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Code</th><th>Reward</th><th>Cost</th><th>Status</th></tr></thead>
          <tbody>
            {rewards.map((rw) => (
              <tr key={rw.id}>
                <td><code>{rw.code}</code></td>
                <td><strong>{rw.title}</strong><br /><small className="muted">{rw.description}</small></td>
                <td className="num">{rw.pointsCost} Beans</td>
                <td>
                  <button
                    type="button"
                    className={`badge ${rw.active ? 'badge-success' : 'badge-danger'}`}
                    style={{ border: 0, cursor: 'pointer' }}
                    onClick={() => toggle(rw.id)}
                  >
                    {rw.active ? 'Active' : 'Paused'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Table QR Generator ---------- */
export function AdminQrTab() {
  const [tables, setTables] = useState([]);
  const [qrUrls, setQrUrls] = useState({});
  const { showToast } = useToast();

  useEffect(() => {
    publicApi.tables().then(async (list) => {
      const data = Array.isArray(list) ? list : [];
      setTables(data);
      const origin = window.location.origin;
      const generated = {};
      for (const tb of data) {
        const target = `${origin}${tb.qrPath}`;
        generated[tb.id] = await QRCode.toDataURL(target, {
          width: 240,
          margin: 2,
          color: { dark: '#18120e', light: '#f5ebdd' },
        });
      }
      setQrUrls(generated);
    }).catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  const downloadPng = (tb) => {
    const url = qrUrls[tb.id];
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `kova-table-${tb.id}.png`;
    a.click();
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="card card-padded">
        <h2 style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 8 }}>
          <QrCode size={18} /> Table QR Ordering Codes
        </h2>
        <p style={{ marginTop: 6 }}>
          Each QR code opens <code>/menu?table=TX</code> and pre-fills Dine-In checkout without exposing sensitive credentials or admin routes.
        </p>
      </div>
      <div className="qr-grid">
        {tables.map((tb) => (
          <article key={tb.id} className="card card-padded qr-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{tb.id} · {tb.label}</strong>
              <span className="badge badge-neutral">{tb.capacity} seats</span>
            </div>
            <small className="muted">{tb.locationHint}</small>
            {qrUrls[tb.id] ? (
              <img src={qrUrls[tb.id]} alt={`QR code for ${tb.label}`} className="qr-img" />
            ) : (
              <div className="skeleton" style={{ height: 180, borderRadius: 12 }} />
            )}
            <button type="button" className="btn btn-soft btn-sm btn-block" onClick={() => downloadPng(tb)}>
              <Download size={14} /> Download PNG
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ---------- Reports & Exports ---------- */
export function AdminReportsTab() {
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();

  const handleCsv = async () => {
    setBusy(true);
    try {
      const csv = await adminApi.downloadSalesCsv();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'kova-roasters-sales.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Sales report CSV downloaded.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
      <article className="card card-padded" style={{ display: 'grid', gap: 12 }}>
        <FileSpreadsheet size={24} color="var(--brass)" />
        <h3>Sales Ledger Export (CSV)</h3>
        <p>Exports live database orders with formula-injection protection (order number, customer, status, subtotal, GST, delivery fee, total).</p>
        <button type="button" className="btn btn-primary" onClick={handleCsv} disabled={busy}>
          <Download size={15} /> {busy ? 'Preparing CSV…' : 'Download Sales CSV'}
        </button>
      </article>
      <article className="card card-padded" style={{ display: 'grid', gap: 12 }}>
        <ShieldCheck size={24} color="var(--success)" />
        <h3>Printable Summary</h3>
        <p>Use browser print view on the Overview tab to save a PDF snapshot of revenue trends and top-performing menu items.</p>
        <button type="button" className="btn btn-soft" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </article>
    </div>
  );
}

/* ---------- Settings / External Integrations ---------- */
export function AdminSettingsTab() {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    adminApi.getSettingsStatus().then(setStatus).catch(() => setStatus(null));
  }, []);

  if (!status) return <div className="skeleton" style={{ height: 180, borderRadius: 16 }} />;

  const rows = [
    { label: 'Razorpay Payment Gateway', ok: status.razorpayConfigured, env: 'RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET' },
    { label: 'SMTP Transactional Email', ok: status.smtpConfigured, env: 'SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD' },
    { label: 'WhatsApp Notifications', ok: status.whatsappConfigured, env: 'WHATSAPP_ENABLED, WHATSAPP_API_URL, WHATSAPP_ACCESS_TOKEN' },
    { label: 'Flyway Database Migrations', ok: status.flywayEnabled, env: 'Active automatically on mysql profile (H2 uses create-drop in demo)' },
  ];

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <div className="kpi-card"><span>Low-Stock Ingredients</span><strong>{status.inventoryLowStockCount}</strong></div>
        <div className="kpi-card"><span>Newsletter Subscribers</span><strong>{status.totalSubscribers}</strong></div>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Integration</th><th>Status</th><th>Configuration Env Vars</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td><strong>{r.label}</strong></td>
                <td>
                  {r.ok ? (
                    <span className="badge badge-success"><CheckCircle2 size={12} /> Configured</span>
                  ) : (
                    <span className="badge badge-warning">Credentials Needed</span>
                  )}
                </td>
                <td><small className="muted">{r.env}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Audit Logs ---------- */
export function AdminAuditLogsTab() {
  const [logs, setLogs] = useState([]);
  const load = () => adminApi.getAuditLogs().then(setLogs).catch(() => setLogs([]));

  useEffect(() => { load(); }, []);

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '1.45rem' }}>Admin Activity Audit Log</h2>
        <button type="button" className="btn btn-soft btn-sm" onClick={load}><RefreshCw size={14} /> Refresh</button>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(l.createdAt)}</td>
                <td>{l.actorEmail}</td>
                <td><span className="badge badge-neutral">{l.action}</span></td>
                <td><code>{l.targetRef}</code></td>
                <td>{l.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
