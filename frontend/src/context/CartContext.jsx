import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { cartApi } from '../api/client';
import { FREE_DELIVERY_THRESHOLD } from '../data/options';
import { defaultOptionsFor } from '../data/drinkOptions';
import {
  calculateUnitPrice,
  computeOptionsHash,
  summarizeOptions,
  calculateOrderTotals,
  normalizeSelectedOptions,
  roundMoney,
} from '../utils/pricing';
import { useAuth, GUEST_CART_KEY } from './AuthContext';
import { useToast } from './ToastContext';

const CartContext = createContext(null);

const EMPTY_CART = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  estimatedTax: 0,
  freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
  deliveryFeePreview: 0,
};

function readGuestItems() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestItems(items) {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

function buildGuestCart(rawItems) {
  const items = rawItems.map((line) => ({
    ...line,
    lineTotal: roundMoney(line.unitPrice * line.quantity),
    optionsSummary: summarizeOptions(line.selectedOptions),
  }));
  const subtotal = roundMoney(items.reduce((s, x) => s + x.lineTotal, 0));
  const totals = calculateOrderTotals({ subtotal, discountAmount: 0, orderType: 'DELIVERY' });
  return {
    items,
    itemCount: items.reduce((s, x) => s + x.quantity, 0),
    subtotal,
    estimatedTax: totals.taxAmount,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
    deliveryFeePreview: totals.deliveryFee,
  };
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [cart, setCart] = useState(EMPTY_CART);
  const [isOpen, setIsOpen] = useState(false);

  const refreshCart = useCallback(async () => {
    if (user) {
      try {
        const serverCart = await cartApi.get();
        setCart(serverCart || EMPTY_CART);
      } catch {
        setCart(EMPTY_CART);
      }
    } else {
      setCart(buildGuestCart(readGuestItems()));
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      refreshCart();
    }
  }, [authLoading, refreshCart]);

  const addItem = useCallback(
    async ({ item, quantity = 1, selectedOptions: choices = {}, notes = '', openAfter = true }) => {
      if (!item.available || item.stockQuantity <= 0) {
        showToast(`${item.name} is currently sold out.`, 'error');
        return false;
      }

      // Quick Add and the customizers should merge into one line for the same coffee.
      const selectedOptions = item.customizationType === 'COFFEE'
        ? { ...defaultOptionsFor(item), ...choices }
        : choices;
      if (user) {
        try {
          const updated = await cartApi.addItem({
            menuItemId: item.id,
            quantity,
            selectedOptions,
            notes,
          });
          setCart(updated);
          showToast(`Added ${item.name} to your bag.`);
          if (openAfter) setIsOpen(true);
          return true;
        } catch (err) {
          showToast(err.message, 'error');
          return false;
        }
      }

      // Guest localStorage bag
      const normOpts = normalizeSelectedOptions(selectedOptions);
      const optionsHash = computeOptionsHash(normOpts);
      const unitPrice = calculateUnitPrice(item.price, item.customizationType, normOpts);
      const current = readGuestItems();
      const totalForItem = current
        .filter((l) => l.menuItemId === item.id)
        .reduce((s, l) => s + l.quantity, 0);
      if (totalForItem + quantity > item.stockQuantity) {
        showToast(`Only ${item.stockQuantity} left for ${item.name}.`, 'error');
        return false;
      }
      const existing = current.find(
        (l) => l.menuItemId === item.id && l.optionsHash === optionsHash
      );
      if (existing) {
        existing.quantity += quantity;
        if (notes) existing.notes = notes;
      } else {
        current.push({
          id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          menuItemId: item.id,
          slug: item.slug,
          name: item.name,
          imageUrl: item.imageUrl,
          categoryName: item.categoryName,
          basePrice: item.price,
          unitPrice,
          quantity,
          selectedOptions: normOpts,
          optionsHash,
          notes,
          available: item.available,
          stockQuantity: item.stockQuantity,
        });
      }
      writeGuestItems(current);
      setCart(buildGuestCart(current));
      showToast(`Added ${item.name} to your bag.`);
      if (openAfter) setIsOpen(true);
      return true;
    },
    [user, showToast]
  );

  const updateQuantity = useCallback(
    async (lineId, quantity) => {
      if (user) {
        try {
          const updated = await cartApi.updateQuantity(lineId, quantity);
          setCart(updated);
        } catch (err) {
          showToast(err.message, 'error');
        }
        return;
      }
      let current = readGuestItems();
      const line = current.find((l) => l.id === lineId);
      if (!line) return;
      if (quantity <= 0) {
        current = current.filter((l) => l.id !== lineId);
      } else {
        const others = current
          .filter((l) => l.menuItemId === line.menuItemId && l.id !== lineId)
          .reduce((s, l) => s + l.quantity, 0);
        if (others + quantity > line.stockQuantity) {
          showToast(`Only ${line.stockQuantity} left for ${line.name}.`, 'error');
          return;
        }
        line.quantity = quantity;
      }
      writeGuestItems(current);
      setCart(buildGuestCart(current));
    },
    [user, showToast]
  );

  const removeItem = useCallback(
    async (lineId) => {
      if (user) {
        try {
          const updated = await cartApi.removeItem(lineId);
          setCart(updated);
        } catch (err) {
          showToast(err.message, 'error');
        }
        return;
      }
      const next = readGuestItems().filter((l) => l.id !== lineId);
      writeGuestItems(next);
      setCart(buildGuestCart(next));
    },
    [user, showToast]
  );

  const clearCart = useCallback(async () => {
    if (user) {
      try {
        const updated = await cartApi.clear();
        setCart(updated);
      } catch (err) {
        showToast(err.message, 'error');
      }
      return;
    }
    writeGuestItems([]);
    setCart(EMPTY_CART);
  }, [user, showToast]);

  return (
    <CartContext.Provider
      value={{
        cart,
        isOpen,
        guestMode: !user,
        openDrawer: () => setIsOpen(true),
        closeDrawer: () => setIsOpen(false),
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
