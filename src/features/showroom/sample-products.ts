// TEMPORARY. Typed sample data from docs/CONTENT.md and the flyers, until the
// catalogue is seeded (Prompt 1.3). Delete this file then, and pass products
// from the database instead (Prompt 3.2).
//
// Only showcased products with a recorded price are listed. The toner, the
// face soap and the large black soap have no price yet (open questions 1, 2
// and 4), and the mango body butter and the acne face cream wait for their
// price-list names to be confirmed (open question 17), so they have no tap
// area.
import type { ShowroomProduct } from "./types";

export const sampleProducts: ShowroomProduct[] = [
  {
    key: "whitening-black-soap",
    slug: "whitening-black-soap",
    variantId: "sample-whitening-black-soap-250ml",
    name: { en: "Whitening Black Soap", fr: "Savon noir Whitening" },
    size: { en: "250 ml", fr: "250 ml" },
    priceXaf: 8000,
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
    ingredients: {
      en: "African black soap base (plantain ash, cocoa pod ash), goat milk powder, white mulberry, vitamin B3, kojic dip, soap whitening powder, salicylic acid, oatmeal powder, shea butter, coconut oil, palm kernel oil, castor oil, natural brightening powders and extracts (turmeric, lemon peel, licorice), honey, glycerin, essential oils or fragrance.",
      fr: "Base de savon noir africain (cendre de plantain, cendre de cabosse de cacao), lait de chèvre en poudre, mûrier blanc, vitamine B3, kojic dip, poudre éclaircissante pour savon, acide salicylique, flocons d’avoine en poudre, beurre de karité, huile de coco, huile de palmiste, huile de ricin, poudres et extraits éclaircissants naturels (curcuma, écorce de citron, réglisse), miel, glycérine, huiles essentielles ou parfum.",
    },
  },
  {
    key: "rejuvenating-and-repair-black-soap",
    slug: "rejuvenating-and-repair-black-soap",
    variantId: "sample-rejuvenating-and-repair-black-soap-250ml",
    name: {
      en: "Rejuvenating and Repair Black Soap",
      fr: "Savon noir Régénérant et Réparateur",
    },
    size: { en: "250 ml", fr: "250 ml" },
    priceXaf: 5000,
    description: {
      en: "Brings back your skin’s natural radiance for a smooth, even-toned glow.",
      fr: "Ravive l’éclat naturel de votre peau pour un teint lisse et uniforme.",
    },
  },
  {
    key: "radiant-glow-oil",
    slug: "radiant-glow-oil",
    variantId: "sample-radiant-glow-oil-100ml",
    name: {
      en: "Radiant Moisturizing Glow Oil",
      fr: "Huile éclat hydratante Radiant",
    },
    size: { en: "100 ml", fr: "100 ml" },
    priceXaf: 5000,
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
      en: "Apply a small amount to clean, damp skin. Massage gently in circles until fully absorbed. Use every day after a bath or shower. For extra radiance, mix a few drops with your KT Beauty Clinic body lotion.",
      fr: "Appliquez une petite quantité sur une peau propre et humide. Massez doucement en mouvements circulaires jusqu’à absorption complète. Utilisez chaque jour après le bain ou la douche. Pour plus d’éclat, mélangez quelques gouttes à votre lait corporel KT Beauty Clinic.",
    },
    precautions: {
      en: "For external use only. Avoid contact with eyes and broken skin. Stop using it if irritation occurs. Store in a cool, dry place away from direct sunlight.",
      fr: "Usage externe uniquement. Évitez le contact avec les yeux et la peau abîmée. Arrêtez l’utilisation en cas d’irritation. Conservez dans un endroit frais et sec, à l’abri du soleil.",
    },
  },
  {
    key: "radiant-glow-oil--large",
    slug: "radiant-glow-oil",
    variantId: "sample-radiant-glow-oil-big",
    name: {
      en: "Radiant Moisturizing Glow Oil",
      fr: "Huile éclat hydratante Radiant",
    },
    size: { en: "Big size", fr: "Grand format" },
    priceXaf: 20000,
  },
  {
    key: "stretch-mark-repair-cream",
    slug: "stretch-mark-repair-cream",
    variantId: "sample-stretch-mark-repair-cream-200ml",
    name: {
      en: "Stretch Mark Repair Cream",
      fr: "Crème réparatrice vergetures",
    },
    size: { en: "200 ml", fr: "200 ml" },
    priceXaf: 10000,
  },
  {
    key: "coffee-scrub",
    slug: "coffee-scrub",
    variantId: "sample-coffee-scrub-250ml",
    name: { en: "Coffee Scrub", fr: "Gommage au café" },
    size: { en: "250 ml", fr: "250 ml" },
    priceXaf: 5000,
  },
  {
    key: "gentle-face-cleanser",
    slug: "gentle-face-cleanser",
    variantId: "sample-gentle-face-cleanser-100ml",
    name: { en: "Gentle Face Cleanser", fr: "Nettoyant visage doux" },
    size: { en: "100 ml", fr: "100 ml" },
    priceXaf: 5000,
  },
  {
    key: "brightening-moisturizing-body-lotion",
    slug: "brightening-moisturizing-body-lotion",
    variantId: "sample-brightening-moisturizing-body-lotion-300ml",
    name: {
      en: "Brightening and Moisturizing Body Lotion",
      fr: "Lait corporel éclat et hydratation",
    },
    size: { en: "300 ml", fr: "300 ml" },
    priceXaf: 12000,
  },
  {
    key: "whitening-face-cream",
    slug: "whitening-face-cream",
    variantId: "sample-whitening-face-cream-50ml",
    name: { en: "Whitening Face Cream", fr: "Crème visage Whitening" },
    size: { en: "50 ml", fr: "50 ml" },
    priceXaf: 7000,
  },
  {
    key: "rose-glow-serum",
    slug: "rose-glow-serum",
    variantId: "sample-rose-glow-serum-30ml",
    name: { en: "Rose Glow Serum", fr: "Sérum éclat à la rose" },
    size: { en: "30 ml", fr: "30 ml" },
    priceXaf: 5000,
  },
];
