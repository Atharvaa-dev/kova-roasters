import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  ClipboardList,
  CalendarDays,
  Heart,
  Award,
  Bell,
  MapPin,
  Lock,
  Trash2,
  CheckCheck,
} from 'lucide-react';
import { SHOW_DEMO_CREDS, authApi, loyaltyApi, accountApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import CafeImage from '../components/CafeImage';
import { BRAND } from '../config/brand';
import { formatDateTime } from '../utils/format';
import './FlowPages.css';

function passwordScore(pw) {
  let s = 0;
  if (pw.length >= 6) s += 1;
  if (pw.length >= 10) s += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) s += 1;
  if (/[^A-Za-z0-9]/.test(pw)) s += 1;
  return s;
}

export function LoginPage() {
  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const user = await login({ email, password });
        showToast(`Welcome back, ${user.name.split(' ')[0]}!`);
        if (user.role === 'ADMIN' && from === '/') navigate('/admin', { replace: true });
        else if (user.role === 'BARISTA' && from === '/') navigate('/kitchen', { replace: true });
        else navigate(from, { replace: true });
      } else if (mode === 'forgot') {
        const res = await authApi.forgotPassword(email);
        setNotice(res.message);
      } else {
        const res = await authApi.resetPassword({ token: resetToken, newPassword: password });
        setNotice(res.message);
        setMode('login');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container page-shell">
      <div className="auth-split">
        <div className="auth-visual">
          <CafeImage
            src="/images/story-barista.webp"
            alt={BRAND.name}
            categoryName="Espresso & Classics"
            style={{ position: 'absolute', inset: 0 }}
            eager
          />
          <div className="auth-visual-overlay">
            <span className="eyebrow plain" style={{ color: 'var(--brass-light)', marginBottom: 8 }}>
              {BRAND.neighborhood}
            </span>
            <h2>Back for another slow pour.</h2>
            <p>Access Kova Reserve loyalty rewards, saved favorites, live SSE tracking, and bookings.</p>
          </div>
        </div>

        <form className="auth-form-card" onSubmit={handleSubmit}>
          <div>
            <div className="eyebrow">
              {mode === 'login' ? 'Welcome back' : mode === 'forgot' ? 'Account recovery' : 'Set new password'}
            </div>
            <h1 style={{ fontSize: '2.1rem', marginTop: 6 }}>
              {mode === 'login' ? 'Sign in' : mode === 'forgot' ? 'Forgot password' : 'Reset password'}
            </h1>
          </div>

          {error && <div className="error-banner">{error}</div>}
          {notice && (
            <div style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--success-bg)', color: 'var(--success)', fontSize: '0.88rem' }}>
              {notice}
            </div>
          )}

          {mode !== 'reset' && (
            <div className="field">
              <label htmlFor="login-email">Email address</label>
              <input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
            </div>
          )}

          {mode === 'reset' && (
            <div className="field">
              <label htmlFor="reset-tok">One-time reset token</label>
              <input id="reset-tok" value={resetToken} onChange={(e) => setResetToken(e.target.value)} placeholder="Paste token from email" required />
            </div>
          )}

          {mode !== 'forgot' && (
            <div className="field">
              <label htmlFor="login-pw">{mode === 'reset' ? 'New password' : 'Password'}</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-pw"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  style={{ paddingRight: 44 }}
                  required
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', padding: 6 }}
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            {submitting
              ? 'Please wait…'
              : mode === 'login'
              ? 'Sign in'
              : mode === 'forgot'
              ? 'Request reset token'
              : 'Update password'}
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', flexWrap: 'wrap', gap: 8 }}>
            {mode === 'login' ? (
              <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 0 }} onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}>
                Forgot password?
              </button>
            ) : (
              <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 0 }} onClick={() => { setMode('login'); setError(''); setNotice(''); }}>
                Back to sign in
              </button>
            )}
            {mode === 'forgot' && (
              <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 0 }} onClick={() => setMode('reset')}>
                I have a token
              </button>
            )}
          </div>

          {SHOW_DEMO_CREDS && mode === 'login' && (
            <div className="demo-box">
              <span style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)' }}>
                Portfolio demo accounts
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => { setEmail('maya@kovaroasters.in'); setPassword('Maya@123'); }}>
                  Customer
                </button>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => { setEmail('barista@kovaroasters.in'); setPassword('Barista@123'); }}>
                  Barista (KDS)
                </button>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => { setEmail('admin@kovaroasters.in'); setPassword('Admin@123'); }}>
                  Admin
                </button>
              </div>
            </div>
          )}

          <p style={{ fontSize: '0.9rem' }}>
            New to {BRAND.shortName}?{' '}
            <Link to="/register" state={location.state} style={{ color: 'var(--brand)', fontWeight: 600 }}>Create an account</Link>
          </p>
        </form>
      </div>
    </main>
  );
}

export function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { register } = useAuth();
  const location = useLocation();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const score = passwordScore(password);
  const strengthLabel = ['Too short', 'Fair', 'Good', 'Strong', 'Excellent'][score];
  const strengthColor = ['#b8423a', '#c97e57', '#c49a6c', '#64745a', '#2e7d52'][score];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await register({ name, email, phone, password });
      showToast(`Welcome to ${BRAND.name}, ${user.name.split(' ')[0]}!`);
      navigate(location.state?.from || '/menu', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container page-shell">
      <div className="auth-split">
        <div className="auth-visual">
          <CafeImage
            src="/images/story-roasting.webp"
            alt={BRAND.name}
            categoryName="Manual Pour-Overs"
            style={{ position: 'absolute', inset: 0 }}
            eager
          />
          <div className="auth-visual-overlay">
            <span className="eyebrow plain" style={{ color: 'var(--brass-light)', marginBottom: 8 }}>
              Join Kova Reserve
            </span>
            <h2>Unlock FIRSTBREW on your first cup.</h2>
            <p>Enjoy 20% off your opening order, earn Kova Beans, and book Seaface tables in seconds.</p>
          </div>
        </div>

        <form className="auth-form-card" onSubmit={handleSubmit}>
          <div>
            <div className="eyebrow">Create account</div>
            <h1 style={{ fontSize: '2.1rem', marginTop: 6 }}>Join {BRAND.shortName}</h1>
          </div>
          {error && <div className="error-banner">{error}</div>}
          <div className="field"><label htmlFor="reg-name">Full name</label><input id="reg-name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="field"><label htmlFor="reg-email">Email address</label><input id="reg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div className="field"><label htmlFor="reg-phone">Phone (optional)</label><input id="reg-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." /></div>
          <div className="field">
            <label htmlFor="reg-pw">Password (min 6 characters)</label>
            <input id="reg-pw" type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
            {password && (
              <div style={{ marginTop: 6, display: 'grid', gap: 4 }}>
                <div style={{ height: 5, borderRadius: 99, background: 'var(--line)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${(score / 4) * 100}%`, background: strengthColor, transition: 'width 0.2s ease' }} />
                </div>
                <small style={{ color: strengthColor, fontWeight: 600 }}>Strength: {strengthLabel}</small>
              </div>
            )}
          </div>
          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create Account'}
          </button>
          <p style={{ fontSize: '0.9rem' }}>
            Already have an account?{' '}
            <Link to="/login" state={location.state} style={{ color: 'var(--brand)', fontWeight: 600 }}>Sign in</Link>
          </p>
        </form>
      </div>
    </main>
  );
}

export function AccountPage() {
  const { user, updateProfile, refreshMe, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);

  const [loyalty, setLoyalty] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [addrForm, setAddrForm] = useState({ label: 'Home', addressLine: '', landmark: '' });
  const [notifFeed, setNotifFeed] = useState({ unreadCount: 0, items: [] });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });

  const loadExtras = useCallback(() => {
    loyaltyApi.me().then(setLoyalty).catch(() => {});
    accountApi.listAddresses().then((list) => setAddresses(Array.isArray(list) ? list : [])).catch(() => {});
    accountApi.notifications().then((f) => f && setNotifFeed(f)).catch(() => {});
  }, []);

  useEffect(() => {
    refreshMe().then((me) => {
      if (me) {
        setName(me.name || '');
        setPhone(me.phone || '');
      }
    }).catch(() => {});
    loadExtras();
  }, [refreshMe, loadExtras]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ name, phone });
      showToast('Profile updated.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRedeem = async (rewardId) => {
    try {
      const res = await loyaltyApi.redeem(rewardId);
      showToast(`Unlocked ${res.voucherCode} — ${res.rewardTitle}`);
      loadExtras();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      await accountApi.createAddress(addrForm);
      setAddrForm({ label: 'Home', addressLine: '', landmark: '' });
      showToast('Address saved.');
      loadExtras();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      const res = await authApi.changePassword(pwForm);
      setPwForm({ currentPassword: '', newPassword: '' });
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <main className="container page-shell" style={{ maxWidth: 960, display: 'grid', gap: 26 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow">Kova Reserve Member</div>
          <h1>Hello, {user?.name}</h1>
          <p>{user?.email} · Role: <strong>{user?.role}</strong></p>
        </div>
        <button type="button" className="btn btn-soft" onClick={() => { logout(); navigate('/'); }}>
          Sign out
        </button>
      </div>

      <div className="account-stats">
        <Link to="/orders" className="card card-padded" style={{ display: 'grid', gap: 6 }}>
          <ClipboardList size={20} color="var(--brand)" />
          <strong className="num" style={{ fontFamily: 'var(--font-display)', fontSize: '2rem' }}>{user?.orderCount ?? 0}</strong>
          <span className="muted">Orders placed</span>
        </Link>
        <Link to="/reserve" className="card card-padded" style={{ display: 'grid', gap: 6 }}>
          <CalendarDays size={20} color="var(--brass)" />
          <strong className="num" style={{ fontFamily: 'var(--font-display)', fontSize: '2rem' }}>{user?.upcomingReservationCount ?? 0}</strong>
          <span className="muted">Active reservations</span>
        </Link>
        <Link to="/favorites" className="card card-padded" style={{ display: 'grid', gap: 6 }}>
          <Heart size={20} color="#b8423a" />
          <strong className="num" style={{ fontFamily: 'var(--font-display)', fontSize: '2rem' }}>{user?.favoriteCount ?? 0}</strong>
          <span className="muted">Saved favorites</span>
        </Link>
      </div>

      {/* Loyalty Reserve Card */}
      {loyalty && (
        <section className="loyalty-member-card card card-padded" style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <div>
              <span className="badge badge-brass"><Award size={13} /> {loyalty.tier}</span>
              <h2 style={{ marginTop: 8, fontSize: '2rem' }}>{loyalty.balance} Kova Beans</h2>
              <p className="muted">
                {loyalty.pointsToNextTier > 0
                  ? `${loyalty.pointsToNextTier} Beans to unlock ${loyalty.nextTier}. Earn 1 Bean per ₹10 completed.`
                  : 'Highest tier unlocked — enjoy priority tasting invitations.'}
              </p>
            </div>
          </div>

          {loyalty.rewards?.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
              {loyalty.rewards.map((rw) => {
                const canAfford = loyalty.balance >= rw.pointsCost;
                return (
                  <div key={rw.id} style={{ border: '1px solid var(--line)', borderRadius: 14, padding: 14, display: 'grid', gap: 8 }}>
                    <strong>{rw.title}</strong>
                    <small className="muted">{rw.description}</small>
                    <button
                      type="button"
                      className={`btn btn-sm ${canAfford ? 'btn-primary' : 'btn-soft'}`}
                      disabled={!canAfford}
                      onClick={() => handleRedeem(rw.id)}
                    >
                      Redeem · {rw.pointsCost} Beans
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {loyalty.transactions?.length > 0 && (
            <div style={{ display: 'grid', gap: 6, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
              <strong style={{ fontSize: '0.84rem' }}>Recent Bean Activity</strong>
              {loyalty.transactions.slice(0, 6).map((t) => (
                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', gap: 12 }}>
                  <span>{t.description}</span>
                  <strong className="num" style={{ color: t.points > 0 ? 'var(--success)' : 'var(--danger)' }}>
                    {t.points > 0 ? `+${t.points}` : t.points}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Notifications */}
      <section className="card card-padded" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={18} /> Notifications ({notifFeed.unreadCount} unread)
          </h2>
          {notifFeed.unreadCount > 0 && (
            <button type="button" className="btn btn-soft btn-sm" onClick={async () => { await accountApi.markAllRead(); loadExtras(); }}>
              <CheckCheck size={14} /> Mark all read
            </button>
          )}
        </div>
        {notifFeed.items.length === 0 ? (
          <p className="muted">No notifications yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {notifFeed.items.slice(0, 5).map((n) => (
              <div key={n.id} style={{ padding: '10px 12px', borderRadius: 10, background: n.read ? 'var(--paper-soft)' : 'var(--success-bg)', display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <strong style={{ fontSize: '0.9rem' }}>{n.title}</strong>
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{n.message}</div>
                </div>
                <small className="muted" style={{ whiteSpace: 'nowrap' }}>{formatDateTime(n.createdAt)}</small>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Addresses */}
      <section className="card card-padded" style={{ display: 'grid', gap: 14 }}>
        <h2 style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}>
          <MapPin size={18} /> Saved Addresses
        </h2>
        <div style={{ display: 'grid', gap: 8 }}>
          {addresses.map((a) => (
            <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', border: '1px solid var(--line)', borderRadius: 12 }}>
              <div>
                <strong>{a.label}</strong>
                <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>{a.addressLine}{a.landmark ? ` · ${a.landmark}` : ''}</div>
              </div>
              <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await accountApi.deleteAddress(a.id); loadExtras(); }}>
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
        <form onSubmit={handleAddAddress} style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 10 }}>
            <input value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} placeholder="Home / Studio" required style={{ padding: '10px 12px', border: '1px solid var(--line-strong)', borderRadius: 8 }} />
            <input value={addrForm.addressLine} onChange={(e) => setAddrForm({ ...addrForm, addressLine: e.target.value })} placeholder="Street, flat, Worli..." required style={{ padding: '10px 12px', border: '1px solid var(--line-strong)', borderRadius: 8 }} />
          </div>
          <div><button type="submit" className="btn btn-soft btn-sm">Add Address</button></div>
        </form>
      </section>

      {/* Profile & Security */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
        <form className="card card-padded" onSubmit={handleSave} style={{ display: 'grid', gap: 14 }}>
          <h2 style={{ fontSize: '1.35rem' }}>Profile Details</h2>
          <div className="field"><label htmlFor="acc-name">Full name</label><input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="field"><label htmlFor="acc-phone">Phone number</label><input id="acc-phone" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <div><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
        </form>

        <form className="card card-padded" onSubmit={handleChangePassword} style={{ display: 'grid', gap: 14 }}>
          <h2 style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}><Lock size={17} /> Account Security</h2>
          <div className="field"><label htmlFor="pw-cur">Current password</label><input id="pw-cur" type="password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} required /></div>
          <div className="field"><label htmlFor="pw-new">New password (min 6)</label><input id="pw-new" type="password" minLength={6} value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} required /></div>
          <div><button type="submit" className="btn btn-soft">Change Password</button></div>
        </form>
      </div>
    </main>
  );
}
