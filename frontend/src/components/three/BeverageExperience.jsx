import { useStartup } from '../../api/startup';
import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RotateCcw,
  Layers,
  Minimize2,
  Play,
  SkipForward,
  Volume2,
  VolumeX,
  Heart,
  ShoppingBag,
  ZoomIn,
  ZoomOut,
  ArrowRight,
  SlidersHorizontal,
  Sparkles,
  Eye,
  Minus,
  Plus,
} from 'lucide-react';
import { menuApi } from '../../api/client';
import { OPTION_CATALOG } from '../../data/options';
import { formatINR } from '../../utils/format';
import { flyToCart } from '../../utils/flyToCart';
import { playBrewCue } from '../../utils/brewAudio';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import {
  BEVERAGE_CONFIGS,
  BEVERAGE_KEYS,
  BREW_EXTRA_KEYS,
  getDrinkConfig,
} from '../../three/beverage/drinkConfigs';
import { createBeverageScene } from '../../three/beverage/createBeverageScene';
import RatingStars from '../RatingStars';
import { DairyNotice } from '../DrinkOptions';
import './BeverageExperience.css';

const BREW_STAGE_LABELS = {
  glass: 'Preparing chilled glass…',
  cup: 'Warming the cup…',
  base: 'Pouring base layer…',
  espresso: 'Pulling 9-bar espresso…',
  matcha: 'Floating whisked Uji matcha…',
  milk: 'Swirling barista milk…',
  ice: 'Dropping crystal ice…',
  topping: 'Finishing garnish & cream…',
  done: 'Ready to enjoy',
};

const MODES = [
  { key: 'COMPLETE', label: 'Complete', icon: Eye },
  { key: 'EXPLODED', label: 'Exploded', icon: Layers },
  { key: 'CUSTOMIZED', label: 'Customize', icon: SlidersHorizontal },
];

export default function BeverageExperience({
  variant = 'full', // 'full' | 'compact' | 'editorial'
  initialDrinkKey = 'mocha',
  hideDrinkSelector = false,
  lockToSlug = null,
}) {
  const lockedCfg = lockToSlug ? getDrinkConfig(lockToSlug) : null;
  const startKey = lockedCfg ? lockedCfg.key : BEVERAGE_CONFIGS[initialDrinkKey] ? initialDrinkKey : 'mocha';

  const [drinkKey, setDrinkKey] = useState(startKey);
  const [mode, setMode] = useState('COMPLETE'); // COMPLETE | EXPLODED | INSPECT | CUSTOMIZED
  const [selectedLayerKey, setSelectedLayerKey] = useState(null);
  const [optionsByDrink, setOptionsByDrink] = useState(() => ({
    mocha: { ...BEVERAGE_CONFIGS.mocha.defaultOptions },
    coldbrew: { ...BEVERAGE_CONFIGS.coldbrew.defaultOptions },
    matcha: { ...BEVERAGE_CONFIGS.matcha.defaultOptions },
  }));
  const [quantity, setQuantity] = useState(1);
  const [productsBySlug, setProductsBySlug] = useState({});
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [webglFailed, setWebglFailed] = useState(false);
  const [projectedLabels, setProjectedLabels] = useState([]);
  const [layerMeta, setLayerMeta] = useState(() => BEVERAGE_CONFIGS[startKey].layers);
  const [brewState, setBrewState] = useState({ playing: false, stage: 'idle', progress: 0 });
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [qualityPref, setQualityPref] = useState('AUTO');
  const [adding, setAdding] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 769 : true
  );

  const mountRef = useRef(null);
  const stageRef = useRef(null);
  const controllerRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const quoteSeqRef = useRef(0);
  const optsInitRef = useRef(false);

  const ready = useStartup() === 'ready';
  const { isDark } = useTheme();
  const { favoriteIds, toggleFavorite } = useAuth();
  const { addItem } = useCart();

  const drink = BEVERAGE_CONFIGS[drinkKey] || BEVERAGE_CONFIGS.mocha;
  const currentOptions = optionsByDrink[drinkKey] || drink.defaultOptions;
  const product = productsBySlug[drink.slug] || null;
  const isSoldOut = product ? !product.available || product.stockQuantity <= 0 : false;
  const isFav = product ? favoriteIds.includes(product.id) : false;

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 769);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Load real backend product records by exact slug
  useEffect(() => {
    let active = true;
    setCatalogLoading(true);
    setCatalogError('');
    menuApi
      .getMenu({ size: 50 })
      .then((res) => {
        if (!active) return;
        const map = {};
        (res?.content || []).forEach((it) => {
          map[it.slug] = it;
        });
        setProductsBySlug(map);
      })
      .catch((err) => {
        if (active) setCatalogError(err?.message || 'Unable to load live menu pricing right now.');
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ready]);

  // Fetch server-validated price quote with AbortController + sequence guard
  useEffect(() => {
    if (!product?.id) {
      setQuote(null);
      return undefined;
    }
    const controller = new AbortController();
    const reqId = (quoteSeqRef.current += 1);
    setQuoteLoading(true);
    setQuoteError('');
    menuApi
      .quote(product.id, { selectedOptions: currentOptions, quantity }, controller.signal)
      .then((res) => {
        if (quoteSeqRef.current !== reqId) return;
        setQuote(res);
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || quoteSeqRef.current !== reqId) return;
        setQuote(null);
        setQuoteError(err?.message || 'Could not validate price with the server.');
      })
      .finally(() => {
        if (quoteSeqRef.current === reqId) setQuoteLoading(false);
      });
    return () => controller.abort();
  }, [product?.id, currentOptions, quantity, ready]);

  // Mount ONE reusable WebGL scene controller across all drink switches
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let ctrl;
    try {
      ctrl = createBeverageScene({
        container,
        initialDrink: BEVERAGE_CONFIGS[startKey],
        initialOptions: BEVERAGE_CONFIGS[startKey].defaultOptions,
        isDark,
        qualityPref,
        onSelectLayer: (layerKey) => {
          setSelectedLayerKey((prev) => {
            const next = prev === layerKey ? null : layerKey;
            if (next) {
              setMode('INSPECT');
              ctrl?.setMode('INSPECT', next);
            } else {
              setMode('EXPLODED');
              ctrl?.setMode('EXPLODED', null);
            }
            return next;
          });
        },
        onLabelsUpdate: (labels) => setProjectedLabels(labels),
        onBrewStateChange: (st) => setBrewState(st),
        onSoundCue: (cue) => playBrewCue(cue, soundEnabledRef.current),
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    controllerRef.current = ctrl;
    setLayerMeta(ctrl.getLayerMeta());
    optsInitRef.current = true;

    return () => {
      ctrl.dispose();
      controllerRef.current = null;
      optsInitRef.current = false;
    };
    // Intentionally mounted once per component lifecycle — drink/options/theme updates reuse this scene!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronize theme cleanly
  useEffect(() => {
    controllerRef.current?.setTheme(isDark);
  }, [isDark]);

  // Synchronize graphics quality cleanly
  useEffect(() => {
    controllerRef.current?.setQuality(qualityPref);
  }, [qualityPref]);

  const optionsSignature = useMemo(() => JSON.stringify(currentOptions), [currentOptions]);
  const prevOptSigRef = useRef(optionsSignature);

  // Synchronize drink switch smoothly without tearing down WebGL
  const prevDrinkRef = useRef(startKey);
  useEffect(() => {
    if (!controllerRef.current || prevDrinkRef.current === drinkKey) return;
    prevDrinkRef.current = drinkKey;
    setSelectedLayerKey(null);
    setQuantity(1);
    setBrewState({ playing: false, stage: 'idle', progress: 0 });
    prevOptSigRef.current = optionsSignature;
    controllerRef.current.setDrink(drink, currentOptions);
    const timer = window.setTimeout(() => {
      if (controllerRef.current) setLayerMeta(controllerRef.current.getLayerMeta());
    }, 340);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drinkKey]);

  // Synchronize live customization options directly to 3D beverage geometry
  useEffect(() => {
    if (!optsInitRef.current || !controllerRef.current) return;
    if (prevOptSigRef.current === optionsSignature) return;
    prevOptSigRef.current = optionsSignature;
    controllerRef.current.updateOptions(currentOptions);
    setLayerMeta(controllerRef.current.getLayerMeta());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionsSignature]);

  const changeMode = useCallback((nextMode) => {
    setMode(nextMode);
    if (nextMode !== 'INSPECT') setSelectedLayerKey(null);
    controllerRef.current?.setMode(nextMode === 'CUSTOMIZED' ? 'COMPLETE' : nextMode, null);
  }, []);

  const handleSelectLayer = useCallback(
    (key) => {
      setSelectedLayerKey((prev) => {
        const next = prev === key ? null : key;
        if (next) {
          setMode('INSPECT');
          controllerRef.current?.setMode('INSPECT', next);
        } else {
          setMode('EXPLODED');
          controllerRef.current?.setMode('EXPLODED', null);
        }
        return next;
      });
    },
    []
  );

  const updateOptionField = useCallback(
    (field, value) => {
      setOptionsByDrink((prev) => ({
        ...prev,
        [drinkKey]: { ...(prev[drinkKey] || drink.defaultOptions), [field]: value },
      }));
    },
    [drinkKey, drink.defaultOptions]
  );

  const toggleExtra = useCallback(
    (extraKey) => {
      setOptionsByDrink((prev) => {
        const cur = prev[drinkKey] || drink.defaultOptions;
        const list = Array.isArray(cur.extras) ? cur.extras : [];
        return {
          ...prev,
          [drinkKey]: {
            ...cur,
            extras: list.includes(extraKey)
              ? list.filter((k) => k !== extraKey)
              : [...list, extraKey],
          },
        };
      });
    },
    [drinkKey, drink.defaultOptions]
  );

  const handleAddToBag = async () => {
    if (!product || isSoldOut || adding) return;
    setAdding(true);
    try {
      const ok = await addItem({
        item: product,
        quantity,
        selectedOptions: currentOptions,
        openAfter: false,
      });
      if (ok) {
        flyToCart({ imageUrl: product.imageUrl || drink.fallbackImg, sourceEl: stageRef.current });
      }
    } finally {
      setAdding(false);
    }
  };

  const activeLayerObj = layerMeta.find((l) => l.key === selectedLayerKey) || null;
  const availableExtras = OPTION_CATALOG.extras.filter(
    (e) => e.applicableTypes.includes('COFFEE') && BREW_EXTRA_KEYS.includes(e.key)
  );
  const displayTotal = quote?.lineTotal ?? null;

  return (
    <div className={`bev-exp bev-exp-${variant}`}>
      {/* Left column: Drink info, selector, modes, live customization / legend, price & actions */}
      <div className="bev-exp-info">
        <div className="eyebrow">
          {variant === 'compact'
            ? 'The Kova Experience'
            : variant === 'editorial'
            ? 'Inside Your Coffee'
            : 'Interactive 3D Brew Bar'}
        </div>

        <h2 className="bev-exp-title">
          {variant === 'compact' ? 'Every Layer Has a Story.' : product?.name || drink.fallbackName}
        </h2>

        {variant === 'compact' && (
          <p className="bev-exp-lead">
            Inspect our signature drinks in 3D, customise milk, ice &amp; toppings live, and watch
            them brew before ordering.
          </p>
        )}

        {variant !== 'compact' && (
          <p className="bev-exp-lead">{product?.description || drink.fallbackDesc}</p>
        )}

        {/* Real backend status & rating */}
        {product && (
          <div className="bev-status-row">
            <RatingStars value={product.averageRating} count={product.reviewCount} showValue size={14} />
            {isSoldOut ? (
              <span className="badge badge-danger">Sold out</span>
            ) : product.stockQuantity <= 8 ? (
              <span className="badge badge-warning">Only {product.stockQuantity} left</span>
            ) : (
              <span className="badge badge-success">Available now</span>
            )}
            <span className="badge badge-neutral">{drink.temperature === 'hot' ? 'Served Hot' : 'Served Iced'}</span>
          </div>
        )}

        {catalogError && (
          <div className="error-banner" role="alert">
            {catalogError}
          </div>
        )}

        {/* Drink Selector Tabs */}
        {!hideDrinkSelector && (
          <div className="bev-drinks-row" role="tablist" aria-label="Choose a signature beverage">
            {BEVERAGE_KEYS.map((k) => {
              const cfg = BEVERAGE_CONFIGS[k];
              const p = productsBySlug[cfg.slug];
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={drinkKey === k}
                  className={`chip ${drinkKey === k ? 'active' : ''}`}
                  onClick={() => setDrinkKey(k)}
                >
                  {p?.name || cfg.fallbackName}
                </button>
              );
            })}
          </div>
        )}

        {/* Primary View Mode Controls */}
        <div className="bev-mode-row" role="tablist" aria-label="3D viewing mode">
          {MODES.map((m) => {
            if (variant === 'editorial' && m.key === 'CUSTOMIZED') return null;
            const Icon = m.icon;
            const active =
              mode === m.key || (m.key === 'EXPLODED' && mode === 'INSPECT');
            return (
              <button
                key={m.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`bev-mode-btn ${active ? 'active' : ''}`}
                onClick={() => changeMode(m.key)}
              >
                <Icon size={15} /> {m.label}
              </button>
            );
          })}

          {!webglFailed && (
            <button
              type="button"
              className="bev-mode-btn bev-brew-btn"
              onClick={() => controllerRef.current?.playBrew()}
            >
              {brewState.playing ? <RotateCcw size={15} /> : <Play size={15} />}
              {brewState.playing ? 'Replay Brew' : 'Watch It Brew'}
            </button>
          )}
        </div>

        {/* Customization Panel (Full Experience & Customize Mode) */}
        {(variant === 'full' || mode === 'CUSTOMIZED') && (
          <div className="bev-customize-panel" aria-label="Customize your drink">
            <div className="bev-opt-group">
              <span className="bev-opt-label">Cup Size</span>
              <div className="bev-opt-chips">
                {OPTION_CATALOG.sizes.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`cust-opt ${currentOptions.size === opt.key ? 'selected' : ''}`}
                    onClick={() => updateOptionField('size', opt.key)}
                  >
                    {opt.label}
                    {opt.priceDelta > 0 && <small>+{formatINR(opt.priceDelta)}</small>}
                  </button>
                ))}
              </div>
            </div>

            {drink.supportsMilk && (
              <div className="bev-opt-group">
                <span className="bev-opt-label">Milk Type</span>
                <div className="bev-opt-chips">
                  {OPTION_CATALOG.milks.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`cust-opt ${currentOptions.milk === opt.key ? 'selected' : ''}`}
                      onClick={() => updateOptionField('milk', opt.key)}
                    >
                      {opt.label}
                      {opt.priceDelta > 0 && <small>+{formatINR(opt.priceDelta)}</small>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {drink.supportsIce && (
              <div className="bev-opt-group">
                <span className="bev-opt-label">Ice Level</span>
                <div className="bev-opt-chips">
                  {OPTION_CATALOG.iceLevels.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`cust-opt ${currentOptions.iceLevel === opt.key ? 'selected' : ''}`}
                      onClick={() => updateOptionField('iceLevel', opt.key)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="bev-opt-group">
              <span className="bev-opt-label">Sweetness</span>
              <div className="bev-opt-chips">
                {OPTION_CATALOG.sweetnessLevels.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`cust-opt ${currentOptions.sweetness === opt.key ? 'selected' : ''}`}
                    onClick={() => updateOptionField('sweetness', opt.key)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bev-opt-group">
              <span className="bev-opt-label">Syrups, Espresso &amp; Toppings</span>
              <div className="bev-opt-chips">
                {availableExtras.map((opt) => {
                  const active = (currentOptions.extras || []).includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      className={`cust-opt ${active ? 'selected' : ''}`}
                      onClick={() => toggleExtra(opt.key)}
                    >
                      {opt.label} <small>+{formatINR(opt.priceDelta)}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <DairyNotice item={product} options={currentOptions} />

        {/* Ingredient Legend (Editorial & Compact / Non-customizing modes) */}
        {(variant === 'editorial' || (variant === 'compact' && mode !== 'CUSTOMIZED')) && (
          <ul className="bev-legend" aria-label="Drink ingredients">
            {layerMeta.map((l) => {
              const isSel = selectedLayerKey === l.key;
              return (
                <li key={l.key}>
                  <button
                    type="button"
                    className={`bev-legend-item ${isSel ? 'active' : ''}`}
                    onClick={() => handleSelectLayer(l.key)}
                  >
                    <span className="bev-swatch" style={{ background: l.color }} aria-hidden="true" />
                    <div>
                      <strong>{l.label}</strong>
                      <span>{l.note}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {/* Live Server-Validated Price & Purchase Actions */}
        <div className="bev-purchase-bar">
          <div className="bev-price-col">
            <span className="bev-price-label">
              {quoteLoading ? 'Validating price…' : quoteError ? 'Price unavailable' : quote?.estimated ? 'Estimated total' : 'Server-verified total'}
            </span>
            <AnimatePresence mode="wait">
              <motion.strong
                key={displayTotal != null ? `${displayTotal}` : 'none'}
                className="bev-price-val num"
                initial={{ opacity: 0.4, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0.4, y: -4 }}
                transition={{ duration: 0.16 }}
              >
                {catalogLoading
                  ? '…'
                  : displayTotal != null
                  ? formatINR(displayTotal)
                  : product
                  ? '—'
                  : '—'}
              </motion.strong>
            </AnimatePresence>
            {quote && quote.extrasDelta > 0 && (
              <span className="bev-price-breakdown num">
                {formatINR(quote.basePrice)} base + {formatINR(quote.extrasDelta)} custom
                {quantity > 1 ? ` × ${quantity}` : ''}
              </span>
            )}
            {quoteError && <span className="field-error">{quoteError}</span>}
          </div>

          {variant === 'full' && (
            <div className="qty-stepper" aria-label="Quantity">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <Minus size={14} />
              </button>
              <span>{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, product?.stockQuantity || 10), q + 1))}
                aria-label="Increase quantity"
              >
                <Plus size={14} />
              </button>
            </div>
          )}

          <div className="bev-cta-group">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!product || isSoldOut || adding || Boolean(quoteError) || quoteLoading}
              onClick={handleAddToBag}
            >
              <ShoppingBag size={16} />
              {isSoldOut
                ? 'Sold Out'
                : adding
                ? 'Adding…'
                : 'Add to Bag'}
            </button>

            {product && (
              <button
                type="button"
                className="icon-btn"
                style={isFav ? { color: '#b8423a', borderColor: '#e4beb9' } : undefined}
                onClick={() => toggleFavorite(product.id)}
                aria-label={isFav ? `Remove ${product.name} from favorites` : `Save ${product.name}`}
              >
                <Heart size={17} fill={isFav ? 'currentColor' : 'none'} />
              </button>
            )}
          </div>
        </div>

        <div className="bev-links-row">
          {variant !== 'full' && (
            <Link to={`/experience?drink=${drinkKey}`} className="bev-text-link">
              <Sparkles size={14} /> Open Full 3D Customizer <ArrowRight size={14} />
            </Link>
          )}
          <Link to={`/menu/${drink.slug}`} className="bev-text-link muted">
            View Product Details <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Right column: Single Interactive Three.js Stage + SVG Leader Lines + Camera Toolbar */}
      <div className="bev-stage-col">
        <div
          ref={stageRef}
          className={`bev-stage ${variant === 'full' ? 'bev-stage-tall' : ''}`}
          aria-label={`Interactive 3D view of ${product?.name || drink.fallbackName}`}
        >
          {webglFailed ? (
            <img
              src={product?.imageUrl || drink.fallbackImg}
              alt={product?.name || drink.fallbackName}
              className="bev-fallback-img"
            />
          ) : (
            <>
              <div
                ref={mountRef}
                className="bev-canvas"
                title="Drag to rotate · Click any layer to inspect"
              />

              {/* Real 2D-Projected SVG Leader Lines & Collision-Free External Callouts */}
              {isDesktop &&
                (mode === 'EXPLODED' || mode === 'INSPECT') &&
                projectedLabels.length > 0 && (
                  <div className="bev-labels-overlay" aria-hidden="true">
                    <svg className="bev-leader-svg">
                      {projectedLabels.map((pl) => {
                        const isSel = selectedLayerKey === pl.key;
                        return (
                          <g key={pl.key}>
                            <circle
                              cx={pl.anchorX}
                              cy={pl.anchorY}
                              r={isSel ? 4.5 : 3.5}
                              fill={isSel ? '#c49a6c' : pl.color}
                              stroke="var(--espresso)"
                              strokeWidth="1"
                            />
                            <polyline
                              points={`${pl.anchorX},${pl.anchorY} ${pl.elbowX},${pl.anchorY} ${pl.elbowX},${pl.labelY} ${pl.labelX},${pl.labelY}`}
                              fill="none"
                              stroke={isSel ? '#c49a6c' : 'var(--brass)'}
                              strokeOpacity={isSel ? 1 : 0.65}
                              strokeWidth={isSel ? 1.8 : 1.1}
                            />
                          </g>
                        );
                      })}
                    </svg>
                    {projectedLabels.map((pl) => {
                      const isSel = selectedLayerKey === pl.key;
                      return (
                        <button
                          key={pl.key}
                          type="button"
                          className={`bev-callout ${isSel ? 'active' : ''} ${pl.compact ? 'compact' : ''}`}
                          style={{ top: pl.labelY, left: pl.labelX }}
                          onClick={() => handleSelectLayer(pl.key)}
                        >
                          <span className="bev-swatch" style={{ background: pl.color }} />
                          <span className="bev-callout-text">{pl.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

              {/* Live Brew My Coffee Progress Overlay */}
              {brewState.playing && (
                <div className="bev-brew-hud" role="status" aria-live="polite">
                  <span>{BREW_STAGE_LABELS[brewState.stage] || 'Brewing…'}</span>
                  <div className="bev-brew-bar">
                    <div style={{ width: `${Math.round((brewState.progress || 0) * 100)}%` }} />
                  </div>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    style={{ minHeight: 28, padding: '2px 10px', fontSize: '0.75rem' }}
                    onClick={() => controllerRef.current?.skipBrew()}
                  >
                    <SkipForward size={12} /> Skip
                  </button>
                </div>
              )}

              {/* Minimal Camera / Sound / Quality Controls */}
              <div className="bev-stage-tools">
                <button
                  type="button"
                  className="bev-tool-btn"
                  onClick={() => controllerRef.current?.zoomBy(-0.14)}
                  aria-label="Zoom in"
                  title="Zoom in"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  className="bev-tool-btn"
                  onClick={() => controllerRef.current?.zoomBy(0.14)}
                  aria-label="Zoom out"
                  title="Zoom out"
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  type="button"
                  className="bev-tool-btn"
                  onClick={() => controllerRef.current?.resetView()}
                  aria-label="Reset camera view"
                  title="Reset view"
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  className={`bev-tool-btn ${soundEnabled ? 'active' : ''}`}
                  onClick={() => setSoundEnabled((s) => !s)}
                  aria-label={soundEnabled ? 'Mute brew audio cues' : 'Enable brew audio cues'}
                  aria-pressed={soundEnabled}
                  title={soundEnabled ? 'Brew sounds on' : 'Brew sounds muted'}
                >
                  {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                </button>
                {variant === 'full' && (
                  <select
                    className="bev-quality-select"
                    value={qualityPref}
                    onChange={(e) => setQualityPref(e.target.value)}
                    aria-label="Graphics quality"
                  >
                    <option value="AUTO">Auto</option>
                    <option value="HIGH">High</option>
                    <option value="BALANCED">Balanced</option>
                    <option value="LOW">Lite</option>
                  </select>
                )}
              </div>
            </>
          )}

          <span className="bev-hint">
            {webglFailed
              ? 'Static preview · Full customization & ordering active'
              : mode === 'EXPLODED'
              ? 'Drag to rotate · Click any layer or label to inspect'
              : 'Drag to rotate · Ctrl + scroll to zoom'}
          </span>
        </div>

        {/* Active Layer Inspection Card */}
        <AnimatePresence>
          {activeLayerObj && (
            <motion.div
              className="bev-selected-note"
              role="status"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              <div>
                <strong>{activeLayerObj.label}</strong>
                <p>{activeLayerObj.note}</p>
                {activeLayerObj.originNote && (
                  <small>{activeLayerObj.originNote}</small>
                )}
              </div>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => changeMode('EXPLODED')}
              >
                <Minimize2 size={13} /> All Layers
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact accessible ingredient pill strip for mobile or full studio */}
        {(variant === 'full' || !isDesktop) && (
          <div className="bev-layer-pills" aria-label="Inspect drink layers">
            {layerMeta.map((l) => (
              <button
                key={l.key}
                type="button"
                className={`bev-layer-pill ${selectedLayerKey === l.key ? 'active' : ''}`}
                onClick={() => handleSelectLayer(l.key)}
              >
                <span className="bev-swatch" style={{ background: l.color }} aria-hidden="true" />
                {l.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
