import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CartItem } from "@/types/cart";
import { CART_STORAGE_KEY, parseStoredCart, serialiseCart } from "./lines";
import { startCartSync, useCart } from "./store";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const item = (n: number): CartItem => ({
  kind: "variant",
  variantId: id(n),
  slug: `p-${n}`,
  name: `P${n}`,
  size: "100 ml",
  priceXaf: 1000,
});

let store: Map<string, string>;
let listeners: ((event: { key: string | null }) => void)[];

beforeEach(() => {
  store = new Map();
  listeners = [];
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    },
    addEventListener: (_: string, listener: (typeof listeners)[number]) =>
      listeners.push(listener),
    removeEventListener: () => {},
  });
  useCart.setState({
    lines: [],
    loaded: false,
    lastRemoved: null,
    arrival: null,
  });
});

afterEach(() => vi.unstubAllGlobals());

const saved = () => parseStoredCart(store.get(CART_STORAGE_KEY) ?? null);

describe("useCart", () => {
  it("keeps an add made before the sync starts, with what was stored", () => {
    store.set(
      CART_STORAGE_KEY,
      serialiseCart([{ kind: "variant", id: id(1), quantity: 2 }]),
    );
    useCart.getState().add(item(2), 1);
    startCartSync();
    expect(useCart.getState().lines.map((line) => line.id)).toEqual([
      id(1),
      id(2),
    ]);
    expect(saved()).toHaveLength(2);
  });

  it("saves every change at once", () => {
    startCartSync();
    const { add, setQuantity, remove, undo } = useCart.getState();
    add(item(1), 1);
    setQuantity(`variant:${id(1)}`, 4);
    expect(saved()[0]!.quantity).toBe(4);
    remove(`variant:${id(1)}`);
    expect(saved()).toEqual([]);
    undo();
    expect(saved()[0]!.quantity).toBe(4);
  });

  it("follows another tab", () => {
    startCartSync();
    store.set(
      CART_STORAGE_KEY,
      serialiseCart([{ kind: "set", id: id(9), quantity: 1 }]),
    );
    for (const listener of listeners) listener({ key: CART_STORAGE_KEY });
    expect(useCart.getState().lines).toEqual([
      { kind: "set", id: id(9), quantity: 1 },
    ]);
  });

  it("works in memory when storage is blocked", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("SecurityError");
        },
        setItem: () => {
          throw new Error("QuotaExceededError");
        },
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    startCartSync();
    expect(useCart.getState().add(item(1), 2)).toEqual({
      status: "added",
      quantity: 2,
    });
    expect(useCart.getState().lines).toHaveLength(1);
  });

  it("forgets the add it announced once the cart changes", () => {
    const { add, arrive } = useCart.getState();
    const announce = () => {
      add(item(1), 1);
      arrive({ key: `variant:${id(1)}`, quantity: 1, photo: null });
    };
    announce();
    expect(useCart.getState().arrival?.id).toBe(1);
    // Loading prices after opening keeps it.
    useCart.getState().notePrices(new Map([[`variant:${id(1)}`, 900]]));
    expect(useCart.getState().arrival).not.toBeNull();

    useCart.getState().setQuantity(`variant:${id(1)}`, 3);
    expect(useCart.getState().arrival).toBeNull();
    announce();
    useCart.getState().remove(`variant:${id(1)}`);
    expect(useCart.getState().arrival).toBeNull();
    announce();
    useCart.getState().clear();
    expect(useCart.getState().arrival).toBeNull();
  });

  it("keeps the announcement while the drawer closes", () => {
    useCart.getState().arrive({ key: "set:x", quantity: 1, photo: null });
    useCart.getState().closeDrawer();
    expect(useCart.getState().arrival).not.toBeNull();
    useCart.getState().openDrawer();
    expect(useCart.getState().arrival).toBeNull();
  });
});
