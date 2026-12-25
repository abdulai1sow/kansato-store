"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Product } from "@/lib/types";
import { isWeightedMeat } from "@/lib/categories";

const CART_STORAGE_KEY = "kansato_cart";

function normalizeCartLines(input: unknown): CartLine[] {
  if (!Array.isArray(input)) return [];

  return input.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];

    const candidate = entry as Partial<{
      product: Partial<Product> & { id?: string };
      quantity?: number;
    }>;

    const product = candidate.product;
    if (!product || typeof product !== "object") return [];
    if (typeof product.id !== "string" || !product.id.trim()) return [];
    if (typeof product.name !== "string") return [];
    if (typeof product.price !== "number" || Number.isNaN(product.price))
      return [];
    if (typeof product.stock !== "number" || Number.isNaN(product.stock))
      return [];
    const quantity = Number(candidate.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) return [];

    return [
      {
        product: {
          ...product,
          price: Number(product.price),
          stock: Number(product.stock),
        } as Product,
        quantity: isWeightedMeat(product as Product)
          ? Math.max(0.5, Math.round(quantity * 2) / 2)
          : Math.max(1, Math.floor(quantity)),
      },
    ];
  });
}

export type CartLine = {
  product: Product;
  quantity: number;
};

type CartContextValue = {
  lines: CartLine[];
  isOpen: boolean;
  itemCount: number;
  subtotal: number;
  openCart: () => void;
  closeCart: () => void;
  addItem: (product: Product, quantity?: number) => void;
  removeItem: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      setLines(normalizeCartLines(parsed));
    } catch {
      setLines([]);
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    if (!isReady || typeof window === "undefined") return;

    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // ignore storage quota issues
    }
  }, [isReady, lines]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((product: Product, quantity = 1) => {
    if (product.stock < 1) return;
    const normalizedQuantity = isWeightedMeat(product)
      ? Math.max(0.5, Math.round(quantity * 2) / 2)
      : 1;

    setLines((current) => {
      const existing = current.find((line) => line.product.id === product.id);
      if (!existing)
        return [
          ...current,
          { product, quantity: Math.min(normalizedQuantity, product.stock) },
        ];
      if (existing.quantity >= product.stock) return current;

      return current.map((line) =>
        line.product.id === product.id
          ? {
              ...line,
              quantity: Math.min(
                existing.quantity + normalizedQuantity,
                product.stock,
              ),
            }
          : line,
      );
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setLines((current) =>
      current.filter((line) => line.product.id !== productId),
    );
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setLines((current) => {
      const line = current.find((entry) => entry.product.id === productId);
      if (!line) return current;
      if (quantity <= 0) {
        return current.filter((entry) => entry.product.id !== productId);
      }

      const next = Math.min(quantity, line.product.stock);
      return current.map((entry) =>
        entry.product.id === productId
          ? {
              ...entry,
              quantity: isWeightedMeat(entry.product)
                ? Math.max(0.5, Math.round(next * 2) / 2)
                : Math.max(1, Math.floor(next)),
            }
          : entry,
      );
    });
  }, []);

  const itemCount = lines.reduce(
    (sum, line) => sum + (Number.isFinite(line.quantity) ? line.quantity : 0),
    0,
  );
  const subtotal = lines.reduce(
    (sum, line) =>
      sum +
      (Number.isFinite(line.product.price)
        ? line.product.price * line.quantity
        : 0),
    0,
  );

  const value = useMemo(
    () => ({
      lines,
      isOpen,
      itemCount,
      subtotal,
      openCart,
      closeCart,
      addItem,
      removeItem,
      setQuantity,
    }),
    [
      lines,
      isOpen,
      itemCount,
      subtotal,
      openCart,
      closeCart,
      addItem,
      removeItem,
      setQuantity,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}
