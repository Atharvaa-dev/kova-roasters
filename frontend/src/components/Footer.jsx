import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MapPin, Clock, Phone, Mail, CheckCircle2 } from 'lucide-react';
import { BRAND } from '../config/brand';
import { publicApi } from '../api/client';

export default function Footer() {
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle');
  const [msg, setMsg] = useState('');

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('busy');
    try {
      const res = await publicApi.subscribeNewsletter(email.trim());
      setStatus('done');
      setMsg(res.message || 'Welcome to the Kova Roastery Dispatch.');
      setEmail('');
    } catch (err) {
      setStatus('error');
      setMsg(err.message || 'Could not subscribe right now.');
    }
  };

  return (
    <footer className="site-footer no-print">
      <div className="container">
        <div className="footer-newsletter">
          <div>
            <span className="eyebrow plain" style={{ color: 'var(--brass-light)' }}>
              Roastery Dispatch
            </span>
            <h3>Seasonal Indian micro-lot releases</h3>
          </div>
          {status === 'done' ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#cfe4c3', fontWeight: 600 }}>
              <CheckCircle2 size={18} /> {msg}
            </div>
          ) : (
            <form className="footer-nl-form" onSubmit={handleSubscribe}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address for roastery dispatch"
                required
              />
              <button type="submit" className="btn btn-brass" disabled={status === 'busy'}>
                {status === 'busy' ? 'Saving…' : 'Subscribe'}
              </button>
            </form>
          )}
        </div>

        <div className="footer-grid">
          <div>
            <Link to="/" className="footer-brand">{BRAND.name}</Link>
            <p style={{ maxWidth: 300 }}>
              Specialty Indian single-origin coffee, manual pour-overs, and warm all-day plates crafted fresh daily.
            </p>
          </div>

          <div>
            <div className="footer-heading">Explore</div>
            <div className="footer-list">
              <Link to="/menu">Full Menu</Link>
              <Link to="/experience">3D Experience</Link>
              <Link to="/story">Our Story</Link>
              <Link to="/assistant">Coffee Finder</Link>
              <Link to="/reserve">Reservations</Link>
            </div>
          </div>

          <div>
            <div className="footer-heading">Guests</div>
            <div className="footer-list">
              <Link to="/account">Account &amp; Rewards</Link>
              <Link to="/orders">Track Orders</Link>
              <Link to="/favorites">Saved Favorites</Link>
              <Link to="/login" state={location.pathname === '/reserve' ? { from: '/reserve' } : location.state}>Sign In</Link>
            </div>
          </div>

          <div>
            <div className="footer-heading">Visit Us</div>
            <div className="footer-list">
              <span style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <MapPin size={15} style={{ marginTop: 3, flexShrink: 0 }} />
                {BRAND.address}
              </span>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Clock size={15} style={{ flexShrink: 0 }} />
                {BRAND.hours}
              </span>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Phone size={15} style={{ flexShrink: 0 }} />
                {BRAND.phone}
              </span>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Mail size={15} style={{ flexShrink: 0 }} />
                {BRAND.email}
              </span>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {BRAND.name}. Built with Spring Boot &amp; React.</span>
          <span>Portfolio demo · Payments &amp; email require external credentials</span>
        </div>
      </div>
    </footer>
  );
}
