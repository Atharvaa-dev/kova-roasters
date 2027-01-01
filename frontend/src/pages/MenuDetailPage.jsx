import { useStartup } from '../api/startup';
import { useEffect, useState, useMemo, useRef, lazy, Suspense } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Heart, Minus, Plus, Trash2, CheckCircle2, Box, Camera, Layers } from 'lucide-react';
import { menuApi, reviewApi } from '../api/client';
import { OPTION_CATALOG } from '../data/options';
import { defaultOptionsFor } from '../data/drinkOptions';
import { DairyNotice, MilkChoice } from '../components/DrinkOptions';
import { calculateUnitPrice } from '../utils/pricing';
import { formatINR, formatDate } from '../utils/format';
import { flyToCart } from '../utils/flyToCart';
import { getDrinkConfig, resolveSupportedDrinkSlug } from '../three/beverage/drinkConfigs';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import CafeImage from '../components/CafeImage';
import RatingStars from '../components/RatingStars';
import ProductCard from '../components/ProductCard';
import CustomizeModal from '../components/CustomizeModal';
import './MenuPages.css';

const ProductViewer3DModal = lazy(() => import('../components/three/ProductViewer3DModal'));
const BeverageExperience = lazy(() => import('../components/three/BeverageExperience'));

export default function MenuDetailPage() {
  const { slug } = useParams();
  const [item, setItem] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState({ extras: [] });
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [customizeItem, setCustomizeItem] = useState(null);
  const [viewerItem, setViewerItem] = useState(null);
  const [mediaTab, setMediaTab] = useState('photos'); // 'photos' | '3d' | 'ingredients'
  const [quotePrice, setQuotePrice] = useState(null);
  const mediaBoxRef = useRef(null);
  const quoteReqRef = useRef(0);

  const { user, isAdmin, favoriteIds, toggleFavorite } = useAuth();
  const ready = useStartup() === 'ready';
  const { addItem } = useCart();
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setQuotePrice(null);
    setReviews([]);
    setReviewsLoading(true);
    menuApi
      .getBySlug(slug)
      .then(async (data) => {
        if (!active) return;
        setItem(data);
        setSelected(defaultOptionsFor(data));
        setMediaTab('photos');
        setQuantity(1);
        setNotes('');
        setLoading(false);
        const revs = await reviewApi.listByItem(data.id).catch(() => []);
        if (active) {
          setReviews(revs);
          setReviewsLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Menu item not found.');
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, [slug]);

  // Refresh availability without resetting a visitor's choices.
  useEffect(() => {
    if (!ready || item?.slug !== slug || !item.sample) return;
    let active = true;
    menuApi.getBySlug(slug).then((live) => {
      if (active) setItem(live);
    }).catch(() => {});
    return () => { active = false; };
  }, [ready, slug, item]);

  // Validate displayed unit price against backend quote endpoint (graceful local fallback while loading)
  useEffect(() => {
    if (!item?.id) return undefined;
    const ctrl = new AbortController();
    const seq = (quoteReqRef.current += 1);
    menuApi
      .quote(item.id, { selectedOptions: selected, quantity }, ctrl.signal)
      .then((res) => {
        if (quoteReqRef.current === seq) setQuotePrice(res.unitPrice);
      })
      .catch(() => {
        if (quoteReqRef.current === seq) setQuotePrice(null);
      });
    return () => ctrl.abort();
  }, [item?.id, selected, quantity, ready]);

  const unitPrice = item
    ? quotePrice ?? calculateUnitPrice(item.price, item.customizationType, selected)
    : 0;

  const distribution = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((r) => {
      counts[r.rating] = (counts[r.rating] || 0) + 1;
    });
    return counts;
  }, [reviews]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!item || !user) return;
    setSubmittingReview(true);
    try {
      await reviewApi.upsert(item.id, { rating: ratingInput, comment: commentInput });
      const [updatedRevs, updatedItem] = await Promise.all([
        reviewApi.listByItem(item.id),
        menuApi.getBySlug(item.slug),
      ]);
      setReviews(updatedRevs);
      setItem(updatedItem);
      setCommentInput('');
      showToast('Thanks for sharing your tasting note!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    try {
      await reviewApi.remove(reviewId);
      const [updatedRevs, updatedItem] = await Promise.all([
        reviewApi.listByItem(item.id),
        menuApi.getBySlug(item.slug),
      ]);
      setReviews(updatedRevs);
      setItem(updatedItem);
      showToast('Review removed.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <main className="container page-shell">
        <div className="skeleton" style={{ height: 420, borderRadius: 24 }} />
      </main>
    );
  }

  if (error || !item) {
    return (
      <main className="container page-shell">
        <div className="empty-state">
          <h2>Item not found</h2>
          <p>{error || 'This cup may have left the seasonal menu.'}</p>
          <Link to="/menu" className="btn btn-primary">
            Back to Menu
          </Link>
        </div>
      </main>
    );
  }

  const type = item.customizationType || 'COFFEE';
  const showSizes = item.customizable && type === 'COFFEE';
  const showBrew = item.customizable && type === 'POUR_OVER';
  const showSweet = item.customizable && (type === 'COFFEE' || type === 'POUR_OVER');
  const showIce = item.customizable && type === 'COFFEE' && item.iced;
  const supported3DKey = resolveSupportedDrinkSlug(item.slug);
  const hasCeramicPreview = ['silky-flat-white', 'cappuccino', 'spiced-jaggery-latte', 'biscoff-cookie-butter-latte', 'uji-ceremonial-matcha-latte'].includes(item.slug);
  const drink3DCfg = supported3DKey ? getDrinkConfig(supported3DKey) : null;
  const extras = item.customizable
    ? OPTION_CATALOG.extras.filter((e) => e.applicableTypes.includes(type))
    : [];
  const soldOut = !item.available || item.stockQuantity <= 0;
  const fav = favoriteIds.includes(item.id);

  return (
    <main className="container page-shell">
      <Link to="/menu" className="breadcrumb">
        <ArrowLeft size={16} /> Back to menu
      </Link>

      {supported3DKey && (
        <div className="detail-media-tabs" role="tablist" aria-label="Product presentation">
          <button
            type="button"
            role="tab"
            aria-selected={mediaTab === 'photos'}
            className={`chip ${mediaTab === 'photos' ? 'active' : ''}`}
            onClick={() => setMediaTab('photos')}
          >
            <Camera size={14} /> Photos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mediaTab === '3d'}
            className={`chip ${mediaTab === '3d' ? 'active' : ''}`}
            onClick={() => setMediaTab('3d')}
          >
            <Box size={14} /> 3D View
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mediaTab === 'ingredients'}
            className={`chip ${mediaTab === 'ingredients' ? 'active' : ''}`}
            onClick={() => setMediaTab('ingredients')}
          >
            <Layers size={14} /> Ingredients
          </button>
        </div>
      )}

      {supported3DKey && mediaTab === '3d' ? (
        <section className="detail-3d-wrap">
          <Suspense fallback={<div className="skeleton" style={{ height: 480, borderRadius: 24 }} />}>
            <BeverageExperience
              variant="full"
              initialDrinkKey={supported3DKey}
              lockToSlug={item.slug}
              hideDrinkSelector
            />
          </Suspense>
        </section>
      ) : (
      <div className="detail-grid">
        {mediaTab === 'ingredients' && drink3DCfg ? (
          <div className="card card-padded detail-ing-card">
            <div className="eyebrow">Layer Breakdown</div>
            <h2 style={{ fontSize: '1.7rem' }}>What goes into your {item.name}</h2>
            <ul className="detail-ing-list">
              {drink3DCfg.layers.map((layer) => (
                <li key={layer.key} className="detail-ing-item">
                  <span className="detail-ing-swatch" style={{ background: layer.color }} aria-hidden="true" />
                  <div>
                    <strong>{layer.label}</strong>
                    <span>{layer.note}</span>
                  </div>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-soft" onClick={() => setMediaTab('3d')}>
              <Box size={15} /> Launch Interactive 3D Customizer
            </button>
          </div>
        ) : (
        <div className="detail-media" ref={mediaBoxRef}>
          <CafeImage src={item.imageUrl} alt={item.name} categoryName={item.categoryName} eager />
        </div>
        )}

        <section className="detail-info">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span className="eyebrow">{item.categoryName}</span>
            <div style={{ display: 'flex', gap: 8 }}>
              {(supported3DKey || hasCeramicPreview) && (
                <button type="button" className="btn btn-soft btn-sm" onClick={() => supported3DKey ? setMediaTab('3d') : setViewerItem(item)}>
                  <Box size={14} /> View in 3D
                </button>
              )}
              <button
                type="button"
                className={`icon-btn ${fav ? 'active' : ''}`}
                style={fav ? { color: '#b8423a', borderColor: '#e4beb9' } : undefined}
                onClick={() => toggleFavorite(item.id)}
                aria-label="Toggle favorite"
              >
                <Heart size={18} fill={fav ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          <h1>{item.name}</h1>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <RatingStars value={item.averageRating} count={item.reviewCount} showValue size={15} />
            {soldOut ? (
              <span className="badge badge-danger">Sold out</span>
            ) : item.stockQuantity <= 8 ? (
              <span className="badge badge-warning">Only {item.stockQuantity} left</span>
            ) : (
              <span className="badge badge-success">Available today</span>
            )}
            {item.bestseller && <span className="badge badge-brass">Signature</span>}
          </div>

          <div className="detail-price">{formatINR(unitPrice)}</div>
          <p style={{ fontSize: '1.02rem', lineHeight: 1.7 }}>{item.description}</p>

          <div className="detail-meta-grid">
            <div className="detail-meta-box">
              <span>Tasting Notes</span>
              <strong>{item.tastingNotes || 'Balanced & clean'}</strong>
            </div>
            <div className="detail-meta-box">
              <span>Origin / Kitchen</span>
              <strong>{item.origin || 'House-made in Worli'}</strong>
            </div>
          </div>

          <div className="detail-custom-card">
            {showSizes && (
              <div className="cust-group">
                <h4>Size</h4>
                <div className="cust-options">
                  {OPTION_CATALOG.sizes.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`cust-opt ${selected.size === opt.key ? 'selected' : ''}`}
                      onClick={() => setSelected((p) => ({ ...p, size: opt.key }))}
                    >
                      {opt.label}
                      {opt.priceDelta > 0 && <small>+{formatINR(opt.priceDelta)}</small>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showBrew && (
              <div className="cust-group">
                <h4>Brew Method</h4>
                <div className="cust-options">
                  {OPTION_CATALOG.brewMethods.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`cust-opt ${selected.brewMethod === opt.key ? 'selected' : ''}`}
                      onClick={() => setSelected((p) => ({ ...p, brewMethod: opt.key }))}
                    >
                      {opt.label}
                      {opt.priceDelta > 0 && <small>+{formatINR(opt.priceDelta)}</small>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <MilkChoice
              item={item}
              value={selected.milk}
              onChange={(milk) => setSelected((prev) => ({ ...prev, milk }))}
            />

            {showIce && (
              <div className="cust-group">
                <h4>Ice Level</h4>
                <div className="cust-options">
                  {OPTION_CATALOG.iceLevels.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`cust-opt ${selected.iceLevel === opt.key ? 'selected' : ''}`}
                      onClick={() => setSelected((p) => ({ ...p, iceLevel: opt.key }))}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showSweet && (
              <div className="cust-group">
                <h4>Sweetness</h4>
                <div className="cust-options">
                  {OPTION_CATALOG.sweetnessLevels.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`cust-opt ${selected.sweetness === opt.key ? 'selected' : ''}`}
                      onClick={() => setSelected((p) => ({ ...p, sweetness: opt.key }))}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {extras.length > 0 && (
              <div className="cust-group">
                <h4>Add-ons</h4>
                <div className="cust-options">
                  {extras.map((opt) => {
                    const active = (selected.extras || []).includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        className={`cust-opt ${active ? 'selected' : ''}`}
                        onClick={() =>
                          setSelected((p) => ({
                            ...p,
                            extras: active
                              ? p.extras.filter((k) => k !== opt.key)
                              : [...(p.extras || []), opt.key],
                          }))
                        }
                      >
                        {opt.label} <small>+{formatINR(opt.priceDelta)}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <DairyNotice item={item} options={selected} />

            <div className="field">
              <label htmlFor="detail-notes">Notes for the bar / kitchen</label>
              <input
                id="detail-notes"
                type="text"
                placeholder="Any preferences?"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="qty-stepper">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  <Minus size={15} />
                </button>
                <span>{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, item.stockQuantity), q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus size={15} />
                </button>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ flex: 1 }}
                disabled={soldOut}
                onClick={async () => {
                  const ok = await addItem({ item, quantity, selectedOptions: selected, notes });
                  if (ok) flyToCart({ imageUrl: item.imageUrl, sourceEl: mediaBoxRef.current });
                }}
              >
                {soldOut ? 'Sold out' : `Add to bag · ${formatINR(unitPrice * quantity)}`}
              </button>
            </div>
          </div>
        </section>
      </div>
      )}

      {/* Reviews */}
      <section className="reviews-section">
        <div className="eyebrow">Tasting Notes</div>
        <h2 style={{ fontSize: '2rem', marginTop: 6 }}>Customer Reviews</h2>

        <div className="reviews-layout">
          <aside className="rating-summary">
            <div>
              <div className="rating-big">
                {item.reviewCount > 0 ? Number(item.averageRating).toFixed(1) : '—'}
              </div>
              <div style={{ marginTop: 6 }}>
                <RatingStars value={item.averageRating} size={16} />
                <span style={{ fontSize: '0.86rem', color: 'var(--muted)', marginLeft: 8 }}>
                  {item.reviewCount} review{item.reviewCount === 1 ? '' : 's'}
                </span>
              </div>
            </div>
            {[5, 4, 3, 2, 1].map((star) => {
              const count = distribution[star] || 0;
              const pct = reviews.length > 0 ? (count / reviews.length) * 100 : 0;
              return (
                <div key={star} className="rating-bar-row">
                  <span>{star}★</span>
                  <div className="rating-bar-track">
                    <div className="rating-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span style={{ textAlign: 'right' }}>{count}</span>
                </div>
              );
            })}
          </aside>

          <div style={{ display: 'grid', gap: 18 }}>
            {user ? (
              <form className="card card-padded" onSubmit={handleReviewSubmit} style={{ display: 'grid', gap: 14 }}>
                <h3 style={{ fontSize: '1.25rem' }}>Leave a review</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: '0.88rem', color: 'var(--muted)' }}>Your rating:</span>
                  <RatingStars value={ratingInput} size={22} interactive onChange={setRatingInput} />
                </div>
                <div className="field">
                  <textarea
                    placeholder="What stood out about the roast, texture, or pairing?"
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <button type="submit" className="btn btn-primary" disabled={submittingReview}>
                    {submittingReview ? 'Saving…' : 'Post Review'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="card card-padded" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <p>Sign in to share your tasting note on {item.name}.</p>
                <Link to="/login" className="btn btn-soft">
                  Sign in
                </Link>
              </div>
            )}

            {reviewsLoading ? (
              <p role="status">Loading reviews…</p>
            ) : reviews.length === 0 ? (
              <div className="empty-state">
                <h3>No reviews yet</h3>
                <p>Be the first to share what you think.</p>
              </div>
            ) : (
              reviews.map((r) => (
                <article key={r.id} className="review-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
                    <div>
                      <strong>{r.userName}</strong>
                      {r.verifiedPurchase && (
                        <span className="badge badge-success" style={{ marginLeft: 8 }}>
                          <CheckCircle2 size={11} /> Verified Order
                        </span>
                      )}
                      <div style={{ fontSize: '0.78rem', color: 'var(--muted-light)', marginTop: 2 }}>
                        {formatDate(r.createdAt)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <RatingStars value={r.rating} size={14} showValue />
                      {(isAdmin || user?.id === r.userId) && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleDeleteReview(r.id)}
                          aria-label="Delete review"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p style={{ color: 'var(--ink-soft)' }}>{r.comment}</p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Pairings */}
      {item.pairings?.length > 0 && (
        <section style={{ marginTop: 72 }}>
          <div className="eyebrow">Pairings</div>
          <h2 style={{ fontSize: '1.9rem', margin: '6px 0 24px' }}>Pairs beautifully with</h2>
          <div className="menu-grid">
            {item.pairings.map((p, idx) => (
              <ProductCard
                key={p.id}
                item={p}
                index={idx}
                isFavorited={favoriteIds.includes(p.id)}
                onToggleFavorite={toggleFavorite}
                onCustomize={setCustomizeItem}
                onQuickAdd={async (it, sourceEl) => {
                  const ok = await addItem({ item: it, quantity: 1, selectedOptions: {} });
                  if (ok) flyToCart({ imageUrl: it.imageUrl, sourceEl });
                }}
              />
            ))}
          </div>
        </section>
      )}

      <CustomizeModal
        item={customizeItem}
        onClose={() => setCustomizeItem(null)}
        onConfirm={(payload) => addItem(payload)}
      />
      {viewerItem && (
        <Suspense fallback={null}>
          <ProductViewer3DModal item={viewerItem} onClose={() => setViewerItem(null)} />
        </Suspense>
      )}
    </main>
  );
}
