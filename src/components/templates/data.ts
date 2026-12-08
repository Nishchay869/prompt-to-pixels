/**
 * Prompt templates. Each one is an edited example photo plus the prompt that
 * recreates that look on the user's own photo.
 *
 * TO ADD OR CHANGE A TEMPLATE: put the example image in
 *   public/templates/<category>/<id>.jpg   (portrait, 2:3 works best)
 * and add/edit its entry below. Until the image exists, the card shows an
 * empty frame naming the file to add.
 *
 * Prompts are sent to the image editor together with the user's photo, so
 * write them as edit instructions ("Turn this photo into…") and always keep
 * the person's face and identity.
 */

export interface TemplateCategory {
  id: string;
  label: string;
  blurb: string;
}

export interface Template {
  id: string;
  category: string;
  title: string;
  prompt: string;
  /** What kind of photo to upload, shown under the upload button. */
  bestWith: string;
  /** Hidden from the gallery (e.g. the example image needs replacing). */
  hidden?: boolean;
}

export const CATEGORIES: TemplateCategory[] = [
  { id: "poster", label: "Posters", blurb: "Your photo as a poster: movies, magazines, events." },
  { id: "selfie", label: "Selfie aesthetic", blurb: "Soft, moody and dreamy edits for selfies." },
  { id: "portrait", label: "Portraits", blurb: "Studio-quality headshots and profile photos." },
  { id: "film", label: "Film & vintage", blurb: "Grain, faded colour and old-camera charm." },
  { id: "anime", label: "Anime & cartoon", blurb: "Turn yourself into a drawn character." },
  { id: "fashion", label: "Fashion editorial", blurb: "Magazine-style fashion shots." },
  { id: "cinematic", label: "Cinematic", blurb: "Looks like a still from a film." },
  { id: "bw", label: "Black & white", blurb: "Timeless monochrome with real contrast." },
  { id: "festive", label: "Festive", blurb: "Birthdays, Diwali, Christmas, new year." },
  { id: "travel", label: "Travel & places", blurb: "Put yourself somewhere new." },
  { id: "product", label: "Product", blurb: "Make the thing you sell look its best." },
  { id: "art", label: "Art styles", blurb: "Painting, sketch, pop art and more." },
];

const KEEP_FACE = "Keep the person's face, identity, skin tone and expression exactly the same.";

const ALL_TEMPLATES: Template[] = [
  // Posters
  { hidden: true, id: "movie-poster", category: "poster", title: "Movie poster", bestWith: "A clear photo of one person", prompt: `Turn this photo into a dark, epic movie poster: the person as the lead, large and dramatic at the top, a burning city skyline at dusk below, teal-and-amber cinematic grade, a big bold title in silver capitals near the bottom and a small credits block underneath. ${KEEP_FACE}` },
  { id: "magazine-cover", category: "poster", title: "Magazine cover", bestWith: "A full-length outfit photo", prompt: `Turn this photo into a fashion magazine cover: huge "FASHION" masthead behind the person's head, muted near-monochrome tones, the person seated confidently, small cover lines down the left and right sides, a barcode in the corner, glossy print look. Keep the outfit the same. ${KEEP_FACE}` },
  { hidden: true, id: "concert-poster", category: "poster", title: "Concert poster", bestWith: "A photo of you performing or with an instrument", prompt: `Turn this photo into a live-music event poster: dark charcoal background with large faded "MUSIC" letters, gold script "Live Music" headline, the person in the centre, the date on the left and the time on the right in bold white type, the performer's name in gold at the bottom, venue details in small text. ${KEEP_FACE}` },

  // Selfie aesthetic
  { id: "soft-glow", category: "selfie", title: "Soft glam", bestWith: "A close-up selfie", prompt: `Give this selfie a soft glam look: warm golden light, glowing dewy skin that keeps natural texture, glossy lips, soft brown tones, the background melted into warm bokeh. ${KEEP_FACE}` },
  { id: "moody-night", category: "selfie", title: "Moody night", bestWith: "A half-body photo", prompt: `Relight this photo as a moody night portrait: near-black background, warm amber light from behind making the hair glow at the edges, soft shadows on the face, rich deep tones. ${KEEP_FACE}` },
  { id: "clean-bright", category: "selfie", title: "Clean & bright", bestWith: "A natural-light selfie", prompt: `Make this a clean, bright portrait: soft daylight from a window with gentle leaf shadows on a pale wall, airy neutral tones, fresh natural skin, calm and minimal. ${KEEP_FACE}` },

  // Portraits
  { id: "top-down", category: "portrait", title: "Top-down studio", bestWith: "A full-length outfit photo", prompt: `Turn this into a playful top-down studio fashion shot: camera looking straight down from above with a wide-angle lens, the person looking up at the camera, seamless white floor, crisp soft light, bold clean colours. Keep the outfit the same. ${KEEP_FACE}` },
  { id: "dramatic-light", category: "portrait", title: "Dramatic studio light", bestWith: "A seated or standing photo", prompt: `Relight this as a dramatic studio portrait: the person seated on a stool in a dark studio, a tall glowing vertical light tube beside them, warm orange smoke and haze around them, deep shadows, cinematic contrast. ${KEEP_FACE}` },

  // Film & vintage
  { id: "90s-film", category: "film", title: "90s film camera", bestWith: "An outdoor photo", prompt: `Make this look shot on 90s film on a sunny day: warm golden sunlight, slightly faded colours, visible film grain, soft halation around highlights, flowers and greenery around the person, nostalgic and candid. ${KEEP_FACE}` },
  { id: "polaroid", category: "film", title: "Polaroid", bestWith: "A photo of you, or you with someone", prompt: `Turn this into an instant Polaroid photo: soft washed-out warm colours, gentle blur, slightly faded blacks, inside a cream Polaroid frame with a thicker bottom border, laid on a plain surface. ${KEEP_FACE}` },
  { id: "retro-collage", category: "film", title: "Retro collage", bestWith: "A full-length photo", prompt: `Make a 70s–80s retro collage: the person cut out in the centre, surrounded by vintage motel signs, old music posters, cassette tapes, a boombox, polaroids and magazine scraps, warm faded film tones and grain. ${KEEP_FACE}` },

  // Anime & cartoon
  { id: "3d-cartoon", category: "anime", title: "3D cartoon", bestWith: "A face or half-body photo", prompt: "Turn this person into a cute 3D animated-movie character: big expressive eyes, soft rounded features, messy stylised hair, smooth matte skin, cosy clothes in the same colours, plain warm beige background, soft studio light. Keep the same hairstyle, clothes and recognisable features." },

  // Fashion editorial
  { id: "motion-studio", category: "fashion", title: "Motion-blur studio", bestWith: "A full-length outfit photo", prompt: `Turn this into a black-and-white fashion editorial: the person seated still and sharp in the centre of a seamless studio, with ghostly motion-blurred copies of them moving around, soft grey tones, gallery-print look. Keep the outfit the same. ${KEEP_FACE}` },
  { id: "street-style", category: "fashion", title: "Street style", bestWith: "An outfit photo", prompt: `Make this a city street-style shot: the person walking mid-stride on a stone pavement past shop windows, soft overcast daylight, shallow depth of field, natural candid feel. Keep the outfit exactly the same. ${KEEP_FACE}` },

  // Cinematic
  { id: "storyboard", category: "cinematic", title: "Film storyboard", bestWith: "A photo of one person", prompt: `Turn this into a four-frame cinematic sequence stacked vertically: a wide shot of the person in a misty golden forest, a medium shot, an extreme close-up of the eyes in sunlight, and a close-up of the face, all with warm golden film grading and haze. ${KEEP_FACE}` },
  { id: "rain-neon", category: "cinematic", title: "Rainy neon city", bestWith: "A full-length photo", prompt: `Put this person walking down a rainy city street at night: wet reflective pavement, glowing neon shop signs, soft rain, cool blue shadows with pink and amber highlights, cinematic mood. ${KEEP_FACE}` },

  // Black & white
  { id: "mono-collage", category: "bw", title: "Monochrome collage", bestWith: "A half-body photo", prompt: `Turn this into a black-and-white editorial collage: high-contrast monochrome portrait cut out on white, with grey halftone blocks, a large faint letter and torn-paper shapes layered behind, magazine art-direction feel. ${KEEP_FACE}` },

  // Festive
  { id: "birthday", category: "festive", title: "Birthday collage", bestWith: "A happy photo of you", prompt: `Make a birthday collage: the person cut out with a thick white sticker outline in front, soft faded photos of happy memories in the background, pastel tones, and an elegant "Happy Birthday" script title at the bottom. ${KEEP_FACE}` },
  { id: "diwali", category: "festive", title: "Diwali night", bestWith: "A photo of you or a couple in traditional clothes", prompt: `Make this a Diwali night photo: holding lit sparklers, warm golden glow on the faces, colourful string lights and glowing lamp posts behind, festive night sky. Keep the clothes the same. ${KEEP_FACE}` },

  // Travel
  { id: "swiss-alps", category: "travel", title: "Swiss Alps", bestWith: "A full-length photo", prompt: `Place this person on a wooden fence in a green Swiss Alpine valley: tall cliffs with a waterfall, a small village with a church, misty mountain clouds, soft summer daylight that matches on the person. ${KEEP_FACE}` },
  { id: "paris", category: "travel", title: "Paris", bestWith: "A half-body photo", prompt: `Place this person in Paris right under the Eiffel Tower, looking up at the camera, overcast soft daylight, realistic travel photo with natural shadows. ${KEEP_FACE}` },
  { id: "beach-sunset", category: "travel", title: "Beach sunset set", bestWith: "A full-length photo", prompt: `Make a 2×2 grid of four beach photos of this person at sunset: different relaxed poses on the sand by the sea, orange and pink sky, warm golden light on the skin, holiday-photo feel. Keep the outfit the same in all four. ${KEEP_FACE}` },

  // Product
  { id: "beauty-ad", category: "product", title: "Beauty ad", bestWith: "A photo of your product", prompt: "Make a beauty campaign photo: an elegant model holding this product near her face, warm sunlight with soft window shadows on a pale wall, glowing skin, premium skincare-ad look. Keep the product, its shape, colour, label and logo exactly the same." },
  { id: "creator-desk", category: "product", title: "Creator desk", bestWith: "A photo of your product", prompt: "Place this product in a bright creator setup: on a wooden vanity desk with other skincare items, a phone on a tripod filming, morning window light, a person in the background applying it, lifestyle-vlog feel. Keep the product, its label and logo exactly the same." },

  // Art styles
  { hidden: true, id: "pencil-sketch", category: "art", title: "Pencil portrait", bestWith: "A clear face photo", prompt: "Redraw this photo as a hyper-realistic graphite pencil portrait on white paper: fine detailed hair strands, soft shading on the skin, strong contrast in the eyes, a small artist signature in the corner. Keep the person's features recognisable." },
  { hidden: true, id: "geometric-pop", category: "art", title: "Geometric pop art", bestWith: "A face photo", prompt: "Turn this face into geometric pop art: low-poly faceted shapes made of bold flat colours (red, orange, green, teal), sharp angles following the face, on a bright yellow background. Keep the person's features recognisable." },
];

/**
 * Templates shown on the site. Four are hidden because their example photos
 * show famous people or a real person's name and venue; set "hidden" back to
 * false (or delete it) once those examples are replaced.
 */
export const TEMPLATES: Template[] = ALL_TEMPLATES.filter((t) => !t.hidden);

/** Hand-picked mix for the landing-page preview (one look per style). */
export const PREVIEW_IDS = ["soft-glow", "top-down", "90s-film", "3d-cartoon", "motion-studio", "storyboard", "diwali", "swiss-alps"];

export const templateImage = (t: Template) => `/templates/${t.category}/${t.id}.jpg`;
