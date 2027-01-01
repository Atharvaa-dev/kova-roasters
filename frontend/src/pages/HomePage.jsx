import { useStartup } from '../api/startup';
import { useEffect, useState, useRef, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Box, Camera, CalendarDays, Clock, MapPin, Sparkles } from 'lucide-react';
import { BRAND } from '../config/brand';
import { menuApi, reviewApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { flyToCart } from '../utils/flyToCart';
import ProductCard from '../components/ProductCard';
import CustomizeModal from '../components/CustomizeModal';
import RatingStars from '../components/RatingStars';
import './HomePage.css';

const BrewGuide = lazy(() => import('../components/BrewGuide'));
const CoffeeStoryScroll = lazy(() => import('../components/CoffeeStoryScroll'));
const CafeHero3D = lazy(() => import('../components/CafeHero3D'));
const BeverageExperience = lazy(() => import('../components/three/BeverageExperience'));

// Load each section independently so a jump to the brewing guide doesn't start WebGL.
function useNearViewport() {
  const ref = useRef(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (near || !ref.current) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNear(true);
        io.disconnect();
      }
    }, { rootMargin: '240px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);
  return [ref, near];
}

export default function HomePage() {
  const [signatures, setSignatures] = useState(null);
  const [guestNotes, setGuestNotes] = useState([]);
  const [customizeItem, setCustomizeItem] = useState(null);
  const [brewTab, setBrewTab] = useState('story');
  const [expRef, showExp3D] = useNearViewport();
  const [storyRef, showStory] = useNearViewport();
  const [visitRef, showReviews] = useNearViewport();
  const ready = useStartup() === 'ready';
  const [interactive, setInteractive] = useState(false);
  const [reviewItems, setReviewItems] = useState([]);
  const { favoriteIds, toggleFavorite } = useAuth();
  const { addItem } = useCart();

  useEffect(() => {
    let active = true;
    async function load() {
      const feat = await menuApi.getFeatured().catch(() => []);
      if (!active) return;
      const drinks = feat.filter((x) => !['breakfast-toasts', 'bowls-plates', 'bakery-desserts'].includes(x.categorySlug));
      const targets = ['sea-salt-mocha', 'citrus-cold-brew', 'brown-butter-sea-salt-brownie'];
      const matched = targets.map((slug) => feat.find((f) => f.slug === slug)).filter(Boolean);
      setSignatures(drinks.slice(0, 4));
      setReviewItems(matched);
    }
    load();
    return () => { active = false; };
  }, [ready]);

  useEffect(() => {
    if (!showReviews || !reviewItems.length) return;
    let active = true;
    Promise.all(reviewItems.map((item) => reviewApi.listByItem(item.id).catch(() => [])))
      .then((lists) => {
        if (active) setGuestNotes(lists.map((list) => list[0]).filter(Boolean));
      });
    return () => { active = false; };
  }, [showReviews, reviewItems]);

  return (
    <main id="main-content">
      <section className={interactive ? 'hero-section is-interactive' : 'hero-section'}>
        <picture className="hero-art">
          <source media="(max-width: 760px)" srcSet="/images/kova-morning-mobile.webp" />
          <img src="/images/kova-morning.webp" width="1851" height="849" alt="" fetchPriority="high" />
        </picture>
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="eyebrow">Worli Seaface · Mumbai</div>
            <h1>Indian coffee. <em>Slow mornings.</em></h1>
            <p className="hero-lead">Small-batch roasts from Chikmagalur and Coorg, served with fresh sourdough by the sea.</p>
            <div className="hero-ctas">
              <Link to="/menu" className="btn btn-lg hero-order">
                Explore Menu <ArrowRight size={17} />
              </Link>
              <Link to="/reserve" className="btn btn-lg hero-reserve">
                <CalendarDays size={17} /> Reserve a Table
              </Link>
            </div>
            <div className="hero-hours"><Clock size={15} /> {BRAND.hours}</div>
          </div>
          <div className="hero-stage">
            {interactive && (
              <Suspense fallback={<span role="status">Loading 3D cup…</span>}>
                <CafeHero3D />
              </Suspense>
            )}
            <button className="btn hero-toggle" type="button" onClick={() => setInteractive(!interactive)}>
              {interactive ? <Camera size={16} /> : <Box size={16} />}
              {interactive ? 'View photo' : 'View in 3D'}
            </button>
          </div>
        </div>
      </section>

      {/* 2. Signature Coffee Collection (4 balanced cards) */}
      {signatures?.length !== 0 && <section className="home-section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">Featured Collection</div>
              <h2>Signature Beverages</h2>
            </div>
            <Link to="/menu" className="btn btn-soft">
              View Full Menu <ArrowRight size={15} />
            </Link>
          </div>
          <div className="menu-grid signature-grid">
            {!signatures && Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="skeleton signature-loading" aria-hidden="true" />
            ))}
            {signatures?.map((item, idx) => (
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
        </div>
      </section>}

      {/* 2B. THE KOVA EXPERIENCE — Lazy Viewport-Initialized Interactive 3D Beverage */}
      <section className="home-section tinted" ref={expRef} id="kova-experience">
        <div className="container">
          {showExp3D ? (
            <Suspense fallback={<div className="skeleton" style={{ height: 480, borderRadius: 24 }} />}>
              <BeverageExperience variant="compact" initialDrinkKey="mocha" />
            </Suspense>
          ) : (
            <div className="skeleton" style={{ height: 420, borderRadius: 24 }} />
          )}
        </div>
      </section>

      {/* 3. Our Coffee Story (Editorial Asymmetric Layout) */}
      <section className="home-section" id="our-story">
        <div className="container story-editorial-grid">
          <div className="story-media-pair">
            <div className="story-img-tall">
              <img src="/images/story-plantation.webp" alt="High-altitude Indian shade-grown coffee estate" loading="lazy" />
            </div>
            <div className="story-img-short">
              <img src="/images/story-roasting.webp" alt="Small-batch artisan coffee roasting" loading="lazy" />
            </div>
          </div>
          <div className="story-copy">
            <div className="eyebrow">Our Coffee Story</div>
            <h2 style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.9rem)', marginTop: 8 }}>
              Small-batch Indian estates, roasted gently every week.
            </h2>
            <p>
              We source traceable Arabica micro-lots from Chikmagalur, Coorg, and Ratnagiri,
              roasting in small batches to protect delicate stone-fruit aromatics, toasted cocoa,
              and natural sweetness.
            </p>
            <div className="origin-points">
              <div>
                <strong>Chikmagalur · 1,350 m</strong>
                <span>Washed lots with jasmine &amp; white peach.</span>
              </div>
              <div>
                <strong>Ratnagiri Estate</strong>
                <span>Sun-dried naturals with bright citrus &amp; cacao.</span>
              </div>
              <div>
                <strong>Roasted Weekly</strong>
                <span>Balanced profiles crafted for espresso &amp; filter.</span>
              </div>
              <div>
                <strong>All-Day Kitchen</strong>
                <span>Warm sourdough plates &amp; brown-butter bakes.</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 24 }}>
              <Link to="/story" className="btn btn-primary">
                Discover Our Story <ArrowRight size={15} />
              </Link>
              <Link to="/assistant" className="btn btn-soft">
                <Sparkles size={15} /> Find Your Brew
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Interactive Brewing Experience (5-Chapter Story | Pour-Over Timer) */}
      <section className="home-section tinted" id="coffee-story" ref={storyRef}>
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">Craftsmanship</div>
              <h2>Interactive brewing experience</h2>
            </div>
            <div className="brew-exp-tabs" role="tablist" aria-label="Brewing views">
              <button
                type="button"
                role="tab"
                aria-selected={brewTab === 'story'}
                className={`chip ${brewTab === 'story' ? 'active' : ''}`}
                style={{ border: 0 }}
                onClick={() => setBrewTab('story')}
              >
                5-Step Story
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={brewTab === 'timer'}
                className={`chip ${brewTab === 'timer' ? 'active' : ''}`}
                style={{ border: 0 }}
                onClick={() => setBrewTab('timer')}
              >
                Pour-Over Timer
              </button>
            </div>
          </div>

          {showStory ? (
            <Suspense fallback={<div className="skeleton" style={{ height: 420 }} />}>
              {brewTab === 'story' ? <CoffeeStoryScroll embedded /> : <BrewGuide />}
            </Suspense>
          ) : <div style={{ height: 420 }} aria-hidden="true" />}
        </div>
      </section>

      {/* 5. Café Atmosphere & Reservations */}
      <section className="home-section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="eyebrow">Atmosphere &amp; Interiors</div>
              <h2>Designed for unhurried mornings</h2>
            </div>
            <Link to="/reserve" className="btn btn-soft">
              View Floor Plan <ArrowRight size={15} />
            </Link>
          </div>
          <div className="bento-grid">
            <article className="bento-card span-2">
              <img src="/images/interior-main.webp" alt="Kova Roasters warm sunlit interior" loading="lazy" />
              <div className="bento-overlay">
                <h3>Main Roastery Lounge</h3>
                <p>Oak counters, warm lighting &amp; quiet acoustics.</p>
              </div>
            </article>
            <article className="bento-card">
              <img src="/images/interior-seating.webp" alt="Quiet café reading booths" loading="lazy" />
              <div className="bento-overlay">
                <h3>Quiet Work Booths</h3>
                <p>Natural light &amp; power at every table.</p>
              </div>
            </article>
            <article className="bento-card">
              <img src="/images/interior-outdoor.webp" alt="Shaded outdoor courtyard café patio" loading="lazy" />
              <div className="bento-overlay">
                <h3>Garden Courtyard</h3>
                <p>Breezy outdoor patio seating.</p>
              </div>
            </article>
          </div>

          <div className="visit-strip" ref={visitRef}>
            <div>
              <h3>Save your window seat</h3>
              <p>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Clock size={15} /> {BRAND.hours}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={15} /> {BRAND.neighborhood}
                </span>
              </p>
            </div>
            <Link to="/reserve" className="btn btn-brass btn-lg">
              Reserve a Table <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* 6. Customer Testimonials (Real DB reviews) */}
      {guestNotes.length > 0 && (
        <section className="home-section tinted">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="eyebrow">Guest Notes</div>
                <h2>Voices from the bar</h2>
              </div>
              <Link to="/account" className="btn btn-soft">
                Kova Reserve Rewards <ArrowRight size={15} />
              </Link>
            </div>
            <div className="notes-grid">
              {guestNotes.map((r) => (
                <article key={r.id} className="note-card">
                  <RatingStars value={r.rating} size={14} />
                  <p>“{r.comment}”</p>
                  <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                    <strong style={{ color: 'var(--ink)' }}>{r.userName}</strong>
                    {r.verifiedPurchase && (
                      <span className="badge badge-success" style={{ marginLeft: 8 }}>Verified</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <CustomizeModal
        item={customizeItem}
        onClose={() => setCustomizeItem(null)}
        onConfirm={(payload) => addItem(payload)}
      />
    </main>
  );
}
