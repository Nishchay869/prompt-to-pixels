/**
 * All landing-page copy and photo slots in one place.
 *
 * PHOTOS: drop files into /public/landing/ with the names below. Until a file
 * exists, its slot renders as a neutral frame labelled with the file name.
 *
 */

/** Every photo the page uses, with the shot it should be. */
export const photos = {
  hero: { src: "/landing/hero.jpg", hint: "Hero: one strong full-length campaign image, portrait 4:5", alt: "Model in a black blazer and wide ivory trousers against a sunlit wall" },
  step1: { src: "/landing/step-1-model.jpg", hint: "Step 1: model line-up or a single model portrait", alt: "Three models in tailored suits walking in a white studio" },
  step2: { src: "/landing/step-2-garment.jpg", hint: "Step 2: garment as a flat-lay or on a hanger", alt: "A jacket, T-shirt, jeans and sneakers on a clothing rail" },
  step3: { src: "/landing/step-3-scene.jpg", hint: "Step 3: the location / pose reference", alt: "A palm-lined beach at golden hour" },
  inputModel: { src: "/landing/input-model.jpg", hint: "Model reference, square", alt: "Model portrait against a glass tower" },
  inputGarment: { src: "/landing/input-garment.jpg", hint: "Garment flat-lay, square", alt: "Cream and rust knit sweater laid flat" },
  inputScene: { src: "/landing/input-scene.jpg", hint: "Scene / location, square", alt: "Glass office tower against a blue sky" },
  output: { src: "/landing/output.jpg", hint: "The finished on-model result, portrait", alt: "The model wearing the knit sweater in front of the tower" },
  feature: { src: "/landing/feature.jpg", hint: "Close-up showing fabric detail, portrait", alt: "Close-up of the chunky knit and rust shoulder panel" },
  eyewear: { src: "/landing/cat-eyewear.jpg", hint: "Model wearing sunglasses, portrait", alt: "Model in sunglasses and the knit sweater" },
  bags: { src: "/landing/cat-bags.jpg", hint: "Model carrying a bag, portrait", alt: "Model carrying a brown leather shoulder bag" },
  footwear: { src: "/landing/cat-footwear.jpg", hint: "Shoes on model, portrait", alt: "Rust wide-leg trousers and cream loafers" },
  hats: { src: "/landing/cat-hats.jpg", hint: "Model wearing a hat, portrait", alt: "Model in a brown fedora and sunglasses" },
  before: { src: "/landing/before.jpg", hint: "Before: raw product photo, 4:5", alt: "The outfit on a plain white background" },
  after: { src: "/landing/after.jpg", hint: "After: same product on a model, 4:5", alt: "The same outfit worn by a model outdoors" },
} as const;

export const hero = {
  kicker: "AI photoshoots for fashion labels",
  title: "Your collection,",
  titleItalic: "on a model by tonight.",
  body:
    "Send us a photo of the garment. Choose who wears it and where. You get on-model images for the shop, the lookbook and the ads, without booking a studio.",
  placeholder: "The cream linen shirt on a model walking down a Lisbon street, late afternoon…",
};

export const steps = [
  { title: "Cast your model", body: "Choose one of ours or build your own: age, skin tone, build, hair. They stay the same across every shoot." },
  { title: "Bring the garment", body: "A flat-lay, a hanger shot or a ghost mannequin is enough. Add the shoes, bag and jewellery that complete the look." },
  { title: "Pick the place and pose", body: "Seamless studio, a street in Lisbon, a beach at seven in the evening. Walking, seated, three-quarter turn." },
  { title: "Shoot and choose", body: "Each run gives you several frames. Keep the ones you like and upscale them for print." },
  { title: "Adjust and export", body: "Ask for changes in plain words (“shorter sleeve”, “warmer light”) and export at the sizes your channels need." },
];
/** Step 4 shows a contact sheet of four frames; step 5 the final image. */
export const stepPhotos = [photos.inputModel, photos.inputGarment, photos.inputScene, "contact-sheet", photos.after] as const;
export const contactSheet = [photos.hats, photos.eyewear, photos.bags, photos.output];

// Sample plans: confirm the real prices (monthly, USD) before launch.
export const pricing = {
  yearlyDiscount: 0.2,
  plans: [
    {
      name: "Starter",
      description: "For a first collection or a small shop.",
      price: 19,
      features: ["Image generation", "Model library", "Poses and locations", "Plain-language edits", "Upscaling"],
    },
    {
      name: "Label",
      description: "For brands that shoot every drop.",
      price: 49,
      featured: true,
      features: ["Everything in Starter", "Your own custom models", "Same model across shoots", "Background replace and extend", "Full shoot history"],
    },
    {
      name: "Studio",
      description: "For agencies and high volume.",
      price: 99,
      features: ["Everything in Label", "Highest credit allowance", "Priority queue", "Video (coming soon)", "Team seats"],
    },
  ],
};

export const faqs = [
  { q: "What exactly do I get?", a: "On-model photographs of your own garments: the model, setting and pose you choose, at a resolution you can use on product pages and in print." },
  { q: "How does it dress the model?", a: "It reads the shape, fabric and details of the garment from your photo, then renders it on the model so the drape, lighting and perspective match the scene." },
  { q: "What photo should I upload?", a: "A clear flat-lay, hanger or ghost-mannequin photo on a plain background. JPG, PNG and WEBP all work." },
  { q: "Can I use my own model or location?", a: "Yes. Upload a reference or describe it in words, then reuse it in every shoot." },
  { q: "Can I use the images commercially?", a: "Images made on a paid plan are meant for commercial use on your store, ads and lookbooks. See the terms for the details." },
  { q: "How long does it take?", a: "Most images arrive within a couple of minutes. Upscaling takes a little longer." },
  { q: "Can I try it first?", a: "Yes. Type a prompt in the box at the top of this page. No account needed." },
  { q: "What happens to my uploads?", a: "They're stored privately and only used to make your images." },
];

export const finalCta = {
  title: "Shoot the next drop",
  titleItalic: "this afternoon.",
  body: "One garment photo is enough to start.",
};
