import { useStartup } from '../api/startup';
import { useEffect, useState, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X, Coffee, QrCode, SlidersHorizontal } from 'lucide-react';
import { menuApi } from '../api/client';
import { flyToCart } from '../utils/flyToCart';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';
import CustomizeModal from '../components/CustomizeModal';
import './MenuPages.css';

const DIETARY_CHIPS = [
  { key: 'VEG', label: 'Vegetarian' },
  { key: 'VEGAN', label: 'Vegan' },
  { key: 'EGG', label: 'Contains Egg' },
];

export default function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const ready = useStartup() === 'ready';
  const [categories, setCategories] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [customizeItem, setCustomizeItem] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);

  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const activeCategory = useRef(null);
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [dietary, setDietary] = useState(searchParams.get('dietary') || '');
  const [icedOnly, setIcedOnly] = useState(searchParams.get('iced') === 'true');
  const [hotOnly, setHotOnly] = useState(searchParams.get('hot') === 'true');
  const [bestsellerOnly, setBestsellerOnly] = useState(searchParams.get('bestseller') === 'true');
  const [caffeineFree, setCaffeineFree] = useState(searchParams.get('caffeineFree') === 'true');
  const [availableOnly, setAvailableOnly] = useState(searchParams.get('available') === 'true');
  const [maxPrice, setMaxPrice] = useState(Number(searchParams.get('maxPrice')) || 600);
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');

  const { favoriteIds, toggleFavorite } = useAuth();
  const { addItem } = useCart();

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedQuery(query), 180);
    return () => window.clearTimeout(id);
  }, [query]);

  useEffect(() => {
    menuApi.getCategories().then(setCategories).catch(() => setCategories([]));
  }, [ready]);

  useEffect(() => {
    const tab = activeCategory.current;
    if (!tab) return;
    const row = tab.parentElement;
    // Only scroll the category strip, leaving the page's vertical position alone.
    const reveal = () => {
      const bounds = row.getBoundingClientRect();
      const { left, right, width } = tab.getBoundingClientRect();
      if (left < bounds.left || right > bounds.right) {
        row.scrollLeft += left - bounds.left - (bounds.width - width) / 2;
      }
    };
    reveal();
    window.addEventListener('resize', reveal);
    return () => window.removeEventListener('resize', reveal);
  }, [category, categories]);

  useEffect(() => {
    if (!filterOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setFilterOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [filterOpen]);

  useEffect(() => {
    const next = {};
    if (category && category !== 'all') next.category = category;
    if (debouncedQuery.trim()) next.q = debouncedQuery.trim();
    if (dietary) next.dietary = dietary;
    if (icedOnly) next.iced = 'true';
    if (hotOnly) next.hot = 'true';
    if (bestsellerOnly) next.bestseller = 'true';
    if (caffeineFree) next.caffeineFree = 'true';
    if (availableOnly) next.available = 'true';
    if (maxPrice < 600) next.maxPrice = String(maxPrice);
    if (sort !== 'featured') next.sort = sort;
    setSearchParams(next, { replace: true });
  }, [category, debouncedQuery, dietary, icedOnly, hotOnly, bestsellerOnly, caffeineFree, availableOnly, maxPrice, sort, setSearchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    menuApi
      .getMenu({
        category: category === 'all' ? '' : category,
        q: debouncedQuery,
        dietary,
        iced: icedOnly || '',
        bestseller: bestsellerOnly || '',
        caffeineFree: caffeineFree || '',
        sort,
        size: 50,
      })
      .then((res) => {
        if (active) setAllItems(res.content || []);
      })
      .catch(() => {
        if (active) setAllItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [category, debouncedQuery, dietary, icedOnly, bestsellerOnly, caffeineFree, sort, ready]);

  const items = useMemo(() => {
    return allItems.filter((it) => {
      if (hotOnly && it.iced) return false;
      if (availableOnly && (!it.available || it.stockQuantity <= 0)) return false;
      if (maxPrice < 600 && Number(it.price) > maxPrice) return false;
      return true;
    });
  }, [allItems, hotOnly, availableOnly, maxPrice]);

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (dietary) chips.push({ key: 'dietary', label: dietary, clear: () => setDietary('') });
    if (icedOnly) chips.push({ key: 'iced', label: 'Iced', clear: () => setIcedOnly(false) });
    if (hotOnly) chips.push({ key: 'hot', label: 'Hot only', clear: () => setHotOnly(false) });
    if (bestsellerOnly) chips.push({ key: 'best', label: 'Signature', clear: () => setBestsellerOnly(false) });
    if (caffeineFree) chips.push({ key: 'decaf', label: 'Caffeine-Free', clear: () => setCaffeineFree(false) });
    if (availableOnly) chips.push({ key: 'avail', label: 'In Stock', clear: () => setAvailableOnly(false) });
    if (maxPrice < 600) chips.push({ key: 'price', label: `Under ₹${maxPrice}`, clear: () => setMaxPrice(600) });
    return chips;
  }, [dietary, icedOnly, hotOnly, bestsellerOnly, caffeineFree, availableOnly, maxPrice]);

  const hasFilters = category !== 'all' || Boolean(query.trim()) || activeFilterChips.length > 0;

  const clearFilters = () => {
    setCategory('all');
    setQuery('');
    setDebouncedQuery('');
    setDietary('');
    setIcedOnly(false);
    setHotOnly(false);
    setBestsellerOnly(false);
    setCaffeineFree(false);
    setAvailableOnly(false);
    setMaxPrice(600);
    setSort('featured');
  };

  const qrTable = searchParams.get('table') || '';
  useEffect(() => {
    if (qrTable) {
      try { sessionStorage.setItem('kova_qr_table', qrTable); } catch { /* ignore */ }
    }
  }, [qrTable]);

  return (
    <main className="container page-shell" id="main-content">
      {qrTable && (
        <div
          style={{
            marginBottom: 16,
            padding: '10px 16px',
            borderRadius: 'var(--r-md)',
            background: 'var(--brass-tint)',
            border: '1px solid var(--brass)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: '0.9rem',
          }}
        >
          <QrCode size={17} color="var(--brass-dark)" />
          <span>Ordering directly for <strong>Table {qrTable}</strong> — carried straight to Dine-In checkout.</span>
        </div>
      )}

      <div className="page-header" style={{ marginBottom: 16 }}>
        <div>
          <div className="eyebrow">All-Day Menu</div>
          <h1>Coffee, cold brew &amp; plates</h1>
          <p>Single-origin Indian pours, botanical cold brews, sourdough breakfasts, and small-batch bakes.</p>
        </div>
        <span className="num" style={{ fontSize: '0.9rem', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
          {loading ? 'Loading menu…' : `${items.length} item${items.length === 1 ? '' : 's'}`}
        </span>
      </div>

      {/* Compact 2-row sticky toolbar */}
      <div className="menu-toolbar">
        <div className="menu-search-row">
          <div className="search-box">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search coffee, cold brew, akuri, bowls..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search menu"
            />
          </div>
          <div className="menu-controls-group">
            <select
              className="sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort menu"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
            </select>
            <button
              type="button"
              className={`btn btn-sm ${activeFilterChips.length > 0 ? 'btn-primary' : 'btn-soft'}`}
              style={{ borderRadius: 'var(--r-pill)', minHeight: 44, paddingInline: 16 }}
              onClick={() => setFilterOpen(true)}
            >
              <SlidersHorizontal size={15} />
              Filters{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ''}
            </button>
          </div>
        </div>

        <div className="cat-tabs" role="tablist" aria-label="Menu categories">
          {[{ slug: 'all', name: 'All' }, ...categories].map((c) => {
            const active = category === c.slug;
            return (
              <button
                key={c.slug}
                type="button"
                role="tab"
                ref={active ? activeCategory : null}
                aria-selected={active}
                className={`cat-tab ${active ? 'active' : ''}`}
                onClick={() => setCategory(c.slug)}
              >
                {active && (
                  <motion.span
                    layoutId="menu-cat-pill"
                    className="cat-tab-bg"
                    aria-hidden="true"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="cat-tab-label">{c.name}</span>
              </button>
            );
          })}
        </div>

        {activeFilterChips.length > 0 && (
          <div className="active-filters-row" aria-label="Active filters">
            {activeFilterChips.map((f) => (
              <button key={f.key} type="button" className="chip active" style={{ padding: '4px 10px', fontSize: '0.78rem' }} onClick={f.clear}>
                {f.label} <X size={12} />
              </button>
            ))}
            <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: 28, padding: '2px 8px' }} onClick={clearFilters}>
              Clear all
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="menu-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="product-card" style={{ padding: 0 }}>
              <div className="skeleton" style={{ aspectRatio: '3 / 2', borderRadius: 0 }} />
              <div style={{ padding: 16, display: 'grid', gap: 10 }}>
                <div className="skeleton" style={{ height: 20, width: '70%' }} />
                <div className="skeleton" style={{ height: 14, width: '95%' }} />
                <div className="skeleton" style={{ height: 32, width: '100%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Coffee size={24} /></div>
          <h3>No matches on the bar</h3>
          <p>Try a different search term or remove a filter to explore the full collection.</p>
          <button type="button" className="btn btn-primary" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="menu-grid">
          {items.map((item, idx) => (
            <ProductCard
              key={item.id}
              item={item}
              index={idx}
              isFavorited={favoriteIds.includes(item.id)}
              onToggleFavorite={toggleFavorite}
              onCustomize={setCustomizeItem}
              onQuickAdd={async (it, sourceEl) => {
                const ok = await addItem({ item: it, quantity: 1, selectedOptions: {} });
                if (ok) flyToCart({ imageUrl: it.imageUrl, sourceEl });
              }}
            />
          ))}
        </div>
      )}

      {/* Slide-over Filter Drawer */}
      <AnimatePresence>
        {filterOpen && (
          <motion.div
            className="drawer-backdrop no-print"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFilterOpen(false)}
          >
            <motion.aside
              className="drawer-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Filter menu"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="drawer-head">
                <h2>Filters</h2>
                <button type="button" className="icon-btn" onClick={() => setFilterOpen(false)} aria-label="Close filters">
                  <X size={18} />
                </button>
              </div>
              <div className="filter-drawer-body">
                <div className="filter-section">
                  <h4>Dietary Preference</h4>
                  <div className="filter-chips-wrap">
                    {DIETARY_CHIPS.map((d) => (
                      <button
                        key={d.key}
                        type="button"
                        className={`chip ${dietary === d.key ? 'active' : ''}`}
                        onClick={() => setDietary((prev) => (prev === d.key ? '' : d.key))}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="filter-section">
                  <h4>Temperature &amp; Style</h4>
                  <div className="filter-chips-wrap">
                    <button type="button" className={`chip ${hotOnly ? 'active' : ''}`} onClick={() => { setHotOnly((v) => !v); setIcedOnly(false); }}>Hot Only</button>
                    <button type="button" className={`chip ${icedOnly ? 'active' : ''}`} onClick={() => { setIcedOnly((v) => !v); setHotOnly(false); }}>Iced &amp; Cold</button>
                    <button type="button" className={`chip ${caffeineFree ? 'active' : ''}`} onClick={() => setCaffeineFree((v) => !v)}>Caffeine-Free</button>
                    <button type="button" className={`chip ${bestsellerOnly ? 'active' : ''}`} onClick={() => setBestsellerOnly((v) => !v)}>Signature Only</button>
                    <button type="button" className={`chip ${availableOnly ? 'active' : ''}`} onClick={() => setAvailableOnly((v) => !v)}>In Stock Only</button>
                  </div>
                </div>
                <div className="filter-section">
                  <h4>Maximum Price: <span className="num">₹{maxPrice}{maxPrice === 600 ? '+' : ''}</span></h4>
                  <input
                    type="range"
                    min="200"
                    max="600"
                    step="20"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--brass)' }}
                    aria-label="Maximum price"
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--muted)', marginTop: 4 }}>
                    <span>₹200</span><span>₹400</span><span>₹600+</span>
                  </div>
                </div>
              </div>
              <div className="drawer-foot" style={{ gridTemplateColumns: '1fr 1.4fr', display: 'grid', gap: 10 }}>
                <button type="button" className="btn btn-soft" disabled={!hasFilters} onClick={clearFilters}>
                  Reset All
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setFilterOpen(false)}>
                  Show {items.length} Result{items.length === 1 ? '' : 's'}
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <CustomizeModal
        item={customizeItem}
        onClose={() => setCustomizeItem(null)}
        onConfirm={(payload) => addItem(payload)}
      />
    </main>
  );
}
