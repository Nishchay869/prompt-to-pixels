/**
 * Prompt templates. Each one is an edited example photo plus the prompt that
 * recreates that look on the user's own photo.
 *
 * TO ADD OR CHANGE A TEMPLATE: put the example image in
 *   public/templates/<category>/<id>.jpg   (portrait 4:5 works best)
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

export const TEMPLATES: Template[] = [
  // Posters
  { id: "movie-poster", category: "poster", title: "Movie poster", bestWith: "A clear photo of one person", prompt: `Turn this photo into a dramatic Hollywood movie poster: cinematic lighting, dark moody background with atmospheric haze, the person as the hero in the centre, a bold film title area at the top and credits block at the bottom. ${KEEP_FACE}` },
  { id: "magazine-cover", category: "poster", title: "Magazine cover", bestWith: "A waist-up or full photo", prompt: `Turn this photo into a glossy fashion magazine cover: clean studio background, professional retouching, large masthead at the top, small cover lines on the sides, high-end print look. ${KEEP_FACE}` },
  { id: "concert-poster", category: "poster", title: "Concert poster", bestWith: "A photo with some movement or attitude", prompt: `Turn this photo into a bold concert poster: high-contrast duotone colours, halftone texture, gig-poster typography area, energetic graphic shapes behind the person. ${KEEP_FACE}` },

  // Selfie aesthetic
  { id: "soft-glow", category: "selfie", title: "Soft glow", bestWith: "A close-up selfie", prompt: `Give this selfie a soft dreamy aesthetic: warm golden glow, gentle skin smoothing that keeps natural texture, pastel tones, light bloom and a slightly hazy background. ${KEEP_FACE}` },
  { id: "moody-night", category: "selfie", title: "Moody night", bestWith: "A selfie in low light", prompt: `Edit this selfie with a moody night aesthetic: deep blue and teal shadows, soft neon pink rim light, gentle film grain, background lights turned into soft bokeh. ${KEEP_FACE}` },
  { id: "clean-girl", category: "selfie", title: "Clean & bright", bestWith: "A natural-light selfie", prompt: `Make this selfie clean and bright: airy white-balanced light, fresh glowing skin, soft neutral tones, tidy background, minimal and natural. ${KEEP_FACE}` },

  // Portraits
  { id: "studio-headshot", category: "portrait", title: "Studio headshot", bestWith: "A front-facing photo", prompt: `Turn this into a professional studio headshot: neutral grey backdrop, soft key light with gentle fill, sharp focus on the eyes, tidy hair, business-casual look. ${KEEP_FACE}` },
  { id: "rembrandt", category: "portrait", title: "Dramatic portrait", bestWith: "A three-quarter face photo", prompt: `Relight this photo as a dramatic portrait: single soft light from the side with a classic Rembrandt triangle on the cheek, deep dark background, rich contrast. ${KEEP_FACE}` },

  // Film & vintage
  { id: "90s-film", category: "film", title: "90s film camera", bestWith: "Any casual photo", prompt: `Make this photo look shot on a 90s point-and-shoot film camera: direct flash, warm faded colours, visible film grain, slight vignette, orange date stamp in the corner. ${KEEP_FACE}` },
  { id: "polaroid", category: "film", title: "Polaroid", bestWith: "Any photo", prompt: `Turn this photo into an instant Polaroid: soft washed-out colours, slight colour shift, gentle blur at the edges, inside a white Polaroid frame with a thicker bottom border. ${KEEP_FACE}` },
  { id: "70s-retro", category: "film", title: "70s retro", bestWith: "An outdoor photo", prompt: `Give this photo a 1970s retro look: warm brown and mustard tones, soft contrast, light film grain, sun flare, slightly faded blacks. ${KEEP_FACE}` },

  // Anime & cartoon
  { id: "anime", category: "anime", title: "Anime character", bestWith: "A clear photo of one person", prompt: "Redraw this photo as a high-quality Japanese anime illustration: clean line art, cel shading, expressive eyes, soft sky background. Keep the same pose, hairstyle, clothes and recognisable features." },
  { id: "3d-cartoon", category: "anime", title: "3D cartoon", bestWith: "A face or half-body photo", prompt: "Turn this person into a cute 3D animated-movie character: soft rounded features, big expressive eyes, glossy stylised textures, warm studio lighting. Keep the same hairstyle, clothes and recognisable features." },
  { id: "comic", category: "anime", title: "Comic book", bestWith: "A photo with a strong pose", prompt: "Redraw this photo as a comic-book panel: bold ink outlines, halftone dots, flat vivid colours, dynamic action lines in the background. Keep the same pose and recognisable features." },

  // Fashion editorial
  { id: "editorial-studio", category: "fashion", title: "Studio editorial", bestWith: "A full-length outfit photo", prompt: `Turn this into a high-fashion studio editorial: seamless warm-grey backdrop, soft directional light, elegant pose kept as is, crisp fabric detail, magazine retouching. Keep the outfit exactly the same. ${KEEP_FACE}` },
  { id: "street-style", category: "fashion", title: "Street style", bestWith: "An outfit photo", prompt: `Place this person in a European city street-style shot: shallow depth of field, golden-hour light, cobblestones and café fronts softly blurred behind. Keep the outfit exactly the same. ${KEEP_FACE}` },

  // Cinematic
  { id: "film-still", category: "cinematic", title: "Film still", bestWith: "Any photo of a person", prompt: `Make this photo look like a still from a modern film: anamorphic widescreen crop, teal-and-orange colour grade, soft haze, cinematic depth of field. ${KEEP_FACE}` },
  { id: "rain-neon", category: "cinematic", title: "Rainy neon city", bestWith: "A night or indoor photo", prompt: `Put this person in a rainy neon-lit city at night: wet reflective streets, pink and cyan signs, light rain, cinematic moody lighting on the face. ${KEEP_FACE}` },

  // Black & white
  { id: "bw-classic", category: "bw", title: "Classic black & white", bestWith: "Any portrait", prompt: `Convert this photo to a rich classic black-and-white portrait: deep blacks, bright clean highlights, fine grain, timeless darkroom look. ${KEEP_FACE}` },
  { id: "bw-noir", category: "bw", title: "Film noir", bestWith: "A dramatic portrait", prompt: `Turn this into a 1940s film-noir shot: hard light through window blinds casting striped shadows, high contrast black and white, smoky atmosphere. ${KEEP_FACE}` },

  // Festive
  { id: "birthday", category: "festive", title: "Birthday", bestWith: "A happy photo", prompt: `Make this a birthday photo: pastel balloons, warm fairy lights and confetti in the background, cheerful soft lighting, room at the top for a "Happy Birthday" message. ${KEEP_FACE}` },
  { id: "diwali", category: "festive", title: "Diwali", bestWith: "A photo in traditional clothes", prompt: `Make this a Diwali photo: warm glow of diyas and fairy lights, marigold decorations, soft golden bokeh, festive rich colours. ${KEEP_FACE}` },
  { id: "christmas", category: "festive", title: "Christmas", bestWith: "Any cosy photo", prompt: `Make this a cosy Christmas photo: decorated tree and warm string lights softly blurred behind, gentle snowfall outside a window, warm red and gold tones. ${KEEP_FACE}` },

  // Travel
  { id: "paris", category: "travel", title: "Paris", bestWith: "A full or half-body photo", prompt: `Place this person in Paris with the Eiffel Tower behind them at golden hour, natural matching light and shadows, realistic travel photo. ${KEEP_FACE}` },
  { id: "beach", category: "travel", title: "Tropical beach", bestWith: "A summer photo", prompt: `Place this person on a tropical beach at sunset: turquoise water, palm trees, warm sunlight matching on the skin, realistic holiday photo. ${KEEP_FACE}` },
  { id: "mountains", category: "travel", title: "Mountains", bestWith: "An outdoor photo", prompt: `Place this person on a mountain viewpoint above the clouds at sunrise, wind in the hair, realistic light matching the scene. ${KEEP_FACE}` },

  // Product
  { id: "product-studio", category: "product", title: "Clean studio", bestWith: "A photo of one product", prompt: "Place this product on a seamless white studio background with a soft natural shadow, even professional lighting and true colours. Keep the product, its shape, label and logo exactly the same." },
  { id: "product-lifestyle", category: "product", title: "Lifestyle scene", bestWith: "A photo of one product", prompt: "Place this product in a warm lifestyle scene on a marble countertop with soft morning window light and a few tasteful props. Keep the product, its label and logo exactly the same." },

  // Art styles
  { id: "oil-painting", category: "art", title: "Oil painting", bestWith: "Any portrait", prompt: "Repaint this photo as a classical oil painting: visible brush strokes, rich warm colours, soft Renaissance lighting, canvas texture. Keep the person's features recognisable." },
  { id: "pencil-sketch", category: "art", title: "Pencil sketch", bestWith: "A clear portrait", prompt: "Redraw this photo as a detailed graphite pencil sketch on textured paper: fine hatching, soft shading, a few loose construction lines. Keep the person's features recognisable." },
  { id: "pop-art", category: "art", title: "Pop art", bestWith: "A face photo", prompt: "Turn this photo into bold pop art: flat bright colours, thick black outlines, Ben-Day dots, a single colourful background. Keep the person's features recognisable." },
];

export const templateImage = (t: Template) => `/templates/${t.category}/${t.id}.jpg`;
