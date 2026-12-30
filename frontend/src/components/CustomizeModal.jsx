import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Plus, Minus } from 'lucide-react';
import { OPTION_CATALOG } from '../data/options';
import { defaultOptionsFor } from '../data/drinkOptions';
import { DairyNotice, MilkChoice } from './DrinkOptions';
import { calculateUnitPrice } from '../utils/pricing';
import { formatINR } from '../utils/format';
import CafeImage from './CafeImage';

export default function CustomizeModal({ item, onClose, onConfirm }) {
  const [selected, setSelected] = useState(() => defaultOptionsFor(item));
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setSelected(defaultOptionsFor(item));
    setQuantity(1);
    setNotes('');
  }, [item]);

  useEffect(() => {
    if (!item) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [item, onClose]);

  const type = item?.customizationType || 'COFFEE';
  const showSizes = type === 'COFFEE';
  const showBrewMethods = type === 'POUR_OVER';
  const showIceLevels = type === 'COFFEE' && Boolean(item?.iced);
  const showSweetness = type === 'COFFEE' || type === 'POUR_OVER';
  const applicableExtras = OPTION_CATALOG.extras.filter((e) => e.applicableTypes.includes(type));

  const unitPrice = item ? calculateUnitPrice(item.price, type, selected) : 0;
  const totalPrice = unitPrice * quantity;

  const toggleExtra = (key) => {
    setSelected((prev) => {
      const list = prev.extras || [];
      return {
        ...prev,
        extras: list.includes(key) ? list.filter((k) => k !== key) : [...list, key],
      };
    });
  };

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customize-title"
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 14 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cust-head">
              <CafeImage src={item.imageUrl} alt={item.name} categoryName={item.categoryName} />
              <button
                type="button"
                className="icon-btn cust-close"
                onClick={onClose}
                aria-label="Close customizer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="cust-body">
              <div>
                <div className="eyebrow plain">{item.categoryName}</div>
                <h2 id="customize-title" style={{ fontSize: '1.8rem', marginTop: 4 }}>
                  {item.name}
                </h2>
                <p style={{ marginTop: 8, fontSize: '0.94rem' }}>{item.description}</p>
              </div>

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

              {showBrewMethods && (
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

              {showIceLevels && (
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

              {showSweetness && (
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

              {applicableExtras.length > 0 && (
                <div className="cust-group">
                  <h4>Add-ons &amp; Pairings</h4>
                  <div className="cust-options">
                    {applicableExtras.map((opt) => {
                      const active = (selected.extras || []).includes(opt.key);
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
              )}

              <div className="field">
                <label htmlFor="cust-notes">Barista / kitchen note (optional)</label>
                <input
                  id="cust-notes"
                  type="text"
                  placeholder="e.g. extra hot, light foam, sauce on the side"
                  value={notes}
                  maxLength={140}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <DairyNotice item={item} options={selected} />
            <div className="cust-foot">
              <div className="qty-stepper" aria-label="Quantity">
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
                  onClick={() => setQuantity((q) => Math.min(item.stockQuantity, q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus size={15} />
                </button>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={async () => {
                  const ok = await onConfirm?.({
                    item,
                    quantity,
                    selectedOptions: selected,
                    notes,
                  });
                  if (ok !== false) onClose?.();
                }}
              >
                Add to bag · {formatINR(totalPrice)}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
