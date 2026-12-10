import { create } from "zustand";
import type { AddToCart, CartArrival, CartLine } from "@/types/cart";
import {
  addLine,
  CART_STORAGE_KEY,
  lineKey,
  parseStoredCart,
  restoreLine,
  serialiseCart,
  setLineQuantity,
} from "./lines";

type Removed = { line: CartLine; index: number };

type CartState = {
  lines: CartLine[];
  /** The stored cart has been read, so an empty list really is empty. */
  loaded: boolean;
  /** The last line removed in this tab, for undo. Not stored. */
  lastRemoved: Removed | null;
  drawerOpen: boolean;
  /**
   * What the last shop add opened the drawer for. Kept while the drawer
   * closes, so its contents do not change on the way out, and dropped once
   * the visitor changes the cart, so "Added. 1 is in your cart." never
   * outlives what it says.
   */
  arrival: CartArrival | null;
  add: AddToCart;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  undo: () => void;
  /** Records the prices the visitor has now seen, by line key. */
  notePrices: (
    prices: ReadonlyMap<string, number>,
    onlyMissing?: boolean,
  ) => void;
  clear: () => void;
  openDrawer: () => void;
  /** Opens the drawer on an item just added. See `arriveInCart`. */
  arrive: (arrival: Omit<CartArrival, "id">) => void;
  closeDrawer: () => void;
};

/**
 * The cart lives in the browser as IDs and quantities. Names, prices and
 * availability come from the server each time they are shown.
 *
 * Every change starts from the stored cart and is saved at once. An add
 * button can work before the layout's sync has run, so a change made then
 * must not be overwritten by the stored cart arriving after it.
 */
export const useCart = create<CartState>()((set, get) => {
  const current = () => (get().loaded ? get().lines : readStored());
  const commit = (lines: CartLine[], extra: Partial<CartState> = {}) => {
    set({ ...extra, lines, loaded: true });
    writeStored(lines);
  };

  return {
    lines: [],
    loaded: false,
    lastRemoved: null,
    drawerOpen: false,
    arrival: null,
    add: (item, quantity) => {
      const result = addLine(current(), item, quantity);
      commit(result.lines);
      return result.outcome;
    },
    setQuantity: (key, quantity) =>
      commit(setLineQuantity(current(), key, quantity), { arrival: null }),
    remove: (key) => {
      const lines = current();
      const index = lines.findIndex((line) => lineKey(line) === key);
      if (index === -1) return;
      commit(lines.toSpliced(index, 1), {
        arrival: null,
        lastRemoved: { line: lines[index]!, index },
      });
    },
    undo: () => {
      const removed = get().lastRemoved;
      if (!removed) return;
      commit(restoreLine(current(), removed), {
        lastRemoved: null,
        arrival: null,
      });
    },
    notePrices: (prices, onlyMissing = false) => {
      let changed = false;
      const lines = current().map((line) => {
        const price = prices.get(lineKey(line));
        if (price === undefined || price === line.seenPriceXaf) return line;
        if (onlyMissing && line.seenPriceXaf !== undefined) return line;
        changed = true;
        return { ...line, seenPriceXaf: price };
      });
      if (changed) commit(lines);
    },
    clear: () => commit([], { lastRemoved: null, arrival: null }),
    openDrawer: () => set({ drawerOpen: true, arrival: null }),
    arrive: (arrival) =>
      set({
        drawerOpen: true,
        arrival: { ...arrival, id: (get().arrival?.id ?? 0) + 1 },
      }),
    closeDrawer: () => set({ drawerOpen: false }),
  };
});

function readStored(): CartLine[] {
  try {
    return parseStoredCart(window.localStorage.getItem(CART_STORAGE_KEY));
  } catch {
    // Storage can be switched off or blocked. The cart then lasts the visit.
    return [];
  }
}

function writeStored(lines: CartLine[]) {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, serialiseCart(lines));
  } catch {
    // Full or blocked storage: keep the cart in memory for this visit.
  }
}

/**
 * Loads the stored cart, unless a change already has, and follows changes
 * made in other tabs. Call once, from the site layout. Returns a cleanup.
 */
export function startCartSync(): () => void {
  if (!useCart.getState().loaded) {
    useCart.setState({ lines: readStored(), loaded: true });
  }

  const onStorage = (event: StorageEvent) => {
    // A null key means another tab cleared all storage.
    if (event.key !== CART_STORAGE_KEY && event.key !== null) return;
    useCart.setState({ lines: readStored(), loaded: true });
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
