import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ShoppingBag,
  Heart,
  Menu,
  X,
  User,
  LayoutDashboard,
  ClipboardList,
  CalendarDays,
  LogOut,
  ChevronDown,
  Sun,
  Moon,
  Search,
  ChefHat,
  Sparkles,
} from 'lucide-react';
import { BRAND } from '../config/brand';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { user, isAdmin, favoriteIds, logout } = useAuth();
  const { cart, openDrawer } = useCart();
  const { isDark, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const dropdownRef = useRef(null);
  const location = useLocation();
  const authState = location.pathname === '/reserve' ? { from: '/reserve' } : location.state;
  const navigate = useNavigate();

  const isStaff = ['ADMIN', 'MANAGER', 'BARISTA', 'STAFF'].includes(user?.role);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <>
      <header className={`site-header no-print ${scrolled ? 'scrolled' : ''}`}>
        <div className="container nav-inner">
          <Link to="/" className="nav-brand">
            <span className="nav-brand-dot" aria-hidden="true" />
            <span>{BRAND.shortName}</span>
          </Link>

          <nav className="nav-links" aria-label="Primary navigation">
            <NavLink to="/" end className="nav-link">Home</NavLink>
            <NavLink to="/menu" className="nav-link">Menu</NavLink>
            <NavLink to="/experience" className="nav-link">3D Studio</NavLink>
            <NavLink to="/story" className="nav-link">Story</NavLink>
            <NavLink to="/reserve" className="nav-link">Reserve</NavLink>
            <NavLink to="/assistant" className="nav-link">Brew Finder</NavLink>
          </nav>

          <div className="nav-actions">
            <Link to="/menu" className="icon-btn nav-hide-sm" aria-label="Search" title="Search">
              <Search size={17} />
            </Link>

            <motion.button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              whileTap={{ scale: 0.92 }}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Warm Light Theme' : 'Espresso Dark Theme'}
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </motion.button>

            {user && (
              <Link to="/favorites" className="icon-btn nav-hide-sm" aria-label="Saved favorites" style={{ position: 'relative' }}>
                <Heart size={17} />
                {favoriteIds.length > 0 && (
                  <span
                    className="num"
                    style={{
                      position: 'absolute',
                      top: -2,
                      right: -2,
                      minWidth: 17,
                      height: 17,
                      borderRadius: 99,
                      background: 'var(--brass)',
                      color: 'var(--espresso)',
                      fontSize: 10,
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 4px',
                    }}
                  >
                    {favoriteIds.length}
                  </span>
                )}
              </Link>
            )}

            <button type="button" className="bag-btn" onClick={openDrawer} aria-label="Open bag">
              <ShoppingBag size={16} />
              <span className="nav-hide-sm">Bag</span>
              <motion.span
                key={cart.itemCount}
                className="bag-count"
                initial={{ scale: 0.8 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.18 }}
              >
                {cart.itemCount}
              </motion.span>
            </button>

            {user ? (
              <div className="account-menu-wrap nav-hide-sm" ref={dropdownRef}>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  style={{ minHeight: 40, borderRadius: 'var(--r-pill)' }}
                  onClick={() => setAccountOpen((o) => !o)}
                  aria-expanded={accountOpen}
                >
                  <User size={15} /> {user.name.split(' ')[0]} <ChevronDown size={14} />
                </button>
                <AnimatePresence>
                  {accountOpen && (
                    <motion.div
                      className="account-dropdown"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.15 }}
                    >
                      <div className="account-dropdown-head">
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                      </div>
                      <Link to="/account"><User size={15} /> Account &amp; Rewards</Link>
                      <Link to="/orders"><ClipboardList size={15} /> My Orders</Link>
                      <Link to="/reserve"><CalendarDays size={15} /> Reservations</Link>
                      <Link to="/favorites"><Heart size={15} /> Favorites</Link>
                      {isStaff && <Link to="/kitchen"><ChefHat size={15} /> Kitchen Display</Link>}
                      {isAdmin && <Link to="/admin"><LayoutDashboard size={15} /> Admin Console</Link>}
                      <button type="button" onClick={handleLogout}><LogOut size={15} /> Sign out</button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link to="/login" state={authState} className="btn btn-soft btn-sm nav-hide-sm" style={{ minHeight: 40, borderRadius: 'var(--r-pill)' }}>
                Sign in
              </Link>
            )}

            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="mobile-drawer no-print"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/menu">Menu</NavLink>
            <NavLink to="/experience">3D Studio</NavLink>
            <NavLink to="/story">Story</NavLink>
            <NavLink to="/reserve">Reserve</NavLink>
            <NavLink to="/assistant"><Sparkles size={16} /> Brew Finder</NavLink>
            {user ? (
              <>
                <NavLink to="/account">Account &amp; Rewards</NavLink>
                <NavLink to="/orders">My Orders</NavLink>
                <NavLink to="/favorites">Favorites ({favoriteIds.length})</NavLink>
                {isStaff && <NavLink to="/kitchen">Kitchen Display</NavLink>}
                {isAdmin && <NavLink to="/admin">Admin Console</NavLink>}
                <button type="button" onClick={handleLogout}><LogOut size={16} /> Sign out</button>
              </>
            ) : (
              <>
                <NavLink to="/login" state={authState}>Sign in</NavLink>
                <NavLink to="/register" state={authState}>Create account</NavLink>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
