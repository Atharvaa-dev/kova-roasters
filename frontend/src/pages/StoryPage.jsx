import { lazy, Suspense, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CalendarDays, Sparkles, X } from 'lucide-react';
import CoffeeStoryScroll from '../components/CoffeeStoryScroll';
import FaqAccordion from '../components/FaqAccordion';
import './HomePage.css';
import './StoryPage.css';

const BeverageExperience = lazy(() => import('../components/three/BeverageExperience'));

const ORIGINS = [
  {
    name: 'Chikmagalur',
    meta: '1,350 m · Washed Arabica',
    copy: 'Shade-grown under pepper vines for bright jasmine aromatics, soft stone-fruit sweetness, and a clean finish.',
    image: '/images/story-beans.webp',
    alt: 'Roasted Chikmagalur coffee beans',
  },
  {
    name: 'Ratnagiri Estate',
    meta: 'Natural Process',
    copy: 'Sun-dried whole cherries delivering lively Seville orange notes, natural sweetness, and deep cocoa character.',
    image: '/images/packaging-bags.webp',
    alt: 'Kova Roasters single-origin coffee bags',
  },
  {
    name: 'Baba Budangiri & Coorg',
    meta: 'Our Signature Espresso',
    copy: 'Balanced medium roast prized for toasted hazelnut, dark cacao, and a velvety, lingering crema.',
    image: '/images/story-roasting.webp',
    alt: 'Small-batch roasted coffee beans',
  },
];

const CRAFT_FEATURES = [
  {
    num: '01',
    title: '9-Bar Espresso',
    copy: 'Rich, balanced espresso pulled steadily into warmed ceramic cups for a smooth and velvety finish.',
  },
  {
    num: '02',
    title: '18-Hour Cold Brew',
    copy: 'Slowly steeped for a refreshing, low-acidity cup with natural chocolate warmth.',
  },
  {
    num: '03',
    title: 'Manual Brewing',
    copy: 'Origami, Chemex, AeroPress, and French Press carefully brewed, one cup at a time.',
  },
  {
    num: '04',
    title: 'All-Day Kitchen',
    copy: 'Fresh bakes, sourdough breakfasts, wholesome bowls, and comforting café favourites.',
  },
];

const GALLERY = [
  {
    src: '/images/interior-seating.webp',
    alt: 'Warm timber reading tables and natural light inside Kova Roasters',
    cls: 'gallery-primary',
  },
  {
    src: '/images/chemex-carafe.webp',
    alt: 'Freshly brewed manual pour-over Chemex carafe',
    cls: 'gallery-small',
  },
  {
    src: '/images/butter-croissant.webp',
    alt: 'Golden laminated butter croissant baked fresh every morning',
    cls: 'gallery-small',
  },
  {
    src: '/images/interior-outdoor.webp',
    alt: 'Shaded outdoor courtyard café seating at Kova Roasters',
    cls: 'gallery-wide',
  },
];

export default function StoryPage() {
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    if (!lightbox) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setLightbox(null); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [lightbox]);

  return (
    <main id="main-content" className="story-page">
      {/* 01 — Cinematic Story Hero */}
      <section className="st-hero">
        <div className="container st-hero-grid">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="eyebrow">Our Story</div>
            <h1>
              From Indian Estates to <em>Your Cup.</em>
            </h1>
            <p className="st-hero-sub">
              Every coffee has a story. Ours begins in the hills of India.
            </p>
            <p className="st-hero-desc">
              Discover the places, small-batch roasting, and quiet brewing rituals behind every cup
              poured at Kova Roasters.
            </p>
            <div className="st-hero-rule" aria-hidden="true" />
            <div className="st-hero-ctas">
              <Link to="/menu" className="btn btn-primary btn-lg">
                Explore Our Coffee <ArrowRight size={17} />
              </Link>
              <Link to="/reserve" className="btn btn-soft btn-lg">
                <CalendarDays size={17} /> Visit Our Café
              </Link>
            </div>
          </motion.div>

          <motion.div
            className="st-hero-media"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          >
            <img
              src="/images/interior-main.webp"
              alt="Warm sunlit interior of Kova Roasters café"
              loading="eager"
            />
          </motion.div>
        </div>
      </section>

      {/* 02 — Where Our Coffee Begins */}
      <section className="st-section tinted">
        <div className="container st-begins-grid">
          <motion.div
            className="st-begins-media"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <img
              src="/images/story-plantation.webp"
              alt="Lush shade-grown coffee plantations in southern India"
              loading="lazy"
            />
          </motion.div>
          <div className="st-begins-copy">
            <div className="eyebrow">Where It Starts</div>
            <h2>Where Our Coffee Begins</h2>
            <p>
              From the coffee-growing hills of southern India to the warmth of your morning cup,
              every step shapes the flavour you experience.
            </p>
            <p>
              We work closely around seasonal Indian harvests — selecting clean, vibrant coffees
              from Chikmagalur, Coorg, Baba Budangiri, and Ratnagiri Estate, then roasting gently
              in small batches every week so natural sweetness shines through.
            </p>
            <div className="st-begins-rule" aria-hidden="true" />
            <div className="st-begins-meta">
              <span><strong>4 Regions</strong>Southern Indian single origins</span>
              <span><strong>Weekly Roasts</strong>Small batches profiled for clarity</span>
            </div>
          </div>
        </div>
      </section>

      {/* 03 — Our Coffee Origins (borderless editorial showcase) */}
      <section className="st-section">
        <div className="container">
          <div className="st-head">
            <div>
              <div className="eyebrow">Our Origins</div>
              <h2>Grown slowly, roasted gently</h2>
            </div>
            <p className="st-head-aside">
              Each region brings its own aroma, texture, and character to our espresso bar and manual
              pour-over menu.
            </p>
          </div>

          <div className="st-origins-grid">
            {ORIGINS.map((o) => (
              <article key={o.name} className="st-origin-item">
                <div className="st-origin-media">
                  <img src={o.image} alt={o.alt} loading="lazy" />
                </div>
                <span className="st-origin-meta">{o.meta}</span>
                <h3>{o.name}</h3>
                <p>{o.copy}</p>
              </article>
            ))}
          </div>

          <div className="st-roasting-note">
            <strong>Small-Batch Roasting</strong>
            <span>
              Every coffee is roasted in small weekly runs and rested before service — keeping each
              cup balanced, aromatic, and free of bitter scorch.
            </span>
          </div>
        </div>
      </section>

      {/* 04 — The Art of Brewing (numbered hairline list, zero boxes) */}
      <section className="st-section tinted">
        <div className="container st-craft-grid">
          <div className="st-craft-media">
            <img
              src="/images/story-barista.webp"
              alt="Barista pouring handcrafted specialty coffee"
              loading="lazy"
            />
          </div>
          <div className="st-craft-content">
            <div className="eyebrow">Our Craft</div>
            <h2>The Art of Brewing</h2>
            <p className="st-craft-lead">
              Every drink and plate on our bar follows calm, measured rituals designed to bring out
              honest flavour in every serving.
            </p>

            <div className="craft-pillars">
              {CRAFT_FEATURES.map((f) => (
                <div key={f.num} className="craft-pillar">
                  <span className="craft-num num">{f.num}</span>
                  <div>
                    <strong>{f.title}</strong>
                    <span>{f.copy}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 05 — Inside Your Coffee (Real interactive Three.js beverage model) */}
      <section className="st-section" id="inside-coffee">
        <div className="container">
          <Suspense
            fallback={
              <div className="skeleton" style={{ height: 480, borderRadius: 20 }} />
            }
          >
            <BeverageExperience variant="editorial" />
          </Suspense>
        </div>
      </section>

      {/* 06 — From Bean to Cup (Borderless vertical editorial timeline) */}
      <section className="st-section tinted">
        <div className="container">
          <div className="st-head">
            <div>
              <div className="eyebrow">The Journey</div>
              <h2>From Bean to Cup</h2>
            </div>
            <p className="st-head-aside">
              Follow the five quiet stages that turn shade-grown cherries into your finished pour.
            </p>
          </div>
          <CoffeeStoryScroll embedded />
        </div>
      </section>

      {/* 07 — Behind the Bar (Asymmetrical editorial gallery) */}
      <section className="st-section">
        <div className="container">
          <div className="st-head">
            <div>
              <div className="eyebrow">Everyday Rituals</div>
              <h2>Behind the Bar</h2>
            </div>
            <p className="st-head-aside">
              A closer look at the spaces, details, and warm daily moments that bring Kova Roasters
              to life.
            </p>
          </div>
          <div className="st-gallery">
            {GALLERY.map((g) => (
              <button
                key={g.src}
                type="button"
                className={`st-gallery-btn ${g.cls}`}
                onClick={() => setLightbox(g)}
                aria-label={`View larger image: ${g.alt}`}
              >
                <img src={g.src} alt={g.alt} loading="lazy" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 08 — Your Questions, Answered (2-column borderless FAQ) */}
      <section className="st-section tinted">
        <div className="container st-faq-grid">
          <div className="st-faq-intro">
            <div className="eyebrow">Before You Visit</div>
            <h2>Your Questions, Answered</h2>
            <p>Everything you need to know before your next cup or table booking.</p>
            <Link to="/reserve" className="btn btn-soft btn-sm" style={{ marginTop: 20 }}>
              Plan Your Visit
            </Link>
          </div>
          <FaqAccordion />
        </div>
      </section>

      {/* 09 — Cinematic Closing CTA */}
      <section className="st-closing" aria-label="Find your perfect coffee">
        <img
          src="/images/interior-main.webp"
          alt=""
          className="st-closing-bg"
          aria-hidden="true"
          loading="lazy"
        />
        <div className="st-closing-overlay" aria-hidden="true" />
        <div className="container st-closing-inner">
          <span className="eyebrow plain" style={{ color: 'var(--brass-light)' }}>
            Your Next Cup Awaits
          </span>
          <h2>Find Your Perfect Coffee.</h2>
          <p>
            Tell us what you love, and we&apos;ll help you discover your next favourite coffee —
            whether bold, creamy, or refreshing.
          </p>
          <div className="st-closing-ctas">
            <Link to="/assistant" className="btn btn-brass btn-lg">
              <Sparkles size={16} /> Find Your Brew
            </Link>
            <Link to="/menu" className="btn btn-soft btn-lg st-ghost-light">
              Explore Menu
            </Link>
          </div>
        </div>
      </section>

      {/* Accessible Lightbox */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            className="modal-backdrop no-print"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightbox(null)}
          >
            <motion.div
              className="st-lightbox"
              role="dialog"
              aria-modal="true"
              aria-label={lightbox.alt}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="icon-btn st-lightbox-close"
                onClick={() => setLightbox(null)}
                aria-label="Close image preview"
              >
                <X size={18} />
              </button>
              <img src={lightbox.src} alt={lightbox.alt} />
              <p>{lightbox.alt}</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
