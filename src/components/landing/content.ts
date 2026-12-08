/**
 * All landing-page copy and photo slots in one place.
 *
 * PHOTOS: drop files into /public/landing/ with the names below. Until a file
 * exists, its slot renders as a neutral frame labelled with the file name.
 *
 * PLACEHOLDERS: stats, testimonials, customer logos and prices are not real
 * yet. Those sections show a dashed "Placeholder" tag until you replace the
 * values and flip the matching flag to `false`.
 */

export const PLACEHOLDERS = {
  stats: true,
  testimonials: true,
  logos: true,
  pricing: true,
};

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
export const stepPhotos = [photos.step1, photos.step2, photos.step3, "contact-sheet", photos.after] as const;
export const contactSheet = [photos.hats, photos.eyewear, photos.bags, photos.output];

// PLACEHOLDER: replace with your real numbers.
export const stats = [
  { value: "[00k]", label: "images made" },
  { value: "[000]", label: "labels using it" },
  { value: "[00]%", label: "approved first time" },
  { value: "[0] min", label: "average per image" },
];

export const flow = {
  inputs: [
    { photo: photos.inputModel, label: "A model" },
    { photo: photos.inputGarment, label: "Your garment" },
    { photo: photos.inputScene, label: "A setting" },
  ],
  output: { photo: photos.output, label: "The finished frame" },
};

export const features = [
  { title: "Fabric that behaves like fabric", body: "Linen creases, silk falls, wool has weight. The garment follows the body instead of sitting on top of it." },
  { title: "The same face, all season", body: "Keep one model across a whole collection so your product pages look like they came from one shoot." },
  { title: "Front, back, side, detail", body: "Every angle a buyer wants to see, from the one garment photo." },
  { title: "Light that suits the cloth", body: "Soft studio light, hard midday sun or window light. Chosen per shot, not filtered on afterwards." },
  { title: "No cut-out edges", body: "Hair, fringe and sheer fabric keep their edges. Shadows land where the scene says they should." },
  { title: "Files you can print", body: "Upscaled, high-resolution PNG or JPG, sized for product pages, social and print." },
];

export const included = [
  "Edits in plain language",
  "Model, pose and location library",
  "Consistent model identity",
  "Upscaling for print",
  "Multi-product styling",
  "Background replace and extend",
  "History of every shoot",
];

export const thenVsNow = [
  { label: "Time", then: "Two to three weeks from booking to final files", now: "The same afternoon" },
  { label: "Cost", then: "Model, photographer, studio, stylist, retoucher", now: "Credits per image" },
  { label: "Setup", then: "Casting, call sheets, samples shipped", now: "One photo of the garment" },
  { label: "Range", then: "Whatever you could fit into the shoot day", now: "As many looks and locations as you need" },
  { label: "Changes", then: "A reshoot", now: "A sentence" },
];

export const audiences = ["fashion labels", "online stores", "manufacturers", "agencies", "designers"];

export const categories = [
  { photo: photos.eyewear, title: "Eyewear" },
  { photo: photos.bags, title: "Bags" },
  { photo: photos.footwear, title: "Footwear" },
  { photo: photos.hats, title: "Hats" },
];

export const impact = [
  { title: "Approve looks the same day", body: "Merchandising sees the piece on a body before the meeting ends." },
  { title: "Shoot before samples exist", body: "Use a tech pack render or a prototype photo to start selling early." },
  { title: "Spend less per collection", body: "No studio days, travel or reshoots for small changes." },
  { title: "Keep the brand consistent", body: "Saved models, poses and locations mean every drop looks like yours." },
];

// PLACEHOLDER: replace with real, attributable customer quotes.
export const testimonials = [
  { quote: "[A real customer quote. Ideally one specific result in their own words.]", name: "[Name]", role: "[Role, Company]" },
  { quote: "[Second customer quote.]", name: "[Name]", role: "[Role, Company]" },
  { quote: "[Third customer quote.]", name: "[Name]", role: "[Role, Company]" },
];

// PLACEHOLDER: replace with your real plans and prices (monthly, USD).
export const pricing = {
  yearlyDiscount: 0.2,
  plans: [
    {
      name: "Starter",
      description: "For a first collection or a small shop.",
      price: 19,
      credits: "[000] credits a month",
      features: ["Image generation", "Model library", "Poses and locations", "Plain-language edits", "Upscaling"],
    },
    {
      name: "Label",
      description: "For brands that shoot every drop.",
      price: 49,
      featured: true,
      credits: "[000] credits a month",
      features: ["Everything in Starter", "Your own custom models", "Same model across shoots", "Background replace and extend", "Full shoot history"],
    },
    {
      name: "Studio",
      description: "For agencies and high volume.",
      price: 99,
      credits: "[0,000] credits a month",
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
