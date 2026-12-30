import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { menuApi } from '../api/client';
import { formatINR } from '../utils/format';
import CafeImage from './CafeImage';

export default function CartDrawer() {
  const { cart, isOpen, closeDrawer, updateQuantity, removeItem, addItem, guestMode } = useCart();
  const [upsell, setUpsell] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, closeDrawer]);

  useEffect(() => {
    if (!isOpen || cart.items.length === 0) return;
    const hasBrownie = cart.items.some((i) => i.slug === 'brown-butter-sea-salt-brownie');
    if (hasBrownie) {
      setUpsell(null);
      return;
    }
    menuApi
      .getBySlug('brown-butter-sea-salt-brownie')
      .then((item) => setUpsell(item.available ? item : null))
      .catch(() => setUpsell(null));
  }, [isOpen, cart.items]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="drawer-backdrop no-print"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeDrawer}
        >
          <motion.aside
            className="drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-head">
              <h2>Your Bag ({cart.itemCount})</h2>
              <button type="button" className="icon-btn" onClick={closeDrawer} aria-label="Close bag">
                <X size={18} />
              </button>
            </div>

            <div className="drawer-body">
              {cart.items.length === 0 ? (
                <div className="empty-state" style={{ border: 'none', padding: '44px 12px' }}>
                  <div className="empty-state-icon">
                    <ShoppingBag size={24} />
                  </div>
                  <h3>Your bag is empty</h3>
                  <p>Start with a signature Sea Salt Mocha or a warm plate of Akuri.</p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      closeDrawer();
                      navigate('/menu');
                    }}
                  >
                    Explore Menu
                  </button>
                </div>
              ) : (
                <>
                  {cart.items.map((line) => (
                    <div key={line.id} className="drawer-item">
                      <CafeImage
                        src={line.imageUrl}
                        alt={line.name}
                        categoryName={line.categoryName}
                        className="drawer-item-img"
                      />
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <Link
                            to={`/menu/${line.slug}`}
                            onClick={closeDrawer}
                            className="drawer-item-title"
                          >
                            {line.name}
                          </Link>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ padding: 4 }}
                            onClick={() => removeItem(line.id)}
                            aria-label={`Remove ${line.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                        {line.optionsSummary && (
                          <div className="drawer-item-opts">{line.optionsSummary}</div>
                        )}
                        {line.notes && (
                          <div className="drawer-item-opts" style={{ fontStyle: 'italic' }}>
                            “{line.notes}”
                          </div>
                        )}
                        <div className="drawer-item-foot">
                          <div className="qty-stepper">
                            <button
                              type="button"
                              onClick={() => updateQuantity(line.id, line.quantity - 1)}
                              aria-label="Decrease quantity"
                            >
                              <Minus size={13} />
                            </button>
                            <span>{line.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(line.id, line.quantity + 1)}
                              aria-label="Increase quantity"
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                          <strong>{formatINR(line.lineTotal)}</strong>
                        </div>
                      </div>
                    </div>
                  ))}

                  {upsell && (
                    <div className="drawer-upsell">
                      <span className="eyebrow plain">Pairs beautifully</span>
                      <div className="drawer-upsell-row">
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{upsell.name}</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                            {formatINR(upsell.price)}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() =>
                            addItem({ item: upsell, quantity: 1, selectedOptions: {}, openAfter: false })
                          }
                        >
                          <Plus size={14} /> Add
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {cart.items.length > 0 && (
              <div className="drawer-foot">
                <div className="summary-line">
                  <span>Subtotal</span>
                  <span>{formatINR(cart.subtotal)}</span>
                </div>
                <div className="summary-line">
                  <span>Estimated GST (5%)</span>
                  <span>{formatINR(cart.estimatedTax)}</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  {cart.subtotal >= cart.freeDeliveryThreshold
                    ? 'Free local delivery unlocked!'
                    : `Add ${formatINR(cart.freeDeliveryThreshold - cart.subtotal)} more for free delivery (₹0 on Pickup/Dine-In).`}
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-lg btn-block"
                  onClick={() => {
                    closeDrawer();
                    navigate('/checkout');
                  }}
                >
                  {guestMode ? 'Sign in to Checkout' : 'Continue to Checkout'}
                  <ArrowRight size={17} />
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
