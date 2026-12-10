/** What goes into the cart, from the showroom or the shop. The cart itself arrives in 3.4. */
export type CartItem =
  | {
      kind: "variant";
      variantId: string;
      slug: string;
      name: string;
      size: string;
      priceXaf: number;
    }
  | {
      kind: "set";
      setId: string;
      slug: string;
      name: string;
      priceXaf: number;
    };

export type AddToCart = (item: CartItem, quantity: number) => void;
