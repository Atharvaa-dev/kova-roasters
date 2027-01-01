import { useStartup } from './api/startup';
import { useEffect, lazy, Suspense } from 'react';
import { Routes, Route, useLocation, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import ToastContainer from './components/ToastContainer';
import ScrollProgress from './components/ScrollProgress';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import { ReservationDraftProvider } from './context/ReservationDraft';

const HomePage = lazy(() => import('./pages/HomePage'));
const StoryPage = lazy(() => import('./pages/StoryPage'));
const ExperiencePage = lazy(() => import('./pages/ExperiencePage'));
const MenuPage = lazy(() => import('./pages/MenuPage'));
const MenuDetailPage = lazy(() => import('./pages/MenuDetailPage'));
const FavoritesPage = lazy(() => import('./pages/FavoritesPage'));
const ReservePage = lazy(() => import('./pages/ReservePage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage'));
const AssistantPage = lazy(() => import('./pages/AssistantPage'));
const KitchenPage = lazy(() => import('./pages/KitchenPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })));
const AccountPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.AccountPage })));

function RouteFallback() {
  return (
    <main className="container page-shell">
      <div className="skeleton" style={{ height: 42, width: 240, marginBottom: 20 }} />
      <div className="skeleton" style={{ height: 320, borderRadius: 20 }} />
    </main>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const id = hash.slice(1);
      const tryScroll = (attempts = 0) => {
        const target = document.getElementById(id);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth' });
        } else if (attempts < 8) {
          window.setTimeout(() => tryScroll(attempts + 1), 80);
        }
      };
      tryScroll();
      return;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);
  return null;
}

function NotFoundPage() {
  return (
    <main className="container page-shell" id="main-content">
      <div className="empty-state">
        <div className="eyebrow plain" style={{ marginBottom: 8 }}>404</div>
        <h1>That cup isn&apos;t on the bar</h1>
        <p style={{ marginTop: 10 }}>The page you&apos;re looking for doesn&apos;t exist.</p>
        <Link to="/menu" className="btn btn-primary" style={{ marginTop: 18 }}>
          Browse Menu
        </Link>
      </div>
    </main>
  );
}

export default function App() {
  const startup = useStartup();
  const location = useLocation();

  return (
    <ErrorBoundary>
      <ScrollProgress />
      <ScrollToTop />
      {import.meta.env.VITE_PORTFOLIO_DEMO === 'true' && (
        <aside className="portfolio-notice no-print" role="status">
          <strong>Portfolio demo</strong> · {startup === 'warming'
            ? 'Browse the sample menu while ordering and reservations start up. Prices are estimates.'
            : startup === 'offline'
              ? 'Sample menu only. Ordering and reservations are unavailable. Refresh to retry.'
              : 'Use sample details. Orders and bookings are simulated and reset on restart.'}
        </aside>
      )}
      <Navbar />
      <Suspense fallback={<RouteFallback />}>
        <ReservationDraftProvider>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <Routes location={location}>
                <Route path="/" element={<HomePage />} />
                <Route path="/story" element={<StoryPage />} />
                <Route path="/experience" element={<ExperiencePage />} />
                <Route path="/build-your-coffee" element={<ExperiencePage />} />
                <Route path="/menu" element={<MenuPage />} />
                <Route path="/menu/:slug" element={<MenuDetailPage />} />
                <Route path="/assistant" element={<AssistantPage />} />
                <Route path="/reserve" element={<ReservePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/favorites" element={<ProtectedRoute><FavoritesPage /></ProtectedRoute>} />
                <Route path="/checkout" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
                <Route path="/orders" element={<ProtectedRoute><OrdersPage /></ProtectedRoute>} />
                <Route path="/orders/:orderNumber" element={<ProtectedRoute><OrderDetailPage /></ProtectedRoute>} />
                <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
                <Route path="/kitchen" element={<ProtectedRoute requireStaff><KitchenPage /></ProtectedRoute>} />
                <Route path="/admin" element={<ProtectedRoute requireAdmin><AdminPage /></ProtectedRoute>} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </ReservationDraftProvider>
      </Suspense>
      <Footer />
      <CartDrawer />
      <ToastContainer />
    </ErrorBoundary>
  );
}
