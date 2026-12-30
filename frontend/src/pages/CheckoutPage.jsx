import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Store,
  ShoppingBag,
  Bike,
  Smartphone,
  CreditCard,
  Wallet,
  Tag,
  CheckCircle2,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import { promoApi, orderApi, accountApi, paymentApi } from '../api/client';
import { calculateOrderTotals } from '../utils/pricing';
import { formatINR } from '../utils/format';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import CafeImage from '../components/CafeImage';
import './FlowPages.css';

const SAMPLE_PROMOS = ['FIRSTBREW', 'WORLI15', 'MORNING50'];

export default function CheckoutPage() {
  const { cart, refreshCart, openDrawer } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [orderType, setOrderType] = useState('PICKUP');
  const [tableNumber, setTableNumber] = useState('T4');
  const [pickupTime, setPickupTime] = useState('In 15–20 mins');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [paymentStatus, setPaymentStatus] = useState(null);
  const [customerNotes, setCustomerNotes] = useState('');

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoFeedback, setPromoFeedback] = useState(null);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Prefill QR table ordering if scanned from /menu?table=TX
    try {
      const qrTable = sessionStorage.getItem('kova_qr_table');
      if (qrTable) {
        setOrderType('DINE_IN');
        setTableNumber(qrTable);
      }
    } catch {
      /* ignore */
    }
    accountApi.listAddresses().then((list) => {
      if (Array.isArray(list)) setSavedAddresses(list);
    }).catch(() => {});
    paymentApi.status().then(setPaymentStatus).catch(() => {});
  }, []);

  useEffect(() => {
    if (appliedPromo?.code) {
      promoApi
        .validate({ code: appliedPromo.code, orderType })
        .then((res) => {
          if (res.valid) {
            setAppliedPromo(res);
            setPromoFeedback({ type: 'success', text: res.message });
          } else {
            setAppliedPromo(null);
            setPromoFeedback({ type: 'error', text: res.message });
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderType, cart.subtotal]);

  const totals = appliedPromo?.valid
    ? {
        subtotal: appliedPromo.subtotal,
        discountAmount: appliedPromo.discountAmount,
        taxAmount: appliedPromo.taxAmount,
        deliveryFee: appliedPromo.deliveryFee,
        totalAmount: appliedPromo.totalAmount,
      }
    : calculateOrderTotals({ subtotal: cart.subtotal, discountAmount: 0, orderType });

  const applyPromo = async (codeOverride) => {
    const code = (codeOverride ?? promoInput).trim().toUpperCase();
    if (!code) return;
    setPromoInput(code);
    setValidatingPromo(true);
    try {
      const res = await promoApi.validate({ code, orderType });
      if (res.valid) {
        setAppliedPromo(res);
        setPromoFeedback({ type: 'success', text: res.message });
        showToast(res.message);
      } else {
        setAppliedPromo(null);
        setPromoFeedback({ type: 'error', text: res.message });
      }
    } catch (err) {
      setPromoFeedback({ type: 'error', text: err.message });
    } finally {
      setValidatingPromo(false);
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const order = await orderApi.placeOrder({
        orderType,
        tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
        pickupTime: orderType === 'PICKUP' ? pickupTime : undefined,
        deliveryAddress: orderType === 'DELIVERY' ? deliveryAddress : undefined,
        paymentMethod,
        promoCode: appliedPromo?.valid ? appliedPromo.code : undefined,
        customerNotes,
      });
      await refreshCart();
      showToast(`Order ${order.orderNumber} placed!`);
      navigate(`/orders/${order.orderNumber}`);
    } catch (err) {
      if (err.status === 409) await refreshCart();
      setError(err.message);
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.items.length === 0) {
    return (
      <main className="container page-shell">
        <div className="empty-state">
          <h2>Your bag is empty</h2>
          {error ? <p role="alert">{error} <Link to="/orders">View my orders</Link></p>
            : <p>Add a pour-over or plate from the menu before checking out.</p>}
          <Link to="/menu" className="btn btn-primary">Explore Menu</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container page-shell">
      <div className="page-header">
        <div>
          <div className="eyebrow">Almost Yours</div>
          <h1>Checkout</h1>
          <p>All prices, promos, GST, and inventory are validated independently on the server.</p>
        </div>
      </div>

      <form className="split-flow" onSubmit={handlePlaceOrder}>
        <div>
          {error && (
            <div className="error-banner" role="alert" style={{ marginBottom: 18 }}>
              {error}{' '}
              <button type="button" className="btn btn-soft btn-sm" onClick={openDrawer}>Review bag</button>
            </div>
          )}

          <section className="flow-section">
            <h2>1. How should we serve you?</h2>
            <div className="option-grid-3">
              {[
                { key: 'PICKUP', label: 'Takeaway Pickup', desc: '₹0 fee · Ready fast', icon: ShoppingBag },
                { key: 'DINE_IN', label: 'Dine-In Table', desc: '₹0 fee · Served warm', icon: Store },
                { key: 'DELIVERY', label: 'Local Delivery', desc: 'Free above ₹500', icon: Bike },
              ].map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    className={`select-tile ${orderType === opt.key ? 'active' : ''}`}
                    onClick={() => setOrderType(opt.key)}
                  >
                    <strong><Icon size={16} /> {opt.label}</strong>
                    <span>{opt.desc}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ marginTop: 18 }}>
              {orderType === 'DINE_IN' && (
                <div className="field">
                  <label htmlFor="tableNumber">Table number</label>
                  <input
                    id="tableNumber"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="e.g. T4"
                    required
                  />
                </div>
              )}
              {orderType === 'PICKUP' && (
                <div className="field">
                  <label htmlFor="pickupTime">Pickup window</label>
                  <select id="pickupTime" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)}>
                    <option>In 15–20 mins</option>
                    <option>In 30–40 mins</option>
                    <option>In 1 hour</option>
                  </select>
                </div>
              )}
              {orderType === 'DELIVERY' && (
                <div style={{ display: 'grid', gap: 10 }}>
                  {savedAddresses.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {savedAddresses.map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          className="chip"
                          onClick={() => setDeliveryAddress(`${addr.addressLine}${addr.landmark ? ` (${addr.landmark})` : ''}`)}
                        >
                          <MapPin size={12} /> {addr.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="field">
                    <label htmlFor="deliveryAddress">Delivery address (Worli / Mumbai)</label>
                    <textarea
                      id="deliveryAddress"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Building, flat number, street, landmark..."
                      required
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="flow-section">
            <h2>2. Payment method</h2>
            <p style={{ fontSize: '0.84rem', marginBottom: 14, display: 'flex', gap: 6, alignItems: 'center' }}>
              <ShieldCheck size={15} color="var(--success)" />
              {paymentStatus?.configured
                ? 'Razorpay gateway keys detected — server-side HMAC signature verification active.'
                : 'Demo mode: RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set, so payments are recorded as simulated demo only.'}
            </p>
            <div className="option-grid-3">
              {[
                { key: 'UPI', label: 'UPI', desc: paymentStatus?.configured ? 'Razorpay UPI' : 'Simulated demo', icon: Smartphone },
                { key: 'CARD', label: 'Card', desc: paymentStatus?.configured ? 'Razorpay Card' : 'Simulated demo', icon: CreditCard },
                { key: 'PAY_AT_COUNTER', label: 'Pay at Counter', desc: 'Settle at pickup', icon: Wallet },
              ].map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    className={`select-tile ${paymentMethod === opt.key ? 'active' : ''}`}
                    onClick={() => setPaymentMethod(opt.key)}
                  >
                    <strong><Icon size={16} /> {opt.label}</strong>
                    <span>{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flow-section">
            <h2>3. Notes for our baristas &amp; kitchen</h2>
            <div className="field">
              <textarea
                placeholder="Allergies, extra napkins, cutlery request..."
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
              />
            </div>
          </section>
        </div>

        <aside className="card card-padded sticky-summary">
          <h2 style={{ fontSize: '1.45rem', marginBottom: 16 }}>Order Summary</h2>

          <div style={{ display: 'grid', gap: 12, marginBottom: 16 }}>
            {cart.items.map((line) => (
              <div
                key={line.id}
                style={{ display: 'grid', gridTemplateColumns: '48px 1fr auto', gap: 12, alignItems: 'center' }}
              >
                <CafeImage src={line.imageUrl} alt={line.name} categoryName={line.categoryName} style={{ width: 48, height: 48, borderRadius: 8 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{line.quantity}× {line.name}</div>
                  {line.optionsSummary && <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>{line.optionsSummary}</div>}
                </div>
                <strong className="num" style={{ fontSize: '0.88rem' }}>{formatINR(line.lineTotal)}</strong>
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
            <label htmlFor="promo-code" style={{ fontSize: '0.82rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Tag size={14} /> Promo code
            </label>
            <div className="promo-box">
              <input id="promo-code" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="Enter code" />
              <button type="button" className="btn btn-soft" onClick={() => applyPromo()} disabled={validatingPromo}>
                {validatingPromo ? '…' : 'Apply'}
              </button>
            </div>
            <div className="promo-hints">
              {SAMPLE_PROMOS.map((code) => (
                <button key={code} type="button" className="chip" style={{ padding: '4px 10px', fontSize: '0.74rem' }} onClick={() => applyPromo(code)}>
                  {code}
                </button>
              ))}
            </div>
            {promoFeedback && (
              <div style={{ fontSize: '0.82rem', color: promoFeedback.type === 'success' ? 'var(--success)' : 'var(--danger)', marginBottom: 12, display: 'flex', gap: 6, alignItems: 'center' }}>
                {promoFeedback.type === 'success' && <CheckCircle2 size={14} />}
                {promoFeedback.text}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gap: 8, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
            <div className="summary-line"><span>Subtotal</span><span className="num">{formatINR(totals.subtotal)}</span></div>
            {totals.discountAmount > 0 && (
              <div className="summary-line" style={{ color: 'var(--success)' }}>
                <span>Discount ({appliedPromo?.code})</span><span className="num">−{formatINR(totals.discountAmount)}</span>
              </div>
            )}
            <div className="summary-line"><span>GST (5%)</span><span className="num">{formatINR(totals.taxAmount)}</span></div>
            <div className="summary-line"><span>Delivery fee</span><span className="num">{totals.deliveryFee === 0 ? 'Free' : formatINR(totals.deliveryFee)}</span></div>
            <div className="summary-line total"><span>Total</span><span className="num">{formatINR(totals.totalAmount)}</span></div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-block" style={{ marginTop: 20 }} disabled={submitting}>
            {submitting ? 'Placing order…' : `Place Order · ${formatINR(totals.totalAmount)}`}
          </button>
        </aside>
      </form>
    </main>
  );
}
