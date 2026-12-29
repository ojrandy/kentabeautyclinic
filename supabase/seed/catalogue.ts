// The launch catalogue, written from brand/copy/products-and-prices.txt, the
// flyers in brand/flyers, the packaging photos and the decisions in
// docs/CONTENT.md. `npm run seed` loads it; see supabase/seed/README.md.
//
// Rules this file follows:
// - Prices are copied from the price list. `priceListName` is the line each
//   price comes from, so the database tests can compare them.
// - A product with no price, or no confirmed size, is a draft.
// - Ingredients a flyer labels "Example List" are left out (open question 7).
// - Claims follow the table in docs/CONTENT.md.
// - Benefits are stored one per line.

export type Text = { en: string; fr: string };
export type Lines = { en: string[]; fr: string[] };

export type SeedImage = {
  /** Under brand/photos. Read only; an optimised copy is uploaded. */
  source: string;
  /** Pixels in the original, after EXIF rotation. Omit for the whole photo. */
  crop?: { left: number; top: number; width: number; height: number };
  alt: Text;
};

export type SeedVariant = {
  /** Stable within the product; part of the row's fixed ID. */
  key: string;
  size: Text;
  priceXaf: number | null;
  /** The price-list line the price comes from. */
  priceListName?: string;
};

export type SeedProduct = {
  slug: string;
  category: CategorySlug;
  name: Text;
  status: "active" | "draft";
  adultsOnly?: boolean;
  /** Only for products in the showroom renders; see docs/SHOWROOM_3D.md. */
  showroomKey?: string;
  description?: Text;
  benefits?: Lines;
  usage?: Text;
  precautions?: Text;
  /** As printed by the client. One language: these are ingredient names. */
  ingredients?: string;
  /** The first is the default size. */
  variants: SeedVariant[];
  images?: SeedImage[];
};

export type SeedSet = {
  slug: string;
  name: Text;
  priceXaf: number;
  /** Product slug and variant key of each item. */
  items: { product: string; variant: string }[];
};

export type SeedZone = {
  key: string;
  name: Text;
  mode: "fixed" | "quote";
  feeXaf: number | null;
  codAllowed: boolean;
};

export const categories = [
  { slug: "face-care", name: { en: "Face care", fr: "Soins du visage" } },
  { slug: "body-care", name: { en: "Body care", fr: "Soins du corps" } },
  {
    slug: "soaps-and-scrubs",
    name: { en: "Soaps and scrubs", fr: "Savons et gommages" },
  },
  { slug: "glow-oils", name: { en: "Glow oils", fr: "Huiles éclat" } },
] as const;

export type CategorySlug = (typeof categories)[number]["slug"];

const ml = (amount: number): Text => ({
  en: `${amount} ml`,
  fr: `${amount} ml`,
});
// Volume not on the price list (open question 4).
const bigSize: Text = { en: "Big size", fr: "Grand format" };
// No photo or list gives the size (open question 18).
const sizeToConfirm: Text = {
  en: "Size to be confirmed",
  fr: "Format à confirmer",
};

const notForMinors = {
  en: "Not for use by minors.",
  fr: "Ne convient pas aux mineurs.",
};

export const products: SeedProduct[] = [
  // Face care ---------------------------------------------------------------
  {
    slug: "gentle-face-cleanser",
    category: "face-care",
    name: { en: "Gentle Face Cleanser", fr: "Nettoyant visage doux" },
    status: "active",
    showroomKey: "gentle-face-cleanser",
    // From the label.
    description: {
      en: "Made with natural exfoliants and hydrating botanicals, it removes dirt, oil and dead skin cells while replenishing moisture, for soft, radiant, healthy-looking skin. Suitable for all skin types.",
      fr: "Préparé avec des exfoliants naturels et des extraits végétaux hydratants, il élimine les impuretés, l’excès de sébum et les cellules mortes tout en réhydratant la peau, pour une peau douce, lumineuse et saine. Convient à tous les types de peau.",
    },
    variants: [
      {
        key: "100ml",
        size: ml(100),
        priceXaf: 5000,
        priceListName: "Cleaning Face Wash For Oily Skin",
      },
    ],
    images: [
      {
        source: "kareme-shoot/HA102249.jpg",
        alt: {
          en: "Gentle Face Cleanser in its pump bottle",
          fr: "Nettoyant visage doux dans son flacon pompe",
        },
      },
    ],
  },
  {
    slug: "acne-face-wash",
    category: "face-care",
    name: { en: "Acne Face Wash", fr: "Nettoyant visage acné" },
    status: "active",
    variants: [
      {
        key: "100ml",
        size: ml(100),
        priceXaf: 7000,
        priceListName: "Acne Face Wash",
      },
    ],
  },
  {
    slug: "turmeric-face-wash",
    category: "face-care",
    name: { en: "Turmeric Face Wash", fr: "Nettoyant visage au curcuma" },
    status: "active",
    variants: [
      {
        key: "100ml",
        size: ml(100),
        priceXaf: 5000,
        priceListName: "Turmeric Face Wash",
      },
    ],
  },
  {
    // No price (open question 1).
    slug: "hydrating-exfoliating-face-toner",
    category: "face-care",
    name: {
      en: "Hydrating & Exfoliating Face Toner",
      fr: "Tonique visage hydratant et exfoliant",
    },
    status: "draft",
    showroomKey: "hydrating-exfoliating-face-toner",
    description: {
      en: "Gently removes dead skin cells while replenishing moisture. It helps refine pores, smooth skin texture and bring back the skin’s natural glow without drying or irritating it.",
      fr: "Élimine en douceur les cellules mortes tout en réhydratant la peau. Il aide à affiner les pores, à lisser le grain de peau et à raviver son éclat naturel, sans la dessécher ni l’irriter.",
    },
    benefits: {
      en: [
        "Gently exfoliates and removes dead skin cells",
        "Hydrates and refreshes the skin",
        "Improves skin texture and smoothness",
        "Helps unclog and refine pores",
        "Brightens dull-looking skin",
        "Prepares skin for your serum",
      ],
      fr: [
        "Exfolie en douceur et élimine les cellules mortes",
        "Hydrate et rafraîchit la peau",
        "Améliore le grain et la douceur de la peau",
        "Aide à désobstruer et à affiner les pores",
        "Illumine une peau terne",
        "Prépare la peau à recevoir votre sérum",
      ],
    },
    usage: {
      en: "After cleansing, apply to a cotton pad or your palms and sweep gently over the face and neck, avoiding the eye area. Use once a day, preferably at night. Follow with a serum and moisturiser.",
      fr: "Après le nettoyage, appliquez sur un coton ou dans le creux des mains, puis passez doucement sur le visage et le cou en évitant le contour des yeux. Utilisez une fois par jour, de préférence le soir. Appliquez ensuite un sérum et une crème hydratante.",
    },
    precautions: {
      en: "For external use only. Patch test before use. Avoid contact with eyes. Do not use on broken or irritated skin. Mild tingling may occur. Use sunscreen during the day when using exfoliating products. Keep out of reach of children.",
      fr: "Usage externe uniquement. Faites un test sur une petite zone avant utilisation. Évitez le contact avec les yeux. N’utilisez pas sur une peau abîmée ou irritée. Un léger picotement peut apparaître. Utilisez un écran solaire la journée avec les produits exfoliants. Tenir hors de portée des enfants.",
    },
    ingredients:
      "Aqua (Water), Aloe Vera Extract, Glycerin, Lactic Acid / Glycolic Acid (mild exfoliation), Witch Hazel Extract (alcohol-free), Panthenol (Vitamin B5), Sodium Hyaluronate, Green Tea Extract, Preservative, Fragrance (optional).",
    variants: [{ key: "standard", size: sizeToConfirm, priceXaf: null }],
    images: [
      {
        source: "kareme-shoot/HA102247.jpg",
        alt: {
          en: "Hydrating & Exfoliating Face Toner in its spray bottle",
          fr: "Tonique visage hydratant et exfoliant dans son flacon spray",
        },
      },
    ],
  },
  {
    slug: "hydrating-moisturizing-face-cream",
    category: "face-care",
    name: {
      en: "Hydrating & Moisturizing Face Cream",
      fr: "Crème visage hydratante",
    },
    status: "active",
    variants: [
      {
        key: "50ml",
        size: ml(50),
        priceXaf: 5000,
        priceListName: "Hydrating & Moisturizing Face Cream",
      },
    ],
  },
  {
    slug: "whitening-face-cream",
    category: "face-care",
    name: { en: "Whitening Face Cream", fr: "Crème visage Whitening" },
    status: "active",
    adultsOnly: true,
    showroomKey: "whitening-face-cream",
    description: {
      en: "A face cream with brightening ingredients and hydrating botanicals. With regular use, it helps fade the look of dark spots and uneven tone, and leaves skin soft, radiant and revitalised.",
      fr: "Une crème visage aux actifs éclaircissants et aux extraits végétaux hydratants. Utilisée régulièrement, elle aide à atténuer l’apparence des taches et du teint irrégulier, et laisse la peau douce, éclatante et revitalisée.",
    },
    benefits: {
      en: [
        "Brightens dull-looking skin",
        "Helps reduce the look of dark spots and uneven skin tone",
        "Deep hydration and nourishment",
        "Helps skin look less shiny",
        "Improves skin texture and radiance",
        "Leaves skin soft, smooth and glowing",
      ],
      fr: [
        "Illumine une peau terne",
        "Aide à atténuer l’apparence des taches et du teint irrégulier",
        "Hydrate et nourrit en profondeur",
        "Aide la peau à paraître moins brillante",
        "Améliore le grain de peau et son éclat",
        "Laisse la peau douce, lisse et lumineuse",
      ],
    },
    usage: {
      en: "Apply a small amount to a clean, dry face and neck, morning and evening. Massage gently in upward circles until fully absorbed. Follow with sunscreen during the day.",
      fr: "Appliquez une petite quantité sur le visage et le cou propres et secs, matin et soir. Massez doucement en mouvements circulaires vers le haut jusqu’à absorption complète. Appliquez ensuite un écran solaire la journée.",
    },
    precautions: {
      en: `For external use only. Avoid contact with eyes. Stop using it if irritation occurs. ${notForMinors.en} Store in a cool, dry place away from direct sunlight.`,
      fr: `Usage externe uniquement. Évitez le contact avec les yeux. Arrêtez l’utilisation en cas d’irritation. ${notForMinors.fr} Conservez dans un endroit frais et sec, à l’abri du soleil.`,
    },
    // The price list and the flyer give different lists, and the flyer's is an
    // "Example List" (open question 20).
    variants: [
      {
        key: "50ml",
        size: ml(50),
        priceXaf: 7000,
        priceListName: "Whitening Face Cream",
      },
    ],
    images: [
      {
        source: "larry-shoot/_00A6109 copy.jpg.jpg",
        crop: { left: 1855, top: 0, width: 2690, height: 3362 },
        alt: {
          en: "Three jars of Whitening Face Cream with black lids",
          fr: "Trois pots de crème visage Whitening au couvercle noir",
        },
      },
    ],
  },
  {
    // Not linked to the Acne & Pimples Face Cream packaging until open
    // question 17 is answered.
    slug: "acne-face-cream",
    category: "face-care",
    name: { en: "Acne Face Cream", fr: "Crème visage acné" },
    status: "active",
    variants: [
      {
        key: "50ml",
        size: ml(50),
        priceXaf: 7000,
        priceListName: "Acne Face Cream",
      },
    ],
  },
  {
    slug: "rose-glow-serum",
    category: "face-care",
    name: { en: "Rose Glow Serum", fr: "Sérum éclat à la rose" },
    status: "active",
    showroomKey: "rose-glow-serum",
    // From the label.
    description: {
      en: "An exfoliating and brightening face serum.",
      fr: "Un sérum visage exfoliant et illuminateur.",
    },
    variants: [
      {
        key: "30ml",
        size: ml(30),
        priceXaf: 5000,
        priceListName: "Face Serum",
      },
    ],
    images: [
      {
        source: "mobile/kt5.jpg",
        alt: {
          en: "Three bottles of Rose Glow Serum with gold droppers",
          fr: "Trois flacons de sérum éclat à la rose avec pipette dorée",
        },
      },
    ],
  },
  {
    slug: "acne-face-serum",
    category: "face-care",
    name: { en: "Acne Face Serum", fr: "Sérum visage acné" },
    status: "active",
    adultsOnly: true,
    description: {
      en: "A lightweight gel serum for oily, blemish-prone, combination or dull skin. It helps keep pores clear, soothes and deeply hydrates.",
      fr: "Un sérum gel léger pour les peaux grasses, à imperfections, mixtes ou ternes. Il aide à garder les pores nets, apaise et hydrate en profondeur.",
    },
    benefits: {
      en: [
        "Gently exfoliates without drying",
        "Helps skin look clearer and less oily",
        "Hydrates and soothes the skin",
        "Helps skin tone look brighter and more even",
      ],
      fr: [
        "Exfolie en douceur sans dessécher",
        "Aide la peau à paraître plus nette et moins grasse",
        "Hydrate et apaise la peau",
        "Aide le teint à paraître plus lumineux et plus uniforme",
      ],
    },
    usage: {
      en: "Use once a day, preferably at night. Follow with a moisturiser. Always wear sunscreen during the day.",
      fr: "Utilisez une fois par jour, de préférence le soir. Appliquez ensuite une crème hydratante. Portez toujours un écran solaire la journée.",
    },
    precautions: {
      en: `Avoid contact with eyes. Stop using it if irritation occurs. ${notForMinors.en}`,
      fr: `Évitez le contact avec les yeux. Arrêtez l’utilisation en cas d’irritation. ${notForMinors.fr}`,
    },
    ingredients:
      "Distilled Water, Glycerin, Salicylic Acid, Niacinamide, Polysorbate 20, Citric Acid",
    variants: [
      {
        key: "30ml",
        size: ml(30),
        priceXaf: 7000,
        priceListName: "Acne Face Serum",
      },
    ],
  },
  {
    slug: "sunscreen",
    category: "face-care",
    name: { en: "Sunscreen", fr: "Écran solaire" },
    status: "active",
    variants: [
      {
        key: "100ml",
        size: ml(100),
        priceXaf: 3000,
        priceListName: "Sunscreen 100ml",
      },
    ],
  },

  // Body care ---------------------------------------------------------------
  {
    slug: "caramel-body-lotion",
    category: "body-care",
    name: { en: "Caramel Body Lotion", fr: "Lait corporel Caramel" },
    status: "active",
    variants: [
      {
        key: "300ml",
        size: ml(300),
        priceXaf: 10000,
        priceListName: "Caramel Body Lotion",
      },
    ],
  },
  {
    slug: "brightening-moisturizing-body-lotion",
    category: "body-care",
    name: {
      en: "Brightening and Moisturizing Body Lotion",
      fr: "Lait corporel éclat et hydratation",
    },
    status: "active",
    showroomKey: "brightening-moisturizing-body-lotion",
    description: {
      en: "A body lotion with brightening actives, hydrating botanicals and vitamins. It helps even out skin tone, restores moisture and leaves a natural, radiant glow.",
      fr: "Un lait corporel aux actifs illuminateurs, aux extraits végétaux hydratants et aux vitamines. Il aide à unifier le teint, rétablit l’hydratation et laisse un éclat naturel.",
    },
    benefits: {
      en: [
        "Helps dull, uneven skin tone look brighter and more even",
        "Long-lasting hydration and nourishment",
        "Softens and smooths the skin",
        "Helps skin look more supple and radiant",
        "Helps keep a healthy, luminous complexion",
      ],
      fr: [
        "Aide un teint terne et irrégulier à paraître plus lumineux et plus uniforme",
        "Hydrate et nourrit durablement",
        "Adoucit et lisse la peau",
        "Aide la peau à paraître plus souple et plus éclatante",
        "Aide à garder un teint sain et lumineux",
      ],
    },
    usage: {
      en: "Apply generously to clean skin and massage gently in circles until fully absorbed. Use twice a day, morning and night. For best results, use with a Kenta Beauty Clinic brightening soap or serum.",
      fr: "Appliquez généreusement sur une peau propre et massez doucement en mouvements circulaires jusqu’à absorption complète. Utilisez deux fois par jour, matin et soir. Pour de meilleurs résultats, associez-le à un savon ou un sérum illuminateur Kenta Beauty Clinic.",
    },
    precautions: {
      en: "For external use only. Avoid contact with eyes and broken skin. Stop using it if irritation occurs. Keep out of reach of children. Store in a cool, dry place, away from direct sunlight.",
      fr: "Usage externe uniquement. Évitez le contact avec les yeux et la peau abîmée. Arrêtez l’utilisation en cas d’irritation. Tenir hors de portée des enfants. Conservez dans un endroit frais et sec, à l’abri du soleil.",
    },
    variants: [
      {
        key: "300ml",
        size: ml(300),
        priceXaf: 12000,
        priceListName: "Lightening Body Lotion",
      },
    ],
    images: [
      {
        source: "kareme-shoot/HA102251.jpg",
        alt: {
          en: "Brightening and Moisturizing Body Lotion in a white bottle with a gold cap",
          fr: "Lait corporel éclat et hydratation en flacon blanc au bouchon doré",
        },
      },
      {
        source: "kareme-shoot/HA102260.jpg",
        alt: {
          en: "Brightening and Moisturizing Body Lotion in a pink pump bottle",
          fr: "Lait corporel éclat et hydratation en flacon pompe rose",
        },
      },
    ],
  },
  {
    slug: "whitening-body-lotion",
    category: "body-care",
    name: { en: "Whitening Body Lotion", fr: "Lait corporel Whitening" },
    status: "active",
    variants: [
      {
        key: "300ml",
        size: ml(300),
        priceXaf: 15000,
        priceListName: "Whitening Body Lotion",
      },
    ],
  },
  ...(["day", "night"] as const).map((time): SeedProduct => ({
    slug: `half-cast-body-lotion-${time}`,
    category: "body-care",
    name:
      time === "day"
        ? {
            en: "Half-Cast Body Lotion Day",
            fr: "Lait corporel Half-Cast Jour",
          }
        : {
            en: "Half-Cast Body Lotion Night",
            fr: "Lait corporel Half-Cast Nuit",
          },
    status: "active",
    adultsOnly: true,
    // The price list describes both lotions together.
    description: {
      en: "A body lotion made to help even out skin tone and reduce the look of dark spots and hyperpigmentation, for a brighter, more even complexion.",
      fr: "Un lait corporel conçu pour aider à unifier le teint et à atténuer l’apparence des taches et de l’hyperpigmentation, pour un teint plus lumineux et plus uniforme.",
    },
    usage: {
      en: "Apply twice a day to clean, dry skin.",
      fr: "Appliquez deux fois par jour sur une peau propre et sèche.",
    },
    precautions: {
      en: `Avoid contact with eyes. Stop using it if irritation occurs. ${notForMinors.en}`,
      fr: `Évitez le contact avec les yeux. Arrêtez l’utilisation en cas d’irritation. ${notForMinors.fr}`,
    },
    ingredients:
      "Vegetable Oils, Emulsifying Wax, Glycerin, Niacinamide (Vitamin B3), Allantoin, Kojic Dipalmitate",
    variants: [
      {
        key: "300ml",
        size: ml(300),
        priceXaf: 15000,
        priceListName: `Half-Cast Body Lotion ${time === "day" ? "Day" : "Night"}`,
      },
    ],
  })),
  {
    // Not linked to the Mango Body Butter packaging until open question 17
    // is answered.
    slug: "fluffy-mango-butter",
    category: "body-care",
    name: {
      en: "Fluffy Mango Butter",
      fr: "Beurre corporel fouetté à la mangue",
    },
    status: "active",
    variants: [
      {
        key: "250ml",
        size: ml(250),
        priceXaf: 10000,
        priceListName: "Fluffy Mango Butter",
      },
    ],
  },
  {
    slug: "turmeric-body-butter",
    category: "body-care",
    name: { en: "Turmeric Body Butter", fr: "Beurre corporel au curcuma" },
    status: "active",
    // The price list's claim that it protects from UV rays is left out.
    description: {
      en: "A rich, smooth body butter that moisturises without feeling greasy. It contains vitamins A, C and E, which are antioxidants, and helps skin tone look brighter and more even.",
      fr: "Un beurre corporel riche et onctueux qui hydrate sans effet gras. Il contient des vitamines A, C et E, qui sont antioxydantes, et aide le teint à paraître plus lumineux et plus uniforme.",
    },
    benefits: {
      en: [
        "Helps skin tone look brighter and more even",
        "Moisturises the skin",
        "May help reduce the look of scars and hyperpigmentation",
        "Feels rich and smooth, never greasy",
      ],
      fr: [
        "Aide le teint à paraître plus lumineux et plus uniforme",
        "Hydrate la peau",
        "Peut aider à atténuer l’apparence des cicatrices et de l’hyperpigmentation",
        "Riche et onctueux, sans effet gras",
      ],
    },
    usage: {
      en: "Use twice a day on clean, dry skin. Suitable for all skin types.",
      fr: "Utilisez deux fois par jour sur une peau propre et sèche. Convient à tous les types de peau.",
    },
    precautions: {
      en: "Avoid contact with eyes. Stop using it if irritation occurs. It does not protect from the sun: use sunscreen during the day.",
      fr: "Évitez le contact avec les yeux. Arrêtez l’utilisation en cas d’irritation. Il ne protège pas du soleil : utilisez un écran solaire la journée.",
    },
    ingredients:
      "Avocado Butter, Shea Butter, Margo Butter, Cocoa Butter, Coconut Oil, Carrot Oil, Turmeric Powder, Arrowroot Powder, Vitamin E, Fragrance",
    variants: [
      {
        key: "250ml",
        size: ml(250),
        priceXaf: 10000,
        priceListName: "Turmeric Body Butter",
      },
    ],
  },
  {
    slug: "strawberry-body-butter",
    category: "body-care",
    name: { en: "Strawberry Body Butter", fr: "Beurre corporel à la fraise" },
    status: "active",
    variants: [
      {
        key: "250ml",
        size: ml(250),
        priceXaf: 10000,
        priceListName: "Strawberry Body Butter",
      },
    ],
  },
  {
    slug: "stretch-mark-repair-cream",
    category: "body-care",
    name: {
      en: "Stretch Mark Repair Cream",
      fr: "Crème réparatrice vergetures",
    },
    status: "active",
    showroomKey: "stretch-mark-repair-cream",
    description: {
      en: "A rich cream made to nourish the skin deeply and keep it soft, smooth and well hydrated. With regular use, it helps reduce the look of stretch marks and helps skin feel firmer and more supple.",
      fr: "Une crème riche conçue pour nourrir la peau en profondeur et la garder douce, lisse et bien hydratée. Utilisée régulièrement, elle aide à atténuer l’apparence des vergetures et rend la peau plus ferme et plus souple.",
    },
    benefits: {
      en: [
        "Helps reduce the look of stretch marks",
        "Helps improve skin elasticity and firmness",
        "Deeply moisturises and nourishes the skin",
        "Helps keep skin supple where stretch marks often appear",
        "Leaves skin soft and smooth",
      ],
      fr: [
        "Aide à atténuer l’apparence des vergetures",
        "Aide à améliorer l’élasticité et la fermeté de la peau",
        "Hydrate et nourrit la peau en profondeur",
        "Aide à garder la peau souple là où les vergetures apparaissent souvent",
        "Laisse la peau douce et lisse",
      ],
    },
    usage: {
      en: "Apply a generous amount to clean skin and massage gently in circles until fully absorbed. Use twice a day, especially on areas prone to stretch marks such as the tummy, hips, thighs, breasts and arms.",
      fr: "Appliquez une bonne quantité sur une peau propre et massez doucement en mouvements circulaires jusqu’à absorption complète. Utilisez deux fois par jour, surtout sur les zones sujettes aux vergetures : ventre, hanches, cuisses, poitrine et bras.",
    },
    precautions: {
      en: "For external use only. Patch test before use. Do not apply to broken or irritated skin. Stop using it if irritation occurs. Keep out of reach of children. Store in a cool, dry place.",
      fr: "Usage externe uniquement. Faites un test sur une petite zone avant utilisation. N’appliquez pas sur une peau abîmée ou irritée. Arrêtez l’utilisation en cas d’irritation. Tenir hors de portée des enfants. Conservez dans un endroit frais et sec.",
    },
    // The flyer lists "Payton Fat", which nobody can explain yet, so the list
    // stays hidden (open question 19).
    variants: [
      {
        key: "200ml",
        size: ml(200),
        priceXaf: 10000,
        priceListName: "Stretch Mark Cream 200ml",
      },
    ],
    images: [
      {
        source: "kareme-shoot/HA102246.jpg",
        alt: {
          en: "Stretch Mark Repair Cream in a clear jar with a gold lid",
          fr: "Crème réparatrice vergetures en pot transparent au couvercle doré",
        },
      },
    ],
  },

  // Soaps and scrubs --------------------------------------------------------
  {
    slug: "turmeric-body-wash",
    category: "soaps-and-scrubs",
    name: { en: "Turmeric Body Wash", fr: "Gel douche au curcuma" },
    status: "active",
    variants: [
      {
        key: "250ml",
        size: ml(250),
        priceXaf: 10000,
        priceListName: "Turmeric Body Wash",
      },
    ],
  },
  {
    slug: "rejuvenating-and-repair-black-soap",
    category: "soaps-and-scrubs",
    name: {
      en: "Rejuvenating and Repair Black Soap",
      fr: "Savon noir Régénérant et Réparateur",
    },
    status: "active",
    showroomKey: "rejuvenating-and-repair-black-soap",
    // The label's line, with the plants the price list names. The price
    // list's skin-condition claims are left out.
    description: {
      en: "A black soap made with Ghana black soap, cocoa pod ash, activated charcoal and neem, with coconut, sunflower and palm oils and honey. It brings back your skin’s natural radiance for a smooth, even-toned glow.",
      fr: "Un savon noir préparé avec du savon noir du Ghana, de la cendre de cabosse de cacao, du charbon actif et du neem, avec des huiles de coco, de tournesol et de palme et du miel. Il ravive l’éclat naturel de votre peau pour un teint lisse et uniforme.",
    },
    usage: {
      en: "Apply twice a day to moist skin.",
      fr: "Appliquez deux fois par jour sur une peau humide.",
    },
    precautions: {
      en: "Avoid contact with eyes. Stop using it if irritation occurs.",
      fr: "Évitez le contact avec les yeux. Arrêtez l’utilisation en cas d’irritation.",
    },
    ingredients:
      "Ghana Black Soap, Cocoa Pod Ash, Activated Charcoal, Neem Powder, Sander Wood Powder, Coconut Oil, Sunflower Oil, Palm Oil, Honey, Preservative",
    variants: [
      {
        key: "250ml",
        size: ml(250),
        priceXaf: 5000,
        priceListName: "Glow Black Soap",
      },
    ],
    images: [
      {
        source: "kareme-shoot/HA102243.jpg",
        alt: {
          en: "Rejuvenating and Repair Black Soap in a white tub",
          fr: "Savon noir Régénérant et Réparateur en pot blanc",
        },
      },
    ],
  },
  {
    slug: "whitening-black-soap",
    category: "soaps-and-scrubs",
    name: { en: "Whitening Black Soap", fr: "Savon noir Whitening" },
    status: "active",
    showroomKey: "whitening-black-soap",
    description: {
      en: "A cleansing paste made with traditional African black soap ingredients. It gently cleanses and exfoliates, and leaves skin clean, soft and refreshed.",
      fr: "Une pâte nettoyante préparée avec les ingrédients traditionnels du savon noir africain. Elle nettoie et exfolie en douceur, et laisse la peau nette, douce et rafraîchie.",
    },
    benefits: {
      en: [
        "Gently cleanses the skin",
        "Helps skin tone look brighter and more even",
        "Helps reduce the look of dark spots",
        "Exfoliates dead skin cells",
        "Helps skin look clearer and less shiny",
        "Leaves skin smooth and radiant",
      ],
      fr: [
        "Nettoie la peau en douceur",
        "Aide le teint à paraître plus lumineux et plus uniforme",
        "Aide à atténuer l’apparence des taches",
        "Élimine les cellules mortes",
        "Aide la peau à paraître plus nette et moins brillante",
        "Laisse la peau douce et éclatante",
      ],
    },
    usage: {
      en: "Wet your skin and lather the soap in your hands. Apply to the body only and massage gently. Leave on for 10 minutes, then scrub gently with a sponge and rinse well with water. Use once or twice a day, and follow with a moisturising body lotion.",
      fr: "Mouillez la peau et faites mousser le savon dans vos mains. Appliquez sur le corps uniquement et massez doucement. Laissez poser 10 minutes, puis frottez doucement avec une éponge et rincez bien à l’eau. Utilisez une ou deux fois par jour, puis appliquez un lait hydratant pour le corps.",
    },
    precautions: {
      en: "For external use only. Patch test before use. Avoid contact with eyes. Do not use on broken or irritated skin. Stop using it if irritation occurs. Use sunscreen during the day, as brightening products may increase sun sensitivity. Keep out of reach of children.",
      fr: "Usage externe uniquement. Faites un test sur une petite zone avant utilisation. Évitez le contact avec les yeux. N’utilisez pas sur une peau abîmée ou irritée. Arrêtez l’utilisation en cas d’irritation. Utilisez un écran solaire la journée, car les produits éclaircissants peuvent augmenter la sensibilité au soleil. Tenir hors de portée des enfants.",
    },
    ingredients:
      "African Black Soap Base (Plantain Ash, Cocoa Pod Ash), Goat Milk Powder, White Mulberry, Vitamin B3, Kojic Dip, Soap Whitening Powder, Salicylic Acid, Oatmeal Powder, Shea Butter, Coconut Oil, Palm Kernel Oil, Castor Oil, Natural Brightening Powders/Extracts (Turmeric, Lemon Peel, Licorice), Honey, Glycerin, Essential Oils or Fragrance",
    variants: [
      {
        key: "250ml",
        size: ml(250),
        priceXaf: 8000,
        priceListName: "Whitening Black Soap",
      },
      // The tall jar in the photos; no price yet (open question 4).
      { key: "big", size: bigSize, priceXaf: null },
    ],
    images: [
      {
        source: "kareme-shoot/HA102248.jpg",
        alt: {
          en: "Whitening Black Soap in a dark jar with a gold lid",
          fr: "Savon noir Whitening en pot foncé au couvercle doré",
        },
      },
      {
        source: "kareme-shoot/HA102280.jpg",
        alt: {
          en: "Whitening Black Soap in both sizes",
          fr: "Savon noir Whitening dans ses deux formats",
        },
      },
    ],
  },
  {
    slug: "half-cast-whitening-soap",
    category: "soaps-and-scrubs",
    name: { en: "Half-Cast Whitening Soap", fr: "Savon Whitening Half-Cast" },
    status: "active",
    variants: [
      {
        key: "250ml",
        size: ml(250),
        priceXaf: 6000,
        priceListName: "Half-Cast Whitening Soap",
      },
    ],
  },
  {
    // No price (open question 2).
    slug: "acne-pimples-face-soap",
    category: "soaps-and-scrubs",
    name: {
      en: "Acne & Pimples Face Soap",
      fr: "Savon visage acné et boutons",
    },
    status: "draft",
    showroomKey: "acne-pimples-face-soap",
    // The flyer's claims about bacteria, inflammation and preventing pimples
    // are left out.
    description: {
      en: "A bar soap for blemish-prone skin. It gently cleanses, removes excess oil, helps unclog pores and exfoliates dead skin cells without over-drying. With regular use, it helps skin look clearer, smooth and refreshed.",
      fr: "Un pain de savon pour les peaux à imperfections. Il nettoie en douceur, élimine l’excès de sébum, aide à désobstruer les pores et exfolie les cellules mortes sans dessécher. Utilisé régulièrement, il aide la peau à paraître plus nette, lisse et rafraîchie.",
    },
    variants: [{ key: "standard", size: sizeToConfirm, priceXaf: null }],
    images: [
      {
        source: "kareme-shoot/HA102293.jpg",
        crop: { left: 1400, top: 0, width: 3200, height: 4000 },
        alt: {
          en: "Bars of Acne & Pimples Face Soap in their sleeves",
          fr: "Pains de savon visage acné et boutons dans leur étui",
        },
      },
    ],
  },
  {
    slug: "coffee-scrub",
    category: "soaps-and-scrubs",
    name: { en: "Coffee Body Scrub", fr: "Gommage corps au café" },
    status: "active",
    showroomKey: "coffee-scrub",
    description: {
      en: "A body scrub of coffee grounds and nourishing botanical oils. It gently buffs away dead skin cells and leaves skin smooth, soft and glowing.",
      fr: "Un gommage corps au marc de café et aux huiles végétales nourrissantes. Il élimine en douceur les cellules mortes et laisse la peau lisse, douce et lumineuse.",
    },
    benefits: {
      en: [
        "Deeply exfoliates and removes dead skin",
        "Brightens dull, tired-looking skin",
        "Moisturises and nourishes for silky softness",
        "Helps skin texture look smoother and more even",
        "Leaves skin smooth and radiant",
      ],
      fr: [
        "Exfolie en profondeur et élimine les peaux mortes",
        "Illumine une peau terne et fatiguée",
        "Hydrate et nourrit pour une peau soyeuse",
        "Aide le grain de peau à paraître plus lisse et plus uniforme",
        "Laisse la peau douce et éclatante",
      ],
    },
    usage: {
      en: "Apply to damp skin and massage gently in circles for 3 to 5 minutes, focusing on rough or dull areas. Rinse well with warm water and pat dry. Use 2 to 3 times a week. Follow with a Kenta Beauty Clinic glow oil or body lotion.",
      fr: "Appliquez sur une peau humide et massez doucement en mouvements circulaires pendant 3 à 5 minutes, en insistant sur les zones rugueuses ou ternes. Rincez bien à l’eau tiède et séchez en tamponnant. Utilisez 2 à 3 fois par semaine. Appliquez ensuite une huile éclat ou un lait corporel Kenta Beauty Clinic.",
    },
    precautions: {
      en: "For external use only. Avoid contact with eyes and broken skin. Stop using it if irritation occurs. Store in a cool, dry place away from direct sunlight.",
      fr: "Usage externe uniquement. Évitez le contact avec les yeux et la peau abîmée. Arrêtez l’utilisation en cas d’irritation. Conservez dans un endroit frais et sec, à l’abri du soleil.",
    },
    variants: [
      {
        key: "250ml",
        size: ml(250),
        priceXaf: 5000,
        priceListName: "Coffee Scrub",
      },
      {
        key: "big",
        size: bigSize,
        priceXaf: 10000,
        priceListName: "Scrubs, Big Size",
      },
    ],
    images: [
      {
        // The studio shot shows the older label, which says "100% pure &
        // organic"; this phone photo shows the current one.
        source: "mobile/kt8.jpg",
        crop: { left: 0, top: 520, width: 458, height: 572 },
        alt: {
          en: "Coffee Body Scrub in a dark jar with a gold lid",
          fr: "Gommage corps au café en pot foncé au couvercle doré",
        },
      },
    ],
  },
  {
    slug: "turmeric-neem-scrub",
    category: "soaps-and-scrubs",
    name: { en: "Turmeric & Neem Scrub", fr: "Gommage curcuma et neem" },
    status: "active",
    variants: [
      {
        key: "250ml",
        size: ml(250),
        priceXaf: 5000,
        priceListName: "Turmeric & Neem Scrub",
      },
      {
        key: "big",
        size: bigSize,
        priceXaf: 10000,
        priceListName: "Scrubs, Big Size",
      },
    ],
  },

  // Glow oils ---------------------------------------------------------------
  {
    slug: "radiant-glow-oil",
    category: "glow-oils",
    name: {
      en: "Radiant Moisturizing Glow Oil",
      fr: "Huile éclat hydratante Radiant",
    },
    status: "active",
    showroomKey: "radiant-glow-oil",
    description: {
      en: "A lightweight blend of nourishing botanical oils and vitamins. It absorbs quickly without a greasy feel, and leaves skin silky, smooth and glowing.",
      fr: "Un mélange léger d’huiles végétales nourrissantes et de vitamines. Elle pénètre vite sans effet gras, et laisse la peau soyeuse, douce et lumineuse.",
    },
    benefits: {
      en: [
        "Brightens and enhances your skin’s glow",
        "Deeply moisturises and nourishes",
        "Helps skin feel softer and more supple",
        "Helps dull, uneven skin look more radiant",
        "Leaves a luminous finish",
      ],
      fr: [
        "Illumine et sublime l’éclat de la peau",
        "Hydrate et nourrit en profondeur",
        "Aide la peau à être plus douce et plus souple",
        "Aide une peau terne et irrégulière à paraître plus éclatante",
        "Laisse un fini lumineux",
      ],
    },
    usage: {
      en: "Apply a small amount to clean, damp skin. Massage gently in circles until fully absorbed. Use every day after a bath or shower. For extra radiance, mix a few drops with your Kenta Beauty Clinic body lotion.",
      fr: "Appliquez une petite quantité sur une peau propre et humide. Massez doucement en mouvements circulaires jusqu’à absorption complète. Utilisez chaque jour après le bain ou la douche. Pour plus d’éclat, mélangez quelques gouttes à votre lait corporel Kenta Beauty Clinic.",
    },
    precautions: {
      en: "For external use only. Avoid contact with eyes and broken skin. Stop using it if irritation occurs. Store in a cool, dry place away from direct sunlight.",
      fr: "Usage externe uniquement. Évitez le contact avec les yeux et la peau abîmée. Arrêtez l’utilisation en cas d’irritation. Conservez dans un endroit frais et sec, à l’abri du soleil.",
    },
    variants: [
      {
        key: "100ml",
        size: ml(100),
        priceXaf: 5000,
        priceListName: "Radiant Glow Oil",
      },
      {
        key: "big",
        size: bigSize,
        priceXaf: 20000,
        priceListName: "Glow Oils, Big Size",
      },
    ],
    images: [
      {
        source: "kareme-shoot/HA102250.jpg",
        alt: {
          en: "Radiant Moisturizing Glow Oil in a clear pump bottle",
          fr: "Huile éclat hydratante Radiant en flacon pompe transparent",
        },
      },
      {
        source: "kareme-shoot/HA102282.jpg",
        alt: {
          en: "Radiant Moisturizing Glow Oil in both sizes",
          fr: "Huile éclat hydratante Radiant dans ses deux formats",
        },
      },
    ],
  },
  {
    slug: "turmeric-glow-oil",
    category: "glow-oils",
    name: { en: "Turmeric Glow Oil", fr: "Huile éclat au curcuma" },
    status: "active",
    variants: [
      {
        key: "100ml",
        size: ml(100),
        priceXaf: 5000,
        priceListName: "Turmeric Glow Oil",
      },
      {
        key: "big",
        size: bigSize,
        priceXaf: 20000,
        priceListName: "Glow Oils, Big Size",
      },
    ],
  },
];

// Each set price equals the sum of its items, and no saving is advertised.
// Item names on the price list differ from the product names; the matches are
// in docs/CONTENT.md and open questions 5 and 6.
export const sets: SeedSet[] = [
  {
    slug: "acne-face-set",
    name: { en: "Acne Face Set", fr: "Coffret visage acné" },
    priceXaf: 22000,
    items: [
      { product: "acne-face-wash", variant: "100ml" },
      { product: "acne-face-serum", variant: "30ml" },
      { product: "hydrating-moisturizing-face-cream", variant: "50ml" },
      { product: "sunscreen", variant: "100ml" },
    ],
  },
  {
    slug: "half-cast-set",
    name: { en: "Half-Cast Set", fr: "Coffret Half-Cast" },
    priceXaf: 68000,
    items: [
      { product: "whitening-black-soap", variant: "250ml" },
      { product: "whitening-face-cream", variant: "50ml" },
      { product: "half-cast-body-lotion-night", variant: "300ml" },
      { product: "half-cast-body-lotion-day", variant: "300ml" },
      { product: "coffee-scrub", variant: "250ml" },
      { product: "sunscreen", variant: "100ml" },
      // "Body Butter" (open question 5).
      { product: "turmeric-body-butter", variant: "250ml" },
      // "Face Serum" is the Rose Glow Serum.
      { product: "rose-glow-serum", variant: "30ml" },
    ],
  },
  {
    slug: "caramel-set",
    name: { en: "Caramel Set", fr: "Coffret Caramel" },
    priceXaf: 33000,
    items: [
      { product: "caramel-body-lotion", variant: "300ml" },
      { product: "hydrating-moisturizing-face-cream", variant: "50ml" },
      { product: "rejuvenating-and-repair-black-soap", variant: "250ml" },
      // "Turmeric Scrub".
      { product: "turmeric-neem-scrub", variant: "250ml" },
      // "Glow Oil" (open question 5).
      { product: "radiant-glow-oil", variant: "100ml" },
      { product: "sunscreen", variant: "100ml" },
    ],
  },
  {
    slug: "moisturizing-glow-set",
    name: { en: "Moisturizing Glow Set", fr: "Coffret Éclat hydratant" },
    priceXaf: 33000,
    items: [
      // "Turmeric Shower Gel" and "Turmeric Body Cream" (open question 6).
      { product: "turmeric-body-wash", variant: "250ml" },
      { product: "turmeric-body-butter", variant: "250ml" },
      { product: "turmeric-glow-oil", variant: "100ml" },
      { product: "sunscreen", variant: "100ml" },
      { product: "turmeric-neem-scrub", variant: "250ml" },
    ],
  },
];

// Buea at the upper end of its range until the client says which areas cost
// 500 (open question 3). Cash on delivery only in Buea.
export const zones: SeedZone[] = [
  {
    key: "buea",
    name: { en: "Buea", fr: "Buea" },
    mode: "fixed",
    feeXaf: 1000,
    codAllowed: true,
  },
  {
    key: "cameroon",
    name: {
      en: "Elsewhere in Cameroon",
      fr: "Ailleurs au Cameroun",
    },
    mode: "quote",
    feeXaf: null,
    codAllowed: false,
  },
  {
    key: "international",
    name: { en: "Outside Cameroon", fr: "Hors du Cameroun" },
    mode: "quote",
    feeXaf: null,
    codAllowed: false,
  },
];

export type SeedService = {
  /** Stable; part of the row's fixed ID and the service's address. */
  slug: string;
  category: "makeup" | "spa-massage" | "hair" | "nails";
  name: Text;
};

// Names only, published with "price on request" (docs/CONTENT.md, Services).
// Hair and nails are from brand/copy/brand-story.txt; makeup, spa and massage
// from the user on 29 December 2026. Prices, durations, descriptions and photos
// wait for the client (open questions 13, 26 and 27).
export const services: SeedService[] = [
  {
    slug: "makeup",
    category: "makeup",
    name: { en: "Makeup", fr: "Maquillage" },
  },
  { slug: "spa", category: "spa-massage", name: { en: "Spa", fr: "Spa" } },
  {
    slug: "massage",
    category: "spa-massage",
    name: { en: "Massage", fr: "Massage" },
  },
  {
    slug: "hair-styling",
    category: "hair",
    name: { en: "Hair styling", fr: "Coiffure" },
  },
  {
    slug: "braiding",
    category: "hair",
    name: { en: "Braiding", fr: "Tresses" },
  },
  {
    slug: "wig-installation-and-revamping",
    category: "hair",
    name: {
      en: "Wig installation and revamping",
      fr: "Pose et remise en forme de perruques",
    },
  },
  {
    slug: "dreadlocks",
    category: "hair",
    name: { en: "Dreadlocks", fr: "Dreadlocks" },
  },
  {
    slug: "gel-nails",
    category: "nails",
    name: { en: "Gel nails", fr: "Ongles en gel" },
  },
  {
    slug: "manicure-and-pedicure",
    category: "nails",
    name: { en: "Manicure and pedicure", fr: "Manucure et pédicure" },
  },
];
