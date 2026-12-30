import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { favoriteApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';
import CustomizeModal from '../components/CustomizeModal';
import './MenuPages.css';

export default function FavoritesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [customizeItem, setCustomizeItem] = useState(null);
  const { favoriteIds, toggleFavorite } = useAuth();
  const { addItem } = useCart();

  useEffect(() => {
    setLoading(true);
    favoriteApi
      .list()
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [favoriteIds.length]);

  return (
    <main className="container page-shell">
      <div className="page-header">
        <div>
          <div className="eyebrow">Your Ritual</div>
          <h1>Saved favorites</h1>
          <p>Quick access to the pours and plates you come back for.</p>
        </div>
      </div>

      {loading ? (
        <div className="menu-grid">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 320, borderRadius: 16 }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Heart size={24} />
          </div>
          <h3>No favorites saved yet</h3>
          <p>Tap the heart on any drink or dish to keep it close.</p>
          <Link to="/menu" className="btn btn-primary">
            Explore Menu
          </Link>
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
              onQuickAdd={(it) => addItem({ item: it, quantity: 1, selectedOptions: {} })}
            />
          ))}
        </div>
      )}

      <CustomizeModal
        item={customizeItem}
        onClose={() => setCustomizeItem(null)}
        onConfirm={(payload) => addItem(payload)}
      />
    </main>
  );
}
