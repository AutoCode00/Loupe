// Names shared by the contract, the worker and the screens. Order matters: indexes go on chain.
export const KINDS = [
  { name: 'Watch', art: 'watch', ask: 'Omega Seamaster', shots: [['Dial', 'round'], ['Case back', 'round'], ['Crown side', 'slab'], ['Other side', 'slab'], ['Strap', 'strap'], ['Clasp', 'tile']] },
  { name: 'Card', art: 'card', ask: 'Holo dragon, first edition', shots: [['Front', 'card'], ['Back', 'card'], ['Top corners', 'corners'], ['Bottom corners', 'corners'], ['Edges', 'slab'], ['Surface, tilted to the light', 'card']] },
  { name: 'Camera', art: 'camera', ask: 'Olympus OM-1', shots: [['Front', 'camera'], ['Back', 'camera'], ['Top plate', 'slab'], ['Bottom plate', 'slab'], ['Lens glass', 'round'], ['Film chamber or sensor', 'tile']] },
  { name: 'Vinyl', art: 'vinyl', ask: 'Kind of Blue, 1959 pressing', shots: [['Side A', 'round'], ['Side B', 'round'], ['Label', 'round'], ['Sleeve front', 'square'], ['Sleeve back', 'square'], ['Spine and edge', 'slab']] },
  { name: 'Sneakers', art: 'sneakers', ask: 'Air trainers, size 43', shots: [['Outer sides', 'shoe'], ['Inner sides', 'shoe'], ['Toes', 'tile'], ['Heels', 'tile'], ['Soles', 'sole'], ['Insoles and label', 'sole']] },
  { name: 'Other', art: 'other', ask: 'Desk lamp', shots: [['Front', 'square'], ['Back', 'square'], ['Left side', 'square'], ['Right side', 'square'], ['Top', 'square'], ['Bottom', 'square']] },
];

export const TYPES = {
  scratch: { name: 'Scratch', say: 'A line you can see. If a fingernail catches in it, call it medium or large.' },
  dent: { name: 'Dent', say: 'The shape has moved. Look for the place where a reflection bends.' },
  wear: { name: 'Wear', say: 'Finish rubbed away by hands, sleeves and years.' },
  stain: { name: 'Stain', say: 'Colour that came later: rust, damp, ink, sun.' },
  crack: { name: 'Crack', say: 'A break that goes into the material. It can grow.' },
  missing: { name: 'Missing part', say: 'Something that should be there and isn’t.' },
  other: { name: 'Other', say: 'Worth a pin, but none of the above. Here, a loose stitch.' },
};
export const SIZES = { small: 'Small', medium: 'Medium', large: 'Large' };
export const SIZE_HELP = { small: 'easy to miss', medium: 'visible at arm’s length', large: 'the first thing you notice' };

export const GRADES = [
  { name: 'Like new', say: 'No marks you can see without a loupe.' },
  { name: 'Very good', say: 'Small marks only. You have to look for them.' },
  { name: 'Good', say: 'Clear signs of use. Everything is there and works.' },
  { name: 'Worn', say: 'Marks you see at once, or a part that needs work.' },
  { name: 'For parts', say: 'Broken or incomplete. Sold for what’s inside.' },
];

export const NOTE_MAX = 120;
/** Counts what a person would call characters, so an emoji is one. */
export const count = (s) => [...s].length;

export const foundBy = (m) =>
  m.by === 'owner' ? 'added by owner' : m.edited ? 'found by AI, corrected by owner' : 'found by AI, confirmed by owner';
export const sizeOf = (m) => (m.mm ? `${m.mm} mm` : SIZES[m.size].toLowerCase());
export const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const day = (sec) => new Date(sec * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const minute = (sec) => new Date(sec * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
