import { useEffect, useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { adminApi } from '../../api/client';
import { formatINR } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function AdminPromosUsersTab() {
  const [promos, setPromos] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    code: '',
    description: '',
    discountType: 'PERCENTAGE',
    discountValue: 10,
    minOrderAmount: 300,
    maxDiscountAmount: 150,
    firstOrderOnly: false,
  });
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const load = async () => {
    const [p, u] = await Promise.all([adminApi.getPromos(), adminApi.getUsers()]);
    setPromos(p);
    setUsers(u);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleCreatePromo = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createPromo({
        ...form,
        maxDiscountAmount:
          form.maxDiscountAmount === '' || form.maxDiscountAmount == null
            ? null
            : Number(form.maxDiscountAmount),
      });
      showToast(`Created promo ${form.code.toUpperCase()}.`);
      setForm({ ...form, code: '', description: '' });
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const togglePromo = async (id) => {
    try {
      await adminApi.togglePromo(id);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleUser = async (u) => {
    try {
      await adminApi.toggleUserEnabled(u.id, !u.enabled);
      showToast(`${u.name} ${!u.enabled ? 'enabled' : 'disabled'}.`, 'info');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const changeRole = async (u, role) => {
    try {
      await adminApi.updateUserRole(u.id, role);
      showToast(`${u.name} role updated to ${role}.`);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const deleteUser = async (u) => {
    if (!window.confirm(`Delete ${u.name}?`)) return;
    try {
      await adminApi.deleteUser(u.id);
      showToast(`Deleted ${u.name}.`, 'info');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 36 }}>
      <section>
        <h2 style={{ fontSize: '1.55rem', marginBottom: 14 }}>Promo Codes</h2>
        <form
          onSubmit={handleCreatePromo}
          className="card card-padded"
          style={{ display: 'grid', gap: 12, marginBottom: 18 }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
            <div className="field">
              <label>Code</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="MONSOON20" required />
            </div>
            <div className="field">
              <label>Type</label>
              <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Flat (₹)</option>
              </select>
            </div>
            <div className="field">
              <label>Value</label>
              <input
                type="number"
                min="1"
                step="0.01"
                max={form.discountType === 'PERCENTAGE' ? 100 : undefined}
                value={form.discountValue}
                onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })}
                required
              />
            </div>
            <div className="field">
              <label>Min Order (₹)</label>
              <input type="number" min="0" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })} />
            </div>
            <div className="field">
              <label>Max Cap (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.maxDiscountAmount}
                onChange={(e) =>
                  setForm({
                    ...form,
                    maxDiscountAmount: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
              />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              style={{ flex: 1, minWidth: 220, padding: '10px 12px', border: '1px solid var(--line-strong)', borderRadius: 'var(--r-sm)' }}
              placeholder="Short description..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
              <input type="checkbox" checked={form.firstOrderOnly} onChange={(e) => setForm({ ...form, firstOrderOnly: e.target.checked })} />
              First order only
            </label>
            <button type="submit" className="btn btn-primary">
              <Plus size={15} /> Create Promo
            </button>
          </div>
        </form>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Offer</th>
                <th>Min Order</th>
                <th>Used</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {promos.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.code}</strong></td>
                  <td>
                    {p.description}
                    {p.firstOrderOnly && (
                      <span className="badge badge-info" style={{ marginLeft: 6 }}>1st order</span>
                    )}
                  </td>
                  <td>{formatINR(p.minOrderAmount)}</td>
                  <td>{p.timesUsed} / {p.usageLimit || '∞'}</td>
                  <td>
                    <button
                      type="button"
                      className={`badge ${p.active ? 'badge-success' : 'badge-danger'}`}
                      style={{ border: 0, cursor: 'pointer' }}
                      onClick={() => togglePromo(p.id)}
                    >
                      {p.active ? 'Active' : 'Paused'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 style={{ fontSize: '1.55rem', marginBottom: 14 }}>Customers &amp; Staff</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = currentUser?.id === u.id;
                return (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong>{isSelf ? ' (you)' : ''}</td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        aria-label={`Role for ${u.name}`}
                        disabled={isSelf}
                        value={u.role}
                        onChange={(e) => changeRole(u, e.target.value)}
                        style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid var(--line-strong)', background: 'var(--paper)', color: 'var(--ink)' }}
                      >
                        {['USER', 'STAFF', 'BARISTA', 'MANAGER', 'ADMIN'].map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={isSelf}
                        className={`badge ${u.enabled ? 'badge-success' : 'badge-danger'}`}
                        style={{ border: 0, cursor: isSelf ? 'not-allowed' : 'pointer' }}
                        onClick={() => toggleUser(u)}
                      >
                        {u.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={isSelf}
                        className="btn btn-danger btn-sm"
                        onClick={() => deleteUser(u)}
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
