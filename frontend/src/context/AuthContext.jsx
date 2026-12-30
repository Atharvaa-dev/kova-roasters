import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi, cartApi, favoriteApi } from '../api/client';
import { getStoredToken, setStoredToken } from '../api/httpClient';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);
export const GUEST_CART_KEY = 'kova_guest_cart_v1';

function readGuestCartRaw() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const { showToast } = useToast();

  const loadFavorites = useCallback(async (activeToken) => {
    if (!activeToken) {
      setFavoriteIds([]);
      return;
    }
    try {
      const favs = await favoriteApi.list();
      setFavoriteIds(favs.map((f) => f.id));
    } catch {
      setFavoriteIds([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function restore() {
      const stored = getStoredToken();
      if (!stored) {
        if (active) setLoading(false);
        return;
      }
      try {
        const me = await authApi.me();
        if (!active) return;
        setUser(me);
        setToken(stored);
        await loadFavorites(stored);
      } catch {
        setStoredToken('');
        if (active) {
          setUser(null);
          setToken('');
          setFavoriteIds([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    restore();
    return () => { active = false; };
  }, [loadFavorites]);

  const mergeGuestCartIfAny = useCallback(async () => {
    const guestItems = readGuestCartRaw();
    if (guestItems.length === 0) return;
    try {
      const payload = guestItems.map((g) => ({
        menuItemId: g.menuItemId,
        quantity: g.quantity,
        selectedOptions: g.selectedOptions || {},
        notes: g.notes || '',
      }));
      const res = await cartApi.merge(payload);
      localStorage.removeItem(GUEST_CART_KEY);
      if (res?.skippedMessages?.length > 0) {
        showToast(res.skippedMessages.join(' '), 'info');
      } else {
        showToast('Your saved bag items were added to your account.', 'info');
      }
    } catch (err) {
      showToast(err?.message || 'Could not merge your guest bag. Please try again from your bag.', 'error');
    }
  }, [showToast]);

  const login = useCallback(
    async (credentials) => {
      const res = await authApi.login(credentials);
      setStoredToken(res.token);
      setToken(res.token);
      await mergeGuestCartIfAny();
      setUser(res.user);
      await loadFavorites(res.token);
      return res.user;
    },
    [loadFavorites, mergeGuestCartIfAny]
  );

  const register = useCallback(
    async (payload) => {
      const res = await authApi.register(payload);
      setStoredToken(res.token);
      setToken(res.token);
      await mergeGuestCartIfAny();
      setUser(res.user);
      await loadFavorites(res.token);
      return res.user;
    },
    [loadFavorites, mergeGuestCartIfAny]
  );

  const logout = useCallback(() => {
    authApi.logoutCookie?.();
    setStoredToken('');
    setToken('');
    setUser(null);
    setFavoriteIds([]);
    showToast('Signed out cleanly.', 'info');
  }, [showToast]);

  const updateProfile = useCallback(async (payload) => {
    const updated = await authApi.updateMe(payload);
    setUser((prev) => ({
      ...(prev || {}),
      ...updated,
      orderCount: updated.orderCount ?? prev?.orderCount ?? 0,
      upcomingReservationCount:
        updated.upcomingReservationCount ?? prev?.upcomingReservationCount ?? 0,
      favoriteCount: updated.favoriteCount ?? prev?.favoriteCount ?? 0,
    }));
    return updated;
  }, []);

  const refreshMe = useCallback(async () => {
    if (!getStoredToken()) return null;
    const me = await authApi.me();
    setUser(me);
    return me;
  }, []);

  const toggleFavorite = useCallback(
    async (menuItemId) => {
      if (!user) {
        showToast('Sign in to save favorites to your list.', 'info');
        return false;
      }
      const res = await favoriteApi.toggle(menuItemId);
      setFavoriteIds((prev) =>
        res.favorited ? [...new Set([...prev, menuItemId])] : prev.filter((id) => id !== menuItemId)
      );
      showToast(res.favorited ? 'Saved to favorites.' : 'Removed from favorites.', 'info');
      return res.favorited;
    },
    [user, showToast]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAdmin: user?.role === 'ADMIN',
        favoriteIds,
        login,
        register,
        logout,
        updateProfile,
        refreshMe,
        toggleFavorite,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
