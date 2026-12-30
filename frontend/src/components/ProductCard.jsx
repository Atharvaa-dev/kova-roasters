import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Plus, SlidersHorizontal, Snowflake } from 'lucide-react';
import { motion } from 'framer-motion';
import CafeImage from './CafeImage';
import RatingStars from './RatingStars';
import { formatINR } from '../utils/format';

const TAG_META = {
  VEG: { label: 'Veg', cls: 'veg' },
  VEGAN: { label: 'Vegan', cls: 'vegan' },
  EGG: { label: 'Egg', cls: 'egg' },
  NON_VEG: { label: 'Non-Veg', cls: 'non-veg' },
};

export default function ProductCard({
  item,
  isFavorited = false,
  onToggleFavorite,
  onCustomize,
  onQuickAdd,
  index = 0,
}) {
  const mediaRef = useRef(null);
  const soldOut = !item.available || item.stockQuantity <= 0;
  const lowStock = !soldOut && item.stockQuantity > 0 && item.stockQuantity <= 8;

  // Single primary badge max for calm luxury presentation
  const primaryBadge = soldOut
    ? { label: 'Sold out', cls: 'badge-danger' }
    : item.bestseller
    ? { label: 'Signature', cls: 'badge-brass' }
    : item.iced
    ? { label: 'Iced', cls: 'badge-info', iced: true }
    : null;

  return (
    <motion.article
      className="product-card"
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.03, 0.18), ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="product-card-media" ref={mediaRef}>
        <Link to={`/menu/${item.slug}`} aria-label={`View ${item.name}`}>
          <CafeImage src={item.imageUrl} alt={item.name} categoryName={item.categoryName} />
        </Link>
        {primaryBadge && (
          <div className="product-card-badges">
            <span className={`badge ${primaryBadge.cls}`}>
              {primaryBadge.iced && <Snowflake size={10} />}
              {primaryBadge.label}
            </span>
          </div>
        )}
        <button
          type="button"
          className={`fav-pill ${isFavorited ? 'active' : ''}`}
          aria-label={isFavorited ? `Remove ${item.name} from favorites` : `Save ${item.name}`}
          onClick={() => onToggleFavorite?.(item.id)}
        >
          <Heart size={15} fill={isFavorited ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="product-card-body">
        <div className="product-card-top">
          <Link to={`/menu/${item.slug}`} className="product-card-title">
            {item.name}
          </Link>
          <RatingStars value={item.averageRating} count={item.reviewCount} showValue size={12} />
        </div>

        <p className="product-card-desc">{item.description}</p>

        <div className="product-card-tags">
          {(item.dietaryTags || []).slice(0, 2).map((tag) => {
            const meta = TAG_META[tag] || { label: tag, cls: '' };
            return (
              <span key={tag} className={`diet-dot ${meta.cls}`}>
                {meta.label}
              </span>
            );
          })}
          {lowStock && <span className="diet-dot egg">Only {item.stockQuantity} left</span>}
        </div>

        <div className="product-card-foot">
          <span className="product-price">{formatINR(item.price)}</span>
          <div className="product-actions">
            {item.customizable && (
              <button
                type="button"
                className="btn btn-soft btn-sm"
                disabled={soldOut}
                onClick={() => onCustomize?.(item)}
                title={`Customize ${item.name}`}
                aria-label={`Customize ${item.name}`}
              >
                <SlidersHorizontal size={14} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={soldOut}
              onClick={() => onQuickAdd?.(item, mediaRef.current)}
            >
              <Plus size={14} /> Add
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
