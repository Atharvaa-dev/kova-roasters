import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { adminApi, menuApi } from '../../api/client';
import { formatINR } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import CafeImage from '../CafeImage';

const EMPTY_FORM = {
  categoryId: 1,
  name: '',
  description: '',
  tastingNotes: '',
  origin: '',
  price: 260,
  imageUrl: '',
  dietaryTags: ['VEG'],
  iced: false,
  caffeineFree: false,
  bestseller: false,
  available: true,
  stockQuantity: 25,
  customizable: true,
  customizationType: 'COFFEE',
};

export default function AdminMenuTab() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  const load = async () => {
    const [cats, res] = await Promise.all([
      menuApi.getCategories(),
      menuApi.getMenu({ size: 100 }),
    ]);
    setCategories(cats);
    setItems(res.content || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing('new');
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id || 1 });
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      categoryId: item.categoryId,
      name: item.name,
      description: item.description,
      tastingNotes: item.tastingNotes || '',
      origin: item.origin || '',
      price: item.price,
      imageUrl: item.imageUrl || '',
      dietaryTags: item.dietaryTags || [],
      iced: Boolean(item.iced),
      caffeineFree: Boolean(item.caffeineFree),
      bestseller: Boolean(item.bestseller),
      available: Boolean(item.available),
      stockQuantity: item.stockQuantity,
      customizable: Boolean(item.customizable),
      customizationType: item.customizationType || 'COFFEE',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing === 'new') {
        await adminApi.createMenuItem(form);
        showToast(`Created ${form.name}.`);
      } else {
        await adminApi.updateMenuItem(editing.id, form);
        showToast(`Updated ${form.name}.`);
      }
      setEditing(null);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailable = async (item) => {
    try {
      await adminApi.updateAvailability(item.id, { available: !item.available });
      showToast(`${item.name} marked ${!item.available ? 'available' : 'unavailable'}.`, 'info');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    try {
      await adminApi.deleteMenuItem(item.id);
      showToast(`Deleted ${item.name}.`, 'info');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleDietary = (tag) => {
    setForm((prev) => ({
      ...prev,
      dietaryTags: prev.dietaryTags.includes(tag)
        ? prev.dietaryTags.filter((t) => t !== tag)
        : [...prev.dietaryTags, tag],
    }));
  };

  const filtered = items.filter(
    (m) =>
      !search.trim() ||
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.categoryName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <input
          type="search"
          placeholder="Search menu items..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ padding: '10px 14px', borderRadius: 'var(--r-pill)', border: '1px solid var(--line-strong)', background: 'var(--paper)', minWidth: 260 }}
        />
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Add Menu Item
        </button>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Available</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => (
              <tr key={m.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <CafeImage
                      src={m.imageUrl}
                      alt={m.name}
                      categoryName={m.categoryName}
                      style={{ width: 44, height: 44, borderRadius: 8, flexShrink: 0 }}
                    />
                    <div>
                      <strong>{m.name}</strong>
                      {m.bestseller && (
                        <span className="badge badge-brass" style={{ marginLeft: 6 }}>Signature</span>
                      )}
                    </div>
                  </div>
                </td>
                <td>{m.categoryName}</td>
                <td><strong>{formatINR(m.price)}</strong></td>
                <td>
                  <span style={{ color: m.stockQuantity <= 8 ? 'var(--danger)' : 'inherit', fontWeight: 600 }}>
                    {m.stockQuantity}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className={`badge ${m.available ? 'badge-success' : 'badge-danger'}`}
                    style={{ border: 0, cursor: 'pointer' }}
                    onClick={() => toggleAvailable(m)}
                  >
                    {m.available ? 'Active' : 'Hidden'}
                  </button>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => openEdit(m)}>
                      <Pencil size={13} /> Edit
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(m)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ padding: 26 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <h2 style={{ fontSize: '1.6rem' }}>
                {editing === 'new' ? 'Add Menu Item' : `Edit ${editing.name}`}
              </h2>
              <button type="button" className="icon-btn" onClick={() => setEditing(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} style={{ display: 'grid', gap: 14 }}>
              <div className="option-grid-2">
                <div className="field">
                  <label>Name</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Category</label>
                  <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="option-grid-3">
                <div className="field">
                  <label>Price (₹)</label>
                  <input type="number" min="1" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} required />
                </div>
                <div className="field">
                  <label>Stock Qty</label>
                  <input type="number" min="0" value={form.stockQuantity} onChange={(e) => setForm({ ...form, stockQuantity: Number(e.target.value) })} required />
                </div>
                <div className="field">
                  <label>Customization</label>
                  <select value={form.customizationType} onChange={(e) => setForm({ ...form, customizationType: e.target.value })}>
                    <option value="COFFEE">Coffee</option>
                    <option value="POUR_OVER">Pour-Over</option>
                    <option value="FOOD">Food</option>
                    <option value="DESSERT">Dessert</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Description</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
              </div>
              <div className="option-grid-2">
                <div className="field">
                  <label>Tasting notes</label>
                  <input value={form.tastingNotes} onChange={(e) => setForm({ ...form, tastingNotes: e.target.value })} />
                </div>
                <div className="field">
                  <label>Origin / Kitchen</label>
                  <input value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>Image URL</label>
                <input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://..." />
              </div>
              {form.imageUrl && (
                <CafeImage src={form.imageUrl} alt="Preview" style={{ height: 120, borderRadius: 10 }} />
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {['VEG', 'VEGAN', 'EGG', 'NON_VEG'].map((tag) => (
                  <label key={tag} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem' }}>
                    <input type="checkbox" checked={form.dietaryTags.includes(tag)} onChange={() => toggleDietary(tag)} />
                    {tag}
                  </label>
                ))}
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem' }}>
                  <input type="checkbox" checked={form.iced} onChange={(e) => setForm({ ...form, iced: e.target.checked })} />
                  Iced
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem' }}>
                  <input type="checkbox" checked={form.bestseller} onChange={(e) => setForm({ ...form, bestseller: e.target.checked })} />
                  Signature
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem' }}>
                  <input type="checkbox" checked={form.caffeineFree} onChange={(e) => setForm({ ...form, caffeineFree: e.target.checked })} />
                  Caffeine-Free
                </label>
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
                <button type="button" className="btn btn-soft" onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
