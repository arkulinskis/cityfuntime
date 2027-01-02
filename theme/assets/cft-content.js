/* City Fun Time: the game's content. Everything here is data: stats, pickups, place kinds, shop items, vehicles,
   homes, businesses, crews, the sticker album, the cast and every mission. cft-game.js runs it.
   Text tokens: {name} player, {place} the step's place, {home}, {street}, {pt} girlfriend/boyfriend,
   {he} {him} {his} {He} Sam's pronouns, {kid} first child, {biz} first business, {turf} the turf's name. */
(function () {
'use strict';
const D = {};

D.STATS = [
  { id: 'fit', name: 'Fitness', e: '💪', color: '#ff6b4a', blurb: 'Run faster and keep more energy.' },
  { id: 'charm', name: 'Charm', e: '💬', color: '#ff5c8a', blurb: 'People like you more. Dates go better.' },
  { id: 'smarts', name: 'Smarts', e: '🧠', color: '#3b82f6', blurb: 'Businesses earn more. You learn faster.' },
  { id: 'style', name: 'Style', e: '🕶️', color: '#a855f7', blurb: 'Shops give you discounts. You look great.' },
  { id: 'cred', name: 'Street cred', e: '🔥', color: '#f59e0b', blurb: 'Crews respect you. Turf pays more.' },
];

// World pickups. w = spawn weight (0 = only for missions). Stat pickups add a quarter of a point.
D.PICKUPS = {
  coin: { e: '🪙', n: 'Coin', bg: '#ffd54a', w: 46, money: [1, 4] },
  cash: { e: '💵', n: 'Cash', bg: '#a7f3b5', w: 4, money: [15, 35] },
  coffee: { e: '☕', n: 'Coffee', bg: '#f3e2c7', w: 8, energy: 18 },
  book: { e: '📚', n: 'Book', bg: '#cfe3ff', w: 6, stat: 'smarts' },
  rose: { e: '🌹', n: 'Rose', bg: '#ffd1dc', w: 6, stat: 'charm' },
  dumbbell: { e: '🏋️', n: 'Dumbbell', bg: '#ffd9c7', w: 6, stat: 'fit' },
  shades: { e: '🕶️', n: 'Shades', bg: '#e9ddff', w: 5, stat: 'style' },
  spray: { e: '🎨', n: 'Spray can', bg: '#c8f5e8', w: 6, stat: 'cred', item: 'spray' },
  star: { e: '⭐', n: 'Star', bg: '#fff1a8', w: 5, xp: 20 },
  pack: { e: '🎴', n: 'Sticker pack', bg: '#ffe0f0', w: 4, sticker: 1 },
  gem: { e: '💎', n: 'Gem', bg: '#c9f1ff', w: 1, money: [80, 160], happy: 3 },
  // mission-only
  herb: { e: '🌿', n: 'Fresh basil', bg: '#d6f5c8', w: 0 },
  cart: { e: '👾', n: 'Game cartridge', bg: '#e0d4ff', w: 0 },
  vinyl: { e: '💿', n: 'Rare record', bg: '#e5e7eb', w: 0 },
  ball: { e: '🎾', n: 'Tennis ball', bg: '#ecfccb', w: 0 },
  part: { e: '⚙️', n: 'Spare part', bg: '#e2e8f0', w: 0 },
  teddy: { e: '🧸', n: 'Mr. Snuggles', bg: '#fde2c4', w: 0 },
  clue: { e: '🔍', n: 'Clue', bg: '#fef3c7', w: 0 },
  lemon: { e: '🍋', n: 'Lemon', bg: '#fef9c3', w: 0 },
  note: { e: '🎵', n: 'Lost melody', bg: '#e0f2fe', w: 0 },
  egg: { e: '🥚', n: 'Golden egg', bg: '#fef3c7', w: 0 },
  key: { e: '🔑', n: 'Lost key', bg: '#fde68a', w: 0 },
  leaf: { e: '🍁', n: 'Perfect leaf', bg: '#fed7aa', w: 0 },
  badge: { e: '📛', n: 'Name tag', bg: '#fecaca', w: 0 },
  bone: { e: '🦴', n: 'Bone', bg: '#f5f5f4', w: 0 },
  battery: { e: '🔋', n: 'Battery', bg: '#d9f99d', w: 0 },
  glitter: { e: '✨', n: 'Glitter', bg: '#fbcfe8', w: 0 },
};

// Kinds of places. Real map places get these; when an area lacks one, the game opens a made-up one in a real building.
D.KINDS = {
  cafe: { e: '☕', n: 'Café', fake: ['Café Lune', 'The Daily Grind', 'Bean There', 'Brew Haven', 'Café Mistral', 'Perk Up'], sells: ['coffee', 'latte', 'croissant', 'muffin', 'cookie'] },
  restaurant: { e: '🍽️', n: 'Restaurant', fake: ['Chez Mimi', 'Trattoria Nonna', 'The Hungry Fork', 'Bistro Bleu', 'Golden Wok'], sells: ['meal', 'pasta', 'feast'] },
  fastfood: { e: '🍔', n: 'Fast food', fake: ['Burger Barn', 'Frites Express', 'Poutine Palace', 'Taco Rocket'], sells: ['burger', 'fries', 'poutine'] },
  bakery: { e: '🥐', n: 'Bakery', fake: ['Le Petit Four', 'Rise & Shine', 'Crumbs', 'Boulangerie Soleil'], sells: ['baguette', 'donut', 'cannoli', 'cake'] },
  icecream: { e: '🍦', n: 'Ice cream', fake: ['Scoops Ahoy', 'Polar Pals', 'Gelato Gelato'], sells: ['icecream', 'sundae'] },
  lounge: { e: '🎶', n: 'Lounge', fake: ['The Velvet Groove', 'Neon Owl', 'Club Disco Ball'], sells: ['mocktail', 'karaoke'] },
  grocery: { e: '🛒', n: 'Grocery', fake: ['Fresh Mart', 'Corner Dépanneur', 'Green Basket'], sells: ['apple', 'energybar', 'groceries', 'spraycan', 'picnic'] },
  clothes: { e: '👕', n: 'Clothes', fake: ['Thread Lightly', 'Urban Closet', 'Fit Check'], sells: ['tee', 'snapback', 'sunnies', 'sneakers1', 'jacket', 'sneakers2', 'outfit_date', 'suit', 'sneakers3', 'designer'] },
  flowers: { e: '💐', n: 'Florist', fake: ['Petal Pushers', 'Bloom Room', 'Fleurs de Sam'], sells: ['bouquet', 'plant', 'orchid'] },
  books: { e: '📖', n: 'Bookshop', fake: ['Dog-Eared Books', 'Chapter & Verse', 'Page Turner'], sells: ['novel', 'textbook', 'pack', 'comic'] },
  library: { e: '🏛️', n: 'Library', fake: ['Public Library', 'Neighbourhood Library'], sells: ['study'] },
  tech: { e: '📱', n: 'Tech shop', fake: ['Gizmo Hut', 'Pixel Palace', 'Byte Me'], sells: ['phone2', 'phone3', 'headphones', 'fitband', 'console', 'laptop', 'camera'] },
  pharmacy: { e: '💊', n: 'Pharmacy', fake: ['Pharma Plux', 'Remedy Corner'], sells: ['vitamins', 'energydrink', 'bandage'] },
  school: { e: '🏫', n: 'School', fake: ['City Community College', 'Night School'], sells: ['class', 'license_moped', 'license_car', 'mba'] },
  park: { e: '🌳', n: 'Park', fake: ['Pocket Park', 'Little Green'], sells: [] },
  cinema: { e: '🎬', n: 'Cinema & theatre', fake: ['The Bijou', 'Starlight Cinema', 'The Velvet Reel', 'Moonlight Pictures', 'The Popcorn Palace'], sells: ['movie', 'show'] },
  museum: { e: '🖼️', n: 'Museum & gallery', fake: ['City Gallery', 'Museum of Odd Things'], sells: ['museum'] },
  clinic: { e: '🏥', n: 'Clinic', fake: ['Neighbourhood Clinic'], sells: ['checkup'] },
  bank: { e: '🏦', n: 'Bank', fake: ['Piggy Bank & Trust', 'First Neighbourhood Bank'], sells: [] },
  post: { e: '📮', n: 'Post office', fake: ['Post Office'], sells: [] },
  salon: { e: '💇', n: 'Salon', fake: ['Shear Genius', 'Curl Up & Dye', 'Hair Force One'], sells: ['haircut', 'makeover'] },
  bike: { e: '🚲', n: 'Bike & board shop', fake: ['Spoke Folk', 'Wheelie Good', 'Deck the Halls'], sells: ['skateboard', 'kickscooter', 'bicycle', 'helmet'] },
  garage: { e: '🚗', n: 'Garage & dealer', fake: ["Dmitri's Garage", 'Wheels Deals', 'Vroom Room'], sells: ['moped', 'car', 'suv', 'sports'] },
  community: { e: '🏘️', n: 'Community centre', fake: ['Community Centre', 'Town Hall'], sells: [] },
  gym: { e: '🏋️', n: 'Gym', fake: ['Iron Paradise', 'Flex Appeal', 'Sweat Shop'], sells: ['workout', 'protein', 'yoga'] },
  stadium: { e: '🏟️', n: 'Stadium', fake: ['City Stadium'], sells: ['game'] },
  landmark: { e: '🗽', n: 'Landmark', fake: ['The Old Clock Tower', 'Lookout Point'], sells: [] },
  music: { e: '🎸', n: 'Music shop', fake: ['Strings Attached', 'Vinyl Countdown'], sells: ['guitar', 'records'] },
  jewelry: { e: '💍', n: 'Jeweller', fake: ['Carats & Co.', 'Sparkle Lane'], sells: ['ring', 'necklace', 'watch', 'magnetwatch'] },
  toys: { e: '🧸', n: 'Toy shop', fake: ['Toy Box', 'Fun Factory'], sells: ['toy', 'kite', 'plushie'] },
  pet: { e: '🐾', n: 'Pet shop', fake: ['Paws & Claws', 'The Barkery'], sells: ['dog', 'cat', 'treats'] },
  furniture: { e: '🛋️', n: 'Furniture', fake: ['Sofa So Good', 'Nest & Co.'], sells: ['plant_home', 'sofa', 'tv', 'bed', 'art', 'crib', 'aquarium', 'piano', 'hottub'] },
  gift: { e: '🎁', n: 'Gift shop', fake: ['Knick Knacks', 'The Souvenir Spot'], sells: ['chocolates', 'pack', 'souvenir', 'spraycan'] },
  hotel: { e: '🏨', n: 'Hotel', fake: ['Grand Hotel'], sells: ['spa'] },
  laundry: { e: '🧺', n: 'Laundromat', fake: ['Suds City'], sells: ['wash'] },
  hardware: { e: '🔨', n: 'Hardware', fake: ['Nuts & Bolts'], sells: ['spraycan', 'toolkit'] },
  metro: { e: '🚇', n: 'Metro', fake: ['Metro station'], sells: [] },
};

// Shop items. type: food (eaten now), snack (bag, eat later), gift (bag, give to someone), gear (wear: slot),
// vehicle, furniture (home: needs an apartment tier), pet, service (instant effect), license, quest.
D.ITEMS = {
  coffee: { n: 'Coffee', e: '☕', p: 4, type: 'food', energy: 30 },
  latte: { n: 'Fancy latte', e: '🥛', p: 7, type: 'food', energy: 40, happy: 2 },
  croissant: { n: 'Croissant', e: '🥐', p: 5, type: 'food', energy: 25 },
  muffin: { n: 'Blueberry muffin', e: '🧁', p: 5, type: 'snack', energy: 25 },
  cookie: { n: 'Giant cookie', e: '🍪', p: 3, type: 'snack', energy: 15, happy: 1 },
  meal: { n: 'Plat du jour', e: '🍲', p: 18, type: 'food', energy: 60, happy: 3 },
  pasta: { n: 'Pasta for two', e: '🍝', p: 32, type: 'food', energy: 70, happy: 6 },
  feast: { n: "Chef's tasting menu", e: '🍽️', p: 120, type: 'food', energy: 100, happy: 15 },
  burger: { n: 'Burger', e: '🍔', p: 9, type: 'food', energy: 45 },
  fries: { n: 'Fries', e: '🍟', p: 4, type: 'snack', energy: 20 },
  poutine: { n: 'Poutine', e: '🍛', p: 11, type: 'food', energy: 55, happy: 3 },
  baguette: { n: 'Baguette', e: '🥖', p: 4, type: 'snack', energy: 20 },
  donut: { n: 'Sprinkle donut', e: '🍩', p: 3, type: 'snack', energy: 15, happy: 1 },
  cannoli: { n: 'Cannoli', e: '🥮', p: 5, type: 'gift', rel: 4 },
  cake: { n: 'Celebration cake', e: '🎂', p: 35, type: 'gift', rel: 12 },
  icecream: { n: 'Ice cream cone', e: '🍦', p: 5, type: 'food', energy: 15, happy: 4 },
  sundae: { n: 'Mega sundae', e: '🍨', p: 12, type: 'food', energy: 30, happy: 7 },
  mocktail: { n: 'Neon mocktail', e: '🍹', p: 8, type: 'food', energy: 10, happy: 4, stats: { charm: 0.1 } },
  karaoke: { n: 'Karaoke slot', e: '🎤', p: 15, type: 'service', happy: 8, stats: { charm: 0.5 } },
  apple: { n: 'Apple', e: '🍎', p: 2, type: 'snack', energy: 12 },
  energybar: { n: 'Energy bar', e: '🍫', p: 4, type: 'snack', energy: 35 },
  groceries: { n: 'Bag of groceries', e: '🛍️', p: 25, type: 'snack', energy: 80, happy: 2 },
  spraycan: { n: 'Spray can', e: '🎨', p: 6, type: 'snack', give: 'spray' },
  picnic: { n: 'Picnic basket', e: '🧺', p: 30, type: 'gift', rel: 8 },
  tee: { n: 'Graphic tee', e: '👕', p: 25, type: 'gear', slot: 'body', stats: { style: 1 }, color: 0x3aa6b9 },
  jacket: { n: 'Denim jacket', e: '🧥', p: 80, type: 'gear', slot: 'body', stats: { style: 3 }, color: 0x2b4c7e },
  outfit_date: { n: 'Date-night outfit', e: '👗', p: 160, type: 'gear', slot: 'body', stats: { style: 5, charm: 1 }, color: 0x9b2c4f },
  suit: { n: 'Sharp suit', e: '🤵', p: 450, type: 'gear', slot: 'body', stats: { style: 8, charm: 2 }, color: 0x1f2937 },
  designer: { n: 'Designer fit', e: '💃', p: 2500, type: 'gear', slot: 'body', stats: { style: 15, charm: 3 }, color: 0xef6aa5 },
  sneakers1: { n: 'Comfy sneakers', e: '👟', p: 40, type: 'gear', slot: 'feet', speed: 0.06 },
  sneakers2: { n: 'Runner pro shoes', e: '🥾', p: 650, req: { lvl: 6 }, type: 'gear', slot: 'feet', speed: 0.12, stats: { fit: 1 } },
  sneakers3: { n: 'Rocket kicks', e: '🚀', p: 6500, req: { lvl: 16 }, type: 'gear', slot: 'feet', speed: 0.2, stats: { fit: 2, style: 2 } },
  helmet: { n: 'Cool helmet', e: '⛑️', p: 45, type: 'gear', slot: 'head', stats: { cred: 1 } },
  bouquet: { n: 'Bouquet', e: '💐', p: 22, type: 'gift', rel: 8 },
  plant: { n: 'Potted fern', e: '🪴', p: 15, type: 'gift', rel: 4 },
  orchid: { n: 'Rare orchid', e: '🌺', p: 60, type: 'gift', rel: 15 },
  novel: { n: 'Page-turner novel', e: '📕', p: 14, type: 'service', stats: { smarts: 0.5 }, happy: 2 },
  textbook: { n: 'Big textbook', e: '📘', p: 45, type: 'service', stats: { smarts: 1.5 } },
  comic: { n: 'Comic book', e: '🦸', p: 6, type: 'gift', rel: 5 },
  pack: { n: 'Sticker pack', e: '🎴', p: 15, type: 'service', sticker: 1 },
  study: { n: 'Study session (1 h)', e: '✏️', p: 0, type: 'service', stats: { smarts: 0.5 }, energy: -15, hours: 1 },
  class: { n: 'Evening class', e: '🎓', p: 60, type: 'service', stats: { smarts: 2 }, energy: -20, hours: 2 },
  mba: { n: 'Business diploma', e: '📜', p: 5000, type: 'service', stats: { smarts: 10 }, energy: -40, hours: 6, once: true },
  license_moped: { n: 'Scooter licence', e: '🪪', p: 120, type: 'license', req: { m: 'c3-license' } },
  license_car: { n: "Driver's licence", e: '🪪', p: 600, type: 'license', req: { lvl: 12 } },
  phone2: { n: 'Smartphone', e: '📱', p: 60, type: 'gear', slot: 'pocket', radar: 1 },
  phone3: { n: 'Pro phone', e: '📲', p: 900, type: 'gear', slot: 'pocket', radar: 2, stats: { smarts: 1, style: 1 } },
  headphones: { n: 'Big headphones', e: '🎧', p: 90, type: 'gear', slot: 'face', stats: { style: 2 }, happy: 3 },
  console: { n: 'Game console', e: '🎮', p: 400, type: 'furniture', happy: 6, apt: 1 },
  laptop: { n: 'Laptop', e: '💻', p: 800, type: 'gear', slot: 'back', stats: { smarts: 3 } },
  camera: { n: 'Fancy camera', e: '📷', p: 350, type: 'gear', slot: 'hand', stats: { style: 1, smarts: 1 } },
  vitamins: { n: 'Vitamins', e: '💊', p: 20, type: 'service', maxEnergy: 5 },
  energydrink: { n: 'Energy drink', e: '🥤', p: 6, type: 'snack', energy: 50 },
  bandage: { n: 'Bandages', e: '🩹', p: 5, type: 'snack', energy: 10 },
  movie: { n: 'Movie ticket', e: '🍿', p: 14, type: 'service', happy: 6, hours: 2 },
  show: { n: 'Theatre show', e: '🎭', p: 60, type: 'service', happy: 10, stats: { smarts: 0.5, style: 0.5 }, hours: 3 },
  museum: { n: 'Museum visit', e: '🏺', p: 18, type: 'service', happy: 4, stats: { smarts: 1 }, hours: 1 },
  checkup: { n: 'Check-up', e: '🩺', p: 0, type: 'service', energy: 40, happy: 2 },
  haircut: { n: 'Fresh haircut', e: '✂️', p: 30, type: 'service', stats: { style: 1 }, happy: 2 },
  makeover: { n: 'Full makeover', e: '💄', p: 250, type: 'service', stats: { style: 4, charm: 1 }, happy: 5 },
  duck: { n: 'Duck taxi', e: '🦆', p: 0, type: 'vehicle', gift: true },
  skateboard: { n: 'Skateboard', e: '🛹', p: 120, type: 'vehicle' },
  kickscooter: { n: 'Kick scooter', e: '🛴', p: 220, type: 'vehicle' },
  bicycle: { n: 'Bicycle', e: '🚲', p: 450, type: 'vehicle' },
  moped: { n: 'Vespa-style scooter', e: '🛵', p: 2400, type: 'vehicle', req: { item: 'license_moped' } },
  car: { n: 'Compact car', e: '🚗', p: 14000, type: 'vehicle', req: { item: 'license_car' } },
  suv: { n: 'Family SUV', e: '🚙', p: 32000, type: 'vehicle', req: { item: 'license_car' } },
  sports: { n: 'Sports car', e: '🏎️', p: 95000, type: 'vehicle', req: { item: 'license_car' } },
  workout: { n: 'Personal training', e: '🏋️', p: 25, type: 'service', stats: { fit: 1 }, energy: -25, hours: 1 },
  yoga: { n: 'Yoga class', e: '🧘', p: 20, type: 'service', stats: { fit: 0.5 }, happy: 4, hours: 1 },
  protein: { n: 'Protein shake', e: '🥤', p: 8, type: 'food', energy: 35, stats: { fit: 0.1 } },
  game: { n: 'Game ticket', e: '🎟️', p: 45, type: 'service', happy: 10, stats: { cred: 0.5 }, hours: 3 },
  guitar: { n: 'Guitar', e: '🎸', p: 300, type: 'furniture', happy: 5, apt: 1, stats: { charm: 1 } },
  records: { n: 'Vinyl records', e: '💿', p: 30, type: 'gift', rel: 7 },
  ring: { n: 'Engagement ring', e: '💍', p: 2500, type: 'quest' },
  necklace: { n: 'Necklace', e: '📿', p: 300, type: 'gift', rel: 25 },
  watch: { n: 'Gold watch', e: '⌚', p: 1500, type: 'gear', slot: 'wrist', stats: { style: 4, smarts: 1 } },
  toy: { n: 'Toy robot', e: '🤖', p: 25, type: 'gift', rel: 10 },
  kite: { n: 'Kite', e: '🪁', p: 18, type: 'gift', rel: 8 },
  plushie: { n: 'Plush dino', e: '🦖', p: 20, type: 'gift', rel: 9 },
  dog: { n: 'Adopt a dog', e: '🐕', p: 150, type: 'pet', pet: 'dog', apt: 1 },
  cat: { n: 'Adopt a cat', e: '🐈', p: 120, type: 'pet', pet: 'cat', apt: 1 },
  treats: { n: 'Pet treats', e: '🦴', p: 6, type: 'service', happy: 3 },
  plant_home: { n: 'Big houseplant', e: '🪴', p: 30, type: 'furniture', happy: 2, apt: 1 },
  sofa: { n: 'Comfy sofa', e: '🛋️', p: 400, type: 'furniture', happy: 4, apt: 1 },
  tv: { n: 'Huge TV', e: '📺', p: 700, type: 'furniture', happy: 5, apt: 1 },
  bed: { n: 'King-size bed', e: '🛏️', p: 900, type: 'furniture', happy: 5, apt: 2, energy: 20 },
  art: { n: 'Original painting', e: '🖼️', p: 1500, type: 'furniture', happy: 6, apt: 2, stats: { style: 1 } },
  crib: { n: 'Baby crib', e: '🍼', p: 350, type: 'furniture', happy: 2, apt: 3 },
  aquarium: { n: 'Aquarium', e: '🐠', p: 2200, type: 'furniture', happy: 8, apt: 3 },
  piano: { n: 'Grand piano', e: '🎹', p: 12000, type: 'furniture', happy: 12, apt: 4, stats: { charm: 2, smarts: 1 } },
  hottub: { n: 'Hot tub', e: '♨️', p: 25000, type: 'furniture', happy: 15, apt: 5 },
  chocolates: { n: 'Box of chocolates', e: '🍫', p: 18, type: 'gift', rel: 7 },
  souvenir: { n: 'Snow globe', e: '🔮', p: 12, type: 'gift', rel: 5 },
  spa: { n: 'Spa day', e: '🧖', p: 180, type: 'service', energy: 100, happy: 12, hours: 3 },
  wash: { n: 'Laundry', e: '🧺', p: 6, type: 'service', happy: 2, stats: { style: 0.2 } },
  toolkit: { n: 'Toolkit', e: '🧰', p: 70, type: 'gear', slot: 'back', stats: { smarts: 1 } },
  // quest items (given by missions)
  bread: { n: 'Warm bread', e: '🍞', p: 0, type: 'quest' },
  flyers: { n: 'Flyers', e: '📄', p: 0, type: 'quest' },
  package: { n: 'Package', e: '📦', p: 0, type: 'quest' },
  pizza: { n: 'Pizza box', e: '🍕', p: 0, type: 'quest' },
  letter: { n: 'Letter', e: '✉️', p: 0, type: 'quest' },
  amp: { n: 'Guitar amp', e: '🔊', p: 0, type: 'quest' },
  overdue: { n: 'Overdue book', e: '📗', p: 0, type: 'quest' },
  invite: { n: 'Invitation', e: '💌', p: 0, type: 'quest' },
  medicine: { n: 'Medicine', e: '💊', p: 0, type: 'quest' },
  sauce: { n: "Nonna's sauce", e: '🫙', p: 0, type: 'quest' },
  key_city: { n: 'Key to the City', e: '🗝️', p: 0, type: 'quest' },
  spray: { n: 'Spray can', e: '🎨', p: 0, type: 'tool' },
};

// How rides move (W.setRide). walk = cruise speed, run = with Shift (m/s).
// The bicycle is 30% faster than running (D.WALK.run x 1.3; 2026-12-28, the user), and shoes count on it too (speedMul, cft-game.js) so it stays that way.
D.VEHICLES = {
  duck: { mode: 'ride', walk: 15, run: 23, jump: 12, radius: 0.95, color: 0xffd23f },   // Quackzilla's present (cft-grudge.js)
  skateboard: { mode: 'ride', walk: 9.5, run: 14.5, jump: 7.5, radius: 0.4, color: 0xff5c8a },
  kickscooter: { mode: 'ride', walk: 10.5, run: 15, jump: 0, radius: 0.4, color: 0x3aa6b9 },
  bicycle: { mode: 'ride', kind: 'bike', walk: 12.5, run: 20.2, jump: 0, radius: 0.5, color: 0x2f9e6e },
  moped: { mode: 'drive', walk: 17, run: 23.5, radius: 0.6, turn: 2.6, accel: 9, color: 0x7fd1c7 },
  car: { mode: 'drive', walk: 21, run: 30, radius: 0.8, turn: 2.0, accel: 11, color: 0xf2b134 },
  suv: { mode: 'drive', walk: 21, run: 29, radius: 0.9, turn: 1.8, accel: 10, color: 0x2b6cb0 },
  sports: { mode: 'drive', walk: 28, run: 44, radius: 0.8, turn: 2.2, accel: 17, color: 0xe8453c },
};
D.WALK = { walk: 8.4, run: 15.5 };  // 2026-11-17: "the character needs to move faster by default" (was 6.2 / 12.5)

D.APARTMENTS = [
  { tier: 0, n: "Cousin Max's couch", e: '🛋️', cost: 0, rent: 0, happy: 0, kids: 0, pick: 'start', blurb: 'Lumpy, borrowed, and smells faintly of guitar strings.' },
  { tier: 1, n: 'Basement studio', e: '🛏️', cost: 250, rent: 25, happy: 4, kids: 0, pick: { hMin: 5, hMax: 18 }, blurb: 'Small and a little damp, but all yours.' },
  { tier: 2, n: 'Sunny one-bedroom', e: '🪟', cost: 900, rent: 70, happy: 8, kids: 0, partner: true, pick: { hMin: 8, hMax: 26 }, blurb: 'Big windows. Room for two toothbrushes.' },
  { tier: 3, n: 'Two-bedroom with balcony', e: '🌿', cost: 3500, rent: 150, happy: 12, kids: 1, partner: true, pick: { hMin: 9, hMax: 34, aMin: 220 }, blurb: 'A balcony for tomatoes and a spare room for a crib.' },
  { tier: 4, n: 'Converted loft', e: '🏭', cost: 60000, rent: 0, happy: 18, kids: 2, partner: true, pick: { hMin: 10, hMax: 45, aMin: 600 }, blurb: 'Brick walls, steel beams, room for a piano. Bought, not rented.' },
  { tier: 5, n: 'Townhouse with garden', e: '🏡', cost: 160000, rent: 0, happy: 24, kids: 3, partner: true, pick: 'house', blurb: 'A front door with your name on it and a yard for the dog.' },
  { tier: 6, n: 'Penthouse', e: '🌇', cost: 550000, rent: 0, happy: 34, kids: 3, partner: true, pick: 'tallest', blurb: 'The top floor of the tallest building around. The whole city at your feet.' },
];

// income: $ per game hour at level 1. Upgrades multiply it; a manager collects the till for you.
D.BUSINESSES = [
  { id: 'lemonade', n: 'Lemonade stand', e: '🍋', cost: 60, income: 6, up: ['Bigger pitcher', 'Pink lemonade', 'Umbrella & chairs', 'Lemon franchise'], deliver: 'lemonade' },
  { id: 'dogwalk', n: 'Dog walking service', e: '🐕', cost: 300, income: 18, up: ['More leashes', 'Treat pouch', 'Doggy daycare', 'Pack of ten'], deliver: 'dog' },
  { id: 'bikeshop', n: 'Bike repair shop', e: '🔧', cost: 1500, income: 45, up: ['Tool wall', 'Mobile repairs', 'Rental fleet', 'Pro mechanics'], deliver: 'package' },
  { id: 'laundromat', n: 'Laundromat', e: '🧺', cost: 4000, income: 80, up: ['Extra dryers', 'Folding service', 'Comfy lounge', 'Pickup & delivery'], deliver: 'package' },
  { id: 'coffee', n: 'Coffee bar', e: '☕', cost: 8000, income: 140, up: ['Espresso machine', 'Latte art', 'Pastry case', 'Roast your own'], deliver: 'coffee' },
  { id: 'foodtruck', n: 'Taco truck', e: '🌮', cost: 15000, income: 220, up: ['Secret salsa', 'Second truck', 'Festival permit', 'Taco Tuesday fame'], deliver: 'pizza' },
  { id: 'cleaning', n: 'Sparkle cleaning crew', e: '🧽', cost: 25000, income: 300, up: ['Eco soap', 'Window team', 'Office contracts', 'Spotless reputation'], deliver: 'package' },
  { id: 'pizzeria', n: 'Pizzeria', e: '🍕', cost: 45000, income: 500, up: ['Wood-fired oven', "Nonna's recipe", 'Delivery bikes', 'Famous slice'], deliver: 'pizza' },
  { id: 'salon', n: 'Hair salon', e: '💇', cost: 60000, income: 620, up: ['Star stylist', 'Colour bar', 'Nail studio', 'Celebrity clients'], deliver: 'package' },
  { id: 'phonefix', n: 'Phone repair', e: '📱', cost: 80000, income: 760, up: ['Screen machine', 'Same-day repair', 'Refurb shop', 'Gadget empire'], deliver: 'package' },
  { id: 'sushi', n: 'Sushi bar', e: '🍣', cost: 120000, income: 1100, up: ['Master chef', 'Conveyor belt', 'Omakase nights', 'Michelin whispers'], deliver: 'pizza' },
  { id: 'gym', n: 'Boutique gym', e: '🏋️', cost: 200000, income: 1600, up: ['New weights', 'Spin studio', 'Smoothie bar', 'Celebrity trainer'], deliver: 'package' },
  { id: 'karaoke', n: 'Karaoke lounge', e: '🎤', cost: 320000, income: 2300, up: ['Private rooms', 'Light show', 'Live band night', 'Famous on the internet'], deliver: 'package' },
  { id: 'bistro', n: 'Fine-dining bistro', e: '🍽️', cost: 650000, income: 4200, up: ['Sommelier of juice', 'Tasting menu', 'Rooftop terrace', 'Three stars'], deliver: 'pizza' },
  { id: 'hotel', n: 'Boutique hotel', e: '🏨', cost: 1500000, income: 9000, up: ['Lobby makeover', 'Rooftop pool', 'Spa floor', 'Five stars'], deliver: 'package' },
];

// Rival crews. Each turf belongs to one until you win it. challenge: race | dance | quiz | chase | cred
D.CREWS = [
  { id: 'pigeons', n: 'The Pigeon Mafia', e: '🐦', color: '#8b8f9c', boss: 'Don Coo-leone', ch: 'chase', taunt: 'This block belongs to the birds, capisce? Catch me if you can!', slip: 'You got the hat! Only the hat!', lose: 'Coo... fine. The crumbs are yours.', look: { shirt: 0x5c6f8a, pants: 0x1f2937, hat: 0x1f2937, glasses: true } },
  { id: 'latte', n: 'The Latte Lords', e: '☕', color: '#a0715a', boss: 'Barista Bianca', ch: 'quiz', taunt: 'Nobody takes our block without knowing their stuff. Quiz time.', lose: 'Well brewed. Respect.', look: { shirt: 0xa0715a, pants: 0x3a2618, apron: 0xf4f1ea, long: true } },
  { id: 'skaterats', n: 'Skate Rats', e: '🛹', color: '#ef6aa5', boss: 'Kickflip Kenny', ch: 'race', taunt: 'Race me to the checkpoints, slowpoke!', lose: 'Gnarly. You earned the block.', look: { shirt: 0xef6aa5, pants: 0x24324a, hat: 0xf2b134 } },
  { id: 'grannies', n: 'The Bingo Grannies', e: '🧶', color: '#c084fc', boss: 'Granny Smith', ch: 'quiz', taunt: 'Sit down, dearie. Answer my questions and the block is yours.', lose: 'Oh, you clever thing. Come for cookies on Sunday.', look: { shirt: 0xc084fc, pants: 0x8a8a8a, hair: 0xd9d4cc, glasses: true, dress: true } },
  { id: 'buskers', n: 'The Busker Union', e: '🎻', color: '#f59e0b', boss: "Fiddlin' Phil", ch: 'dance', taunt: 'Dance-off! Keep up with my fiddle!', lose: 'You got rhythm, friend.', look: { shirt: 0xf59e0b, pants: 0x5b4636, beard: true, hat: 0x5b4636 } },
  { id: 'squirrels', n: 'The Squirrel Syndicate', e: '🐿️', color: '#b45309', boss: 'Nutsy', ch: 'chase', taunt: 'You want my nuts? Catch me first!', slip: 'Zigzag, zigzag, zigzag!', lose: 'Okay okay, you win! Here, have an acorn.', look: { shirt: 0xb45309, pants: 0x5b4636, hat: 0xb45309 } },
  { id: 'spandex', n: 'The Spandex Squad', e: '🚴', color: '#22c55e', boss: 'Lance Pedalton', ch: 'race', taunt: 'Clip in. Hit every checkpoint. Try not to cry.', lose: 'Impressive cadence. The block is yours.', look: { shirt: 0x22c55e, pants: 0x111111, hat: 0xffffff } },
  { id: 'donuts', n: 'The Donut Patrol', e: '🍩', color: '#ec4899', boss: 'Officer Sprinkles', ch: 'cred', taunt: 'Only someone with real street cred runs this block.', lose: 'Fair and square. Have a sprinkle.', look: { shirt: 0x24324a, pants: 0x24324a, hat: 0x24324a } },
  { id: 'murals', n: 'The Mural Mob', e: '🎨', color: '#14b8a6', boss: 'Spray Rae', ch: 'dance', taunt: 'Art is rhythm. Show me yours.', lose: 'Okay, artist. Paint the town.', look: { shirt: 0x14b8a6, pants: 0x1f2937, long: true, bag: 0xf2b134 } },
  { id: 'dogpark', n: 'The Dog Park Posse', e: '🐕', color: '#84cc16', boss: 'Barkley', ch: 'chase', taunt: "Bet you can't catch me. My dogs can't either!", slip: 'Ha! Fetch!', lose: 'Good human. Very good human.', look: { shirt: 0x84cc16, pants: 0x5b4636 } },
  { id: 'influencers', n: 'The Influencer Clique', e: '📸', color: '#f472b6', boss: 'Kayleigh Klicks', ch: 'cred', taunt: 'Like, do you even have followers? Street cred, babe.', lose: 'OMG. Fine. Tagging you as the new queen of the block.', look: { shirt: 0xf472b6, pants: 0xf4f1ea, long: true, glasses: true } },
  { id: 'oldmoney', n: 'The Old Money Club', e: '🎩', color: '#64748b', boss: 'Sir Reginald Pennywise', ch: 'quiz', taunt: 'A gentleman settles matters with wit. Answer, if you can.', lose: 'Jolly good show. The block is yours, old sport.', look: { shirt: 0x1f2937, pants: 0x1f2937, hat: 0x111111, glasses: true, beard: true } },
];

// The sticker album: 12 sets x 6. Completing a set gives a bonus forever.
D.STICKER_SETS = [
  { id: 'critters', n: 'City Critters', bonus: { stats: { charm: 2 } }, bonusText: '+2 Charm', items: [['pigeon', '🐦', 'Pigeon'], ['squirrel', '🐿️', 'Squirrel'], ['raccoon', '🦝', 'Raccoon'], ['rat', '🐀', 'Subway rat'], ['alleycat', '🐈', 'Alley cat'], ['poodle', '🐩', 'Fancy poodle']] },
  { id: 'eats', n: 'Street Eats', bonus: { food: 0.25 }, bonusText: 'Food gives 25% more energy', items: [['hotdog', '🌭', 'Hot dog'], ['bagel', '🥯', 'Bagel'], ['slice', '🍕', 'Pizza slice'], ['taco', '🌮', 'Taco'], ['fries', '🍟', 'Frites'], ['pretzel', '🥨', 'Pretzel']] },
  { id: 'sweet', n: 'Sweet Tooth', bonus: { happy: 5 }, bonusText: '+5 happiness, always', items: [['donut', '🍩', 'Donut'], ['cupcake', '🧁', 'Cupcake'], ['cone', '🍦', 'Soft serve'], ['cookie', '🍪', 'Cookie'], ['croissant', '🥐', 'Croissant'], ['choco', '🍫', 'Chocolate']] },
  { id: 'transit', n: 'Getting Around', bonus: { speed: 0.05 }, bonusText: 'Everything rides 5% faster', items: [['bus', '🚌', 'Bus'], ['metro', '🚇', 'Metro'], ['taxi', '🚕', 'Taxi'], ['bike', '🚲', 'Bike'], ['scooter', '🛴', 'Scooter'], ['tram', '🚋', 'Tram']] },
  { id: 'night', n: 'Night Life', bonus: { stats: { style: 2 } }, bonusText: '+2 Style', items: [['sax', '🎷', 'Saxophone'], ['mic', '🎤', 'Microphone'], ['disco', '🪩', 'Disco ball'], ['guitar', '🎸', 'Guitar'], ['headphones', '🎧', 'Headphones'], ['mocktail', '🍹', 'Mocktail']] },
  { id: 'park', n: 'Park Life', bonus: { energy: 10 }, bonusText: '+10 max energy', items: [['tree', '🌳', 'Old oak'], ['tulip', '🌷', 'Tulip'], ['duck', '🦆', 'Duck'], ['kite', '🪁', 'Kite'], ['fountain', '⛲', 'Fountain'], ['picnic', '🧺', 'Picnic']] },
  { id: 'seasons', n: 'Four Seasons', bonus: { xp: 0.1 }, bonusText: '+10% XP', items: [['snow', '❄️', 'Snowflake'], ['maple', '🍁', 'Maple leaf'], ['blossom', '🌸', 'Blossom'], ['sunny', '☀️', 'Sunshine'], ['rain', '🌧️', 'Rain cloud'], ['rainbow', '🌈', 'Rainbow']] },
  { id: 'sports', n: 'Sports Fan', bonus: { stats: { fit: 2 } }, bonusText: '+2 Fitness', items: [['soccer', '⚽', 'Soccer'], ['hoops', '🏀', 'Basketball'], ['skate', '⛸️', 'Skating'], ['hockey', '🏒', 'Hockey'], ['tennis', '🎾', 'Tennis'], ['board', '🛹', 'Skateboard']] },
  { id: 'arts', n: 'Artsy', bonus: { stats: { smarts: 2 } }, bonusText: '+2 Smarts', items: [['palette', '🎨', 'Palette'], ['masks', '🎭', 'Theatre'], ['frame', '🖼️', 'Masterpiece'], ['camera', '📷', 'Camera'], ['clapper', '🎬', 'Film'], ['statue', '🗿', 'Statue']] },
  { id: 'lucky', n: 'Lucky Charms', bonus: { luck: 0.15 }, bonusText: 'More rare pickups', items: [['clover', '🍀', 'Four-leaf clover'], ['dice', '🎲', 'Lucky dice'], ['ball', '🔮', 'Crystal ball'], ['eye', '🧿', 'Evil eye'], ['shooting', '🌠', 'Shooting star'], ['unicorn', '🦄', 'Unicorn']] },
  { id: 'gadgets', n: 'Gadget Geek', bonus: { income: 0.1 }, bonusText: 'Businesses earn 10% more', items: [['phone', '📱', 'Phone'], ['laptop', '💻', 'Laptop'], ['gamepad', '🎮', 'Gamepad'], ['joystick', '🕹️', 'Joystick'], ['radio', '📻', 'Radio'], ['battery', '🔋', 'Battery']] },
  { id: 'heights', n: 'High Points', bonus: { stats: { fit: 1, cred: 1 } }, bonusText: '+1 Fitness, +1 Street cred', items: [['hilltop', '⛰️', 'Hilltop'], ['telescope', '🔭', 'Telescope'], ['sunrise', '🌄', 'Sunrise view'], ['cablecar', '🚡', 'Cable car'], ['paraglider', '🪂', 'Paraglider'], ['eagle', '🦅', 'Eagle']] },
  { id: 'legends', n: 'City Legends', rare: true, bonus: { stats: { cred: 3, charm: 1 } }, bonusText: '+3 Street cred, +1 Charm', items: [['crown', '👑', 'Crown'], ['trophy', '🏆', 'Trophy'], ['diamond', '💎', 'Diamond'], ['rocket', '🚀', 'Rocket'], ['hero', '🦸', 'Hero'], ['liberty', '🗽', 'Landmark']] },
];

// People. look: see CFTWorld.person. at: where they hang out. likes: gift item ids they love.
D.CAST = {
  max: { n: 'Cousin Max', e: '🧔🏿', role: 'Your cousin, a laid-back musician', look: { skin: 0xe9b98f, hair: 0x6b4423, shirt: 0x6d8b3a, pants: 0x5b4636, beard: true, hat: 0xf2b134 }, likes: ['records', 'guitar', 'burger'] },
  rosa: { n: 'Nonna Rosa', e: '👵', role: 'The heart of the neighbourhood', look: { skin: 0xf1c9a5, hair: 0xd9d4cc, shirt: 0x9b2c4f, pants: 0x5b4636, dress: true, glasses: true, apron: 0xf4f1ea, h: 0.9 }, likes: ['cannoli', 'bouquet', 'orchid'] },
  kim: { n: 'Coach Kim', e: '🏃‍♀️', role: 'Personal trainer who never stops', look: { skin: 0xd39d6c, hair: 0x1d1d1d, shirt: 0xff6b4a, pants: 0x1f2937, long: true, hat: 0xff6b4a }, likes: ['protein', 'apple'] },
  okafor: { n: 'Professor Okafor', e: '👨‍🏫', role: 'Librarian, professor, walking encyclopedia', look: { skin: 0x6b4126, hair: 0x8a8a8a, shirt: 0x7b52c7, pants: 0x24324a, glasses: true, beard: true }, likes: ['novel', 'textbook', 'chocolates'] },
  priya: { n: 'Priya Shah', e: '👩‍💼', role: 'Banker and business mentor', look: { skin: 0xb57b4a, hair: 0x1d1d1d, shirt: 0x1f2937, pants: 0x1f2937, long: true, glasses: true, bag: 0x9b2c4f }, likes: ['orchid', 'watch', 'chocolates'] },
  dmitri: { n: 'Dmitri "Wrench"', e: '🧑‍🔧', role: 'Mechanic who can fix anything', look: { skin: 0xf1c9a5, hair: 0xb98545, shirt: 0x2b6cb0, pants: 0x2b6cb0, beard: true }, likes: ['toolkit', 'burger', 'energydrink'] },
  luna: { n: 'Luna Ortiz', e: '🧑‍🎨', role: 'Street artist with big plans', look: { skin: 0xd39d6c, hair: 0xef6aa5, shirt: 0x14b8a6, pants: 0x1f2937, long: true, bag: 0xf2b134 }, likes: ['spraycan', 'art', 'records'] },
  kai: { n: 'Kai', e: '🛹', role: 'Skater, never without a board', look: { skin: 0xe9b98f, hair: 0xe1c06a, shirt: 0xf2b134, pants: 0x24324a, hat: 0xe8453c }, likes: ['comic', 'energydrink', 'fries'] },
  jay: { n: 'Jay', e: '🎮', role: 'Gamer, coder, snack enthusiast', look: { skin: 0x8d5a33, hair: 0x1d1d1d, shirt: 0x7b52c7, pants: 0x1f2937, glasses: true, bag: 0x3aa6b9 }, likes: ['comic', 'console', 'fries'] },
  noor: { n: 'Noor', e: '📸', role: 'Photographer chasing the perfect light', look: { skin: 0xd39d6c, hair: 0x2b1a10, shirt: 0xf4f1ea, pants: 0x6b7280, long: true, bag: 0x1f2937 }, likes: ['camera', 'souvenir', 'latte'] },
  benny: { n: 'Benny', e: '🍜', role: 'Food blogger with a bottomless stomach', look: { skin: 0xf6d7c0, hair: 0x3a2618, shirt: 0xff8a3d, pants: 0x5b4636, h: 1.05 }, likes: ['cake', 'cannoli', 'sundae'] },
  tiny: { n: 'Tiny', e: '🚪', role: 'The man at the door of every dance club. Not tiny', big: 1.22, look: { skin: 0x6b4126, hair: 0x1d1d1d, shirt: 0x24324a, pants: 0x1f2937, beard: true }, likes: ['cake', 'records'] },
  zoe: { n: 'Zoe', e: '🎧', role: 'DJ who hears music everywhere', look: { skin: 0x6b4126, hair: 0x7b52c7, shirt: 0x1f2937, pants: 0xef6aa5, long: true, glasses: true }, likes: ['records', 'headphones', 'mocktail'] },
  ollie: { n: 'Ollie', e: '🐶', role: 'Animal shelter volunteer', look: { skin: 0xf1c9a5, hair: 0xb24a2a, shirt: 0x84cc16, pants: 0x5b4636 }, likes: ['treats', 'plushie', 'cookie'] },
  sam: { n: 'Sam', e: '🌷', role: 'Works at the flower shop', look: { skin: 0xe9b98f, hair: 0x6b4423, shirt: 0xef6aa5, pants: 0x24324a, long: true }, lookB: { skin: 0xe9b98f, hair: 0x6b4423, shirt: 0x3aa6b9, pants: 0x24324a }, likes: ['bouquet', 'orchid', 'necklace', 'chocolates'] },
  tomas: { n: 'Chef Tomás', e: '🧑‍🍳', role: 'Chef with a famous temper and a bigger heart', look: { skin: 0xd39d6c, hair: 0x1d1d1d, shirt: 0xf4f1ea, pants: 0x1f2937, hat: 0xffffff, beard: true }, likes: ['groceries', 'cake'] },
  bouchard: { n: 'Officer Bouchard', e: '👮', role: 'Neighbourhood cop, mostly helps lost tourists', look: { skin: 0xf1c9a5, hair: 0x6b4423, shirt: 0x24324a, pants: 0x24324a, hat: 0x24324a }, likes: ['donut', 'coffee'] },
  chad: { n: 'Chad Moneybags', e: '🤑', role: 'Developer who wants to bulldoze the park', look: { skin: 0xf6d7c0, hair: 0xe1c06a, shirt: 0x1f2937, pants: 0x1f2937, glasses: true, bag: 0x5b4636 }, likes: [] },
  tourist: { n: 'Lost Tourist', e: '🧳', role: 'Visiting from far away', look: { skin: 0xf6d7c0, hair: 0xb24a2a, shirt: 0xf2b134, pants: 0xc2b59b, hat: 0xf4f1ea, bag: 0x2b6cb0 }, likes: [] },
  grandpa: { n: 'Grandpa Walt', e: '👴', role: 'Retired mailman, slow walker, great stories', look: { skin: 0xf1c9a5, hair: 0xd9d4cc, shirt: 0x6b7280, pants: 0x5b4636, hat: 0x5b4636, glasses: true, h: 0.92 }, likes: ['letter'] },
  busker: { n: 'Mo the Busker', e: '🎺', role: 'Plays trumpet on the corner', look: { skin: 0x8d5a33, hair: 0x1d1d1d, shirt: 0xe8453c, pants: 0x1f2937, hat: 0x1f2937 }, likes: [] },
  thief: { n: 'Sneaky Pete', e: '🦹', role: 'Petty thief', look: { skin: 0xe9b98f, hair: 0x1d1d1d, shirt: 0x111111, pants: 0x111111, hat: 0x111111 }, likes: [] },
  lostkid: { n: 'Lost kid', e: '🧒', role: 'Separated from their parents', look: { skin: 0xd39d6c, hair: 0x2b1a10, shirt: 0xf2b134, pants: 0x2b6cb0, h: 0.6 }, likes: [] },
  mayor: { n: 'Mayor Tremblay', e: '🎗️', role: 'The mayor', look: { skin: 0xf1c9a5, hair: 0x8a8a8a, shirt: 0x1f2937, pants: 0x1f2937, glasses: true }, likes: [] },
  meatball: { n: 'Meatball the cat', e: '🐈', role: "Nonna Rosa's runaway cat", animal: 'cat', color: 0xff9a3d, likes: [] },
  rex: { n: 'Rex', e: '🐕', role: 'A very good dog', animal: 'dog', color: 0xc8894a, likes: [] },
  biscuit: { n: 'Biscuit', e: '🐶', role: 'A shelter pup', animal: 'dog', color: 0xf0e6d6, likes: [] },
};
// cast-models:start (generated by tools/cast_models/build.py: do not edit by hand)
// Actor Troop's characters as real 3D people (2026-11-24): the player can be one of them (Your look); each
// plays a mission giver (giver) unless you are that character. Files: <media base>models/cft/<file>.
// Faces: cast-faces.jpg, one 160 px portrait per entry in this order.
D.CAST_MODELS = {
  ava: { n: "Ava", d: "Woman, 30s, sharp and confident, dark bob, red top and dark skirt", file: "ava-ac4395a3.glb", h: 1.68, giver: "priya" },
  diego: { n: "Diego", d: "Muscular man, 30s, short dark hair, stubble, dark jacket and olive trousers, fighter", file: "diego-8a05ef3a.glb", h: 1.8, giver: "dmitri" },
  grace: { n: "Grace", d: "Older woman, 70, grey ponytail, purple top and skirt, wise", file: "grace-55b38680.glb", h: 1.58, giver: "rosa" },
  kenji: { n: "Kenji", d: "Young man, 20, short black hair, yellow shirt and khaki trousers, energetic", file: "kenji-b9b90902.glb", h: 1.72, giver: "kai" },
  lena: { n: "Lena", d: "Woman, 20s, blonde ponytail, green top and skirt, cheerful", file: "lena-b8ad0817.glb", h: 1.65, giver: "sam" },
  marcus: { n: "Marcus", d: "Man, 30s, tall, short black hair, full beard, navy shirt", file: "marcus-ba5afd24.glb", h: 1.88, giver: "max" },
  nora: { n: "Nora", d: "Woman, 30s, big afro, orange outfit, warm and funny", file: "nora-90c761e8.glb", h: 1.7, giver: "zoe" },
  otis: { n: "Otis", d: "Older man, 60s, bald with grey mustache, brown suit and fedora, gruff", file: "otis-6dfb9391.glb", h: 1.76, giver: "bouchard" },
  raj: { n: "Raj", d: "Man, 40s, glasses and mustache, white shirt, precise", file: "raj-0041d887.glb", h: 1.74, giver: "okafor" },
  zoe: { n: "Zoe", d: "Teen girl, 15, curly afro, pink top, white sneakers, sarcastic", file: "zoe-df37f0a8.glb", h: 1.6, giver: "luna" },
  vitalijs: { n: "Vitalijs", d: "Man, 30s, short dark hair, light stubble, all-black shirt and jeans, watch", file: "vitalijs-51fd0296.glb", h: 1.82, giver: "jay" },
};
// cast-models:end
// crowd-models:start (generated by tools/cast_models/build.py --crowd: do not edit by hand)
// Townspeople (2026-11-27): realistic passers-by, one skinned mesh + one atlas each (mpfb/build_crowd.py,
// looks in mpfb/crowd_looks.py). cft-world W.crowdFor picks one per passer-by. Files: <media base>models/cft/<file>.
D.CROWD_MODELS = {
  w1: { file: "crowd-w1-95117c47.glb", g: 0, age: 24, kid: false, tone: 0.82, h: 1.66, hc: 0xc9a46a, tc: 0x2f8f8a, lh: true, fb: false, gl: false, crowd: 1 },
  w2: { file: "crowd-w2-c0caa13f.glb", g: 0, age: 22, kid: false, tone: 0.44, h: 1.68, hc: 0x1b1310, tc: 0xe2558c, lh: true, fb: false, gl: false, crowd: 1 },
  w3: { file: "crowd-w3-befe0cf3.glb", g: 0, age: 45, kid: false, tone: 0.72, h: 1.6, hc: 0x141010, tc: 0x24345e, lh: false, fb: false, gl: false, crowd: 1 },
  w4: { file: "crowd-w4-85e16ad0.glb", g: 0, age: 27, kid: false, tone: 0.72, h: 1.62, hc: 0x120e0d, tc: 0xf1efe9, lh: true, fb: false, gl: false, crowd: 1 },
  w5: { file: "crowd-w5-5dc5ed2c.glb", g: 0, age: 41, kid: false, tone: 0.82, h: 1.67, hc: 0x5a3a26, tc: 0x7a1f33, lh: false, fb: false, gl: false, crowd: 1 },
  w6: { file: "crowd-w6-b10633cb.glb", g: 0, age: 72, kid: false, tone: 0.82, h: 1.6, hc: 0xc8c4be, tc: 0xc9b48f, lh: false, fb: false, gl: true, crowd: 1 },
  w7: { file: "crowd-w7-40b9d6f1.glb", g: 0, age: 38, kid: false, tone: 0.44, h: 1.72, hc: 0x1a1210, tc: 0xe8b52c, lh: true, fb: false, gl: false, crowd: 1 },
  w8: { file: "crowd-w8-91de1b2b.glb", g: 0, age: 26, kid: false, tone: 0.82, h: 1.7, hc: 0x7a3a1e, tc: 0x8d939c, lh: true, fb: false, gl: false, crowd: 1 },
  w9: { file: "crowd-w9-2c925bcc.glb", g: 0, age: 70, kid: false, tone: 0.44, h: 1.63, hc: 0xb4b0aa, tc: 0x2d6a4f, lh: false, fb: false, gl: false, crowd: 1 },
  w10: { file: "crowd-w10-fad27edd.glb", g: 0, age: 21, kid: false, tone: 0.62, h: 1.65, hc: 0x2a1a12, tc: 0xe9772e, lh: true, fb: false, gl: false, crowd: 1 },
  w11: { file: "crowd-w11-6da76425.glb", g: 0, age: 39, kid: false, tone: 0.72, h: 1.58, hc: 0x18120f, tc: 0x9b8cc8, lh: true, fb: false, gl: false, crowd: 1 },
  w12: { file: "crowd-w12-212e9ad5.glb", g: 0, age: 74, kid: false, tone: 0.72, h: 1.54, hc: 0x9c9892, tc: 0x6b7040, lh: false, fb: false, gl: true, crowd: 1 },
  m1: { file: "crowd-m1-fac11685.glb", g: 1, age: 25, kid: false, tone: 0.82, h: 1.8, hc: 0x5b3d28, tc: 0x3c6e9e, lh: false, fb: false, gl: false, crowd: 1 },
  m2: { file: "crowd-m2-a232975b.glb", g: 1, age: 23, kid: false, tone: 0.44, h: 1.83, hc: 0x0e0c0b, tc: 0xc0392b, lh: false, fb: false, gl: false, crowd: 1 },
  m3: { file: "crowd-m3-19c1a36f.glb", g: 1, age: 46, kid: false, tone: 0.82, h: 1.78, hc: 0x6b5a48, tc: 0xf07b16, lh: false, fb: true, gl: false, crowd: 1 },
  m4: { file: "crowd-m4-8cb5d8f7.glb", g: 1, age: 48, kid: false, tone: 0.72, h: 1.72, hc: 0x15110f, tc: 0x33363c, lh: false, fb: false, gl: true, crowd: 1 },
  m5: { file: "crowd-m5-0bcfc7b3.glb", g: 1, age: 71, kid: false, tone: 0.82, h: 1.74, hc: 0x8e8880, tc: 0x7d8c96, lh: false, fb: true, gl: false, crowd: 1 },
  m6: { file: "crowd-m6-a284afcd.glb", g: 1, age: 21, kid: false, tone: 0.72, h: 1.74, hc: 0x100d0c, tc: 0x1f1f22, lh: false, fb: false, gl: false, crowd: 1 },
  m7: { file: "crowd-m7-54ac6117.glb", g: 1, age: 40, kid: false, tone: 0.44, h: 1.86, hc: 0x0e0c0b, tc: 0x3d6b45, lh: false, fb: true, gl: false, crowd: 1 },
  m8: { file: "crowd-m8-921ab9e2.glb", g: 1, age: 29, kid: false, tone: 0.82, h: 1.81, hc: 0x3a2a1e, tc: 0x8a8f96, lh: true, fb: true, gl: false, crowd: 1 },
  m9: { file: "crowd-m9-8899cf08.glb", g: 1, age: 68, kid: false, tone: 0.44, h: 1.76, hc: 0x8f8b86, tc: 0x5a4330, lh: false, fb: false, gl: true, crowd: 1 },
  m10: { file: "crowd-m10-18f42c89.glb", g: 1, age: 43, kid: false, tone: 0.82, h: 1.84, hc: 0xb89462, tc: 0x8fb5d8, lh: false, fb: true, gl: false, crowd: 1 },
  m11: { file: "crowd-m11-52973cfb.glb", g: 1, age: 20, kid: false, tone: 0.62, h: 1.79, hc: 0x1a1210, tc: 0xededed, lh: true, fb: false, gl: false, crowd: 1 },
  m12: { file: "crowd-m12-fc589ee9.glb", g: 1, age: 69, kid: false, tone: 0.72, h: 1.68, hc: 0xa6a29c, tc: 0x28365a, lh: false, fb: false, gl: false, crowd: 1 },
  m13: { file: "crowd-m13-f34a0c5a.glb", g: 1, age: 35, kid: false, tone: 0.74, h: 1.76, hc: 0x16110e, tc: 0xf2c230, lh: false, fb: true, gl: false, crowd: 1 },
  w13: { file: "crowd-w13-2726b7f3.glb", g: 0, age: 33, kid: false, tone: 0.74, h: 1.64, hc: 0x24180f, tc: 0x3f9c6d, lh: true, fb: false, gl: false, crowd: 1 },
  w14: { file: "crowd-w14-daf0192b.glb", g: 0, age: 31, kid: false, tone: 0.44, h: 1.7, hc: 0x2a1710, tc: 0x808080, lh: true, fb: false, gl: false, crowd: 1 },
  w15: { file: "crowd-w15-317d79ec.glb", g: 0, age: 29, kid: false, tone: 0.82, h: 1.67, hc: 0xa8482a, tc: 0x808080, lh: false, fb: false, gl: false, crowd: 1 },
  w16: { file: "crowd-w16-d1a84cfe.glb", g: 0, age: 76, kid: false, tone: 0.82, h: 1.57, hc: 0xded9d2, tc: 0x808080, lh: false, fb: false, gl: false, crowd: 1 },
  w17: { file: "crowd-w17-b5182951.glb", g: 0, age: 44, kid: false, tone: 0.72, h: 1.63, hc: 0x1a1412, tc: 0xb03a48, lh: false, fb: false, gl: false, crowd: 1 },
  w18: { file: "crowd-w18-e00517cc.glb", g: 0, age: 25, kid: false, tone: 0.74, h: 1.66, hc: 0x3a2016, tc: 0x808080, lh: true, fb: false, gl: false, crowd: 1 },
  w19: { file: "crowd-w19-6b5b0676.glb", g: 0, age: 52, kid: false, tone: 0.62, h: 1.68, hc: 0x5a4a44, tc: 0x808080, lh: true, fb: false, gl: true, crowd: 1 },
  m14: { file: "crowd-m14-a91ad8d7.glb", g: 1, age: 32, kid: false, tone: 0.82, h: 1.82, hc: 0x8a4a22, tc: 0x808080, lh: false, fb: true, gl: false, crowd: 1 },
  m15: { file: "crowd-m15-e8e5b831.glb", g: 1, age: 38, kid: false, tone: 0.44, h: 1.85, hc: 0x100d0c, tc: 0x2f5d8a, lh: false, fb: false, gl: false, crowd: 1 },
  m16: { file: "crowd-m16-2ec5b229.glb", g: 1, age: 27, kid: false, tone: 0.72, h: 1.75, hc: 0x17110e, tc: 0x808080, lh: false, fb: false, gl: false, crowd: 1 },
  m17: { file: "crowd-m17-6d4f66b2.glb", g: 1, age: 54, kid: false, tone: 0.74, h: 1.74, hc: 0x77706a, tc: 0x808080, lh: false, fb: true, gl: true, crowd: 1 },
  m18: { file: "crowd-m18-af183a1b.glb", g: 1, age: 74, kid: false, tone: 0.44, h: 1.73, hc: 0xc9c5bf, tc: 0x808080, lh: false, fb: true, gl: false, crowd: 1 },
  m19: { file: "crowd-m19-89f72909.glb", g: 1, age: 24, kid: false, tone: 0.62, h: 1.8, hc: 0x241510, tc: 0x808080, lh: true, fb: false, gl: false, crowd: 1 },
  k1: { file: "crowd-k1-5424a747.glb", g: 1, age: 10, kid: true, tone: 0.82, h: 1.38, hc: 0x7a5634, tc: 0x2f74c0, lh: false, fb: false, gl: false, crowd: 1 },
  k2: { file: "crowd-k2-06e36b1d.glb", g: 0, age: 10, kid: true, tone: 0.44, h: 1.36, hc: 0x1a1210, tc: 0xef6aa5, lh: true, fb: false, gl: false, crowd: 1 },
  k3: { file: "crowd-k3-3453708f.glb", g: 1, age: 10, kid: true, tone: 0.72, h: 1.35, hc: 0x120e0d, tc: 0x3f9c4a, lh: false, fb: false, gl: false, crowd: 1 },
  k4: { file: "crowd-k4-0d5837dc.glb", g: 0, age: 10, kid: true, tone: 0.82, h: 1.37, hc: 0xd6b06a, tc: 0xf2c230, lh: false, fb: false, gl: false, crowd: 1 },
};
// crowd-models:end
// Everybody with a name has a look of their own (2026-12-25, toxic round 3: "Mo wears Max's face"): no two share a body AND a hairdo.
// Keys: a D.CAST id, 'crew:' + a crew's id (its boss), 'folk:' + a street folk's id. b = the body (D.CROWD_MODELS; givers played by
// an Actor Troop character keep that one), w = the hairdo (cft-hair.js STYLES index; bodies with a hat, m5 and otis: 9 or 6),
// dye + m = its colour and how it sits (MODES: 0 balayage, 1 streaks, 2 dip-dye, 3 all of it, 4 rainbow; dye -1 = their own),
// gl = glasses, fb = a beard, sh = another shirt colour (when somebody else has the same body). Cousin Max and Coach Kim stay
// as they are. Test: --rpg (looks). On low quality everybody wears their built look.
D.OWN_LOOK = {
  rosa: { w: 13, dye: -1 }, okafor: { w: 9, dye: 0xf7f3ff, m: 0 }, priya: { w: 12, dye: -1 }, dmitri: { w: 15, dye: 0xff8a1f, m: 2 }, luna: { w: 10, dye: 0xff3d8b, m: 3 },
  kai: { w: 8, dye: 0xffd21f, m: 1 }, jay: { w: 2, dye: 0x8b5cff, m: 2 }, zoe: { w: 0, dye: 0x8b5cff, m: 0 }, sam: { w: 4, dye: 0xff3d8b, m: 2 }, 'sam:bf': { b: 'm16', w: 5, dye: 0xff3d8b, m: 2 }, bouchard: { w: 9, dye: -1 },
  busker: { b: 'm2', w: 1, dye: 0xffd21f, m: 3, gl: 1 }, noor: { b: 'w4', w: 7, dye: 0x22d3c5, m: 2 }, benny: { b: 'm3', w: 5, dye: 0xff8a1f, m: 0, fb: 1 }, ollie: { b: 'm1', w: 14, dye: 0xff8a1f, m: 0 },
  tiny: { b: 'm7', w: 9, dye: -1, sh: 0x2b2f3a, fb: 1 },
  tomas: { b: 'm11', w: 3, dye: 0xf7f3ff, m: 3, fb: 1 }, chad: { b: 'm10', w: 11, dye: 0xffd21f, m: 0, gl: 1 }, tourist: { b: 'w8', w: 8, dye: -1 }, grandpa: { b: 'm12', w: 15, dye: -1, gl: 1 },
  thief: { b: 'm6', w: 17, dye: -1 }, mayor: { b: 'w5', w: 13, dye: 0xff4b3e, m: 0, gl: 1 },
  'crew:pigeons': { b: 'm7', w: 11, dye: 0x22d3c5, m: 0, gl: 1 }, 'crew:latte': { b: 'w2', w: 3, dye: 0xd9a85c, m: 1 }, 'crew:skaterats': { b: 'm11', w: 2, dye: 0xff3d8b, m: 3, sh: 0xef6aa5 },
  'crew:grannies': { b: 'w6', w: 10, dye: 0x8b5cff, m: 3 }, 'crew:buskers': { b: 'm8', w: 8, dye: 0xff8a1f, m: 0, sh: 0xf59e0b, fb: 1 }, 'crew:squirrels': { b: 'm6', w: 15, dye: 0xff8a1f, m: 3, sh: 0xb45309 },
  'crew:spandex': { b: 'm1', w: 1, dye: 0x4ade4a, m: 3, sh: 0x22c55e }, 'crew:donuts': { b: 'm3', w: 3, dye: 0xff3d8b, m: 4, sh: 0x24324a }, 'crew:murals': { b: 'w1', w: 5, dye: 0x22d3c5, m: 4 },
  'crew:dogpark': { b: 'm10', w: 10, dye: -1, sh: 0x84cc16 }, 'crew:influencers': { b: 'w13', w: 12, dye: 0xff3d8b, m: 2, gl: 1 }, 'crew:oldmoney': { b: 'm5', w: 9, dye: -1, gl: 1, sh: 0x4a2a4f },
  'folk:marcel': { b: 'm9', w: 7, dye: -1, gl: 1, fb: 1 }, 'folk:dolores': { b: 'w9', w: 14, dye: -1 }, 'folk:ray': { b: 'm13', w: 12, dye: 0x3b9dff, m: 2, fb: 1 }, 'folk:pete': { b: 'm8', w: 17, dye: 0x8b5cff, m: 1, gl: 1, fb: 1 },
  'folk:tina': { b: 'w7', w: 0, dye: 0xff4b3e, m: 0 }, 'folk:gus': { b: 'm12', w: 13, dye: -1, fb: 1, sh: 0x6b7280 }, 'folk:mags': { b: 'w12', w: 4, dye: 0x8b5cff, m: 1, gl: 1 }, 'folk:lint': { b: 'm4', w: 9, dye: 0xffd21f, m: 0, gl: 1 },
  'folk:sunny': { b: 'w11', w: 2, dye: 0xffd21f, m: 0 }, 'folk:duchess': { b: 'w3', w: 11, dye: 0x8b5cff, m: 0 },
};
D.FRIENDS = ['bouchard', 'max', 'kai', 'jay', 'noor', 'benny', 'zoe', 'ollie', 'luna', 'dmitri', 'kim', 'okafor', 'priya', 'tomas', 'rosa'];
D.FRIEND_PERKS = {
  max: 'Rent is 20% cheaper', kai: 'Rides 5% faster', jay: '+1 phone radar range', noor: 'Photos pay $25', benny: 'Food gives 20% more energy',
  zoe: 'Dance-offs are easier', ollie: 'Pets make you happier', luna: 'Tagging needs no spray can 1 time in 3', dmitri: 'Vehicles 10% cheaper',
  bouchard: 'Metro rides are free', kim: '+10 max energy', okafor: '+10% XP', priya: 'Businesses earn 10% more', tomas: 'Restaurants earn 15% more', rosa: 'Bakery and café food is free',
};
D.KID_NAMES = ['Mia', 'Leo', 'Zara', 'Theo', 'Luna', 'Nico', 'Ava', 'Milo', 'Ivy', 'Felix', 'Rosie', 'Kai', 'Noa', 'Eli'];

D.CHAPTERS = [
  { id: 1, n: 'New in Town', e: '🧳', blurb: 'Cousin Max lends you his couch. Learn the streets and meet the neighbours.' },
  { id: 2, n: 'The Hustle', e: '💸', blurb: 'Odd jobs, a lemonade stand and a room of your own.' },
  { id: 3, n: 'Wheels', e: '🛵', blurb: 'From skateboard to scooter. The city gets smaller.' },
  { id: 4, n: 'The Crew', e: '🤝', blurb: 'Gamers, photographers, foodies and DJs. Find your people.' },
  { id: 5, n: 'Love', e: '💘', blurb: 'Someone at the flower shop keeps smiling at you.' },
  { id: 6, n: 'Turf', e: '🎨', blurb: 'Luna has a plan to win the blocks back from the crews, one mural at a time.' },
  { id: 7, n: 'Boss Mode', e: '🏪', blurb: 'Service businesses, food trucks and restaurants. Priya says: think bigger.' },
  { id: 8, n: 'Family', e: '👶', blurb: 'Rings, a wedding, a crib and tiny shoes.' },
  { id: 9, n: 'The Big Leagues', e: '🌆', blurb: 'Chad Moneybags wants to bulldoze the park. Not on your watch.' },
  { id: 10, n: 'Around the Block', e: '🗺️', blurb: 'Side stories from everyone in the neighbourhood.' },
];

// ------------------------------------------------------------------------------------------------ missions
// M(id, chapter, title, giver, where the giver stands, requirements, intro lines, steps, outro lines, reward)
// requirements: {m: [mission ids], lvl, apt, partner, married, kids, friends, turf, biz, own: item, stat: {}}
// steps (do): go | talk | collect | deliver | buy | have | stat | level | own | pay | escort | chase | race | photo |
//   visit | dance | quiz | sleep | walk | chat | tag | defend | rush | count (key, n, abs: a counter, see the wacky update below)
D.MISSIONS = [];
function M(id, ch, title, giver, at, req, intro, steps, outro, reward, extra) {
  D.MISSIONS.push(Object.assign({ id, ch, title, giver, at, req: req || {}, intro, steps, outro, reward }, extra || {}));
}
const QUIZ = {
  road: [['A light turns yellow. You...', ['Speed up!', 'Get ready to stop', 'Honk'], 1], ['Who goes first at a crosswalk?', ['Pedestrians', 'Whoever is fastest', 'Pigeons'], 0], ['Helmet on a scooter is...', ['Optional fashion', 'A must', 'For tourists'], 1], ['Parking in a bike lane is...', ['Fine for a minute', 'Rude and not allowed', 'A sport'], 1]],
  trivia: [['How many legs does a spider have?', ['6', '8', '10'], 1], ['Which planet is called the red planet?', ['Mars', 'Venus', 'Jupiter'], 0], ['What do bees make?', ['Milk', 'Honey', 'Butter'], 1], ['How many minutes in a day?', ['1440', '1200', '960'], 0], ['Water freezes at...', ['0 °C', '10 °C', '-10 °C'], 0], ['The largest ocean is the...', ['Atlantic', 'Pacific', 'Arctic'], 1]],
  smart: [['What is 15% of 200?', ['20', '30', '35'], 1], ['Who painted the Mona Lisa?', ['Da Vinci', 'Picasso', 'Monet'], 0], ['The chemical symbol for gold is...', ['Go', 'Au', 'Gd'], 1], ['A haiku has how many lines?', ['3', '5', '7'], 0], ['Light travels faster than sound.', ['True', 'False', 'Only on Tuesdays'], 0], ['What is the square root of 144?', ['11', '12', '14'], 1]],
  biz: [['Revenue minus costs is...', ['Profit', 'Turnover', 'Vibes'], 0], ['A good first step for a business is...', ['A plan', 'A yacht', 'A nap'], 0], ['If a coffee costs $2 to make and sells for $5, you earn...', ['$3', '$7', '$2'], 0], ['Happy customers usually...', ['Come back', 'Disappear', 'Complain more'], 0]],
  coffee: [['An espresso with steamed milk and foam is a...', ['Cappuccino', 'Americano', 'Affogato'], 0], ['Coffee beans are actually...', ['Seeds', 'Nuts', 'Beans'], 0], ['Which country grows the most coffee?', ['Brazil', 'Canada', 'Iceland'], 0], ['Decaf has...', ['No caffeine at all', 'A little caffeine', 'Double caffeine'], 1]],
  posh: [['A gentleman always...', ['Holds the door', 'Cuts the line', 'Wears socks with sandals'], 0], ['What fork do you use first?', ['The outermost one', 'The biggest', 'Your hands'], 0], ['Polo is played on...', ['Horses', 'Bicycles', 'Ice'], 0], ['Tea time is traditionally at...', ['4 pm', '9 am', 'Midnight'], 0]],
  civic: [['Who runs a city council meeting?', ['The mayor', 'A pigeon', 'Nobody'], 0], ['Parks are good for...', ['Everyone', 'Only dogs', 'Parking lots'], 0], ['A petition needs...', ['Signatures', 'Glitter', 'A dragon'], 0], ['Public libraries are...', ['Free for everyone', 'Members only', 'Haunted'], 0]],
};

// ---- Chapter 1: New in Town
M('c1-couch', 1, 'Welcome to the Couch', 'max', 'home', {}, [
  'Cuz! You made it! Welcome to the big city. My couch is your couch. Literally, that is the only furniture.',
  'First lesson: this neighbourhood is full of loose change. People drop it everywhere. Go and grab five coins. One of them is a bit... higher up.',
  "Follow the gold arrow over your head. It always points to what you're looking for.",
], [{ do: 'collect', what: 'coin', n: 4, near: 'giver', trail: 1, text: 'Collect 4 coins 🪙', say: [
    'Max: Four! Now look up. See the light on that roof? That is number five. I threw it up there myself. It was an accident, but a BEAUTIFUL accident.',
    'Max: Walk into the wall and keep walking, and you climb it. Or look at the edge of the roof and hold R: that is my grappling hook. Do not tell Mom.'] },
  // the last one is on a real roof near you (cft-game.js climbRoof): Max comes running and shouts from the pavement (D.CAMPAIGN.ROOF)
  { do: 'collect', what: 'coin', n: 1, trail: 1, roof: 1, text: 'Climb up: the last coin is on the roof 🪙' }],
['You are on a ROOF! Turn around, slowly. All of that? That is your city now.',
  'The city pays you just for being curious. So keep your eyes open, and keep looking up. Now come down. I am NOT explaining this to Mom.'], { money: 20, xp: 30 }, { first: 'crane' });
// Street school (2026-12-24, the user: "there should be some missions explaining the controls"): one at a time, from Max,
// right after the couch. Every step counts something you do, on a keyboard and mouse or on a phone.
M('c1-dodge', 1, 'Street School: Dodge', 'max', 'home', { m: ['c1-couch'] }, [
  'You have the reflexes of a parked car. No offence. This city throws things at people, so today you learn to NOT BE THERE.',
  'Hold left or right and jump: you tuck up into a ball and hop sideways. Do it with Shift held and you roll low along the ground instead.',
  'Nothing can touch you in the middle of it. I once dodged an entire birthday party.',
], [{ do: 'count', key: 'sidejumps', n: 3, text: 'Side jump: hold A or D and press Space (phone: push sideways + ⤒)' },
  { do: 'count', key: 'lowrolls', n: 3, text: 'Low roll: hold Shift and A or D, press Space (phone: push all the way sideways + ⤒)' }],
['Look at you, a tumbleweed with goals! Next lesson: hands. You have two, and we are going to use both.'], { xp: 60, money: 10 });
M('c1-wheel', 1, 'Street School: Both Hands', 'max', 'home', { m: ['c1-dodge'], gear: 'w_straw' }, [
  'Here, take my spitball straw. It is a family heirloom. LEFT click is always whatever is in your hand: your fist, a pan, a baguette, I do not judge.',
  'For the straw you aim. Hold the RIGHT button, breathe out, think about dessert, and now LEFT click shoots. Roll the mouse wheel and other things go past: shooters, elements, powers.',
  'Then your left hand. Hold R and you throw my grappling hook at a wall. Let go in mid-air, throw it again, and you are basically weather. Hold Q and you are a fire extinguisher. Please do not extinguish my couch.',
], [{ do: 'count', key: 'aimshots', n: 4, text: 'Hold the right button to aim and left click: shoot 4 times (phone: choose the straw 🥤 with ⇄ and tap the big button)' },
  { do: 'count', key: 'wheelpicks', n: 2, text: 'Roll the mouse wheel and stop at 2 different things (phone: tap ⇄)' },
  { do: 'count', key: 'webpulls', n: 2, text: 'Look at a wall and hold R: throw the hook twice, let go to fly on (phone: hold 🕸️)' }],
['You stuck yourself to a building on purpose! Mom would be so confused. One more lesson, and it is the important one.'], { xp: 80, money: 15 });
M('c1-floor', 1, 'Street School: Read the Floor', 'max', 'home', { m: ['c1-wheel'] }, [
  'Okay, the wobbly things. You talk in your sleep, cuz. Apparently they always draw where they are going to hit. It is very polite of them, really.',
  'RED on the ground: get out of the shape, or dodge as it lands. BLUE is a wave: jump over it. VIOLET is a swing at your head: roll under it.',
  'And right after they miss, they stand there feeling silly. That is when you bonk.',
], [{ do: 'count', key: 'teledodges', n: 4, text: 'Dodge 4 marked attacks: get out of the shape before it lands' },
  { do: 'count', key: 'bonks', n: 3, text: 'Bonk 3 figments (right after they miss is best)' }],
['And that is the whole course! You graduate. There is no certificate, I ran out of napkins. Go get them, cuz.'], { xp: 120, money: 25, stats: { fit: 0.5 } });
M('c1-coffee', 1, 'Fuel Up', 'max', 'home', { m: ['c1-couch'] }, [
  "You look tired. Running around takes energy, see that ⚡ bar? When it's empty you can't sprint.",
  'Go to {place} and grab a coffee. Tell them Max sent you. Actually, maybe don\'t, I owe them money.',
], [{ do: 'go', to: 'cafe', text: 'Get a coffee at {place}', get: { energy: 40 }, say: ['You grab a coffee. The barista smiles. ⚡ +40 energy!'] }],
['Coffee, coins and curiosity. That\'s how you survive here. Oh, and you should meet Nonna Rosa. Everyone needs to meet Nonna Rosa.'], { xp: 40, money: 10 });
M('c1-rosa', 1, 'The Nonna of the Block', 'max', 'home', { m: ['c1-coffee'] }, [
  'Nonna Rosa knows everybody, feeds everybody and judges everybody. If she likes you, this whole neighbourhood likes you.',
  "She's usually at {place}. Go say hi. Be polite. Eat whatever she gives you.",
], [{ do: 'talk', who: 'rosa', at: 'bakery', text: 'Find Nonna Rosa near {place}', say: [
  'Rosa: Eh! You must be Max\'s cousin. Same nose. Too skinny! Here, eat a cannoli.',
  'Rosa: You need anything in this neighbourhood, you come to me. And you help me sometimes, yes? That\'s how it works here.'] }],
['Rosa: Good. Now go, go, I have bread in the oven.'], { xp: 50, items: { cannoli: 1 }, rel: { rosa: 15 } });
M('c1-bread', 1, 'Bread Run', 'rosa', 'bakery', { m: ['c1-rosa'] }, [
  'Mrs. Lefebvre ordered bread and her knees are not what they used to be. Take this warm loaf to her door.',
  'The address is on the bag. Don\'t eat it on the way. I will know.',
], [{ do: 'deliver', item: 'bread', to: 'addr', n: 1, text: 'Deliver the bread to {place}' }],
['Rosa: She called me already. She said you have nice manners. Here, something for your trouble.'], { money: 25, xp: 50, rel: { rosa: 10 } });
M('c1-phone', 1, 'Get Connected', 'max', 'home', { m: ['c1-coffee'] }, [
  "Dude. Is that TAPE holding your phone together? We need to fix that. A new one shows nearby shops on your map and has a radar for goodies.",
  'Grab one at a tech shop. About $60. You\'ve been collecting coins, right?',
], [{ do: 'buy', item: 'phone2', text: 'Buy a new phone 📱 at a tech shop' }],
['Welcome to the 21st century, cuz. Press P (or tap 📱) any time to open your phone.'], { xp: 60, stats: { smarts: 0.5 } });
M('c1-stretch', 1, 'Stretch Your Legs', 'kim', 'park', { m: ['c1-couch'] }, [
  "You! New face! I'm Coach Kim. You walk like a sleepy penguin. Let's fix that.",
  'Hit 3 checkpoints before the clock runs out. Hold Shift to sprint. GO GO GO!',
], [{ do: 'race', n: 3, time: 75, text: 'Race through 3 checkpoints' }],
["Not bad, penguin! Come back and I'll make an athlete out of you."], { xp: 60, money: 15, stats: { fit: 1 }, rel: { kim: 10 } });
M('c1-library', 1, 'Card Carrying', 'okafor', 'library', { m: ['c1-couch'] }, [
  'Ah, a new reader! I am Professor Okafor. Knowledge, my friend, is the only thing nobody can take from you.',
  'Books get left on benches all over this city. Bring me back 3 of them and I\'ll give you a library card.',
], [{ do: 'collect', what: 'book', n: 3, text: 'Find 3 books 📚 around the neighbourhood' }],
['Splendid! Every book you pick up makes you a little smarter. Smarts make businesses earn more, you know.'], { xp: 60, stats: { smarts: 1 }, rel: { okafor: 10 } });
M('c1-snap', 1, 'Tourist in Your Own Town', 'max', 'home', { m: ['c1-rosa'] }, [
  "Mom wants proof I'm showing you around. Go take a selfie somewhere nice. A park, a monument, whatever.",
  'Press E when you get there to snap a photo.',
], [{ do: 'photo', of: 'park', text: 'Take a selfie at a park 📸' }],
['Perfect, she\'ll love it. You look like an actual local now.'], { xp: 50, stats: { style: 0.5 }, happy: 3 });
M('c1-sleep', 1, 'First Night', 'max', 'home', { m: ['c1-bread', 'c1-phone'] }, [
  "Long day, huh? Couch is all yours. Sleeping fills your energy all the way back up.",
  'Head home and press E to sleep. Tomorrow we find you some real work.',
], [{ do: 'sleep', text: 'Sleep at home 😴' }],
["Morning, sunshine! New day, new hustle. Rosa's looking for you, by the way."], { xp: 80, money: 20 });

// ---- Chapter 2: The Hustle
M('c2-flyers', 2, 'Flyer Frenzy', 'rosa', 'bakery', { m: ['c1-sleep'] }, [
  "We're having a block party for the bakery's anniversary! I need these flyers in 3 mailboxes.",
  'Quick quick, before the ink smudges.',
], [{ do: 'deliver', item: 'flyers', to: 'addr', n: 3, text: 'Drop flyers at 3 addresses ({n} left)' }],
['Rosa: Wonderful! Everybody will come. Everybody always comes for my cannoli.'], { money: 40, xp: 80, rel: { rosa: 10 } });
M('c2-meatball', 2, "Where's Meatball?", 'rosa', 'bakery', { m: ['c2-flyers'] }, [
  'Disaster! Meatball, my cat, ran out the door! He is orange and round and very, very fast for a meatball.',
  "Someone saw him near {place}. Catch him before he gets to the fish market!",
], [{ do: 'chase', who: 'meatball', at: 'park', time: 70, speed: 6, text: 'Catch Meatball the cat 🐈' }],
['Rosa: My baby! You naughty meatball! Thank you, thank you. Take this, I insist.'], { money: 60, xp: 100, rel: { rosa: 15 }, stats: { fit: 0.5 } });
M('c2-groceries', 2, "Nonna's Groceries", 'rosa', 'bakery', { m: ['c2-flyers'] }, [
  'My Sunday sauce needs tomatoes, and my legs need a break. Go to {place} and get my groceries. They\'re already paid for.',
], [{ do: 'go', to: 'grocery', text: 'Pick up groceries at {place}', say: ['The cashier hands you a heavy bag. "For Rosa? Tell her hi!"'] },
  { do: 'go', to: 'giver', text: 'Bring the groceries to Rosa' }],
['Rosa: Grazie! Come Sunday, there will be a plate for you.', 'Rosa: And take my old frying pan. A home starts with a pan. The door comes later.'], { money: 35, xp: 70, rel: { rosa: 10 }, items: { sauce: 1 }, own: 'w_rosapan' });
M('c2-priya', 2, 'Money Talks', 'rosa', 'bakery', { m: ['c2-flyers'] }, [
  "You want to really make money? Talk to my friend Priya at {place}. She's a banker, but a nice one.",
], [{ do: 'talk', who: 'priya', at: 'bank', text: 'Meet Priya at {place}', say: [
  "Priya: Rosa sent you? Then you're already more trustworthy than half my clients.",
  'Priya: Here\'s the secret: make money while you sleep. Start a business. Even a tiny one. Even... a lemonade stand.'] }],
['Priya: Come back when you\'re ready to be your own boss.'], { xp: 60, rel: { priya: 10 } });
M('c2-lemons', 2, 'When Life Gives You Lemons', 'priya', 'bank', { m: ['c2-priya'] }, [
  'A lemonade stand costs about $60. It earns a little every hour, even when you\'re busy. Open your phone, go to Business, and buy one.',
  'Tip: visit your business to collect the cash in the till.',
], [{ do: 'own', what: 'bizid', id: 'lemonade', text: 'Open a lemonade stand 🍋 (phone → Business)' }],
['Priya: Congratulations, CEO! Visit your stand to collect earnings, or hire a manager later to do it for you.'], { xp: 120, stats: { smarts: 1 }, rel: { priya: 10 } });
M('c2-squeeze', 2, 'Squeeze the Day', 'priya', 'bank', { m: ['c2-lemons'] }, [
  'Your lemonade needs lemons. The fruit truck dropped a crate and lemons rolled everywhere. Collect 6!',
], [{ do: 'collect', what: 'lemon', n: 6, near: 'here', text: 'Collect 6 runaway lemons 🍋' }],
['Priya: Fresh lemons, fresh profits. Your stand will love this.'], { money: 50, xp: 90 });
M('c2-profit', 2, 'First Profit', 'priya', 'bank', { m: ['c2-lemons'] }, [
  "Let's see if you can save. Get $200 in your pocket. Coins, jobs, lemonade. Whatever works.",
  'Psst: your phone has an Odd Jobs app with quick paid gigs.',
], [{ do: 'have', money: 200, text: 'Have $200 💵' }],
["Priya: A saver! Now you can afford your own place. Don't tell Max I said so."], { xp: 120, rel: { priya: 10 } });
M('c2-room', 2, 'A Room of One\'s Own', 'max', 'home', { m: ['c2-profit'] }, [
  "Cuz, I love you, but the couch has a you-shaped dent now. Time to find your own place.",
  'Open your phone, tap Homes, and rent the basement studio. Movers will find you a spot nearby.',
], [{ do: 'own', what: 'apt', n: 1, text: 'Rent your own place (phone → Homes)' }],
["Max: Look at you, a tenant! I'll miss you. Mostly I'll miss you doing the dishes."], { xp: 150, happy: 10, rel: { max: 10 } });
M('c2-warming', 2, 'Housewarming', 'max', 'home', { m: ['c2-room'] }, [
  'Empty apartments are sad apartments. Get a plant, at least. Furniture makes you happier every day you live there.',
], [{ do: 'buy', item: 'plant_home', text: 'Buy a big houseplant 🪴 at a furniture shop' }, { do: 'go', to: 'home', text: 'Bring it home' }],
['Max: Now THAT is a home. Happiness up! Happy people earn more, you know. Science.'], { xp: 100, happy: 5 });
M('c2-walkies', 2, 'Walkies!', 'rosa', 'bakery', { m: ['c2-flyers'] }, [
  'My friend Ollie at the animal shelter is short on dog walkers. Go see him at {place}.',
], [{ do: 'talk', who: 'ollie', at: 'pet', text: 'Meet Ollie at {place}', say: ['Ollie: A volunteer! This is Rex. Rex loves the park. Rex loves everyone. Walk him to the park?'] },
  { do: 'escort', who: 'rex', to: 'park', text: 'Walk Rex to the park 🐕' }],
['Ollie: Look at that tail go! You\'re a natural.'], { money: 40, xp: 100, rel: { ollie: 15 }, happy: 4 });
M('c2-dogbiz', 2, 'Dog Walking Empire', 'ollie', 'pet', { m: ['c2-walkies', 'c2-lemons'] }, [
  'People keep asking me for dog walkers. You should start a dog walking service! It pays better than lemonade.',
], [{ do: 'own', what: 'bizid', id: 'dogwalk', text: 'Start a dog walking service 🐕 (phone → Business)' }],
['Ollie: Hah! Every dog in the neighbourhood is about to love you.'], { xp: 150, rel: { ollie: 15 } });

// ---- Chapter 3: Wheels
M('c3-kai', 3, 'Board Meeting', 'kai', 'park', { m: ['c1-sleep'] }, [
  "Yo! I'm Kai. Walking everywhere? That's a lot of walking, dude. Get a board. Board is life.",
  'Bike and board shops sell them. About $120.',
], [{ do: 'buy', item: 'skateboard', text: 'Buy a skateboard 🛹' }],
['Kai: Sick! Press V (or tap the ride button) to hop on and off. Shift to push harder.'], { xp: 100, stats: { cred: 1 }, rel: { kai: 10 } });
M('c3-ollie', 3, 'Ollie Ollie', 'kai', 'park', { m: ['c3-kai'] }, [
  "Let's see what you got. 5 checkpoints, 80 seconds. On the board, obviously.",
], [{ do: 'race', n: 5, time: 80, ride: 'any', text: 'Race 5 checkpoints' }],
['Kai: Radical! You\'re a natural, bro. Or you\'re just lucky. Either way, respect.'], { money: 50, xp: 140, stats: { cred: 1 }, rel: { kai: 15 } });
M('c3-bike', 3, 'Two Wheels Good', 'dmitri', 'bike', { m: ['c3-kai'] }, [
  "Name's Dmitri. They call me Wrench. If it has wheels, I can fix it.",
  'A bicycle is faster than a board on long trips. Buy one, and come back when you want something with an engine.',
], [{ do: 'buy', item: 'bicycle', text: 'Buy a bicycle 🚲' }],
['Dmitri: Good choice. Pump your tires, oil your chain, and watch for car doors.'], { xp: 120, rel: { dmitri: 10 } });
M('c3-courier', 3, 'Bike Courier', 'dmitri', 'bike', { m: ['c3-bike'] }, [
  'I have two packages that need to go out right now and my courier has a flat. You up for it? The clock is ticking.',
], [{ do: 'deliver', item: 'package', to: 'addr', n: 2, time: 240, text: 'Deliver 2 packages before time runs out' }],
['Dmitri: On time! You\'re hired. Well, you\'re not hired. But you\'re appreciated.'], { money: 90, xp: 150, rel: { dmitri: 10 }, stats: { fit: 0.5 } });
M('c3-license', 3, "Learner's Permit", 'dmitri', 'garage', { m: ['c3-courier'] }, [
  'Want a scooter? You need a licence. I can quiz you right here. Get them right.',
], [{ do: 'quiz', at: 'giver', qs: QUIZ.road, need: 3, text: 'Pass the road rules quiz' }],
['Dmitri: You passed! Buy your scooter licence at a school, then the scooter at a garage. Vroom vroom.'], { xp: 150, stats: { smarts: 0.5 } });
M('c3-scooter', 3, 'Vroom Vroom', 'dmitri', 'garage', { m: ['c3-license'] }, [
  'Licence first ($120 at a school), then the scooter ($2,400 at a garage). On a scooter, A and D steer and W is gas.',
], [{ do: 'buy', item: 'license_moped', text: 'Get a scooter licence 🪪 at a school' }, { do: 'buy', item: 'moped', text: 'Buy a scooter 🛵 at a garage' }],
['Dmitri: Look at you go! Helmet on, smile on.'], { xp: 250, stats: { cred: 2, style: 1 } });
M('c3-scenic', 3, 'The Scenic Route', 'kai', 'park', { m: ['c3-ollie'] }, [
  'My cousin wants to see this city. Can you send me pics? The tallest building around, and somewhere with water.',
], [{ do: 'photo', of: 'tall', text: 'Photograph the tallest building nearby 🏙️' }, { do: 'photo', of: 'water', text: 'Photograph some water 🌊' }],
['Kai: These are fire! My cousin says this city looks awesome.'], { money: 60, xp: 150, rel: { kai: 15 } });

// ---- Chapter 4: The Crew
M('c4-jay', 4, 'Player Two', 'max', 'home', { m: ['c1-sleep'] }, [
  'My buddy Jay lost his retro game cartridges all over the neighbourhood. Long story. Involves a hole in a backpack.',
  'He hangs out at {place}. Go help him and you\'ll have a friend for life.',
], [{ do: 'talk', who: 'jay', at: 'tech', text: 'Meet Jay at {place}', say: ['Jay: Max sent you? Legend. My cartridges! 4 of them, out there somewhere. Please. Please please.'] },
  { do: 'collect', what: 'cart', n: 4, near: 'here', text: 'Find Jay\'s 4 game cartridges 👾' }, { do: 'go', to: 'who', who: 'jay', text: 'Bring them back to Jay' }],
['Jay: You found them ALL? Achievement unlocked: best friend. Seriously, let\'s hang out sometime.'], { xp: 160, rel: { jay: 50 }, friend: 'jay' });
M('c4-speedrun', 4, 'Speedrun Any%', 'jay', 'tech', { m: ['c4-jay'] }, [
  'Real-life speedrun. 6 checkpoints, 90 seconds, any vehicle. I\'ll time it. Frame perfect, please.',
], [{ do: 'race', n: 6, time: 90, ride: 'any', text: 'Speedrun 6 checkpoints' }],
['Jay: New world record! Okay, it\'s the first record. But still!'], { money: 80, xp: 180, rel: { jay: 10 }, stats: { fit: 0.5 } });
M('c4-noor', 4, 'Golden Hour', 'max', 'home', { m: ['c1-snap'] }, [
  'Noor is a photographer friend of mine. She needs an assistant for golden hour shots. She\'s at {place}.',
], [{ do: 'talk', who: 'noor', at: 'museum', text: 'Meet Noor at {place}', say: ['Noor: Golden hour is the hour before sunset. Everything glows. Take a photo of a park between 17:00 and 20:00 for me.'] },
  { do: 'photo', of: 'park', when: [17, 20], text: 'Photograph a park at golden hour (17:00–20:00) 🌅' }],
['Noor: Look at that light! You have an eye, friend.'], { money: 70, xp: 170, rel: { noor: 50 }, friend: 'noor', stats: { style: 1 } });
M('c4-benny', 4, 'Taste Test', 'rosa', 'bakery', { m: ['c2-groceries'] }, [
  'There\'s a food blogger, Benny, who says my cannoli is "fine". FINE! Go find him at {place} and set him straight.',
], [{ do: 'talk', who: 'benny', at: 'restaurant', text: 'Find Benny at {place}', say: ['Benny: Rosa\'s cannoli is, like, a 9 out of 10. Prove the city has better! Let\'s do a food tour: a bakery, an ice cream shop and a café.'] },
  { do: 'visit', kinds: ['bakery', 'icecream', 'cafe'], text: 'Food tour: visit a bakery, ice cream shop and café' }],
['Benny: Okay, you have TASTE. Rosa still wins, don\'t tell her I said that. Friends?'], { money: 50, xp: 170, rel: { benny: 50 }, friend: 'benny', energy: 40 });
M('c4-recipe', 4, 'Secret Recipe', 'benny', 'restaurant', { m: ['c4-benny'] }, [
  "I'm cooking for my blog and need fresh basil. People grow it in window boxes and it blows away. Find 4 bunches!",
], [{ do: 'collect', what: 'herb', n: 4, near: 'here', text: 'Find 4 bunches of fresh basil 🌿' }, { do: 'go', to: 'giver', text: 'Bring them to Benny' }],
['Benny: The pesto is going to be legendary. You get the first bite.'], { money: 60, xp: 150, rel: { benny: 10 }, energy: 30 });
M('c4-zoe', 4, 'Drop the Beat', 'max', 'home', { m: ['c4-jay'] }, [
  "Zoe is the best DJ in town and she's my band's biggest fan. Probably our only fan. She hangs at {place}. Show her your moves.",
], [{ do: 'talk', who: 'zoe', at: 'lounge', text: 'Find Zoe at {place}', say: ['Zoe: Max\'s cousin? Can you dance? Let\'s find out.'] },
  { do: 'dance', at: 'giver', n: 10, text: 'Dance-off with Zoe 💃' }],
['Zoe: Okay you can MOVE. You\'re officially cool. Friends?'], { xp: 170, rel: { zoe: 50 }, friend: 'zoe', stats: { charm: 1 } });
M('c4-vinyl', 4, 'Vinyl Hunt', 'zoe', 'lounge', { m: ['c4-zoe'] }, [
  'A collector dumped five rare records around the neighbourhood as a treasure hunt. I NEED them for my set tonight.',
], [{ do: 'collect', what: 'vinyl', n: 5, near: 'here', text: 'Find 5 rare records 💿' }],
['Zoe: Tonight\'s set is going to be historic. You\'re on the guest list forever.'], { money: 100, xp: 200, rel: { zoe: 15 }, stats: { style: 1 } });
M('c4-kai', 4, 'Skate or Die', 'kai', 'park', { m: ['c3-scenic'] }, [
  'Okay, you\'ve proven you\'re cool. Hang out with me for a bit? Take me to grab some fries.',
], [{ do: 'escort', who: 'kai', to: 'fastfood', text: 'Hang out with Kai: get fries 🍟' }],
['Kai: Best fries ever, dude. We\'re friends now. That\'s the rule.'], { xp: 140, rel: { kai: 30 }, friend: 'kai', happy: 4 });
M('c4-crew', 4, 'Squad Goals', 'max', 'home', { m: ['c4-jay'] }, [
  "You've been making friends! Friends follow you around if you invite them, and each one has a perk. Get to 3 friends.",
], [{ do: 'own', what: 'friends', n: 3, text: 'Have 3 friends 🤝' }],
['Max: My little cousin, all grown up and popular. I\'m so proud.'], { xp: 250, happy: 10, money: 100 });

// ---- Chapter 5: Love
M('c5-meet', 5, 'Petals and Puns', 'rosa', 'bakery', { m: ['c2-room'] }, [
  'Rosa: Tell me something, {name}. You are single, yes? Too busy for love? Nobody is too busy for love.',
  'Rosa: There is a lovely person at {place}. Sam. Very kind. Very cute. Go buy a flower or something.',
], [{ do: 'talk', who: 'sam', at: 'flowers', text: 'Visit Sam at {place}', say: ['Sam: Hi! Welcome to the shop. Looking for anything in particular?'],
  ask: { q: 'What do you say?', opts: [
    ['"I was looking for a flower... and then I saw you."', { charm: 2 }, 'Sam laughs. "Okay, that was cheesy. But it worked."', true],
    ['"What\'s your favourite flower?"', null, 'Sam lights up. "Tulips! They keep growing after you cut them. Stubborn, like me." You talk for twenty minutes.', true],
    ['"Do you sell cactus?"', null, 'Sam squints. "...Yes?" It is a little awkward. Maybe try again.', false]] } }],
['Sam: Come back sometime? The shop gets boring without customers who talk to me.'], { xp: 150, rel: { sam: 20 }, stats: { charm: 0.5 } }, { pref: true });
M('c5-roses', 5, 'A Rose by Any Other Name', 'sam', 'flowers', { m: ['c5-meet'] }, [
  'Sam: The wind knocked over our rose delivery and they\'re all over the block. Could you help me find 5? I\'ll owe you a coffee.',
], [{ do: 'collect', what: 'rose', n: 5, text: 'Find 5 roses 🌹' }, { do: 'go', to: 'giver', text: 'Bring them to Sam' }],
['Sam: My hero! About that coffee... tomorrow?'], { xp: 160, rel: { sam: 15 }, stats: { charm: 1 } });
M('c5-coffee', 5, 'Coffee Date', 'sam', 'flowers', { m: ['c5-roses'] }, [
  'Sam: So... that coffee? Walk with me to {place}?',
], [{ do: 'escort', who: 'sam', to: 'cafe', text: 'Walk Sam to {place} ☕' },
  { do: 'talk', who: 'sam', at: 'here', text: 'Chat with Sam', say: ['Sam: So what brought you to the city?'], ask: { q: 'You answer:', opts: [
    ['"I wanted a fresh start. And I found more than I expected."', { charm: 3 }, 'Sam blushes into {his} latte.', true],
    ['"My cousin\'s couch, mostly."', null, 'Sam laughs so hard {he} snorts. "Max\'s couch? Legendary."', true],
    ['Talk about your coin collection for 40 minutes', null, 'Sam\'s eyes glaze over a little. Maybe not that.', false]] } }],
['Sam: This was really nice. Let\'s do it again.'], { xp: 180, rel: { sam: 20 }, happy: 5 });
M('c5-glowup', 5, 'Glow Up', 'max', 'home', { m: ['c5-coffee'] }, [
  "Cuz, you're going on DATES now. You can't wear that. Get something nice, get a haircut, get your Style up to 5.",
], [{ do: 'stat', stat: 'style', n: 5, text: 'Reach Style 5 🕶️ (clothes, haircuts, shades)' }],
['Max: Who IS this stylish person? I barely recognize you.'], { xp: 160, rel: { max: 5 } });
M('c5-dinner', 5, 'Dinner for Two', 'sam', 'flowers', { m: ['c5-coffee', 'c5-glowup'] }, [
  'Sam: There\'s this place, {place}. I\'ve always wanted to go. Dinner? My treat next time.',
], [{ do: 'escort', who: 'sam', to: 'restaurant', text: 'Take Sam to dinner at {place} 🍝' }, { do: 'pay', money: 60, at: 'here', text: 'Pay for dinner ($60)' }],
['Sam: That was perfect. You\'re kind of perfect. Don\'t let it go to your head.'], { xp: 220, rel: { sam: 20 }, happy: 8, energy: 50 });
M('c5-sunset', 5, 'Sunset Walk', 'sam', 'flowers', { m: ['c5-dinner'] }, [
  'Sam: Let\'s watch the sunset somewhere pretty. Somewhere with water, or a park. Between 18:00 and 21:00.',
], [{ do: 'escort', who: 'sam', to: 'water', when: [18, 21], text: 'Watch the sunset with Sam by the water (18:00–21:00) 🌅' }],
['Sam: I don\'t want this day to end.'], { xp: 220, rel: { sam: 20 }, happy: 10 });
M('c5-ask', 5, 'The Question', 'max', 'home', { m: ['c5-sunset'] }, [
  "So? Are you two official or what? Go ask! Charm 6 recommended. Bring flowers. Seriously, bring flowers.",
], [{ do: 'buy', item: 'bouquet', text: 'Buy a bouquet 💐' }, { do: 'talk', who: 'sam', at: 'flowers', text: 'Ask Sam to be your {pt}', say: ['Sam: Flowers? For the florist? That\'s either very sweet or very funny.'],
  ask: { q: 'Ask:', opts: [['"Will you be my {pt}?"', { charm: 6 }, 'Sam smiles the biggest smile. "Yes. Obviously yes."', true], ['Chicken out and talk about the weather', null, 'Nice weather, sure. Sam looks a little disappointed.', false]] } }],
['Sam: My {pt}... I mean, I\'m YOUR {pt}. You know what I mean.'], { xp: 400, rel: { sam: 30 }, partner: 'sam', happy: 20, items: { bouquet: -1 } });
M('c5-movein', 5, 'Moving In', 'sam', 'flowers', { m: ['c5-ask'] }, [
  'Sam: My lease is ending... What if we got a place together? It would need to be at least a one-bedroom.',
], [{ do: 'own', what: 'apt', n: 2, text: 'Get a one-bedroom or better (phone → Homes)' }, { do: 'go', to: 'home', text: 'Welcome Sam home' }],
['Sam: Home. Our home. I\'m putting a plant in every corner.'], { xp: 300, happy: 15, rel: { sam: 15 } });

// ---- Chapter 6: Turf
M('c6-luna', 6, 'Wall Flower', 'max', 'home', { m: ['c2-room'] }, [
  "My friend Luna paints murals. She says crews are taking over the blocks and covering everything in ugly posters.",
  'Find her at {place}. She could use help.',
], [{ do: 'talk', who: 'luna', at: 'museum', text: 'Meet Luna at {place}', say: [
  'Luna: Every block around here belongs to a crew. Pigeon Mafia, Skate Rats, Bingo Grannies, you name it. Their posters are everywhere.',
  'Luna: We cover their posters with art. Tag all 4 spots in a block, then beat their boss, and the block is yours. Grab a spray can 🎨 first.'] },
  { do: 'tag', n: 1, text: 'Tag a crew poster in any block (needs a spray can 🎨)' }],
['Luna: Beautiful! That\'s how it starts. One wall at a time.'], { xp: 160, rel: { luna: 20 }, stats: { cred: 1 }, items: { spray: 3 } });
M('c6-block', 6, 'Block Party', 'luna', 'museum', { m: ['c6-luna'] }, [
  'Your home block first. Tag all 4 spots and beat the crew boss. Check the Turf app on your phone to see who runs it.',
], [{ do: 'own', what: 'turf', n: 1, text: 'Take over your first block 🏳️' }],
['Luna: Your first block! It pays you every hour now, and the posters have your colours. Party at your place?'], { xp: 300, stats: { cred: 2 }, rel: { luna: 20 }, money: 100 });
M('c6-cans', 6, 'Spray It Loud', 'luna', 'museum', { m: ['c6-luna'] }, [
  'We need supplies. Find 6 spray cans around the neighbourhood. Hardware and gift shops sell them too.',
], [{ do: 'collect', what: 'spray', n: 6, text: 'Collect 6 spray cans 🎨' }],
['Luna: Now we\'re armed. With colour.'], { xp: 160, money: 50, stats: { cred: 1 } });
M('c6-three', 6, 'Expansion Pack', 'luna', 'museum', { m: ['c6-block'] }, [
  'One block is a start. Three blocks is a movement. Bosses further away are tougher, so build up your street cred.',
], [{ do: 'own', what: 'turf', n: 3, text: 'Own 3 blocks' }],
['Luna: Three! People are starting to talk about us.'], { xp: 400, stats: { cred: 3 }, money: 250 });
M('c6-defend', 6, 'Hold the Line', 'luna', 'museum', { m: ['c6-three'] }, [
  'Bad news. A crew is sneaking back and tagging over our murals. When it happens your phone will buzz. Clean it up fast or lose the block!',
], [{ do: 'defend', text: 'Defend a block: clean the rival tag 🧽' }],
['Luna: That\'s the spirit. They\'ll think twice now.'], { xp: 300, stats: { cred: 2 }, money: 150 });
M('c6-six', 6, 'Neighbourhood Hero', 'luna', 'museum', { m: ['c6-three'] }, [
  'Six blocks. Then they can\'t ignore us. The murals will cover half the map!',
], [{ do: 'own', what: 'turf', n: 6, text: 'Own 6 blocks' }],
['Luna: Six! The news did a story about the murals. They called us "the colour crew".'], { xp: 700, stats: { cred: 4 }, money: 600, rel: { luna: 20 }, friend: 'luna' });
M('c6-king', 6, 'Ruler of the Streets', 'luna', 'museum', { m: ['c6-six'] }, [
  'Ten blocks and Street cred 20. Then nobody will ever cover our art again.',
], [{ do: 'own', what: 'turf', n: 10, text: 'Own 10 blocks' }, { do: 'stat', stat: 'cred', n: 20, text: 'Reach Street cred 20 🔥' }],
['Luna: You did it. The whole neighbourhood is a gallery now. Thank you, {name}.'], { xp: 1500, money: 3000, stats: { cred: 5, style: 2 } });

// ---- Chapter 7: Boss Mode
M('c7-plan', 7, 'Business Plan', 'priya', 'bank', { m: ['c2-dogbiz'] }, [
  'Two small businesses! Ready for real ones? Every serious business starts with a plan, Smarts 6 and $1,000 saved.',
], [{ do: 'stat', stat: 'smarts', n: 6, text: 'Reach Smarts 6 🧠 (books, classes, the library)' }, { do: 'have', money: 1000, text: 'Save $1,000' },
  { do: 'quiz', at: 'giver', qs: QUIZ.biz, need: 3, text: 'Pitch your plan to Priya' }],
['Priya: Approved! I\'d invest in you. Actually, I just did. Here\'s a little start-up money.'], { xp: 400, money: 500, rel: { priya: 20 }, friend: 'priya' });
M('c7-bikes', 7, 'Spokes & Folks', 'dmitri', 'bike', { m: ['c7-plan'] }, [
  'I\'m retiring from bike repairs to focus on cars. Want to run a bike repair shop? You know the business now.',
], [{ do: 'own', what: 'bizid', id: 'bikeshop', text: 'Open a bike repair shop 🔧' }],
['Dmitri: In good hands. Remember: lefty loosey, righty tighty.'], { xp: 400, rel: { dmitri: 20 }, friend: 'dmitri' });
M('c7-rush', 7, 'Rush Hour', 'priya', 'bank', { m: ['c7-plan'] }, [
  'Businesses get rush hours. Visit one of yours and start a rush: deliver orders to real addresses before time runs out. Tips are huge.',
], [{ do: 'rush', n: 3, text: 'Complete 3 rush-hour deliveries' }],
['Priya: Your customers love you. That\'s worth more than any ad.'], { xp: 350, money: 200 });
M('c7-laundry', 7, 'Clean Money', 'priya', 'bank', { m: ['c7-plan'] }, [
  'Laundromats are boring. Boring is wonderful. Steady income, no drama. Buy one.',
], [{ do: 'own', what: 'bizid', id: 'laundromat', text: 'Open a laundromat 🧺' }],
['Priya: Steady wins the race. And the rent.'], { xp: 450, stats: { smarts: 1 } });
M('c7-tomas', 7, 'Yes, Chef!', 'benny', 'restaurant', { m: ['c4-benny', 'c7-plan'] }, [
  'Benny: The best chef in the city, Chef Tomás, needs a hand. He\'s scary but brilliant. He\'s at {place}.',
], [{ do: 'talk', who: 'tomas', at: 'restaurant', text: 'Meet Chef Tomás at {place}', say: ['Tomás: You are the helper? Bah. Fine. I need bread, groceries and coffee for my staff. VITE!'] },
  { do: 'visit', kinds: ['bakery', 'grocery', 'cafe'], time: 300, text: 'Fetch bread, groceries and coffee in 5 minutes' }, { do: 'go', to: 'who', who: 'tomas', text: 'Rush back to Chef Tomás' }],
['Tomás: ...Not terrible. Come back. I teach you something.'], { xp: 400, money: 150, rel: { tomas: 30 } });
M('c7-truck', 7, "Taco 'Bout It", 'tomas', 'restaurant', { m: ['c7-tomas'] }, [
  'Tomás: You want to cook? Start small. A food truck. Low rent, big flavour. Buy one.',
], [{ do: 'own', what: 'bizid', id: 'foodtruck', text: 'Buy a taco truck 🌮' }],
['Tomás: Good. Now don\'t burn the tortillas.'], { xp: 500, rel: { tomas: 15 } });
M('c7-manager', 7, 'Delegation', 'priya', 'bank', { m: ['c7-bikes'] }, [
  'You can\'t be everywhere. Hire a manager in one of your businesses: they collect the till for you and keep earning while you\'re away.',
], [{ do: 'own', what: 'managers', n: 1, text: 'Hire a manager (phone → Business)' }],
['Priya: Now you\'re thinking like a tycoon.'], { xp: 400, stats: { smarts: 1 } });
M('c7-upgrade', 7, 'Level Up the Shop', 'priya', 'bank', { m: ['c7-manager'] }, [
  'Upgrades multiply income. Buy 3 upgrades across your businesses.',
], [{ do: 'own', what: 'upgrades', n: 3, text: 'Buy 3 business upgrades' }],
['Priya: Compound growth, my favourite words.'], { xp: 500, money: 400 });
M('c7-pizza', 7, "That's Amore", 'rosa', 'bakery', { m: ['c7-truck'] }, [
  'Rosa: Tomás says you can cook. My late husband always wanted a pizzeria. Open one. Use my sauce. Make him proud.',
], [{ do: 'own', what: 'bizid', id: 'pizzeria', text: 'Open a pizzeria 🍕' }, { do: 'rush', n: 2, text: 'Deliver 2 rush orders' }],
['Rosa: Mamma mia, it smells like home. Grazie, {name}.'], { xp: 900, rel: { rosa: 20 }, friend: 'rosa', happy: 10 });
M('c7-tycoon', 7, 'Tycoon Material', 'priya', 'bank', { m: ['c7-pizza'] }, [
  'Five businesses. That\'s an empire. Go build it.',
], [{ do: 'own', what: 'biz', n: 5, text: 'Own 5 businesses' }],
['Priya: I knew it the day Rosa sent you. You\'re a natural.'], { xp: 1200, money: 2000, stats: { smarts: 2 } });
M('c7-diploma', 7, 'Back to School', 'okafor', 'library', { m: ['c7-plan'] }, [
  'Okafor: A business owner should never stop learning. Take an evening class at a school. Or three. Reach Smarts 12.',
], [{ do: 'stat', stat: 'smarts', n: 12, text: 'Reach Smarts 12 🧠' }],
['Okafor: Splendid. Your businesses will feel it.'], { xp: 600, rel: { okafor: 20 }, friend: 'okafor' });

// ---- Chapter 8: Family
M('c8-ring', 8, 'Put a Ring On It', 'max', 'home', { m: ['c5-movein'], partner: true }, [
  "Cuz. You and Sam. It's obvious. Get a ring. Jewellers have them. They are not cheap. Love is not cheap. Actually love is free but rings are not.",
], [{ do: 'buy', item: 'ring', text: 'Buy an engagement ring 💍 ($2,500)' }],
['Max: Oh my gosh. Oh my GOSH. When are you asking?'], { xp: 300, rel: { max: 10 } });
M('c8-propose', 8, 'The Big Question', 'max', 'home', { m: ['c8-ring'] }, [
  'Max: Take Sam somewhere beautiful at night, between 20:00 and 23:00. By the water, maybe. Then ask.',
], [{ do: 'escort', who: 'sam', to: 'water', when: [20, 23], text: 'Take Sam somewhere beautiful at night (20:00–23:00)' },
  { do: 'talk', who: 'sam', at: 'here', text: 'Propose to Sam 💍', say: ['Sam: Why are you looking at me like that? Why are you kneeling?!'],
    ask: { q: 'The moment:', opts: [['"Sam, will you marry me?"', { charm: 8 }, 'Sam cries, laughs, and says YES about nine times.', true], ['Lose your nerve', null, 'You pretend to tie your shoe. Sam knows. Try again!', false]] } }],
['Sam: Engaged! I have to call everyone. EVERYONE.'], { xp: 800, happy: 20, rel: { sam: 20 }, engaged: true, items: { ring: -1 } });
M('c8-plan', 8, 'Wedding Planner', 'rosa', 'bakery', { m: ['c8-propose'] }, [
  'Rosa: A wedding! Leave the cake to me. You: flowers, nice clothes and the deposit for the hall. $1,500. Go go go!',
], [{ do: 'visit', kinds: ['flowers', 'clothes', 'bakery'], text: 'Wedding errands: florist, clothes shop, bakery' }, { do: 'pay', money: 1500, at: 'community', text: 'Pay the hall deposit at {place} ($1,500)' }],
['Rosa: Everything is ready. I already cried twice.'], { xp: 500, rel: { rosa: 15 } });
M('c8-wedding', 8, 'I Do!', 'sam', 'flowers', { m: ['c8-plan'] }, [
  'Sam: Today\'s the day! Meet me at {place}. Everybody is there. Don\'t be late. Don\'t be early. Be exactly on time.',
], [{ do: 'escort', who: 'sam', to: 'park', text: 'Walk Sam down the aisle in the park 💒' }, { do: 'dance', at: 'here', n: 8, text: 'First dance!' }],
['Everyone: 🎉 CONGRATULATIONS! 🎉', 'Max: I\'m not crying, YOU\'RE crying.'], { xp: 1500, happy: 30, married: true, money: 1000, rel: { sam: 25 } });
M('c8-nest', 8, 'Room to Grow', 'sam', 'flowers', { m: ['c8-wedding'] }, [
  'Sam: So... I\'ve been thinking about a family. We\'d need a two-bedroom at least. And a crib.',
], [{ do: 'own', what: 'apt', n: 3, text: 'Get a two-bedroom or better' }, { do: 'buy', item: 'crib', text: 'Buy a crib 🍼' }],
['Sam: It\'s perfect. Tiny socks are next.'], { xp: 600, happy: 10 });
M('c8-baby', 8, 'Welcome to the World', 'sam', 'flowers', { m: ['c8-nest'] }, [
  'Sam: It\'s time! IT\'S TIME! Get to {place}! NOW!',
], [{ do: 'escort', who: 'sam', to: 'clinic', text: 'Rush Sam to {place} 🏥' }],
['A tiny voice fills the room. Welcome to the family, little one. 👶'], { xp: 2000, happy: 30, kid: true });
M('c8-stroll', 8, 'Stroller Derby', 'sam', 'home', { m: ['c8-baby'] }, [
  'Sam: The baby only sleeps when we\'re moving. Take them for a long walk, 1 km on foot. Bring the family along.',
], [{ do: 'walk', m: 1000, text: 'Walk 1 km on foot with the family' }],
['Sam: Out like a light. You\'re a natural parent.'], { xp: 500, happy: 10, stats: { fit: 1 } });
M('c8-school', 8, 'First Day of School', 'sam', 'home', { m: ['c8-second'], lvl: 14 }, [
  'Sam: Can you believe it? {kid} starts school today! Walk them to {place}.',
], [{ do: 'escort', who: 'kid', to: 'school', text: 'Walk {kid} to school 🎒' }],
['{kid}: Bye! Love you! Don\'t embarrass me!'], { xp: 600, happy: 12 });
M('c8-teddy', 8, 'Lost: Mr. Snuggles', 'sam', 'home', { m: ['c8-school'] }, [
  '{kid} lost Mr. Snuggles the teddy bear on the way home and won\'t stop crying. Search the neighbourhood!',
], [{ do: 'collect', what: 'teddy', n: 1, near: 'here', far: true, text: 'Find Mr. Snuggles 🧸' }, { do: 'go', to: 'home', text: 'Bring Mr. Snuggles home' }],
['{kid}: MR. SNUGGLES! You saved him! You\'re the best!'], { xp: 500, happy: 15 });
M('c8-wagon', 8, 'Family Wagon', 'dmitri', 'garage', { m: ['c8-baby'] }, [
  'Dmitri: A family needs a real car. Get your driver\'s licence (level 12) and a family SUV. I\'ll give it a once-over.',
], [{ do: 'buy', item: 'license_car', text: "Get a driver's licence 🪪 at a school" }, { do: 'buy', item: 'suv', text: 'Buy a family SUV 🚙' }],
['Dmitri: Runs like a dream. Buckle the little one in.'], { xp: 900, stats: { cred: 1 } });
M('c8-picnic', 8, 'Family Picnic', 'sam', 'home', { m: ['c8-stroll'] }, [
  'Sam: Picnic day! Get a picnic basket at a grocery store, then take the whole family to a park.',
], [{ do: 'buy', item: 'picnic', text: 'Buy a picnic basket 🧺' }, { do: 'go', to: 'park', family: true, text: 'Picnic at {place} with the family' }],
['Sam: Sun, sandwiches and the people I love. Perfect day.'], { xp: 600, happy: 20, items: { picnic: -1 } });
M('c8-second', 8, 'Double Trouble', 'sam', 'home', { m: ['c8-stroll'] }, [
  'Sam: Sooo... what do you think about baby number two? We\'d need a bigger place, a loft or better.',
], [{ do: 'own', what: 'apt', n: 4, text: 'Move to a loft or better' }, { do: 'escort', who: 'sam', to: 'clinic', text: 'Get Sam to {place}!' }],
['Two kids! Twice the love, half the sleep. 👶👶'], { xp: 2500, happy: 25, kid: true });
M('c8-dog', 8, 'Every Family Needs a Dog', 'ollie', 'pet', { m: ['c8-baby'] }, [
  'Ollie: A family without a dog? Biscuit at the shelter has been waiting for someone like you. Adopt?',
], [{ do: 'buy', item: 'dog', text: 'Adopt a dog 🐕 at a pet shop' }],
['Ollie: Biscuit picked you, I think. Look at that wiggle.'], { xp: 500, happy: 15, rel: { ollie: 20 }, friend: 'ollie' });

// ---- Chapter 9: The Big Leagues
M('c9-chad', 9, 'The Suit', 'rosa', 'bakery', { m: ['c6-block', 'c7-pizza'] }, [
  'Rosa: Some man in a suit is telling everyone he will tear down our park and build a parking tower. Chad something. Go talk to him!',
], [{ do: 'talk', who: 'chad', at: 'hotel', text: 'Confront Chad Moneybags at {place}', say: [
  'Chad: Chad Moneybags. Of Moneybags Developments. You\'re the lemonade kid, right? Adorable.',
  'Chad: That park is a waste of space. Parking tower. Forty floors. Nobody can stop me. Unless the whole city signs a petition. Ha! As if.'] }],
['Rosa: A petition, eh? Then we get signatures.'], { xp: 400 });
M('c9-petition', 9, 'Sign Here, Please', 'rosa', 'bakery', { m: ['c9-chad'] }, [
  'Rosa: Talk to people on the street. Press E next to anyone walking by. Get 10 signatures!',
], [{ do: 'chat', n: 10, text: 'Get 10 signatures from people on the street ✍️' }],
['Rosa: Ten! And they all said "save the park" before you even asked.'], { xp: 600, stats: { charm: 2 }, rel: { rosa: 10 } });
M('c9-dirt', 9, 'Dirt on Chad', 'bouchard', 'community', { m: ['c9-petition'] }, [
  'Officer Bouchard: Between us, Chad cuts corners. Photograph his building sites: the tallest tower around, a hotel and a landmark he wants to "redevelop".',
], [{ do: 'photo', of: 'tall', text: 'Photograph the tallest building 📸' }, { do: 'photo', of: 'hotel', text: 'Photograph a hotel 📸' }, { do: 'photo', of: 'landmark', text: 'Photograph a landmark 📸' }],
['Bouchard: That\'s enough evidence for the council meeting. Nice work.'], { xp: 600, rel: { bouchard: 20 } });
M('c9-race', 9, 'Drag Race', 'chad', 'hotel', { m: ['c9-dirt'] }, [
  'Chad: Think you can beat me? My sports car versus whatever you drive. 7 checkpoints, 100 seconds. In a car.',
], [{ do: 'race', n: 7, time: 100, ride: 'drive', text: 'Out-race Chad: 7 checkpoints in a car or on a scooter' }],
['Chad: What?! My car is... my car is in the shop. That\'s why. Ugh.'], { xp: 900, stats: { cred: 3 }, money: 1500 });
M('c9-council', 9, 'Town Hall', 'mayor', 'community', { m: ['c9-dirt'] }, [
  'Mayor Tremblay: The council will hear you. Answer our questions well.',
], [{ do: 'quiz', at: 'giver', qs: QUIZ.civic, need: 3, text: 'Speak at the council meeting' }],
['Mayor: A compelling case. The final vote is at the Charity Gala.'], { xp: 800, stats: { smarts: 2, charm: 1 } });
M('c9-gala', 9, 'Charity Gala', 'mayor', 'community', { m: ['c9-council'] }, [
  'Mayor: The gala is black tie. Style 15 and a donation of $10,000 for the park fund, and the council is yours.',
], [{ do: 'stat', stat: 'style', n: 15, text: 'Reach Style 15 🕶️' }, { do: 'pay', money: 10000, at: 'hotel', text: 'Donate $10,000 at the gala ({place})' }, { do: 'dance', at: 'here', n: 12, text: 'Dance the night away' }],
['Mayor: The park is safe. The city thanks you.'], { xp: 2500, happy: 20, stats: { charm: 3 } });
M('c9-final', 9, 'Best Block in Town', 'rosa', 'bakery', { m: ['c9-gala'] }, [
  'Rosa: Chad has one last trick: the "Best Block" contest. The winner decides the park\'s future. We need 8 blocks, 3 businesses and a happy you.',
], [{ do: 'own', what: 'turf', n: 8, text: 'Own 8 blocks' }, { do: 'own', what: 'biz', n: 3, text: 'Own 3 businesses' }, { do: 'stat', stat: 'happy', n: 70, text: 'Be happy (70%+) 😊' },
  { do: 'talk', who: 'chad', at: 'hotel', text: 'Face Chad Moneybags', say: ['Chad: You... you actually won. The whole neighbourhood voted for you.', 'Chad: Fine. The park stays. Maybe... maybe I\'ll build a playground instead. Don\'t tell anyone I\'m nice.'] }],
['Rosa: You did it. You really did it. This neighbourhood is yours, {name}. It always was.', 'The Mayor hands you the 🗝️ Key to the City!'], { xp: 5000, money: 25000, happy: 30, items: { key_city: 1 }, stats: { cred: 5, charm: 3 } });
M('c9-penthouse', 9, 'Top of the World', 'priya', 'bank', { m: ['c7-tycoon'] }, [
  'Priya: You can afford it now. The penthouse at the top of the tallest building around. Go on.',
], [{ do: 'own', what: 'apt', n: 6, text: 'Buy the penthouse 🌇' }],
['Priya: Enjoy the view, tycoon.'], { xp: 5000, happy: 20 });
M('c9-supercar', 9, 'Need for Speed', 'dmitri', 'garage', { m: ['c9-race'] }, [
  'Dmitri: You beat Chad in THAT? Imagine you in a real sports car.',
], [{ do: 'buy', item: 'sports', text: 'Buy a sports car 🏎️' }],
['Dmitri: Zero to sixty in "oh my goodness". Drive safe.'], { xp: 3000, stats: { cred: 3, style: 3 } });
M('c9-legend', 9, 'Living Legend', 'max', 'home', { m: ['c9-final', 'c9-penthouse'] }, [
  'Max: Remember when you slept on my couch? Now you own half the block. Reach level 35 and you\'re a city legend.',
], [{ do: 'level', n: 35, text: 'Reach level 35 ⭐' }],
['Max: My cousin, the legend. Want your old couch back? For old times\' sake?'], { xp: 10000, happy: 25, money: 50000 });

// ---- Chapter 10: Around the Block (side stories)
const S = (id, title, giver, at, req, intro, steps, outro, reward) => M(id, 10, title, giver, at, req, intro, steps, outro, reward);
S('s-rosa-basil', 'Basil Emergency', 'rosa', 'bakery', { m: ['c2-groceries'] }, ['Rosa: No basil, no sauce! The window boxes on this street have the best basil. Find 3 bunches!'],
  [{ do: 'collect', what: 'herb', n: 3, near: 'here', text: 'Find 3 bunches of basil 🌿' }, { do: 'go', to: 'giver', text: 'Bring them to Rosa' }], ['Rosa: Now THAT is basil.'], { money: 45, xp: 120, rel: { rosa: 8 } });
S('s-rosa-bingo', 'Bingo Night', 'rosa', 'bakery', { m: ['c2-meatball'] }, ['Rosa: Bingo night! Walk me to {place}? My hip says no but my heart says B-12.'],
  [{ do: 'escort', who: 'rosa', to: 'community', speed: 3, text: 'Walk Rosa to bingo at {place} (she\'s slow!)' }], ['Rosa: I can feel it. Tonight I win the toaster.'], { money: 50, xp: 140, rel: { rosa: 12 } });
S('s-rosa-gossip', 'Gossip Run', 'rosa', 'bakery', { m: ['c2-flyers'] }, ['Rosa: Three of my friends need to hear the news. Which news? None of your business. Deliver these notes.'],
  [{ do: 'deliver', item: 'letter', to: 'addr', n: 3, text: 'Deliver 3 notes ({n} left)' }], ['Rosa: Perfect. Now the whole street will know by dinner.'], { money: 55, xp: 130, rel: { rosa: 8 } });
S('s-rosa-sauce', 'Sunday Sauce', 'rosa', 'bakery', { m: ['s-rosa-basil'] }, ['Rosa: Bring a jar of my Sunday sauce to Chef Tomás at {place}. He pretends he doesn\'t like it.'],
  [{ do: 'deliver', item: 'sauce', to: 'restaurant', n: 1, text: 'Deliver the sauce to {place}' }], ['Tomás (later): ...It is very good. Do not tell her.'], { money: 40, xp: 120, rel: { rosa: 6, tomas: 6 } });
S('s-kim-5k', 'Couch to 5K', 'kim', 'park', { m: ['c1-stretch'] }, ['Kim: Step one of being an athlete: move! Walk or run 2 km on your own two feet.'],
  [{ do: 'walk', m: 2000, text: 'Move 2 km on foot 👟' }], ['Kim: Look at those legs! Fitness up!'], { xp: 160, stats: { fit: 1.5 }, rel: { kim: 10 } });
S('s-kim-iron', 'Iron Will', 'kim', 'park', { m: ['c1-stretch'] }, ['Kim: Someone left dumbbells all over the neighbourhood. Bring back 5, that\'s a workout in itself.'],
  [{ do: 'collect', what: 'dumbbell', n: 5, text: 'Collect 5 dumbbells 🏋️' }], ['Kim: Strong! Come work out at a gym any time.'], { xp: 150, stats: { fit: 1 }, money: 30 });
S('s-kim-intervals', 'Sprint Intervals', 'kim', 'park', { m: ['s-kim-5k'] }, ['Kim: Intervals! 6 checkpoints, 70 seconds, on foot. No wheels!'],
  [{ do: 'race', n: 6, time: 70, ride: 'foot', text: 'Sprint 6 checkpoints on foot' }], ['Kim: Champion lungs!'], { xp: 220, stats: { fit: 2 }, rel: { kim: 15 } });
S('s-kim-marathon', 'Marathon Mindset', 'kim', 'park', { m: ['s-kim-intervals'] }, ['Kim: The big one. 5 km on foot. Take water breaks. Coffee counts as water. It does not, but fine.'],
  [{ do: 'walk', m: 5000, text: 'Move 5 km on foot 🏃' }], ['Kim: You\'re an athlete now. Officially. Want to be friends?'], { xp: 500, stats: { fit: 3 }, rel: { kim: 30 }, friend: 'kim' });
S('s-kim-gym', 'Gym Rat', 'kim', 'park', { m: ['s-kim-iron'] }, ['Kim: Time you two met. You, the gym. Gym, this is my friend. Lift to the beat, work the legs, then a sprint. No shortcuts!'],
  [{ do: 'go', to: 'gym', text: 'Go to {place} 🏋️' },   // a real workout since 2026-12-28 ("reach Fitness 8" was already true for most players)
    { do: 'dance', at: 'here', n: 14, speed: 1.05, title: '🏋️ Lift to the beat!', act: '🏋️ Start lifting', gain: 'fit', text: 'Lift to the beat: 14 reps, hit 10' },
    { do: 'count', key: 'sidejumps', n: 5, text: 'Leg day: 5 side jumps (hold A or D, press Space; phone: push sideways + ⤒)' },
    { do: 'count', key: 'lowrolls', n: 5, text: '5 low rolls (Shift + A or D, press Space; phone: push all the way sideways + ⤒)' },
    { do: 'race', n: 5, time: 65, ride: 'foot', text: 'The finisher: sprint 5 checkpoints on foot' }], ['Kim: Your speed is way up. Feel it?'], { xp: 300, money: 80, stats: { fit: 2 }, rel: { kim: 10 } });
S('s-prof-quiz', 'Pop Quiz', 'okafor', 'library', { m: ['c1-library'] }, ['Okafor: A little quiz, for fun. For fun! Do not panic.'],
  [{ do: 'quiz', at: 'giver', qs: QUIZ.trivia, need: 3, text: 'Answer the professor\'s quiz' }], ['Okafor: Excellent mind!'], { xp: 150, stats: { smarts: 1 }, rel: { okafor: 10 } });
S('s-prof-overdue', 'Overdue', 'okafor', 'library', { m: ['c1-library'] }, ['Okafor: Three books are overdue. Very overdue. Please return these reminders to the borrowers. Politely.'],
  [{ do: 'deliver', item: 'overdue', to: 'addr', n: 3, text: 'Deliver 3 overdue notices ({n} left)' }], ['Okafor: The books are back! Libraries run on trust and gentle reminders.'], { money: 50, xp: 140, rel: { okafor: 8 } });
S('s-prof-field', 'Field Trip', 'okafor', 'library', { m: ['s-prof-quiz'] }, ['Okafor: Learning happens outside too. Photograph a museum and a landmark for my class.'],
  [{ do: 'photo', of: 'museum', text: 'Photograph a museum or gallery 📸' }, { do: 'photo', of: 'landmark', text: 'Photograph a landmark 📸' }], ['Okafor: The students loved them.'], { xp: 200, stats: { smarts: 1 }, money: 40 });
S('s-prof-final', 'Final Exam', 'okafor', 'library', { m: ['s-prof-field'], stat: { smarts: 8 } }, ['Okafor: The final exam. Hard questions. Do your best.'],
  [{ do: 'quiz', at: 'giver', qs: QUIZ.smart, need: 4, text: 'Pass the final exam' }], ['Okafor: Top marks! I\'m proud to call you a friend.'], { xp: 500, stats: { smarts: 3 }, rel: { okafor: 30 }, friend: 'okafor' });
S('s-cop-purse', 'Purse Snatcher', 'bouchard', 'community', { m: ['c1-sleep'] }, ['Officer Bouchard: A thief just grabbed a purse near {place}! I\'m too slow. You\'re fast. Go!'],
  [{ do: 'chase', who: 'thief', at: 'here', time: 60, speed: 11, text: 'Catch the purse snatcher 🦹' }], ['Bouchard: Caught! The lady wants to give you a reward.'], { money: 80, xp: 180, stats: { cred: 1 }, rel: { bouchard: 15 } });
S('s-cop-lostkid', 'Lost Kid', 'bouchard', 'community', { m: ['s-cop-purse'] }, ['Bouchard: This little one lost their parents at the park. They\'re waiting at {place}. Walk the kid there?'],
  [{ do: 'escort', who: 'lostkid', to: 'park', speed: 4, text: 'Walk the lost kid to their parents at {place}' }], ['Bouchard: Happy tears all round. Good work.'], { money: 50, xp: 160, happy: 8, rel: { bouchard: 10 } });
S('s-cop-bike', 'Bike Thief', 'bouchard', 'community', { m: ['s-cop-purse', 'c3-bike'] }, ['Bouchard: Someone\'s riding off with a stolen bike. Faster than the last one. Use wheels!'],
  [{ do: 'chase', who: 'thief', at: 'here', time: 75, speed: 12.5, ride: 'bike', text: 'Catch the bike thief 🚲' }], ['Bouchard: The bike is back with its owner. You\'re a local hero.'], { money: 120, xp: 250, stats: { cred: 1 }, rel: { bouchard: 15 } });
S('s-cop-stakeout', 'Stakeout', 'bouchard', 'community', { m: ['s-cop-bike'] }, ['Bouchard: Graffiti vandals hit {place} at night. Stake it out between 22:00 and 2:00 and photograph them.'],
  [{ do: 'photo', of: 'spot', when: [22, 2], text: 'Stake out the spot and take a photo (22:00–2:00) 🌙' }], ['Bouchard: Caught on camera. Turns out it was raccoons. Very artistic raccoons.'], { money: 150, xp: 300, rel: { bouchard: 15 }, friend: 'bouchard' });
S('s-cop-keys', 'The Mayor\'s Keys', 'bouchard', 'community', { m: ['s-cop-stakeout'] }, ['Bouchard: Don\'t laugh. The mayor lost the keys to City Hall. Somewhere around here. Please find them before anyone finds out.'],
  [{ do: 'collect', what: 'key', n: 1, near: 'here', far: true, text: 'Find the lost keys 🔑' }], ['Bouchard: Phew. This never happened.'], { money: 200, xp: 300 });
S('s-noor-pigeon', 'Pigeon Portraits', 'noor', 'museum', { m: ['c4-noor'] }, ['Noor: I\'m doing a series called "Pigeons of the City". Get me a park shot, pigeons optional but encouraged.'],
  [{ do: 'photo', of: 'park', text: 'Photograph a park 🐦' }], ['Noor: Stunning. That pigeon has range.'], { money: 60, xp: 140, rel: { noor: 10 } });
S('s-noor-night', 'Night Lights', 'noor', 'museum', { m: ['c4-noor'] }, ['Noor: The city at night is magic. Photograph the tallest building between 21:00 and 5:00.'],
  [{ do: 'photo', of: 'tall', when: [21, 5], text: 'Photograph the tallest building at night 🌃' }], ['Noor: Every window a little story.'], { money: 90, xp: 200, rel: { noor: 10 }, stats: { style: 1 } });
S('s-noor-water', 'Reflections', 'noor', 'museum', { m: ['s-noor-pigeon'] }, ['Noor: Water makes everything twice as pretty. Find me some.'],
  [{ do: 'photo', of: 'water', text: 'Photograph water 🌊' }], ['Noor: This one goes on my wall.'], { money: 80, xp: 180, rel: { noor: 10 } });
S('s-noor-tour', 'Photo Marathon', 'noor', 'museum', { m: ['s-noor-water'] }, ['Noor: Photo marathon! A café, a cinema and a hotel, as fast as you can.'],
  [{ do: 'photo', of: 'cafe', text: 'Photograph a café ☕' }, { do: 'photo', of: 'cinema', text: 'Photograph a cinema or theatre 🎬' }, { do: 'photo', of: 'hotel', text: 'Photograph a hotel 🏨' }], ['Noor: Exhibition material. I\'m naming one after you.'], { money: 150, xp: 300, stats: { style: 1 } });
S('s-benny-donut', 'Donut Dash', 'benny', 'restaurant', { m: ['c4-benny'] }, ['Benny: Donuts are best fresh. Hit a bakery and then a café in 3 minutes. GO.'],
  [{ do: 'visit', kinds: ['bakery', 'cafe'], time: 180, text: 'Bakery then café in 3 minutes' }], ['Benny: Still warm! You\'re a legend.'], { money: 50, xp: 150, energy: 40, rel: { benny: 8 } });
S('s-benny-critic', 'Food Critic', 'benny', 'restaurant', { m: ['c4-recipe'] }, ['Benny: Help me review four places: a restaurant, fast food, an ice cream shop and a bakery.'],
  [{ do: 'visit', kinds: ['restaurant', 'fastfood', 'icecream', 'bakery'], text: 'Review 4 food spots' }], ['Benny: My readers say you have a great palate.'], { money: 100, xp: 250, rel: { benny: 10 }, energy: 60 });
S('s-benny-poutine', 'Poutine Pilgrimage', 'benny', 'restaurant', { m: ['s-benny-critic'] }, ['Benny: Every city has a dish. Find a fast food place and get me something legendary.'],
  [{ do: 'buy', item: 'poutine', text: 'Eat a poutine 🍛 at a fast food place' }], ['Benny: Cheese curds. Gravy. Joy.'], { money: 40, xp: 140, happy: 5 });
S('s-zoe-opener', 'Opening Act', 'zoe', 'lounge', { m: ['c4-vinyl'] }, ['Zoe: My opening dancer bailed. You\'re up. Harder routine this time.'],
  [{ do: 'dance', at: 'giver', n: 14, speed: 1.3, text: 'Open Zoe\'s show 🕺' }], ['Zoe: The crowd went WILD.'], { money: 150, xp: 250, stats: { charm: 1, style: 1 }, rel: { zoe: 10 } });
S('s-zoe-flyers', 'Gig Flyers', 'zoe', 'lounge', { m: ['c4-zoe'] }, ['Zoe: Spread the word: 4 flyers for my show to 4 doors.'],
  [{ do: 'deliver', item: 'flyers', to: 'addr', n: 4, text: 'Drop 4 gig flyers ({n} left)' }], ['Zoe: Sold out! Thanks to you.'], { money: 80, xp: 180, rel: { zoe: 8 } });
S('s-zoe-melody', 'The Lost Melody', 'zoe', 'lounge', { m: ['s-zoe-opener'] }, ['Zoe: I heard a melody in a dream and it scattered all over the city. Weird, I know. Find 5 notes 🎵.'],
  [{ do: 'collect', what: 'note', n: 5, near: 'here', text: 'Collect 5 lost notes 🎵' }], ['Zoe: That\'s it! That\'s the song! It\'s about you, kind of.'], { money: 120, xp: 260, stats: { charm: 1 } });
S('s-ollie-fetch', 'Fetch!', 'ollie', 'pet', { m: ['c2-walkies'] }, ['Ollie: Rex threw his tennis balls everywhere. Can dogs throw? Apparently. Find 4.'],
  [{ do: 'collect', what: 'ball', n: 4, near: 'here', text: 'Find 4 tennis balls 🎾' }], ['Ollie: Rex says thank you. In dog.'], { money: 40, xp: 140, rel: { ollie: 10 } });
S('s-ollie-escape', 'The Great Escape', 'ollie', 'pet', { m: ['s-ollie-fetch'] }, ['Ollie: Biscuit slipped the leash! Catch that pup!'],
  [{ do: 'chase', who: 'biscuit', at: 'here', time: 60, speed: 7.5, text: 'Catch Biscuit the runaway pup 🐶' }], ['Ollie: Got him! Biscuit loves you, you know.'], { money: 70, xp: 200, rel: { ollie: 15 }, stats: { fit: 0.5 } });
S('s-ollie-bones', 'Bone Appétit', 'ollie', 'pet', { m: ['s-ollie-escape'] }, ['Ollie: The shelter\'s bone delivery fell off the truck. 5 bones, somewhere out there.'],
  [{ do: 'collect', what: 'bone', n: 5, near: 'here', text: 'Collect 5 bones 🦴' }], ['Ollie: The dogs are throwing a party.'], { money: 80, xp: 180, rel: { ollie: 10 } });
S('s-jay-loot', 'Loot Boxes', 'jay', 'tech', { m: ['c4-jay'] }, ['Jay: Sticker packs are real-life loot boxes. Get 3 more for your album. Shops sell them, or find them lying around.'],
  [{ do: 'own', what: 'stickers', n: 12, text: 'Collect 12 different stickers 🎴' }], ['Jay: Your album is looking stacked.'], { xp: 200, items: { pack: 2 }, rel: { jay: 10 } });
S('s-jay-battery', 'Power Up', 'jay', 'tech', { m: ['s-jay-loot'] }, ['Jay: I\'m building a robot. It needs 4 batteries. Please don\'t ask what the robot is for.'],
  [{ do: 'collect', what: 'battery', n: 4, near: 'here', text: 'Find 4 batteries 🔋' }, { do: 'go', to: 'giver', text: 'Bring them to Jay' }], ['Jay: It lives! It... makes toast. Perfect toast.'], { money: 100, xp: 220, stats: { smarts: 1 } });
S('s-max-busk', 'Busking', 'max', 'home', { m: ['c4-zoe'] }, ['Max: My band is playing on the street and needs a dancer to draw a crowd. You in? At {place}.'],
  [{ do: 'dance', at: 'landmark', n: 10, text: 'Dance with Max\'s band at {place}' }], ['Max: We made $47 and a half! Here\'s your cut.'], { money: 60, xp: 180, rel: { max: 15 }, happy: 6 });
S('s-max-amp', 'Band Practice', 'max', 'home', { m: ['s-max-busk'] }, ['Max: I left my amp at my drummer\'s place. Bring it to our bassist? Bands are complicated.'],
  [{ do: 'deliver', item: 'amp', to: 'addr', n: 1, text: 'Deliver the guitar amp' }], ['Max: Rock on, cuz.'], { money: 50, xp: 140, rel: { max: 10 } });
S('s-max-gig', 'The Big Gig', 'max', 'home', { m: ['s-max-amp'] }, ['Max: We got a real gig! At {place}! Come hang out with me there, I\'m freaking out a little.'],
  [{ do: 'escort', who: 'max', to: 'lounge', text: 'Walk Max to the gig at {place} 🎸' }, { do: 'dance', at: 'here', n: 12, text: 'Rock the show' }], ['Max: That was the best night of my life. You\'re the best cousin. Best FRIEND.'], { money: 200, xp: 400, rel: { max: 30 }, friend: 'max', happy: 12 });
S('s-dmitri-parts', 'Grease Monkey', 'dmitri', 'garage', { m: ['c3-bike'] }, ['Dmitri: A delivery truck lost a box of parts all over the street. Find 4 for me.'],
  [{ do: 'collect', what: 'part', n: 4, near: 'here', text: 'Find 4 spare parts ⚙️' }], ['Dmitri: Every one of them. You have a mechanic\'s eye.'], { money: 70, xp: 160, rel: { dmitri: 10 } });
S('s-dmitri-test', 'Test Drive', 'dmitri', 'garage', { m: ['c3-scooter'] }, ['Dmitri: I tuned your scooter. Take it for a spin: 5 checkpoints, 60 seconds.'],
  [{ do: 'race', n: 5, time: 60, ride: 'drive', text: 'Test drive: 5 checkpoints on a scooter or in a car' }], ['Dmitri: Purrs like a kitten.'], { money: 100, xp: 220, rel: { dmitri: 10 } });
S('s-sam-florist', "Florist's Helper", 'sam', 'flowers', { m: ['c5-coffee'] }, ['Sam: Busy day! Can you deliver 3 bouquets for me? I\'ll make it up to you.'],
  [{ do: 'deliver', item: 'package', to: 'addr', n: 3, text: 'Deliver 3 bouquets ({n} left)' }], ['Sam: You\'re the best delivery person I\'ve ever kissed. Er. Had.'], { money: 70, xp: 180, rel: { sam: 10 } });
S('s-sam-movie', 'Movie Night', 'sam', 'flowers', { m: ['c5-ask'] }, ['Sam: Movie night! Walk me to {place}? You pick the film. Not the scary one.'],
  [{ do: 'escort', who: 'sam', to: 'cinema', text: 'Take Sam to {place} 🍿' }, { do: 'count', key: 'samfilm', n: 1, text: 'See a movie with Sam (E at the door, then pick Sam) 🎬' }], ['Sam: You picked the scary one. I knew you would.'], { xp: 220, rel: { sam: 15 }, happy: 10 });
S('s-sam-anniv', 'Anniversary', 'sam', 'flowers', { m: ['c8-wedding'] }, ['Sam (in a text): Happy anniversary!! Don\'t you dare forget. 💕'],
  [{ do: 'buy', item: 'necklace', text: 'Buy a necklace 📿' }, { do: 'escort', who: 'sam', to: 'restaurant', text: 'Anniversary dinner at {place}' }], ['Sam: You remembered! And the necklace! I love you.'], { xp: 600, rel: { sam: 20 }, happy: 15, items: { necklace: -1 } });
S('s-kid-icecream', 'Ice Cream Promise', 'sam', 'home', { m: ['c8-school'] }, ['{kid}: You PROMISED ice cream if I was good at the dentist. I was SO good.'],
  [{ do: 'escort', who: 'kid', to: 'icecream', text: 'Take {kid} for ice cream 🍦' }], ['{kid}: Best. Day. Ever.'], { xp: 300, happy: 12 });
S('s-kid-science', 'Science Fair', 'sam', 'home', { m: ['c8-school'] }, ['{kid}: My science fair project needs batteries and a library book! Help!'],
  [{ do: 'collect', what: 'battery', n: 3, near: 'here', text: 'Find 3 batteries 🔋' }, { do: 'go', to: 'library', text: 'Borrow a book at {place}' }, { do: 'go', to: 'home', text: 'Bring it all home' }], ['{kid}: First prize!! The volcano erupted AND made toast.'], { xp: 400, happy: 15, stats: { smarts: 1 } });
S('s-kid-kite', 'Up, Up and Away', 'sam', 'home', { m: ['c8-school'] }, ['{kid}: Can we fly a kite? Pleeeease?'],
  [{ do: 'buy', item: 'kite', text: 'Buy a kite 🪁 at a toy shop' }, { do: 'escort', who: 'kid', to: 'park', text: 'Fly it with {kid} at {place}' }], ['{kid}: It went SO high! Higher than a bird!'], { xp: 300, happy: 15, items: { kite: -1 } });
S('s-tourist', 'Lost Tourist', 'tourist', 'metro', { m: ['c1-coffee'] }, ['Tourist: Excuse me! I\'m trying to find a famous landmark here. My map is upside down. Or I am. Help?'],
  [{ do: 'escort', who: 'tourist', to: 'landmark', text: 'Guide the tourist to {place}' }], ['Tourist: Wonderful! Your city is lovely. Here, a tip!'], { money: 45, xp: 130, stats: { charm: 0.5 } });
S('s-grandpa', "Grandpa Walt's Walk", 'grandpa', 'park', { m: ['c1-rosa'] }, ['Walt: I used to deliver mail on these streets for forty years. Walk with me to {place}? Slowly. My knees are older than this neighbourhood.'],
  [{ do: 'escort', who: 'grandpa', to: 'post', speed: 2.5, text: 'Walk Grandpa Walt to {place} (slowly!)' }], ['Walt: Thank you, kid. Did I tell you about the time a goose chased me for six blocks? Another day.'], { money: 30, xp: 160, happy: 6, stats: { charm: 1 } });
S('s-busker', "Busker's Hat", 'busker', 'landmark', { m: ['c1-couch'] }, ['Mo: The wind blew my tip hat over and coins went everywhere! Help me find 10?'],
  [{ do: 'collect', what: 'coin', n: 10, text: 'Collect 10 coins for Mo 🪙' }], ['Mo: You\'re honest! Here\'s a song for you. *plays something lovely*'], { xp: 140, happy: 5, stats: { charm: 0.5 } });
S('s-pigeons', 'Pigeon Whisperer', 'grandpa', 'park', { m: ['s-grandpa'] }, ['Walt: Feeding the pigeons is my favourite thing. Buy a baguette and bring it to {place}.'],
  [{ do: 'buy', item: 'baguette', text: 'Buy a baguette 🥖' }, { do: 'go', to: 'park', text: 'Feed the pigeons at {place}' }], ['Walt: Look at them! Every single one is named Gerald.'], { xp: 140, happy: 8, items: { baguette: -1 } });
S('s-leaves', 'Autumn Leaves', 'noor', 'museum', { m: ['s-noor-pigeon'] }, ['Noor: I\'m making a collage. Find me 5 perfect leaves.'],
  [{ do: 'collect', what: 'leaf', n: 5, near: 'here', text: 'Collect 5 perfect leaves 🍁' }], ['Noor: Perfectly imperfect.'], { money: 70, xp: 160, rel: { noor: 8 } });
S('s-eggs', 'Golden Eggs', 'jay', 'tech', { m: ['s-jay-loot'] }, ['Jay: I hid 5 golden eggs around the neighbourhood as an ARG. Nobody found them. Can you?'],
  [{ do: 'collect', what: 'egg', n: 5, near: 'here', text: 'Find Jay\'s 5 golden eggs 🥚' }], ['Jay: You found them all! Prize: my eternal respect. And money.'], { money: 250, xp: 300 });
S('s-glitter', 'Glitter Bomb', 'zoe', 'lounge', { m: ['s-zoe-flyers'] }, ['Zoe: The party store exploded. Not literally. Glitter is everywhere. I want it back. Collect 6 piles!'],
  [{ do: 'collect', what: 'glitter', n: 6, near: 'here', text: 'Collect 6 piles of glitter ✨' }], ['Zoe: My set will SPARKLE.'], { money: 90, xp: 180, stats: { style: 1 } });
S('s-names', 'Hello, My Name Is', 'priya', 'bank', { m: ['c2-lemons'] }, ['Priya: Networking! Talk to 5 people on the street. Business is about people.'],
  [{ do: 'chat', n: 5, text: 'Chat with 5 people on the street 💬' }], ['Priya: See? Everybody knows a guy who knows a guy.'], { money: 60, xp: 150, stats: { charm: 1 } });
S('s-kai-spots', 'Spot Check', 'kai', 'park', { m: ['c4-kai'] }, ['Kai: Scout skate spots for me: snap 2 parks and a plaza... I mean, a landmark.'],
  [{ do: 'photo', of: 'park', text: 'Snap a park 🛹' }, { do: 'photo', of: 'landmark', text: 'Snap a landmark' }], ['Kai: Gnarly spots, dude.'], { money: 70, xp: 180, rel: { kai: 10 } });
S('s-kai-trick', 'Tre Flip Trial', 'kai', 'park', { m: ['s-kai-spots'] }, ['Kai: Board race. 7 checkpoints, 90 seconds. Only boards and scooters, no engines!'],
  [{ do: 'race', n: 7, time: 90, ride: 'ride', text: 'Board race: 7 checkpoints (skateboard, kick scooter or bike)' }], ['Kai: You\'re officially a skater now.'], { money: 120, xp: 260, stats: { cred: 2 } });
S('s-luna-mural', 'Masterpiece', 'luna', 'museum', { m: ['c6-block'] }, ['Luna: I\'m painting a giant mural. I need 8 spray cans and Style 8.'],
  [{ do: 'collect', what: 'spray', n: 8, text: 'Collect 8 spray cans 🎨' }, { do: 'stat', stat: 'style', n: 8, text: 'Reach Style 8' }], ['Luna: It\'s finished. It\'s you, by the way. On a skateboard.'], { money: 300, xp: 400, stats: { cred: 2, style: 1 } });
S('s-tomas-lesson', 'Cooking Lesson', 'tomas', 'restaurant', { m: ['c7-tomas'] }, ['Tomás: A cook must know his ingredients. Visit a grocery, a bakery and a fast food place. Taste. Learn.'],
  [{ do: 'visit', kinds: ['grocery', 'bakery', 'fastfood'], text: 'Taste-test 3 places' }, { do: 'quiz', at: 'giver', qs: QUIZ.coffee, need: 3, text: 'Answer Chef\'s questions' }], ['Tomás: Hm. You will do. Friend.'], { xp: 400, rel: { tomas: 30 }, friend: 'tomas' });
S('s-priya-network', 'Investor Pitch', 'priya', 'bank', { m: ['c7-laundry'] }, ['Priya: Investors want to meet you at {place}. Dress sharp. Style 10.'],
  [{ do: 'stat', stat: 'style', n: 10, text: 'Reach Style 10' }, { do: 'go', to: 'hotel', text: 'Meet investors at {place}' }, { do: 'quiz', at: 'here', qs: QUIZ.posh, need: 3, text: 'Charm the investors' }], ['Priya: They loved you. Money is on the way.'], { money: 5000, xp: 800, stats: { smarts: 1 } });
S('s-gym', 'Pump It Up', 'kim', 'park', { m: ['s-kim-gym'] }, ['Kim: Book a personal training session at a gym. I\'ll know if you skip it.'],
  [{ do: 'buy', item: 'workout', text: 'Do a personal training session 🏋️' }], ['Kim: Feel the burn!'], { xp: 150, money: 25 });
S('s-salon', 'Fresh Cut', 'max', 'home', { m: ['c5-meet'] }, ['Max: Cuz, that haircut. Go to a salon. For all our sakes.'],
  [{ do: 'buy', item: 'haircut', text: 'Get a haircut ✂️' }], ['Max: You look like a whole new person. A better one.'], { xp: 120 });
S('s-museum', 'Culture Vulture', 'okafor', 'library', { m: ['s-prof-quiz'] }, ['Okafor: Visit a museum. Properly. Buy a ticket and look at things.'],
  [{ do: 'buy', item: 'museum', text: 'Visit a museum 🏺' }], ['Okafor: And what did you learn? ...Good answer.'], { xp: 160, stats: { smarts: 0.5 } });
S('s-cinema', 'Popcorn Break', 'jay', 'tech', { m: ['c4-jay'] }, ['Jay: New movie\'s out! Watch it and tell me if it\'s good. No spoilers.'],
  [{ do: 'buy', item: 'movie', text: 'See a movie at a cinema 🍿' }], ['Jay: It was good?! I KNEW IT.'], { xp: 140, happy: 5, rel: { jay: 8 } });
S('s-pet', 'Purr-fect Companion', 'ollie', 'pet', { m: ['s-ollie-fetch'] }, ['Ollie: Have you considered a cat? They mostly ignore you, it\'s very relaxing.'],
  [{ do: 'buy', item: 'cat', text: 'Adopt a cat 🐈' }], ['Ollie: Look, it\'s ignoring you already. That means love.'], { xp: 300, happy: 10, rel: { ollie: 10 } });
S('s-stickers', 'Set Collector', 'jay', 'tech', { m: ['s-jay-loot'] }, ['Jay: Complete one full sticker set. Duplicates can be swapped in the album.'],
  [{ do: 'own', what: 'sets', n: 1, text: 'Complete a sticker set 🎴' }], ['Jay: Set bonus unlocked! Collect them all.'], { xp: 400, items: { pack: 3 } });
S('s-rich', 'High Roller', 'priya', 'bank', { m: ['c7-tycoon'] }, ['Priya: Let\'s see $100,000 in the bank. Well, in your pocket.'],
  [{ do: 'have', money: 100000, text: 'Have $100,000' }], ['Priya: Six figures! Shall we look at hotels?'], { xp: 3000, stats: { smarts: 2 } });
S('s-hotel', 'Five Stars', 'priya', 'bank', { m: ['s-rich'] }, ['Priya: The boutique hotel is for sale. $1.5 million. The final boss of business.'],
  [{ do: 'own', what: 'bizid', id: 'hotel', text: 'Buy the boutique hotel 🏨' }], ['Priya: Welcome to the top.'], { xp: 8000, happy: 20 });
S('s-night-owl', 'Night Owl', 'zoe', 'lounge', { m: ['c4-zoe'] }, ['Zoe: The city looks different at night. Meet me at {place} between 22:00 and 3:00.'],
  [{ do: 'go', to: 'lounge', when: [22, 3], text: 'Go to {place} late at night (22:00–3:00) 🌙' }, { do: 'dance', at: 'here', n: 10, text: 'Dance till late' }], ['Zoe: Now THAT was a night.'], { money: 80, xp: 220, happy: 10, rel: { zoe: 10 } });
S('s-early-bird', 'Early Bird', 'kim', 'park', { m: ['s-kim-5k'] }, ['Kim: Champions train at dawn. Meet me at {place} between 5:00 and 8:00.'],
  [{ do: 'go', to: 'park', when: [5, 8], text: 'Be at {place} at dawn (5:00–8:00) 🌅' }, { do: 'race', n: 4, time: 55, ride: 'foot', text: 'Dawn sprint: 4 checkpoints' }], ['Kim: The early bird gets the gains!'], { xp: 260, stats: { fit: 2 } });
S('s-metro', 'Underground', 'tourist', 'metro', { m: ['s-tourist'] }, ['Tourist: Which way is the metro? Can you show me two different stations? I want to ride them all!'],
  [{ do: 'visit', kinds: ['metro'], text: 'Visit a metro station' }, { do: 'photo', of: 'metro', text: 'Photograph a metro entrance 🚇' }], ['Tourist: Thank you! Metro stations are fast travel, did you know? Tap one to ride.'], { money: 40, xp: 150 });
// Hills (real heights from the Mapterhorn elevation map): the highest street near home, and an uphill race
S('s-hilltop', 'Top of the Hill', 'noor', 'museum', { m: ['c4-noor'] }, ['Noor: Every neighbourhood has a highest street. The light up there is different. Find it and bring me the view.'],
  [{ do: 'go', to: 'hilltop', text: 'Climb to {place} ⛰️' }, { do: 'photo', of: 'hilltop', text: 'Photograph the view from the top 📸' }],
  ['Noor: Look how far you can see! I\'m framing this one.'], { money: 60, xp: 220, happy: 8, stats: { fit: 1 }, rel: { noor: 10 }, sticker: 'hilltop' });
S('s-hill-race', 'King of the Hill', 'kai', 'park', { m: ['s-hilltop', 'c3-ollie'] }, ['Kai: Uphill race, dude. Every checkpoint is higher than the last. Board, kick scooter or bike. Your legs will hate you.'],
  [{ do: 'race', n: 4, time: 80, ride: 'ride', hill: true, text: 'Uphill race on wheels: 4 checkpoints, each one higher 🛹' }],
  ['Kai: You climbed that?! The ride down is the reward.'], { money: 120, xp: 300, stats: { fit: 1 }, rel: { kai: 10 }, sticker: 'cablecar' });

D.QUIZ = QUIZ; QUIZ.granny = [];   // hundreds more: cft-quiz-data.js
D.QUIZ_KEEP = 700;   // how many asked questions a save remembers

// Repeatable odd jobs (phone → Odd jobs). Generated each game day from these templates.
D.JOBS = [
  { t: 'Courier run', e: '📦', steps: [{ do: 'deliver', item: 'package', to: 'addr', n: 2, text: 'Deliver 2 packages ({n} left)' }], pay: [30, 60] },
  { t: 'Flyer drop', e: '📄', steps: [{ do: 'deliver', item: 'flyers', to: 'addr', n: 3, text: 'Drop 3 flyers ({n} left)' }], pay: [35, 70] },
  { t: 'Pizza delivery', e: '🍕', steps: [{ do: 'deliver', item: 'pizza', to: 'addr', n: 1, time: 120, text: 'Deliver a hot pizza in 2 minutes', late: ['🍕 The pizza went cold', 'They came and fetched it. Cold pizza is still pizza!'] }], pay: [40, 80] },
  { t: 'Dog walk', e: '🐕', steps: [{ do: 'escort', who: 'rex', to: 'park', text: 'Walk a dog to {place}' }], pay: [30, 55] },
  { t: 'Medicine run', e: '💊', steps: [{ do: 'go', to: 'pharmacy', text: 'Pick up medicine at {place}' }, { do: 'deliver', item: 'medicine', to: 'addr', n: 1, text: 'Deliver the medicine' }], pay: [45, 85] },
  { t: 'Coffee run', e: '☕', steps: [{ do: 'go', to: 'cafe', text: 'Pick up a coffee order at {place}' }, { do: 'deliver', item: 'package', to: 'addr', n: 1, time: 150, text: 'Deliver it while it\'s hot', late: ['☕ Now it\'s iced coffee', 'They came and fetched it, and quite liked it.'] }], pay: [35, 65] },
  { t: 'Lost & found', e: '🔍', steps: [{ do: 'collect', what: 'clue', n: 3, near: 'here', text: 'Find 3 lost items 🔍' }], pay: [40, 75] },
  { t: 'Survey', e: '📋', steps: [{ do: 'chat', n: 4, text: 'Interview 4 people on the street' }], pay: [30, 60] },
  { t: 'Photo gig', e: '📸', steps: [{ do: 'photo', of: 'landmark', text: 'Photograph {place}' }], pay: [35, 70] },
  { t: 'Hill climb', e: '⛰️', steps: [{ do: 'race', n: 4, time: 75, ride: 'foot', hill: true, text: 'Run uphill: 4 checkpoints, each one higher' }], pay: [40, 80] },
];

// What people on the street say (D.CHATTER, D.CHAOS.CHATTER, D.CHAOS.KIDS): cft-street-lines.js

D.TIPS = [
  'The gold arrow over your head points to your goal. The minimap shows everything around you.',
  'Hold Shift to sprint (it uses energy). Take it easy for a moment and most of it comes back; coffee, food and sleep fill it up.',
  'Press E near people, shops and markers. Press Tab for your phone. Press V to ride.',
  'Stat pickups (📚 🌹 🏋️ 🕶️ 🎨) each add a quarter point. Shops and classes add more.',
  'Businesses fill their till every hour. Visit them to collect, or hire a manager.',
  'Taking over a block: tag its 4 crew posters, then beat the boss.',
  'Metro entrances 🚇 are fast travel: ride to any station you\'ve visited.',
  'Happiness boosts your income. Homes, friends, family and fun all add to it.',
  'Each game day is 24 minutes. Rent is due at midnight; business income never stops.',
  'Press F to bonk. Monsters come out after dark and pop into coins. Bakeries sell baguettes. Just saying.',
  'Space twice is a double jump. Land on a parked car for a big bounce.',
  'Talk to strangers: say hi, tell a joke, or flirt. Sweethearts wait for you around town.',
  'Street folk remember kindness. Enough street hearts and they crown you.',
  'Made-up shops can be pranked. The owner will chase you. You are faster. Probably.',
  'Banana peels are not a hazard. They are a free speed boost.',
  'Better shoes and more Fitness make you faster, but each step adds a little less than the one before. Nobody outruns a tram. Almost nobody.',
  'A figment is tough until it misses you. Step aside, and for a few seconds it is wide open.',
  'R throws your hook at a wall. Q is the fire extinguisher. Hold the middle mouse button to change what is in your hand.',
  'A bad day? Phone → Campaign → call somebody. It gets quieter. That is what people are for.',
];

// ================================================================================================ the wacky update
// Silly weapons, monsters, street life (flirting, street folk, pranks, grudges) and random street events.
// cft-fun.js runs all of it; the data lives here.

// Two kinds of shop that only exist as made-up shops (the map has no such places).
D.KINDS.joke = { e: '🤡', n: 'Joke shop', fake: ['Ha Ha Hut', 'The Whoopee Emporium', 'Gag Reflex', 'Pranks a Lot', 'Rubber Chicken & Co.'], sells: ['w_chicken', 'w_noodle', 'w_plunger', 'fakenose', 'whoopee'] };
D.KINDS.fortune = { e: '🔮', n: 'Fortune teller', fake: ['Madame Zaza', 'The Third Eye', 'Mystic Mo', 'Tomorrow, Today'], sells: ['fortune', 'luckycharm'] };

// Weapons are gear for the "weapon" slot. dmg = hit points per bonk, reach in metres, knock = how far things fly,
// stun = seconds a monster stays dizzy, ranged: 'cone' (a blast in front) or 'shot' (flies until it hits).
// arc = how wide a swing sweeps (degrees, default 160; 360 = all round you), cd = seconds between swings (default 0.42),
// hits = most figments one swing hits (default 3). A swing draws its reach and arc (2026-11-19: "I want to see them have
// different ranges"): short and heavy (pan), long and narrow (yo-yo, selfie stick), wide (pillow, guitar), all round (tetherball).
Object.assign(D.ITEMS, {
  w_baguette: { n: 'Stale baguette', e: '🥖', p: 12, type: 'gear', slot: 'weapon', weapon: { dmg: 1, reach: 2.7, arc: 150, knock: 3, mesh: 'baguette', word: 'BONK!' } },
  w_chicken: { n: 'Rubber chicken', e: '🐔', p: 35, type: 'gear', slot: 'weapon', weapon: { dmg: 1, reach: 2.5, arc: 170, knock: 3, stun: 2.5, mesh: 'chicken', word: 'SQUEAK!' } },
  w_pillow: { n: 'Feather pillow', e: '🪶', p: 30, type: 'gear', slot: 'weapon', weapon: { dmg: 1, reach: 2.3, arc: 220, knock: 8, mesh: 'pillow', word: 'FLOOF!', puff: '🪶' } },
  w_noodle: { n: 'Pool noodle', e: '🏖️', p: 45, type: 'gear', slot: 'weapon', weapon: { dmg: 2, reach: 4.0, arc: 120, knock: 4, mesh: 'noodle', word: 'THWAP!' } },
  w_fish: { n: 'Frozen fish', e: '🐟', p: 60, type: 'gear', slot: 'weapon', weapon: { dmg: 2, reach: 2.2, arc: 140, knock: 4, mesh: 'fish', word: 'SLAP!' } },
  w_plunger: { n: 'Plunger of destiny', e: '🪠', p: 90, type: 'gear', slot: 'weapon', stats: { cred: 1 }, weapon: { dmg: 2, reach: 3.1, arc: 60, hits: 1, knock: 2, stun: 3, mesh: 'plunger', word: 'SHLOP!' } },
  w_blower: { n: 'Leaf blower', e: '🍃', p: 380, type: 'gear', slot: 'weapon', weapon: { dmg: 2, reach: 9, knock: 11, ranged: 'cone', mesh: 'blower', word: 'WHOOSH!', puff: '🍃' } },
  w_guitar: { n: 'Smashing guitar', e: '🎸', p: 650, type: 'gear', slot: 'weapon', stats: { cred: 1, style: 1 }, weapon: { dmg: 4, reach: 3.0, arc: 200, cd: 0.55, knock: 5, mesh: 'guitar', word: 'KERRANG!', puff: '🎵' } },
  w_bubble: { n: 'Bubble blaster', e: '🫧', p: 900, type: 'gear', slot: 'weapon', req: { lvl: 6 }, weapon: { dmg: 3, reach: 18, knock: 4, ranged: 'shot', mesh: 'bubble', word: 'BLOOP!', puff: '🫧' } },
  // more bonkers with very different reach (2026-11-19)
  w_pan: { n: 'Cast-iron frying pan', e: '🍳', p: 70, type: 'gear', slot: 'weapon', weapon: { dmg: 3, reach: 1.8, arc: 110, cd: 0.5, knock: 7, stun: 0.8, mesh: 'pan', word: 'BONNNG!' } },
  w_rosapan: { gift: true, n: 'Rosa\'s old frying pan', e: '🍳', p: 40, type: 'gear', slot: 'weapon', weapon: { dmg: 1.5, reach: 1.9, arc: 120, cd: 0.5, knock: 5, stun: 0.6, mesh: 'pan', word: 'BONNNG!' } },   // a gift (c2-groceries); she asks for it back in z-pan
  w_selfie: { n: 'Selfie stick', e: '🤳', p: 55, type: 'gear', slot: 'weapon', stats: { style: 1 }, weapon: { dmg: 1.3, reach: 4.6, arc: 40, hits: 2, knock: 3, stun: 0.6, mesh: 'selfie', word: 'CLICK!', puff: '✨' } },
  w_rake: { n: 'Garden rake', e: '🍂', p: 85, type: 'gear', slot: 'weapon', weapon: { dmg: 2, reach: 4.0, arc: 150, cd: 0.5, knock: 5, mesh: 'rake', word: 'SCRAAAPE!', puff: '🍂' } },
  w_yoyo: { n: 'Giant yo-yo', e: '🪀', p: 140, type: 'gear', slot: 'weapon', weapon: { dmg: 1.8, reach: 6.2, arc: 24, hits: 1, cd: 0.38, knock: 4, stun: 1.2, mesh: 'yoyo', word: 'YO-YO!' } },
  w_tether: { n: 'Tetherball on a rope', e: '🏐', p: 320, type: 'gear', slot: 'weapon', req: { lvl: 3 }, weapon: { dmg: 1.7, reach: 4.8, arc: 360, cd: 0.6, knock: 9, mesh: 'tether', word: 'WHIRL!' } },
  fakenose: { n: 'Fake nose and glasses', e: '🥸', p: 20, type: 'gear', slot: 'face', stats: { charm: 1, cred: 1 } },
  whoopee: { n: 'Whoopee cushion', e: '🎈', p: 8, type: 'gift', rel: 6 },
  fortune: { n: 'Your fortune', e: '🔮', p: 10, type: 'service', fortune: true },
  luckycharm: { n: 'Lucky rabbit sock', e: '🧦', p: 150, type: 'gear', slot: 'back', stats: { charm: 1, cred: 1 }, happy: 3 },
});
D.KINDS.bakery.sells.push('w_baguette');
D.KINDS.toys.sells.push('w_chicken', 'w_noodle');
D.KINDS.furniture.sells.unshift('w_pillow');
D.KINDS.grocery.sells.push('w_fish');
D.KINDS.hardware.sells.push('w_plunger', 'w_blower');
D.KINDS.music.sells.push('w_guitar');
D.KINDS.tech.sells.push('w_bubble', 'w_selfie');
D.KINDS.hardware.sells.push('w_pan');
D.KINDS.flowers.sells.push('w_rake');
D.KINDS.toys.sells.push('w_yoyo', 'w_tether');
D.SLAP = { dmg: 0.5, reach: 2.1, knock: 2, mesh: null, word: 'SLAP!' };   // bare hands

// Monsters ("figments": the city's noise taking shape, only you see them). hp, speed (m/s; your sprint beats all of them),
// atk = health you lose per hit (before armour), steal = coins grabbers take ([0, 0] = they only hit), coins = what pops out,
// w = spawn weight, night: only after dark, boss: one at a time, announced. Levels scale with yours and with the distance from home.
D.MONSTERS = {
  slime: { n: 'Sidewalk slime', e: '🟢', hp: 2, speed: 3.2, atk: 5, steal: [1, 4], coins: [3, 5], xp: 12, w: 10 },
  cone: { n: 'Cone gremlin', e: '🚧', hp: 2, speed: 5.2, atk: 5, steal: [1, 3], coins: [3, 5], xp: 14, w: 7 },
  bin: { n: 'Trash goblin', e: '🗑️', hp: 3, speed: 4.2, atk: 7, steal: [2, 6], coins: [4, 7], xp: 18, w: 7 },
  sock: { n: 'Lost-sock ghost', e: '🧦', hp: 3, speed: 3.7, atk: 6, steal: [2, 5], coins: [5, 7], xp: 20, w: 5, night: true },
  pigeon: { n: 'Pigeonzilla', e: '🐦', hp: 7, speed: 4.6, atk: 12, steal: [5, 12], coins: [11, 15], xp: 60, w: 1.2, size: 1.5, cash: true },
  blob: { n: 'King Blob', e: '👑', hp: 16, speed: 3.6, atk: 20, steal: [10, 25], coins: [22, 28], xp: 180, w: 0, boss: true, gem: true },
  duck: { n: 'Duck', e: '🦆', hp: 2, speed: 5, atk: 3, steal: [0, 0], coins: [1, 2], xp: 6, w: 0 },   // only in your nightmare (cft-camp.js duck)
  goose: { n: 'Furious goose', e: '🪿', hp: 4, speed: 6.6, atk: 4, steal: [1, 2], coins: [6, 8], xp: 30, w: 0 },
  rat: { n: 'Gutter rat', e: '🐀', hp: 2, speed: 6.4, atk: 4, steal: [1, 3], coins: [2, 4], xp: 10, w: 9 },
  raccoon: { n: 'Trash bandit', e: '🦝', hp: 3, speed: 5.6, atk: 6, steal: [3, 8], coins: [4, 7], xp: 18, w: 6 },
  wisp: { n: 'Static wisp', e: '👻', hp: 3, speed: 3.6, atk: 8, steal: [0, 0], coins: [4, 7], xp: 22, w: 5, night: true },
  cart: { n: 'Cart golem', e: '🛒', hp: 5, speed: 4.8, atk: 10, steal: [0, 0], coins: [6, 9], xp: 30, w: 4 },
  spider: { n: 'Cable spider', e: '🕷️', hp: 3, speed: 5.8, atk: 7, steal: [0, 0], coins: [4, 7], xp: 22, w: 5, night: true },
  worm: { n: 'Subway worm', e: '🪱', hp: 7, speed: 3.0, atk: 14, steal: [0, 0], coins: [8, 12], xp: 45, w: 2 },
  gargoyle: { n: 'Rooftop gargoyle', e: '🗿', hp: 6, speed: 4.4, atk: 12, steal: [0, 0], coins: [8, 12], xp: 40, w: 2.5 },
  brute: { n: 'Brick brute', e: '🧱', hp: 9, speed: 3.2, atk: 18, steal: [0, 0], coins: [10, 15], xp: 60, w: 1.5, size: 1.3 },
};
// Same monster, a local name: hand-written for some cities (by map box), otherwise picked from these by where you live.
D.CITIES = [
  { id: 'montreal', n: 'Montréal', lat: [45.38, 45.72], lon: [-74.0, -73.45] }, { id: 'newyork', n: 'New York', lat: [40.48, 40.95], lon: [-74.3, -73.68] },
  { id: 'paris', n: 'Paris', lat: [48.78, 48.95], lon: [2.2, 2.48] }, { id: 'london', n: 'London', lat: [51.35, 51.65], lon: [-0.45, 0.25] },
  { id: 'riga', n: 'Riga', lat: [56.88, 57.05], lon: [23.95, 24.3] }, { id: 'tokyo', n: 'Tokyo', lat: [35.5, 35.85], lon: [139.5, 139.95] },
];
D.CITY_MONSTERS = {
  montreal: { slime: 'Slush Slurper', cone: 'Orange Cone Goblin', bin: 'Compost-Bin Gobbler', sock: 'Lost Mitten Ghost', pigeon: 'Grand Pigeon du Plateau', blob: 'King Poutine',
    goose: 'Goose of Doom', duck: 'Canard of Doubt', rat: 'Ruelle Rat', raccoon: 'Mountain Bandit', wisp: 'River Fog Wisp', cart: 'Dépanneur Cart Golem', spider: 'Hydro-Pole Spider',
    worm: 'Orange Line Worm', gargoyle: 'Church-Roof Gargoyle', brute: 'Triplex Brute' },
  newyork: { slime: 'Subway Slime', cone: 'Detour Cone Imp', bin: 'Bodega Bin Goblin', sock: 'Laundromat Ghost', pigeon: 'Big Apple Pigeon', blob: 'King Bagel',
    goose: 'Park Goose', duck: 'Pond Duck', rat: 'Pizza Rat', raccoon: 'Brooklyn Bandit', wisp: 'Steam-Vent Wisp', cart: 'Bodega Cart Golem', spider: 'Fire-Escape Spider',
    worm: 'Express-Track Worm', gargoyle: 'Skyscraper Gargoyle', brute: 'Brownstone Brute' },
  paris: { slime: 'Slime du Caniveau', cone: 'Bollard Gremlin', bin: 'Poubelle Goblin', sock: 'Lost Beret Ghost', pigeon: 'Bridge Pigeon', blob: 'King Croissant',
    goose: 'River Goose', duck: 'Seine Duck', rat: 'Catacomb Rat', raccoon: 'Boulevard Bandit', wisp: 'Seine Mist', cart: 'Market Cart Golem', spider: 'Balcony Spider',
    worm: 'Métro Worm', gargoyle: 'Cathedral Gargoyle', brute: 'Limestone Brute' },
  london: { slime: 'Drizzle Slime', cone: 'Roadworks Imp', bin: 'Wheelie-Bin Goblin', sock: 'Lost Brolly Ghost', pigeon: 'Square Pigeon', blob: 'King Pudding',
    goose: 'Pond Goose', duck: 'Serpentine Duck', rat: 'Tube Rat', raccoon: 'Urban Fox Bandit', wisp: 'Pea-Souper Wisp', cart: 'Market Barrow Golem', spider: 'Chimney Spider',
    worm: 'Deep-Line Worm', gargoyle: 'Abbey Gargoyle', brute: 'Terrace Brute' },
  riga: { slime: 'River Slime', cone: 'Cobble Cone Imp', bin: 'Courtyard Bin Goblin', sock: 'Lost Mitten Ghost', pigeon: 'Old Town Pigeon', blob: 'King Rye Bread',
    goose: 'Canal Goose', duck: 'Canal Duck', rat: 'Market-Hall Rat', raccoon: 'Art Nouveau Bandit', wisp: 'Baltic Fog Wisp', cart: 'Market Cart Golem', spider: 'Spire Spider',
    worm: 'Tram-Track Worm', gargoyle: 'Black-Cat Gargoyle', brute: 'Wooden-House Brute' },
  tokyo: { slime: 'Rainy-Season Slime', cone: 'Roadwork Cone Imp', bin: 'Konbini Bin Goblin', sock: 'Lost Umbrella Ghost', pigeon: 'Shrine Pigeon', blob: 'King Mochi',
    goose: 'Moat Goose', duck: 'Moat Duck', rat: 'Alley Rat', raccoon: 'Tanuki Bandit', wisp: 'Neon Wisp', cart: 'Vending Cart Golem', spider: 'Wire Spider',
    worm: 'Loop-Line Worm', gargoyle: 'Shrine-Roof Gargoyle', brute: 'Concrete Brute' },
};
D.MONSTER_LOCAL = {
  slime: ['Sidewalk Slime', 'Puddle Slurper', 'Drain Ooze', 'Gutter Gloop'], cone: ['Cone Gremlin', 'Detour Imp', 'Roadblock Goblin', 'Pylon Pest'],
  bin: ['Trash Goblin', 'Bin Gobbler', 'Rubbish Grub', 'Dumpster Imp'], sock: ['Lost-Sock Ghost', 'Odd-Glove Ghost', 'Laundry Spook', 'Missing-Mitten Ghost'],
  pigeon: ['Pigeonzilla', 'Mega Pigeon', 'Colossal Coo', 'Pigeon Prime'], blob: ['King Blob', 'Emperor Ooze', 'Grand Gloop', 'Sovereign Slime'],
  duck: ['Duck', 'Another Duck', 'One More Duck', 'Also a Duck'],
  goose: ['Furious Goose', 'Honk Beast', 'Goose of Grudges', 'Hissing Goose'], rat: ['Gutter Rat', 'Alley Rat', 'Sewer Scamp', 'Curb Rat'],
  raccoon: ['Trash Bandit', 'Masked Bandit', 'Bin Burglar', 'Night Bandit'], wisp: ['Static Wisp', 'Fog Wisp', 'Streetlight Wisp', 'Hum Wisp'],
  cart: ['Cart Golem', 'Trolley Golem', 'Rogue Cart', 'Wonky-Wheel Golem'], spider: ['Cable Spider', 'Wire Weaver', 'Pole Spider', 'Gutter Spider'],
  worm: ['Subway Worm', 'Tunnel Worm', 'Manhole Worm', 'Pipe Worm'], gargoyle: ['Rooftop Gargoyle', 'Ledge Gargoyle', 'Cornice Gargoyle', 'Gutter-Spout Gargoyle'],
  brute: ['Brick Brute', 'Masonry Brute', 'Rubble Brute', 'Wall Brute'],
};
// metro guardians: a big monster at every station entrance; beat it and the station joins your metro network
D.GUARDIANS = { stairs: 'Out-of-Order Escalapede', stoplight: 'Signal-Failure Cyclops', brute: 'Turnstile Titan', worm: 'Tunnel Wyrm', gargoyle: 'Platform Gargoyle', cart: 'Rush-Hour Juggernaut', spider: 'Escalator Weaver',
  slime: 'Platform Puddle', rat: 'Third-Rail Rat King', cone: 'Track-Work Warden', bin: 'Lost-and-Found Gobbler', raccoon: 'Fare Dodger' };   // the small ones guard until you meet the big ones (cft-foes.js)
// what passers-by say when you fight things they can't see (kindly)
D.STATIC_LINES = ['Nice moves!', 'Ooh, karate?', 'Rough day? Hang in there.', 'You good? You\'ve got this.', 'Is that a new workout? Looks great!', 'Whatever it is, you won.'];
D.MONSTER_LINES = ['Blorp!', 'Grrr!', 'Mine! MINE!', 'Coins... coooins...', 'Boo!', 'Nom nom nom', 'Rawr (small)', 'Gimme!'];
D.MONSTER_LINES.push('Bzzzt...', '*static*', 'You can\'t ignore me!', 'Hssss!');
D.MONSTER_TITLES = [[1, 'Monster bonker'], [10, 'Night watch'], [30, 'Slime time'], [75, 'Monster hunter'], [150, 'Legend of the night shift']];

// Shenanigans with strangers
D.CRUSH_NAMES = ['Alex', 'Robin', 'Charlie', 'Jules', 'Sacha', 'Camille', 'Morgan', 'Remy', 'Noa', 'Elliot', 'Dominique', 'Frankie', 'Jordan', 'Ari', 'Sky', 'Rowan',
  'Quinn', 'Maxime', 'Lou', 'Andrea', 'Riley', 'Casey', 'Jamie', 'Taylor', 'Avery', 'Devon', 'Kit', 'Sasha', 'Blake', 'Harper', 'Emery', 'Marlo'];
D.FLIRT = {
  lines: [
    'Are you a parking ticket? Because you\'ve got "fine" written all over you.',
    'Is your name Wi-Fi? Because I\'m feeling a connection.',
    'Do you have a map? I keep getting lost in your eyes. (I do have a minimap, though.)',
    'If you were a pickup, you\'d be a gem.',
    'Are you from this neighbourhood? Because you just raised its property value.',
    'I\'d cross a street on a red light for you. Looking both ways, obviously.',
    'Are you a coin? Because I\'d run across town to pick you up.',
    'Nonna Rosa told me to find someone nice. Hi.',
  ],
  yes: ['Ha! Okay, that was terrible. I love it. 💕', 'Smooth. Come find me later.', 'You\'re ridiculous. Here\'s my number.', 'Oh no. That worked on me.', 'Stop it. (Don\'t stop.)', '*blushes in pedestrian*'],
  no: ['Wow. No.', 'I have a pigeon to feed. Bye.', 'Did that ever work on anyone?', 'I\'m calling my mother to tell her about this.', 'Ha. Ha. No.', 'Try that again when you\'ve showered.'],
  taken: ['Your {pt} is RIGHT THERE.', 'Aren\'t you with someone? Shoo.'],
  sweet: ['There\'s my favourite person!', 'I was hoping you\'d walk by.', 'Look who it is. 💕', 'I saved you a smile.', 'You again! Good.', 'My day just got better.'],
  miss: ['Oh. You remember I exist?', 'It\'s been days...', 'I almost gave your nickname to my plant.'],
  date: ['That was lovely.', 'Best. Walk. Ever.', 'Same time tomorrow?', 'You make this street look good.'],
  drama: ['WHO IS THAT?!', 'So I\'m "the only one", huh?!', 'You said you were at the LIBRARY!', 'Hold my handbag. Actually, no: FEEL my handbag!'],
  gone: '{n} moved on and gave your nickname to a houseplant.',
};
// married (2026-12-30): the sweethearts card is about one person now, and flirting costs you half your health
D.MARRIED = {
  market: ['Off the market, and the market is sulking.', 'You stopped looking the day you found the best one.', 'One heart, one address, two toothbrushes.', 'Somebody out there picks you again every single morning.', 'Taken. Gladly, loudly and for good.', 'The search is over. You won.', 'Two people, one blanket, endless negotiations.', 'You two are why the street believes in love.', 'Retired from flirting, undefeated.'],
  ring: ['Your wedding ring bites. Half your health, gone.', 'Zap! The ring remembers your vows better than you do. Half your health, gone.', 'The ring gets hot. Very hot. Half your health, gone.'],
  them: ['Is that a wedding ring? Go home!', 'That ring just moved. I am leaving.', 'Aren\'t you married? Go and flirt with them!', 'I was AT your wedding!'],
};
D.CRUSH_TITLES = [[1, 'Has a crush'], [3, 'Heartthrob'], [5, 'Casanova of the block'], [8, 'Legend of love']];
D.JOKES = [
  ['Why did the pigeon cross the road?', 'It was the chicken\'s day off.'], ['What do you call a fake noodle?', 'An impasta.'],
  ['Why don\'t buildings ever get lost?', 'They always know their storey.'], ['What\'s a traffic light\'s favourite food?', 'Jam.'],
  ['Why was the sidewalk so calm?', 'It was grounded.'], ['How does a taxi apologise?', 'It says "my bad" and charges you anyway.'],
  ['What did the lamp post say to the dog?', 'Not again.'], ['Why did the banana go to the doctor?', 'It wasn\'t peeling well.'],
  ['What do slimes study at school?', 'Goo-ography.'], ['Why did the bicycle fall over?', 'It was two-tired.'],
];
D.JOKE_REPLIES = { good: ['HAHA! Stop!', 'Okay that got me.', '*snort*', 'I\'m telling everyone that one.', 'Ha! Classic.'], bad: ['...', 'I don\'t get it.', 'My grandpa tells that one.', 'Boo.'] };
D.BONKED = ['Hey! Rude!', 'OW! What was that for?!', 'Did you just... with a BAGUETTE?', 'My lawyer will hear about this!', 'Unbelievable.', 'I\'m telling my mom!', 'Not the hair!'];
D.PILLOW_FIGHT = ['Pillow fight!!', 'Hahaha! Again!', 'Oh it\'s ON.', 'Feathers everywhere!'];

// Street folk: neighbours without a roof. Help them (coins, food, time) and they remember. Never the butt of the joke.
D.STREETFOLK = [
  { id: 'marcel', n: 'Marcel', e: '🎷', hi: 'Spare a coin for a retired saxophone legend?', story: ['I played every club on this street. The clubs are condos now. The saxophone is a lamp.', 'One night a goose walked on stage. Best duet of my life.'], look: { beard: true, beanie: 0x24324a, coat: 0x5b4636 } },
  { id: 'dolores', n: 'Dolores', e: '🐈', hi: 'Chairman Meow and I accept coins, tuna and compliments.', story: ['The cat is the brains of this operation. I\'m just the legs.', 'I used to run a bookshop. I still give recommendations. Free. Unstoppable.'], look: { long: true, hair: 0xd9d4cc, coat: 0x9b2c4f, scarf: 0xf2b134 } },
  { id: 'ray', n: 'Captain Ray', e: '⚓', hi: 'Ahoy! Any change for an old sailor on dry land?', story: ['Thirty years at sea. Never once saw a sea monster. Moved here: pigeons everywhere.', 'A lamp post is just a lighthouse that gave up.'], look: { beard: true, hat: 0x24324a, coat: 0x2b4c7e } },
  { id: 'pete', n: 'Poet Pete', e: '📜', hi: 'A coin for a poem? Refunds in haiku only.', story: ['Roses are red, rent is absurd, I live outside, so does that bird.', 'I rhymed "orange" once. Nobody was there. I think about it every day.'], look: { glasses: true, beanie: 0x7b52c7, scarf: 0xef6aa5 } },
  { id: 'tina', n: 'Big Tina', e: '♟️', hi: 'Got a dollar? I\'ll teach you a chess opening. Got two? I\'ll let you win.', story: ['Undefeated on this corner since the spring. A pigeon came close.', 'Life is like chess. I\'m currently in the endgame with a very good knight.'], look: { long: true, beanie: 0xe8453c, coat: 0x1f2937 } },
  { id: 'gus', n: 'Old Gus', e: '🐦', hi: 'The pigeons and I would appreciate a small donation.', story: ['I know every pigeon by name. That one is Kevin. They are all Kevin.', 'People walk past. Pigeons never do. Loyal birds.'], look: { beard: true, hair: 0xd9d4cc, hat: 0x5b4636, coat: 0x6b7280 } },
  { id: 'mags', n: 'Mags', e: '🧶', hi: 'A coin, dear? I\'ll knit you into my will.', story: ['I knit scarves for the lamp posts. They look cold.', 'Forty years a seamstress. Now I mend whatever walks by. Hold still.'], look: { long: true, hair: 0xd9d4cc, glasses: true, coat: 0xc084fc, scarf: 0x2f9e6e } },
  { id: 'lint', n: 'Professor Lint', e: '🧦', hi: 'Any spare change, or better, spare socks? Singles only.', story: ['I study the migration of lost socks. They go north. Nobody believes me.', 'The ghosts at night? Socks. All socks. I\'ve published.'], look: { glasses: true, beard: true, beanie: 0xf2b134, coat: 0x3aa6b9 } },
  { id: 'sunny', n: 'Sunny', e: '🌞', hi: 'Morning! Or evening! Either way: a coin would make it sunnier.', story: ['Best view in the city, this bench. And no rent. You should see my skylight.', 'I give out free compliments. You have excellent posture.'], look: { hat: 0xf2b134, coat: 0xff8a3d } },
  { id: 'duchess', n: 'The Duchess', e: '🛒', hi: 'One may approach the cart. Tributes of coin are customary.', story: ['This cart has four wheels and a throne. Name another vehicle that does.', 'I was nearly royalty once. The paperwork was dreadful.'], look: { long: true, hair: 0x8a8a8a, coat: 0x7b52c7, scarf: 0xf4f1ea } },
];
D.FOLK_THANKS = ['Bless you, friend.', 'You\'re one of the good ones.', 'That\'s dinner sorted!', 'The street remembers.', 'Thank you. Truly.', 'May your coins be many and your socks dry.'];
D.FOLK_SNUB = ['No worries. Have a good one.', 'Next time, maybe.', 'Mind the puddles.', 'Fair enough.'];
D.FOLK_RUDE = ['Charming.', 'And a good day to you too, sunshine.', 'The pigeons heard that.'];
D.FOLK_TITLES = [[0, 'Stranger'], [3, 'Friendly face'], [8, 'Friend of the street'], [16, 'Street saint'], [28, 'Royalty in waiting'], [40, 'Crowned']];
D.CROWN_AT = 40;
D.FOLK_KING = ['All hail!', 'Your Majesty!', 'Long live the crown!', '*bows with great ceremony*', 'Looking regal today!', 'The corner is yours, boss.'];

// Pranks on made-up shops (never on real places from the map). The owner chases you; you are always a bit faster.
D.PRANKS = [
  { id: 'bell', t: '🔔 Ring the bell forty times and run', gain: { cred: 0.15 }, xp: 15 },
  { id: 'samples', t: '🧀 Eat every single free sample', gain: { energy: 30 }, xp: 15 },
  { id: 'sign', t: '🪧 Flip the sign to "CLOSED: GOOSE INSIDE"', gain: { cred: 0.25 }, xp: 20 },
  { id: 'moonwalk', t: '🕺 Moonwalk through the shop, knocking nothing over (mostly)', gain: { charm: 0.15, happy: 3 }, xp: 20 },
];
D.KEEPER_LINES = {
  bakery: ['COME BACK HERE, YOU CROUTON!', 'I\'ll knead you into next week!'], cafe: ['I will DECAF you!', 'No more loyalty stamps for you!'],
  restaurant: ['You\'re off the menu!', 'Get back here and face the dessert!'], grocery: ['Clean-up on aisle YOU!', 'That\'s a paddlin\'!'],
  flowers: ['I\'ll put you in a vase!', 'Petal pusher!'], books: ['Overdue! OVERDUE!', 'I will shush you so hard!'],
  joke: ['Not funny! Okay, a little funny! COME BACK!', 'I INVENTED that prank!'], salon: ['Bad hair day incoming!', 'I\'ll give you bangs!'],
  any: ['HEY! YOU!', 'Get back here!', 'I know your face!', 'My shop! My beautiful shop!', 'You\'ll pay for that! Literally!', 'STOP! In the name of retail!'],
};
// what they shout from the door before they set off (cft-fun updateChasers), then they count to three (D.TUNE.keeper)
D.KEEPER_COMING = ['Right. I am coming out there!', 'Apron on. Rolling pin ready. HERE I COME!', 'I\'m coming out! I am giving you a head start!', 'Attention, street! I am about to chase somebody!', 'Do NOT move! Okay, you can move. I\'m coming!'];
D.KEEPER_GO = ['THREE!', 'TWO!', 'ONE!'];
D.KEEPER_GIVEUP = ['*wheeze* ...next time...', 'I\'m too old for this.', 'You\'re banned! BANNED!', 'I\'ll remember that face!'];   // after a prank
// a grumpy competitor: you did nothing wrong, so nobody is banned and nothing costs money
D.RIVAL_SHOUT = ['Two shops! ONE street! Do the maths!', 'I was here FIRST! By a week!', 'My cousin buys from YOU now! My COUSIN!', 'Your sign is nicer than mine and I HATE it!'];
D.RIVAL_GIVEUP = ['*wheeze* ...may the best shop win...', 'Fine! Healthy competition! Hmph!', 'I left the till open. BYE.', 'Nice shop, by the way. ...I said nothing!'];
D.RIVAL_LINES = ['YOU! You\'re stealing my customers!', 'There\'s the competition! Get \'em!', 'Your {biz} is ruining me!'];
// which made-up shops see you as the competition, once you own a business
D.RIVALS = { coffee: 'cafe', lemonade: 'icecream', foodtruck: 'fastfood', pizzeria: 'restaurant', sushi: 'restaurant', bistro: 'restaurant', laundromat: 'laundry',
  salon: 'salon', phonefix: 'tech', gym: 'gym', karaoke: 'lounge', bikeshop: 'bike', hotel: 'hotel' };

// Fortunes (the fortune teller): text + what happens (cft-fun.js reads `do`)
D.FORTUNES = [
  { t: 'I see... money. On the ground. Quite near.', do: 'coins' }, { t: 'A great bird approaches. It is furious.', do: 'goose' },
  { t: 'Love is in the air. Or pollen. Your charm grows.', do: 'charm' }, { t: 'Beware the wobbling ones tonight.', do: 'slimes' },
  { t: 'The stars say: you are lucky today. Also, hydrate.', do: 'sticker' }, { t: 'Visitors. From very far. Look up.', do: 'ufo' },
  { t: 'You will walk very fast for a while. Don\'t ask why.', do: 'speed' }, { t: 'Your future is... sticky. I see a slide.', do: 'peels' },
];

// What the made-up shops along the streets are. W.makeShop picks by weight; names come from D.shopName.
D.SHOP_MIX = [['cafe', 9], ['restaurant', 8], ['fastfood', 6], ['bakery', 6], ['grocery', 8], ['clothes', 6], ['flowers', 3], ['books', 3], ['tech', 3], ['pharmacy', 3],
  ['salon', 4], ['gym', 2], ['toys', 3], ['gift', 3], ['music', 2], ['pet', 2], ['hardware', 2], ['laundry', 3], ['icecream', 3], ['lounge', 3], ['furniture', 2],
  ['bike', 2], ['jewelry', 1], ['joke', 4], ['fortune', 2], ['bank', 1]];
const NAME_A = ['Happy', 'Lucky', 'Golden', 'Little', 'Big', 'Funky', 'Cosmic', 'Sunny', 'Sleepy', 'Fancy', 'Wobbly', 'Royal', 'Turbo', 'Velvet', 'Crispy', 'Jolly', 'Mighty', 'Purple', 'Disco', 'Humble', 'Sneaky', 'Electric', 'Dizzy', 'Grand'];
const NAME_B = {
  cafe: ['Bean', 'Mug', 'Roast', 'Cup', 'Drip'], restaurant: ['Fork', 'Table', 'Plate', 'Spoon', 'Kitchen'], fastfood: ['Burger', 'Fry', 'Taco', 'Nugget', 'Hot Dog'],
  bakery: ['Crumb', 'Bun', 'Loaf', 'Croissant', 'Oven'], grocery: ['Basket', 'Pantry', 'Market', 'Carrot', 'Corner'], clothes: ['Thread', 'Closet', 'Hanger', 'Sock', 'Button'],
  flowers: ['Petal', 'Tulip', 'Bloom', 'Daisy', 'Stem'], books: ['Page', 'Chapter', 'Bookworm', 'Shelf', 'Comma'], tech: ['Pixel', 'Gizmo', 'Byte', 'Widget', 'Robot'],
  pharmacy: ['Remedy', 'Tonic', 'Plaster', 'Pill'], salon: ['Scissors', 'Curl', 'Comb', 'Fringe'], gym: ['Dumbbell', 'Flex', 'Sweat', 'Burpee'], toys: ['Yo-Yo', 'Teddy', 'Kite', 'Marble'],
  gift: ['Trinket', 'Ribbon', 'Souvenir', 'Knick-Knack'], music: ['Banjo', 'Vinyl', 'Kazoo', 'Chord'], pet: ['Paw', 'Whisker', 'Biscuit', 'Hamster'], hardware: ['Hammer', 'Bolt', 'Wrench', 'Nail'],
  laundry: ['Bubble', 'Suds', 'Sock', 'Spin'], icecream: ['Scoop', 'Sprinkle', 'Cone', 'Sundae'], lounge: ['Owl', 'Groove', 'Neon', 'Flamingo'], furniture: ['Sofa', 'Nest', 'Cushion', 'Lamp'],
  bike: ['Spoke', 'Pedal', 'Wheelie', 'Sprocket'], jewelry: ['Carat', 'Sparkle', 'Gem'], joke: ['Whoopee', 'Giggle', 'Chicken', 'Honk'], fortune: ['Eye', 'Tarot', 'Comet', 'Crystal'], bank: ['Piggy', 'Penny', 'Vault'],
};
D.shopName = function (kind, r) { // r: 0..1, steady for a building
  const k = D.KINDS[kind], n = Math.floor(r * 1000);
  if (kind === 'hearton') return 'Tom Hearton\'s';  // one chain, one name, everywhere
  if (n % 3 === 0 && k.fake.length) return k.fake[n % k.fake.length];
  const b = NAME_B[kind] || [k.n];
  return (n % 2 ? 'The ' : '') + NAME_A[n % NAME_A.length] + ' ' + b[Math.floor(n / 7) % b.length];
};
// Sign colours per kind of place (the 3D boards on the buildings)
D.SIGN_COLS = { cafe: '#8a5a3c', restaurant: '#b3261e', fastfood: '#e8590c', bakery: '#c2772b', icecream: '#e64980', lounge: '#5f3dc4', grocery: '#2f9e44', clothes: '#1c7ed6',
  flowers: '#d6336c', books: '#5c4033', library: '#364fc7', tech: '#1f2937', pharmacy: '#0ca678', school: '#e67700', park: '#2b8a3e', cinema: '#862e9c', museum: '#495057',
  clinic: '#0b7285', bank: '#2b3a67', post: '#c92a2a', salon: '#c2255c', bike: '#087f5b', garage: '#5c5f66', community: '#7048e8', gym: '#d9480f', stadium: '#1864ab',
  landmark: '#a67c00', music: '#9c36b5', jewelry: '#0c8599', toys: '#f08c00', pet: '#74b816', furniture: '#846358', gift: '#e03131', hotel: '#3b5bdb', laundry: '#1098ad',
  hardware: '#e8590c', metro: '#1971c2', joke: '#f76707', fortune: '#6741d9' };

// Random things that happen on the street. w = weight, night/day limits, min level.
D.EVENTS = [
  { id: 'moneyrain', n: '💸 A money truck hit a pothole!', sub: 'Coins all over the street. Grab them!', w: 6 },
  { id: 'flashmob', n: '🕺 Flash mob!', sub: 'Everyone is dancing. Join in (E)!', w: 5, day: true },
  { id: 'ufo', n: '🛸 What is THAT?', sub: 'Something is hovering nearby. Stand in the beam!', w: 3 },
  { id: 'goose', n: '🪿 A goose has chosen you.', sub: 'Run, or bonk it. Good luck either way.', w: 4, day: true },
  { id: 'slimes', n: '🟢 Slime alert!', sub: 'A wobble of slimes is loose on the street.', w: 4, day: true },
  { id: 'crate', n: '🪂 Mystery crate incoming!', sub: 'It\'s floating down nearby. Be there when it lands.', w: 5 },
  { id: 'dogs', n: '🐕 You smell like bacon.', sub: 'Every dog on the block wants to be your friend.', w: 3, day: true },
  { id: 'pigeonzilla', n: '🐦 PIGEONZILLA!', sub: 'A very large pigeon is stomping around. It has your coins on its mind.', w: 2, lvl: 3 },
];

// Feats: stickers you can't find, only earn
D.STICKER_SETS.push({ id: 'shenanigans', n: 'Shenanigans', feat: true, bonus: { stats: { cred: 2, charm: 2 } }, bonusText: '+2 Street cred, +2 Charm',
  items: [['bonker', '👾', 'Monster bonker'], ['cardcrown', '🤴', 'Cardboard crown'], ['heartthrob', '💘', 'Heartthrob'], ['prankster', '🤡', 'Prankster'], ['abducted', '🛸', 'Close encounter'], ['goosed', '🪿', 'Goose survivor']] });


// More side stories (chapter 10). Step "count": a counter rises by n (or, with abs, reaches n): bonks, helped, flirts,
// escapes, slides, bounces, ufos, boss, sweet (sweethearts right now), crowned, weapons (owned).
S('s-armed', 'Armed and Ridiculous', 'dmitri', 'garage', { m: ['c1-couch'] }, ['Dmitri: You walk home at night, you punch the air, you lose your coins. I don\'t ask. But you need something in your hands.',
  'Dmitri: Not a real weapon! This is a nice neighbourhood. A baguette. A rubber chicken. Something with dignity.'],
  [{ do: 'count', key: 'weapons', abs: true, n: 1, text: 'Buy something silly to bonk with (bakeries sell baguettes 🥖)' }, { do: 'count', key: 'bonks', n: 2, text: 'Bonk 2 monsters with it (press F). Follow the arrow 👾' }],
  ['Dmitri: Ha! A warrior. A very silly warrior.'], { money: 60, xp: 160, stats: { cred: 0.5 }, rel: { dmitri: 8 } });
S('s-night-shift', 'Night Shift', 'bouchard', 'community', { m: ['s-armed'] }, ['Bouchard: Officially, monsters do not exist. Unofficially, you keep telling me about them, and I keep losing donuts.',
  'Bouchard: Clear five of them off my beat and I never saw you carrying that baguette.'],
  [{ do: 'count', key: 'bonks', n: 5, text: 'Bonk 5 monsters 👾' }], ['Bouchard: The streets are safe. The donuts are safe. Good work, citizen.'], { money: 110, xp: 260, stats: { cred: 1 }, rel: { bouchard: 12 } });
S('s-king-blob', 'Long Wobble the King', 'bouchard', 'community', { m: ['s-night-shift'], lvl: 4 }, ['Bouchard: I am reading back your statement. "A big one. Purple. Wears a crown. Calls itself King Blob." I spelled it right.',
  'Bouchard: It only comes out in the dead of night. Bring your best bonking stick.'],
  [{ do: 'count', key: 'boss', n: 1, text: 'Find and bonk King Blob (after 22:00) 👑' }], ['Bouchard: You dethroned a jelly, you say. I am putting that in the report.'], { money: 300, xp: 500, stats: { cred: 2 }, sticker: 'trophy' });
S('s-charity', 'Too Many Zeros', 'rosa', 'community', { m: ['c2-room'] }, ['Rosa: I run a kitchen here. Everybody eats, nobody pays, and the pot has a hole in it.',
  'Rosa: And you, you are getting rich. I hear a man in a tall hat visits people with a million. He takes half! So do not have a million. Have friends.'],
  [{ do: 'pay', money: 100, at: 'community', text: 'Give $100 for a new pot at {place} 🍲' }, { do: 'deliver', item: 'sauce', to: 'addr', n: 3, text: 'Bring lunch to 3 neighbours ({n} left)' },
   { do: 'choice', key: 'charity', who: 'rosa', at: 'community', text: 'Tell Rosa how it went', say: ['Rosa: They ate? All of it? Good. Now, listen. I have a very big jar.', 'Rosa: If you like, everything you earn falls in the jar by itself. The man in the hat finds nothing to count.'],
     q: 'Let everything you earn go to the kitchen? (Any bank can change it back.)', opts: [{ v: 'auto', t: '🫙 Yes, straight into the jar', reply: ['Rosa: Good. You sleep well, the street eats well, and he can go and count pigeons.'] }, { v: 'self', t: '✋ I will give when I want to', reply: ['Rosa: Also good. The jar is here, and at the bank. It does not run away.'] }] }],
  ['Rosa: You can change your mind any day, here or at the bank. Now sit. You are too thin.'], { xp: 300, happy: 10, rel: { rosa: 10 } });
S('s-soup', 'The Street Remembers', 'rosa', 'bakery', { m: ['c1-rosa'] }, ['Rosa: You see the people on the corners, yes? Marcel, Dolores, the Captain? They are neighbours too.',
  'Rosa: A coin, a sandwich, five minutes of listening. Help three of them. This is how a street stays a street.'],
  [{ do: 'count', key: 'helped', n: 3, text: 'Help 3 street folk: a coin, some food or a listening ear 🧡' }], ['Rosa: Good. You have a heart. I was almost sure.'], { xp: 200, happy: 8, stats: { charm: 1 }, rel: { rosa: 10 } });
S('s-crown', 'A Crown of Cardboard', 'grandpa', 'park', { m: ['s-soup'] }, ['Walt: In my mail-carrying days the street folk had a king. Chosen by them. Crown made from a pizza box.',
  'Walt: The throne has been empty for years. They are waiting for somebody kind. Could be you.'],
  [{ do: 'count', key: 'crowned', abs: true, n: 1, text: 'Earn 40 street hearts and be crowned 👑' }], ['Walt: Your Majesty. I would bow, but my knees have retired.'], { money: 250, xp: 600, happy: 10, stats: { cred: 2, charm: 2 } });
S('s-smooth', 'Smooth Operator', 'zoe', 'lounge', { lvl: 3 }, ['Zoe: You have rhythm in your feet but none in your mouth. Go flirt with three strangers.',
  'Zoe: Worst case, they laugh. Best case, they laugh AND give you their number.'],
  [{ do: 'count', key: 'flirts', n: 3, text: 'Charm 3 strangers (E on a person, then Flirt 😘)' }], ['Zoe: Look at you. A menace to hearts everywhere.'], { xp: 220, stats: { charm: 1.5 }, rel: { zoe: 8 } });
// the dance clubs (cft-club.js): what is said inside is in D.CLUB.SAY
S('s-club', 'The Floor Is Happy to See You', 'max', 'home', { m: ['c1-couch'], lvl: 3 }, ['Max: Cuz! There is a club down the street with a floor that lights up when you step on it. A FLOOR. That is happy to see you!',
  'Max: I can\'t go. I am banned. I did the worm there. The worm went down the stairs, through the coat room, and into a wedding.',
  'Max: So go to {place} and dance one song for the both of us. The man at the door is called Tiny. You will see why that is funny.'],
  [{ do: 'talk', who: 'tiny', at: 'club', text: 'Meet Tiny at the door of {place} 🚪', say: ['Tiny: Stop. Are you on the list? Milk. Eggs. Toothpaste. No. That is my shopping list.', 'Tiny: Cousin Max sent you? Hm. Then I have to ask. Are you going to do the worm? No worms tonight. Good. Go in.'] },
    { do: 'count', key: 'clubsongs', n: 1, text: 'Go in (E at the door; phone: tap the button) and dance one song 🪩' }],
  ['Max: Tiny did the WORM? Tiny?! I am not banned any more, Cuz. I am an inspiration.'], { money: 80, xp: 220, happy: 10, rel: { max: 8 } });
S('s-club-off', 'Beat the Regular', 'zoe', 'club', { m: ['s-club'], lvl: 6 }, ['Zoe: Every club has one. The one who is always there. The one nobody ever beats.',
  'Zoe: Look for them next to the floor. Then do me a favour and beat them.'],
  [{ do: 'count', key: 'danceoffs', n: 1, text: 'Win a dance-off against the regular of a dance club 🔥' }], ['Zoe: You WON? I felt that from outside. My headphones fell off.'], { money: 180, xp: 350, stats: { style: 1 }, rel: { zoe: 10 } });
S('s-heartthrob', 'Heartthrob', 'noor', 'museum', { m: ['s-smooth'] }, ['Noor: I am doing a photo series: "People Who Are Somehow Dating Half the Street". I need a model.',
  'Noor: Three sweethearts at the same time. And {name}: do NOT let them meet.'],
  [{ do: 'count', key: 'sweet', abs: true, n: 3, text: 'Have 3 sweethearts at the same time 💕' }], ['Noor: Got the shot. Also: I give this two weeks before the drama.'], { money: 120, xp: 300, stats: { charm: 1, style: 1 }, rel: { noor: 8 } });
S('s-prank-war', 'Prank War', 'jay', 'tech', { lvl: 3 }, ['Jay: I have a theory: no shopkeeper in this town can outrun you. Science demands a test.',
  'Jay: Made-up shops only. The real ones have lawyers.'],
  [{ do: 'count', key: 'escapes', n: 2, text: 'Prank 2 shops and outrun the owners: follow the arrow, press E 🤡' }], ['Jay: Two for two. The theory holds. You are a menace and I respect it.'], { money: 100, xp: 240, stats: { cred: 1 }, rel: { jay: 8 } });
S('s-banana', 'Slip and Slide', 'kai', 'park', { m: ['c1-couch'] }, ['Kai: Dude. Somebody left banana peels all over town. You know what that means? FREE SPEED.',
  'Kai: Hit three peels at a run. Then find something bouncy: a trampoline, a parked car roof, whatever.'],
  [{ do: 'count', key: 'slides', n: 3, text: 'Slide on 3 banana peels 🍌' }, { do: 'count', key: 'bounces', n: 2, text: 'Bounce twice: trampolines or parked car roofs (jump on them) 🤸' }],
  ['Kai: Gnarly. You\'re basically a cartoon now.'], { xp: 180, stats: { fit: 0.5, cred: 0.5 }, rel: { kai: 8 } });
S('s-ufo', 'Close Encounter', 'okafor', 'library', { lvl: 4 }, ['Okafor: I have catalogued forty-one sightings of a hovering object over this neighbourhood. Forty-one!',
  'Okafor: Stand in its light beam and tell me what happens. For science. I will hold your library card.'],
  [{ do: 'count', key: 'ufos', n: 1, text: 'Find the UFO and stand in its beam 🛸 (it shows up while you wander)' }], ['Okafor: It gave you a GEM? Fascinating. Forty-two.'], { money: 150, xp: 350, stats: { smarts: 1 }, rel: { okafor: 10 } });

// ================================================================================================ the long game
// Progression after World of Warcraft (cft-rpg.js runs it): loot in rarity colours, talents, reputation with five
// neighbourhood factions, achievements and titles, rested XP, discovery XP and rare monsters.
D.RPG = {
  BAG: 30, SLOTS: ['c1', 'c2', 'c3'], TIER_COST: 3, PITY: 25,
  // rarity: name, colour (on light backgrounds), budget multiplier, drop weight
  QUALITY: [
    { n: 'Junk', c: '#8a8a8a', k: 0, w: 30 }, { n: 'Common', c: '#4b4f5c', k: 1, w: 33 }, { n: 'Uncommon', c: '#1a9e2a', k: 1.35, w: 26 },
    { n: 'Rare', c: '#0a6fd6', k: 1.8, w: 8.5 }, { n: 'Epic', c: '#9b3de0', k: 2.5, w: 2.2 }, { n: 'Legendary', c: '#e0700a', k: 3.6, w: 0.3 },
  ],
  // where loot comes from: chance of a drop, lowest quality
  SOURCES: { monster: { chance: 0.22, minQ: 0 }, pigeon: { chance: 1, minQ: 2 }, rare: { chance: 1, minQ: 3 }, boss: { chance: 1, minQ: 4 },
    style: { chance: 1, minQ: 1 }, chest: { chance: 1, minQ: 1 }, crate: { chance: 1, minQ: 2 }, quest: { chance: 1, minQ: 2 } },
  JUNK: [['🧾', 'Soggy receipt'], ['🥨', 'Half a pretzel'], ['🥄', 'Bent spoon'], ['🪶', 'Grey pigeon feather'], ['🎟️', 'Expired coupon'], ['🎧', 'One earbud'],
    ['🗝️', 'Key to nothing'], ['🧦', 'A single sock'], ['🥤', 'Empty can'], ['🔩', 'Mystery bolt'], ['🧻', 'Napkin with a phone number'], ['🍬', 'Linty candy']],
  CHARMS: [['🧢', 'Bottle Cap'], ['🦆', 'Rubber Duck'], ['🎲', 'Lucky Die'], ['🪙', 'Subway Token'], ['📼', 'Mixtape'], ['🧿', 'Evil-Eye Bead'], ['🔑', 'Brass Keychain'],
    ['🥠', 'Fortune Cookie'], ['🪀', 'Yo-Yo'], ['🌟', 'Glow Stick'], ['🍀', 'Four-Leaf Clover'], ['🐚', 'Seashell'], ['🧸', 'Pocket Bear'], ['📿', 'Friendship Bracelet'],
    ['🔮', 'Snow Globe'], ['🪃', 'Boomerang'], ['🧲', 'Fridge Magnet'], ['🎫', 'Golden Ticket'], ['🪅', 'Tiny Piñata'], ['🕹️', 'Arcade Joystick']],
  SUFFIX: { fit: 'of the Sprinter', charm: 'of the Charmer', smarts: 'of the Hustler', style: 'of Swagger', cred: 'of the Streets' },
  ADJ: ['Shiny', 'Polished', 'Glittering', 'Well-Loved', 'Humming', 'Gleaming', 'Suspicious', 'Vintage'],
  LEGEND_ADJ: ['Golden', 'Legendary', 'Cosmic', 'Eternal', 'Thunderous', 'Mythic', 'Radiant'],
  // epic and legendary items carry one perk (legendary: 1.6x)
  PERKS: [{ k: 'xp', v: 0.06, d: '+{p}% XP' }, { k: 'coin', v: 0.1, d: '+{p}% money from coins' }, { k: 'speed', v: 0.04, d: '+{p}% speed' },
    { k: 'dmg', v: 0.15, d: '+{p}% bonk damage' }, { k: 'loot', v: 0.15, d: '+{p}% loot chance' }, { k: 'income', v: 0.06, d: '+{p}% business income' },
    { k: 'crit', v: 0.06, d: '+{p}% critical bonks' }, { k: 'happy', v: 4, d: '+{n} happiness', flat: true }],
  // talents: a point every level from 2. A tier opens after TIER_COST points in that branch.
  BRANCHES: [{ id: 'hustle', n: 'Hustler', e: '💼', blurb: 'Money, business and loot.' }, { id: 'charm', n: 'Charmer', e: '💬', blurb: 'People, love and the street.' },
    { id: 'brawl', n: 'Brawler', e: '👊', blurb: 'Monsters, speed and bonking.' }],
  // The first tier of a branch is new things to do (act: true, played by cft-rpg.js "talent moves", numbers in D.TUNE.talents);
  // the percentages come after it (2026-12-25, toxic round 2: "Level up! Enjoy your 4% more coin money").
  TALENTS: [
    { id: 'splash', b: 'hustle', tier: 1, max: 2, act: true, e: '💸', n: 'Cash Splash', d: 'Jump twice: coins explode out of your shoes and blow the figments around you away. Second point: a bigger bang', fx: {} },
    { id: 'pinata', b: 'hustle', tier: 1, max: 1, act: true, e: '🪅', n: 'Piñata Punch', d: 'The last blow of a combo shakes a coin out of the figment', fx: {} },
    { id: 'pinch', b: 'hustle', tier: 2, max: 3, e: '🪙', n: 'Penny Pincher', d: '+{4}% money from coins', fx: { coin: 0.04 } },
    { id: 'haggle', b: 'hustle', tier: 2, max: 2, e: '🏷️', n: 'Haggler', d: 'Shops are {3}% cheaper', fx: { discount: 0.03 } },
    { id: 'side', b: 'hustle', tier: 2, max: 3, e: '📈', n: 'Side Hustle', d: 'Businesses earn {5}% more', fx: { income: 0.05 } },
    { id: 'study', b: 'hustle', tier: 2, max: 2, e: '📚', n: 'Quick Study', d: '+{5}% XP from everything', fx: { xp: 0.05 } },
    { id: 'nose', b: 'hustle', tier: 3, max: 2, e: '👃', n: 'Treasure Nose', d: '+{10}% loot chance', fx: { loot: 0.1 } },
    { id: 'invest', b: 'hustle', tier: 3, max: 2, e: '🏦', n: 'Investor', d: 'Savings earn +{0.5}% a day', fx: { interest: 0.005 } },
    { id: 'shark', b: 'hustle', tier: 4, max: 2, e: '🦈', n: 'Deal Shark', d: 'Loot sells for {25}% more', fx: { sell: 0.25 } },
    { id: 'mogul', b: 'hustle', tier: 5, max: 1, e: '🎩', n: 'Mogul', d: 'Everything 10% cheaper, businesses +10%, turf +20%', fx: { discount: 0.1, income: 0.1, turf: 0.2, cap: 1 } },
    { id: 'swoon', b: 'charm', tier: 1, max: 2, act: true, e: '💘', n: 'Swoon Punch', d: 'The last blow of a combo sends out hearts: figments near it stop and swoon. Second point: more of them, for longer', fx: {} },
    { id: 'fans', b: 'charm', tier: 1, max: 1, act: true, e: '📣', n: 'Fan Club', d: 'Reach mayhem rank A or better and somebody throws you a snack: health and energy', fx: {} },
    { id: 'smooth', b: 'charm', tier: 2, max: 3, e: '😎', n: 'Smooth Talker', d: '+{0.5} Charm', fx: { stat_charm: 0.5 } },
    { id: 'dress', b: 'charm', tier: 2, max: 2, e: '👔', n: 'Sharp Dresser', d: '+{0.5} Style', fx: { stat_style: 0.5 } },
    { id: 'neighbour', b: 'charm', tier: 2, max: 3, e: '🏘️', n: 'Good Neighbour', d: 'Reputation gains +{10}%', fx: { rep: 0.1 } },
    { id: 'magnet', b: 'charm', tier: 2, max: 2, e: '🧲', n: 'Magnetic', d: 'Pick-up lines land {6}% more often', fx: { flirt: 0.06 } },
    { id: 'party', b: 'charm', tier: 3, max: 2, e: '🎉', n: 'Life of the Party', d: '+{3} happiness', fx: { happy: 3 } },
    { id: 'heart', b: 'charm', tier: 3, max: 1, e: '💞', n: 'Heartkeeper', d: 'Sweethearts miss you half as fast', fx: { fade: 1 } },
    { id: 'tongue', b: 'charm', tier: 4, max: 1, e: '👅', n: 'Silver Tongue', d: 'Pranks cost no reputation; bans last one day', fx: { forgive: 1 } },
    { id: 'icon', b: 'charm', tier: 5, max: 1, e: '🌟', n: 'Local Icon', d: '+3 Charm and Style; fans tip you on the street', fx: { stat_charm: 3, stat_style: 3, tips: 1, cap: 1 } },
    { id: 'bowl', b: 'brawl', tier: 1, max: 2, act: true, e: '🎳', n: 'Bowling Dodge', d: 'Your dodge goes further and bowls over the figments in its way. Second point: further and harder', fx: {} },
    { id: 'charge', b: 'brawl', tier: 1, max: 1, act: true, e: '👊', n: 'Charged Punch', d: 'Hold the bonk button until it sparkles, then let go: KABONK', fx: {} },
    { id: 'hands', b: 'brawl', tier: 2, max: 3, e: '🥊', n: 'Heavy Hands', d: 'Bonks hit {10}% harder', fx: { dmg: 0.1 } },
    { id: 'feet', b: 'brawl', tier: 2, max: 3, e: '👟', n: 'Fleet Feet', d: '+{2}% speed', fx: { speed: 0.02 } },
    { id: 'wallet', b: 'brawl', tier: 2, max: 2, e: '👛', n: 'Iron Wallet', d: 'Monsters grab {25}% fewer coins', fx: { steal: 0.25 } },
    { id: 'scav', b: 'brawl', tier: 2, max: 2, e: '🦝', n: 'Scavenger', d: '+{10}% loot chance', fx: { loot: 0.1 } },
    { id: 'wind', b: 'brawl', tier: 3, max: 1, e: '💨', n: 'Second Wind', d: 'Sprinting uses 30% less energy', fx: { drain: 0.3 } },
    { id: 'bounty', b: 'brawl', tier: 3, max: 2, e: '💰', n: 'Bounty Hunter', d: '+{15}% XP from monsters', fx: { monsterXp: 0.15 } },
    { id: 'crit', b: 'brawl', tier: 4, max: 2, e: '💥', n: 'Critical Bonk', d: '{10}% chance to bonk for double', fx: { crit: 0.1 } },
    { id: 'legend', b: 'brawl', tier: 5, max: 1, e: '🌙', n: 'Legend of the Night', d: 'Rare monsters appear twice as often and drop Epic or better', fx: { rare: 1, cap: 1 } },
  ],
  // reputation: five neighbourhood factions. gain = points per counter step (negative = you lose standing).
  TIERS: [['Neutral', 0], ['Friendly', 600], ['Honored', 1800], ['Revered', 4200], ['Exalted', 8400]],
  FACTIONS: [
    { id: 'shops', n: 'Shopkeepers\' Guild', e: '🏪', d: 'Spend money, run errands and odd jobs. Pranks make them cross.', gain: { spent: 0.6, jobs: 60, rush: 40, pranks: -150 },
      rewards: [null, { d: 'Shops 5% cheaper', fx: { discount: 0.05 } }, { d: 'An Epic charm: the Shopkeepers\' Ledger', item: { e: '📒', n: 'Shopkeepers\' Ledger', q: 4, focus: 'smarts', second: 'style', perk: 'income' } },
        { d: 'Businesses earn 10% more', fx: { income: 0.1 } }, { d: 'Title "the Best Customer" + a Legendary charm', title: 'the Best Customer', item: { e: '🛒', n: 'Golden Shopping Cart', q: 5, focus: 'smarts', second: 'style', perk: 'coin' } }] },
    { id: 'watch', n: 'The Night Watch', e: '🔦', d: 'Bonk the monsters that come out after dark.', gain: { bonks: 12, rares: 150, boss: 300 },
      rewards: [null, { d: 'Bonks hit 10% harder', fx: { dmg: 0.1 } }, { d: 'An Epic charm: the Night Watch Lantern', item: { e: '🏮', n: 'Night Watch Lantern', q: 4, focus: 'cred', second: 'fit', perk: 'dmg' } },
        { d: 'Monsters grab 50% fewer coins', fx: { steal: 0.5 } }, { d: 'Title "of the Night Watch" + a Legendary charm', title: 'of the Night Watch', item: { e: '🔦', n: 'Torch of the Last Patrol', q: 5, focus: 'cred', second: 'fit', perk: 'crit' } }] },
    { id: 'folk', n: 'The Street Folk', e: '🧡', d: 'Help the neighbours on the corners: a coin, food, five minutes.', gain: { helped: 35, crowned: 600 },
      rewards: [null, { d: '+4 happiness', fx: { happy: 4 } }, { d: 'An Epic charm: Mags\' Knitted Scarf', item: { e: '🧣', n: 'Mags\' Knitted Scarf', q: 4, focus: 'charm', second: 'cred', perk: 'happy' } },
        { d: '+15% loot chance (they point out shiny things)', fx: { loot: 0.15 } }, { d: 'Title "the Kind" + a Legendary charm', title: 'the Kind', item: { e: '🦯', n: 'Cardboard Sceptre', q: 5, focus: 'charm', second: 'cred', perk: 'xp' } }] },
    { id: 'hearts', n: 'The Hearts Club', e: '💘', d: 'Flirt, date, tell jokes. Drama costs you.', gain: { flirts: 45, dates: 90, jokes: 12, dramas: -60 },
      rewards: [null, { d: '+1 Charm', fx: { stat_charm: 1 } }, { d: 'An Epic charm: the Love Letter', item: { e: '💌', n: 'Love Letter', q: 4, focus: 'charm', second: 'style', perk: 'happy' } },
        { d: 'Pick-up lines land 10% more often', fx: { flirt: 0.1 } }, { d: 'Title "the Heartthrob" + a Legendary charm', title: 'the Heartthrob', item: { e: '💍', n: 'Ring of a Thousand Winks', q: 5, focus: 'charm', second: 'style', perk: 'speed' } }] },
    { id: 'crews', n: 'The Street Crews', e: '🎨', d: 'Tag posters, win races, defend blocks, outrun shopkeepers.', gain: { tags: 25, races: 70, defends: 90, escapes: 35, slides: 8, bounces: 6 },
      rewards: [null, { d: '+3% speed', fx: { speed: 0.03 } }, { d: 'An Epic charm: the Crew Jacket Patch', item: { e: '🧷', n: 'Crew Jacket Patch', q: 4, focus: 'cred', second: 'style', perk: 'speed' } },
        { d: 'Blocks pay 15% more', fx: { turf: 0.15 } }, { d: 'Title "Boss of the Blocks" + a Legendary charm', title: 'Boss of the Blocks', item: { e: '🛹', n: 'Deck of the Original Skater', q: 5, focus: 'fit', second: 'cred', perk: 'loot' } }] },
  ],
  // named rare monsters (a silver name tag): tougher, worth a lot, guaranteed Rare loot
  RARES: [{ kind: 'bin', n: 'Gutterbeard the Bin King' }, { kind: 'slime', n: 'Countess Slimeula' }, { kind: 'cone', n: 'Sir Conesworth III' },
    { kind: 'sock', n: 'The Odd Sock' }, { kind: 'slime', n: 'Wobblor the Unwobbled' }, { kind: 'pigeon', n: 'Big Kevin' }, { kind: 'bin', n: 'Lady Recyclia' }, { kind: 'cone', n: 'Detour Dave' },
    { kind: 'meter', n: 'Sergeant Overdue' }, { kind: 'jelly', n: 'Bag Full of Other Bags' }, { kind: 'pothole', n: 'The One They Never Fix' }, { kind: 'hermit', n: 'Frank Furter' }],
  // achievements: k = what is counted (a counter, or a special: level, streets, blocks, missions, worth, biz, turfs, married, kids,
  // friends, sweet, sets, exalted, capstone, rarenames, legendary), n = how many, pts, title (optional)
  ACH: [
    { id: 'lv5', cat: 'Growing up', e: '⭐', n: 'Getting the Hang of It', d: 'Reach level 5', k: 'level', c: 5, pts: 10 },
    { id: 'lv10', cat: 'Growing up', e: '⭐', n: 'Local', d: 'Reach level 10', k: 'level', c: 10, pts: 10 },
    { id: 'lv20', cat: 'Growing up', e: '🌟', n: 'Somebody Around Here', d: 'Reach level 20', k: 'level', c: 20, pts: 25 },
    { id: 'lv30', cat: 'Growing up', e: '💫', n: 'Pillar of the Community', d: 'Reach level 30', k: 'level', c: 30, pts: 50, title: 'the Seasoned' },
    { id: 'st10', cat: 'Exploration', e: '🧭', n: 'Stretching Your Legs', d: 'Discover 10 streets', k: 'streets', c: 10, pts: 10 },
    { id: 'st50', cat: 'Exploration', e: '🧭', n: 'Street Smart', d: 'Discover 50 streets', k: 'streets', c: 50, pts: 10 },
    { id: 'st150', cat: 'Exploration', e: '🗺️', n: 'Walking Map', d: 'Discover 150 streets', k: 'streets', c: 150, pts: 25, title: 'the Explorer' },
    { id: 'st400', cat: 'Exploration', e: '🌍', n: 'Every Corner', d: 'Discover 400 streets', k: 'streets', c: 400, pts: 50, title: 'the Wanderer' },
    { id: 'bl10', cat: 'Exploration', e: '🏙️', n: 'New Neighbourhoods', d: 'Discover 10 blocks', k: 'blocks', c: 10, pts: 10 },
    { id: 'bl40', cat: 'Exploration', e: '🏙️', n: 'All Over Town', d: 'Discover 40 blocks', k: 'blocks', c: 40, pts: 25 },
    { id: 'bo3', cat: 'Exploration', e: '🚩', n: 'Borough Hopper', d: 'Visit 3 boroughs', k: 'boros', c: 3, pts: 10 },
    { id: 'bo8', cat: 'Exploration', e: '🚩', n: 'Every Colour of the City', d: 'Visit 8 boroughs', k: 'boros', c: 8, pts: 25, title: 'the Local Everywhere' },
    { id: 'ch10', cat: 'Exploration', e: '🧰', n: 'Treasure Hunter', d: 'Open 10 treasure chests', k: 'chests', c: 10, pts: 10 },
    { id: 'm1', cat: 'Monsters', e: '👾', n: 'First Bonk', d: 'Bonk a monster', k: 'bonks', c: 1, pts: 10 },
    { id: 'm25', cat: 'Monsters', e: '👾', n: 'Pest Control', d: 'Bonk 25 monsters', k: 'bonks', c: 25, pts: 10 },
    { id: 'm100', cat: 'Monsters', e: '🗡️', n: 'Monster Hunter', d: 'Bonk 100 monsters', k: 'bonks', c: 100, pts: 25, title: 'the Monster Hunter' },
    { id: 'm500', cat: 'Monsters', e: '⚔️', n: 'The Night Belongs to You', d: 'Bonk 500 monsters', k: 'bonks', c: 500, pts: 50, title: 'the Unbonkable' },
    { id: 'r1', cat: 'Monsters', e: '💀', n: 'Rare Sighting', d: 'Bonk a rare monster', k: 'rares', c: 1, pts: 10 },
    { id: 'rall', cat: 'Monsters', e: '💀', n: 'Rare Collector', d: 'Bonk every one of the 8 rare monsters', k: 'rarenames', c: 8, pts: 50, title: 'the Rare Collector' },
    { id: 'boss', cat: 'Monsters', e: '👑', n: 'Long Wobble the King', d: 'Bonk King Blob', k: 'boss', c: 1, pts: 25, title: 'the Blob Slayer' },
    { id: 'l3', cat: 'Loot', e: '🔷', n: 'Ooh, Blue!', d: 'Find a Rare item', k: 'loot_3', c: 1, pts: 10 },
    { id: 'l4', cat: 'Loot', e: '🟣', n: 'Purple Is the Best Colour', d: 'Find an Epic item', k: 'loot_4', c: 1, pts: 25 },
    { id: 'l5', cat: 'Loot', e: '🟠', n: 'Legendary!', d: 'Find a Legendary item', k: 'loot_5', c: 1, pts: 50, title: 'the Lucky' },
    { id: 'l100', cat: 'Loot', e: '🎒', n: 'Pockets Full', d: 'Loot 100 items', k: 'loot', c: 100, pts: 25 },
    { id: 'junk', cat: 'Loot', e: '🧾', n: 'One Person\'s Trash', d: 'Sell 50 pieces of junk', k: 'junksold', c: 50, pts: 10 },
    { id: 'f1', cat: 'People', e: '😘', n: 'Smooth', d: 'Charm a stranger', k: 'flirts', c: 1, pts: 10 },
    { id: 'f5', cat: 'People', e: '💕', n: 'Popular', d: 'Have 5 sweethearts at once', k: 'sweet', c: 5, pts: 25, title: 'the Irresistible' },
    { id: 'd10', cat: 'People', e: '🌹', n: 'Hopeless Romantic', d: 'Go on 10 dates', k: 'dates', c: 10, pts: 25 },
    { id: 'j10', cat: 'People', e: '🤡', n: 'Stand-Up', d: 'Tell 10 jokes', k: 'jokes', c: 10, pts: 10, title: 'the Comedian' },
    { id: 'h10', cat: 'People', e: '🧡', n: 'Good Egg', d: 'Help street folk 10 times', k: 'helped', c: 10, pts: 10 },
    { id: 'crown', cat: 'People', e: '👑', n: 'Long Live the Monarch', d: 'Be crowned by the street folk', k: 'crowned', c: 1, pts: 50 },
    { id: 'fr10', cat: 'People', e: '🤝', n: 'Everybody Knows Your Name', d: 'Make 10 friends', k: 'friends', c: 10, pts: 25 },
    { id: 'wed', cat: 'People', e: '💒', n: 'Happily Ever After', d: 'Get married', k: 'married', c: 1, pts: 25 },
    { id: 'p5', cat: 'Shenanigans', e: '🤡', n: 'Prankster', d: 'Pull 5 pranks', k: 'pranks', c: 5, pts: 10, title: 'the Menace' },
    { id: 'e10', cat: 'Shenanigans', e: '🏃', n: 'Can\'t Catch Me', d: 'Outrun 10 angry shopkeepers', k: 'escapes', c: 10, pts: 25 },
    { id: 'sl25', cat: 'Shenanigans', e: '🍌', n: 'Slippery', d: 'Slide on 25 banana peels', k: 'slides', c: 25, pts: 10 },
    { id: 'bo25', cat: 'Shenanigans', e: '🤸', n: 'Boing Boing', d: 'Bounce 25 times', k: 'bounces', c: 25, pts: 10 },
    { id: 'ufo', cat: 'Shenanigans', e: '🛸', n: 'They Came in Peace', d: 'Stand in a UFO\'s beam', k: 'ufos', c: 1, pts: 10 },
    { id: 'ev25', cat: 'Shenanigans', e: '🎪', n: 'Never a Dull Day', d: 'See 25 street events', k: 'events', c: 25, pts: 10 },
    { id: 'q25', cat: 'Story', e: '📜', n: 'Helpful', d: 'Finish 25 missions', k: 'missions', c: 25, pts: 10 },
    { id: 'q85', cat: 'Story', e: '📜', n: 'Pillar of the Plateau', d: 'Finish 85 missions', k: 'missions', c: 85, pts: 25 },
    { id: 'q165', cat: 'Story', e: '🏅', n: 'Completionist', d: 'Finish 165 missions', k: 'missions', c: 165, pts: 50, title: 'the Completionist' },
    { id: 'b1', cat: 'Business', e: '🍋', n: 'Open for Business', d: 'Open a business', k: 'biz', c: 1, pts: 10 },
    { id: 'b15', cat: 'Business', e: '🏨', n: 'Mogul', d: 'Own all 15 businesses', k: 'biz', c: 15, pts: 50, title: 'the Mogul' },
    { id: 't10', cat: 'Business', e: '🎨', n: 'Turf Lord', d: 'Own 10 blocks', k: 'turfs', c: 10, pts: 25, title: 'the Turf Lord' },
    { id: 'w100k', cat: 'Business', e: '💰', n: 'Six Figures', d: 'Reach a net worth of $100,000', k: 'worth', c: 100000, pts: 25, title: 'the Tycoon' },
    { id: 'rep1', cat: 'Reputation', e: '🤝', n: 'Well Liked', d: 'Reach Honored with a faction', k: 'honored', c: 1, pts: 10 },
    { id: 'ex1', cat: 'Reputation', e: '🏆', n: 'Exalted', d: 'Reach Exalted with a faction', k: 'exalted', c: 1, pts: 25 },
    { id: 'ex5', cat: 'Reputation', e: '👑', n: 'Loved by All', d: 'Reach Exalted with all five factions', k: 'exalted', c: 5, pts: 50, title: 'the Exalted' },
    { id: 'tal', cat: 'Growing up', e: '🌳', n: 'Specialist', d: 'Learn a final-tier talent', k: 'capstone', c: 1, pts: 25 },
    { id: 'rest', cat: 'Growing up', e: '💤', n: 'Well Rested', d: 'Earn 1,000 bonus XP from being rested', k: 'restedxp', c: 1000, pts: 10 },
    { id: 'sets7', cat: 'Growing up', e: '🎴', n: 'Collector', d: 'Complete 7 sticker sets', k: 'sets', c: 7, pts: 25 },
  ],
};
D.PICKUPS.chest = { e: '🧰', n: 'Treasure chest', bg: '#ffd27a', w: 0, loot: true, beam: true };

// Gear you can see on yourself (Diablo-style loot): bases per slot, armour per slot, colours by quality
Object.assign(D.RPG, {
  SLOT_NAMES: { weapon: 'Weapon', head: 'Head', body: 'Body', feet: 'Feet', c1: 'Charm', c2: 'Charm', c3: 'Charm' },
  GEAR: {
    weapon: [{ id: 'w_baguette', n: 'Baguette' }, { id: 'w_chicken', n: 'Rubber Chicken' }, { id: 'w_pillow', n: 'Pillow' }, { id: 'w_noodle', n: 'Pool Noodle' },
      { id: 'w_fish', n: 'Frozen Fish' }, { id: 'w_plunger', n: 'Plunger' }, { id: 'w_guitar', n: 'Guitar' },
      { id: 'w_pan', n: 'Frying Pan' }, { id: 'w_selfie', n: 'Selfie Stick' }, { id: 'w_rake', n: 'Rake' }, { id: 'w_yoyo', n: 'Yo-Yo' }, { id: 'w_tether', n: 'Tetherball' }],
    head: [{ id: 'cap', n: 'Ball Cap', e: '🧢', look: 'hat' }, { id: 'beanie', n: 'Beanie', e: '🧶', look: 'beanie' }, { id: 'helmet', n: 'Bike Helmet', e: '⛑️', look: 'hat' },
      { id: 'bucket', n: 'Bucket Hat', e: '👒', look: 'hat' }, { id: 'hardhat', n: 'Hard Hat', e: '👷', look: 'hat' }],
    body: [{ id: 'hoodie', n: 'Hoodie', e: '🧥', look: {} }, { id: 'denim', n: 'Denim Jacket', e: '🧥', look: { collar: true } }, { id: 'leather', n: 'Leather Jacket', e: '🧥', look: { collar: true } },
      { id: 'puffer', n: 'Puffer Coat', e: '🧥', look: { coat: true } }, { id: 'trench', n: 'Trench Coat', e: '🧥', look: { coat: true, collar: true } }, { id: 'track', n: 'Track Jacket', e: '🥋', look: { stripes: true } }],
    feet: [{ id: 'sneakers', n: 'Sneakers', e: '👟' }, { id: 'hightops', n: 'High-Tops', e: '👟' }, { id: 'boots', n: 'Work Boots', e: '🥾' }, { id: 'runners', n: 'Running Shoes', e: '👟' }, { id: 'rain', n: 'Rain Boots', e: '🥾' }],
  },
  GEAR_AR: { head: 2, body: 4, feet: 1 },
  GEAR_COLS: [[0x8a8a8a], [0x6b7280, 0x2b4c7e, 0x5b4636, 0x1f2937, 0x9aa3ad], [0x2f9e44, 0x3aa6b9, 0xe8453c, 0xf2b134, 0x6d8b3a], [0x0a6fd6, 0x1c7ed6, 0x3b5bdb, 0x15aabf],
    [0x9b3de0, 0x7b2fbe, 0xb05cff, 0xd6336c], [0xe0700a, 0xf2b134, 0xffcc33, 0xff8a1a]],
  PREFIX: ['Sturdy', 'Reinforced', 'Swift', 'Fierce', 'Glowing', 'Fresh', 'Gilded', 'Battle-Worn', 'Lucky', 'Neon'],
});
// healing (Q or the 🍵 button eats the best one in your bag; food heals too)
Object.assign(D.ITEMS, {
  tea: { n: 'Calm tea', e: '🍵', p: 6, type: 'snack', energy: 10, heal: 40 },
  juice: { n: 'Juice box', e: '🧃', p: 4, type: 'snack', energy: 8, heal: 25 },
  smoothie: { n: 'Blueberry smoothie', e: '🫐', p: 15, type: 'snack', energy: 20, heal: 80 },
});
D.ITEMS.bandage.heal = 30;
D.KINDS.cafe.sells.push('tea', 'smoothie');
D.KINDS.grocery.sells.push('juice', 'tea');
D.KINDS.pharmacy.sells.push('tea');
D.PICKUPS.wallet = { e: '👛', n: 'Your dropped wallet', bg: '#ffd54a', w: 0, wallet: true, beam: true };
D.TIPS.push('Your health is the red bar. Food and calm tea 🍵 heal (T). Every metro entrance has a guardian: beat it and the station opens.',
  'Figments get tougher the further you roam from home. Home is always calm.',
  'Loot hats, jackets, shoes and weapons show on your character. Phone → Wardrobe to swap them.');
S('s-static', 'The Static', 'max', 'home', { m: ['c1-couch'] }, ['Max: Hey cuz... you okay? I saw you swatting at the air out there like it owed you money.',
  'Max: New city, no sleep, a million noises. My first month here my brain did weird stuff too. You\'re not the only one.',
  'Max: Whatever you\'re seeing, face it. Then let\'s get you checked out and get some proper sleep.'],
  [{ do: 'count', key: 'bonks', n: 3, text: 'Face 3 figments (press F)' }, { do: 'buy', item: 'checkup', text: 'Get a free check-up at a clinic 🩺' }, { do: 'sleep', text: 'Get a good night\'s sleep at home 😴' }],
  ['Max: So the clinic says you\'re healthy, and tired. I could have told them tired. If it comes back, wake me up. I mean it. I\'m awake anyway. I have a guitar.'],
  { money: 50, xp: 220, happy: 10, rel: { max: 10 } });

// ======================================================== the main character update (2026-11-17)
// "This is for people having a tough time after work": everyone adores you, outposts to liberate (Far Cry), blocks and
// parries, things to smash, cars to borrow (GTA), mission letters on the map. Engine: cft-hero.js (G.hero) + cft-fun.js.

// Tom Hearton's: the coffee-and-donut chain. Every Tim Hortons on the map is shown under this name (D.HEARTON_RE), and
// made-up ones open in real buildings so every city has a few. Liberate one from the figments: +max energy, free refills.
D.HEARTON_RE = /tim\s*horton/i;
// Real names, nudged (2026-12-18, the user: "change the name of every store just ever so slightly (2 letters or so) so
// that we don't get in big legal trouble"). Every real shop, café, bank... from the map gets about two letters changed:
// a vowel turned to the next one (a>e>i>o>u>a) or a look-alike consonant (c<>k, s<>z, b<>p, d<>t, m<>n, g<>j...), never
// a word's first letter, so "Starbucks" still reads like a wink at the real one. The same name always comes out the
// same. Public places (parks, schools, metro stations, libraries...) keep their real names: they are not brands.
D.NUDGE_KEEP = new Set(['park', 'school', 'library', 'metro', 'community', 'landmark', 'post', 'stadium', 'clinic', 'museum', 'hearton']);
D.nudgeName = function (name) {
  if (!name) return name;
  const V = 'aeiou', C = { c: 'k', k: 'c', s: 'z', z: 's', b: 'p', p: 'b', d: 't', t: 'd', m: 'n', n: 'm', g: 'j', j: 'g', v: 'f', f: 'v', r: 'l', l: 'r', x: 'ks', w: 'v' };
  let h = 2166136261; for (let i = 0; i < name.length; i++) { h ^= name.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const chars = [...name], vow = [], con = [];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i].toLowerCase();
    if (!/[a-z]/.test(c) || i === 0 || !/[a-z]/i.test(chars[i - 1])) continue;   // never a word's first letter
    (V.includes(c) ? vow : C[c] ? con : []).push(i);
  }
  const letters = chars.filter(c => /[a-z]/i.test(c)).length, want = letters <= 4 ? 1 : 2;
  if (!vow.length && !con.length) for (let i = 1; i < chars.length; i++) { const c = chars[i].toLowerCase(); if (V.includes(c)) vow.push(i); else if (C[c]) con.push(i); }   // A&W, H&M: only word-first letters
  const swap = i => { const c = chars[i], lo = c.toLowerCase(), up = c !== lo; let n = V.includes(lo) ? V[(V.indexOf(lo) + 1) % 5] : C[lo]; if (up) n = n.toUpperCase(); chars[i] = n; };
  const bad = /fuck|shit|cunt|dick|cock|piss|slut|nigg|fag|porn|anal|anus|tit|whore|rape/i;
  for (let tries = 0; tries < 6; tries++) {
    const pick = [], pool = vow.length >= want ? vow.slice() : vow.concat(con);
    let r = (h + tries * 7919) >>> 0;
    while (pick.length < want && pool.length) { const j = r % pool.length; pick.push(pool.splice(j, 1)[0]); r = Math.imul(r ^ (r >>> 15), 2246822507) >>> 0; }
    const keep = chars.slice();
    pick.forEach(swap);
    const out = chars.join('');
    if (!bad.test(out) || bad.test(name)) return out;
    for (let i = 0; i < keep.length; i++) chars[i] = keep[i];
  }
  return name;
};
D.KINDS.hearton = { e: '🍩', n: 'Tom Hearton\'s', fake: ['Tom Hearton\'s'], sells: ['doubledouble', 'tombits', 'coffee', 'tea', 'donut'] };
D.SIGN_COLS.hearton = '#c8102e';
D.SHOP_MIX.push(['hearton', 4]);
D.SHOP_MIX.find(x => x[0] === 'grocery')[1] = 5;  // real corner stores already count as groceries (outposts): fewer made-up ones
Object.assign(D.ITEMS, {
  doubledouble: { n: 'Double-double', e: '☕', p: 3, type: 'food', energy: 45, happy: 1 },
  tombits: { n: 'Tom-Bits (box of 10)', e: '🍩', p: 4, type: 'snack', energy: 30, heal: 20, happy: 2 },
});
// Outposts: places figments occupy until you clear them (G.hero). bonus = what one liberation adds for good.
D.OUTPOSTS = {
  hearton: { e: '🍩', n: 'Tom Hearton\'s', what: 'energy', bonus: 5, cap: 100, free: '☕ Free double-double (once a day)', freeItem: 'doubledouble',
    thanks: ['Staff: You saved the morning rush! Coffee is on us. Forever.', 'Staff: Our hero! Your double-double is always free here.', 'Staff: You shouted at the Tom-Bits, and then you bought ALL of them. You\'re a legend for this.'] },
  grocery: { e: '🛒', n: 'Grocery', what: 'health', bonus: 5, cap: 150, free: '🍎 Free snack bag (once a day)', freeItem: 'juice',
    thanks: ['Cashier: Clean-up on aisle you! Thank you, hero!', 'Cashier: You checked the whole frozen aisle for me. Twice. I feel very safe.', 'Manager: Free snacks for life. And a standing ovation.'] },
};
D.OUTPOST_CAPTAIN = { hearton: 'Night Manager of the Static', grocery: 'Aisle Tyrant' };

// Things for the off-hand slot (loot, gifts, outposts). Shields until 2026-12-26; blk is now a longer moment for a perfect dodge
D.RPG.GEAR.hand = [{ id: 'lid', n: 'Trash-Can Lid', e: '🛡️' }, { id: 'pizza', n: 'Pizza Box', e: '🍕' }, { id: 'pan', n: 'Frying Pan', e: '🍳' },
  { id: 'umbrella', n: 'Umbrella', e: '☂️' }, { id: 'deck', n: 'Skateboard Deck', e: '🛹' }, { id: 'tray', n: 'Cafeteria Tray', e: '🍽️' }];
D.RPG.GEAR_AR.hand = 1;
D.RPG.SLOT_NAMES.hand = 'Off-hand';

// The wardrobe (2026-11-17, the user: "show the character with slots, so people have to make a choice between two types of
// items for the same slot"). One slot per body part; every slot holds ONE thing, from a shop or from loot, so a snapback,
// a bike helmet and a loot beanie compete for your head, a shield and a camera for your free hand. U.wardrobe (cft-ui.js)
// draws them around your live character; G.wear* (cft-game.js) keeps the rule. Shop gear `slot` must be one of these ids.
D.RPG.SLOT_NAMES = Object.assign(D.RPG.SLOT_NAMES, { weapon: 'Main hand', hand: 'Free hand', face: 'Face & ears', back: 'Back', wrist: 'Wrist', pocket: 'Pocket' });
D.WEAR_SLOTS = [
  { id: 'head', n: 'Head', e: '🧢', side: 'L', hint: 'Caps, beanies, helmets. Clothes and bike shops, or loot.' },
  { id: 'face', n: 'Face & ears', e: '🕶️', side: 'L', hint: 'Sunglasses, headphones or a fake nose. Clothes, tech and joke shops.' },
  { id: 'body', n: 'Body', e: '👕', side: 'L', hint: 'Outfits from clothes shops, or jackets from loot (armour).' },
  { id: 'back', n: 'Back', e: '🎒', side: 'L', hint: 'What rides in your backpack: a laptop, a toolkit, a lucky sock.' },
  { id: 'feet', n: 'Feet', e: '👟', side: 'L', hint: 'Fast shop sneakers, or tougher loot boots.' },
  { id: 'weapon', n: 'Main hand', e: '✊', side: 'R', hint: 'Something to bonk figments with. Joke shops, bakeries, loot.' },
  { id: 'hand', n: 'Free hand', e: '🛡️', side: 'R', hint: 'A lid or a pan gives you longer for a perfect dodge; a camera makes you smarter and cooler.' },
  { id: 'wrist', n: 'Wrist', e: '⌚', side: 'R', hint: 'A fitness band, a gold watch, or Jay\'s magnet watch 🧲.' },
  { id: 'pocket', n: 'Pocket', e: '📱', side: 'R', hint: 'Your phone. Better phones show more on the map.' },
];
Object.assign(D.ITEMS, {
  snapback: { n: 'Snapback cap', e: '🧢', p: 30, type: 'gear', slot: 'head', stats: { style: 2 } },
  sunnies: { n: 'Sunglasses', e: '🕶️', p: 55, type: 'gear', slot: 'face', stats: { style: 3 } },
  // magnet: metres. Coins and everything else you can pick up fly to you from that far (G.magnet, cft-game.js managePickups).
  // Any gear can have it; the best one you wear counts. This one is Jay's: the mission s-magnet hands it over, it's never sold.
  magnetwatch: { n: 'Magnet watch', e: '🧲', p: 600, type: 'gear', slot: 'wrist', magnet: 10, stats: { cred: 1 }, req: { m: 's-magnet' } },
  fitband: { n: 'Fitness band', e: '⌚', p: 400, type: 'gear', slot: 'wrist', stats: { fit: 2 }, speed: 0.03 },
});
D.TIPS.push('One thing per slot: phone → Wardrobe (or I) shows your character with every slot. A helmet or a cap? A pan or a camera? Your call.');


// The hype: everything people say to you, and the big words across the screen (cft-hero.js)
D.HYPE = {
  // (kind words about what you did: D.PRAISE; hellos by how things are going: D.LIFE)
  flirts: ['Hey {name}... call me sometime? 😘', 'Is it hot out here or is it just you?', 'I\'d share my fries with you. And I NEVER share my fries.', 'Are you a parking ticket? Because you\'ve got "fine" written all over you.',
    'I forgot what I was saying. You\'re very distracting.', 'Did it hurt? When you fell from the top of the leaderboard?', 'You have the best smile on this street. Fact.',
    'If you were a coffee, you\'d be a double-double: sweet AND strong.', 'I was going to play it cool. Then you walked by.', 'Save me a dance sometime, {name}! 💃',
    'You\'re basically a walking compliment.', 'I just tripped over my own feet. Because of you. Worth it.'],
  cheers: ['WOOO!', 'YEAH!', 'GO {NAME}!', 'LEGEND!', 'BRAVO!', '👏👏👏', 'ICONIC!', 'YES!!'],
  kills: [[2, 'DOUBLE BONK!'], [3, 'TRIPLE BONK!'], [4, 'RAMPAGE!'], [5, 'UNSTOPPABLE!'], [7, 'LEGENDARY!'], [10, 'GODLIKE!'], [15, 'ABSOLUTE ICON!']],
  combo: [[3, 'COMBO ×3!'], [5, 'COMBO ×5!'], [8, 'SUPER COMBO!'], [12, 'MEGA COMBO!'], [20, 'COMBO OF THE CENTURY!']],
  parry: ['PERFECT PARRY!', 'FLAWLESS!', 'TOO SMOOTH!', 'SAW IT COMING!', 'READ LIKE A BOOK!', 'SILKY!'],
  dodge: ['DODGED!', 'TOO FAST!', 'NOT TODAY!', 'MISSED ME!'],
  smash: ['SMASH!', 'KA-BLAM!', 'CRUNCH!', 'WHAMMO!', 'DEMOLISHED!', 'KABOOM!'],
  smashStreak: [[5, 'WRECKING BALL!'], [10, 'DEMOLITION EXPERT!'], [20, 'CHAOS MASTER!'], [35, 'CITY REMODELLER!']],
  mission: ['MISSION COMPLETE!', 'NAILED IT!', 'FLAWLESS VICTORY!', 'THE CITY LOVES YOU!', 'TOO EASY!'],
  level: ['LEVEL UP!', 'STRONGER THAN EVER!', 'GLOW UP!', 'NEXT LEVEL YOU!'],
  welcome: ['Welcome back, {name}. The city missed you.', 'The legend returns! Hi, {name}!', 'Everyone was asking where you were, {name}.', 'Good to see you, {name}. Today\'s going to be a great day.',
    'You made it! After a long day, this city is all yours, {name}.', 'Hey superstar. Let\'s go have some fun.'],
  gift: ['I saw this and thought of you! For you, {name}!', 'A little something for my favourite person in the city!', 'You dropped this... just kidding, it\'s a gift. You\'re wonderful!',
    'I\'ve been carrying this around hoping to run into you!', 'For the hero of the street! Please take it!'],
  selfie: ['Oh my gosh, can I get a selfie?!', 'Selfie! Selfie! Please?!', 'Wait wait wait, picture with you?!', 'My friends won\'t believe I met you!'],
  mainOn: ['MAIN CHARACTER MODE!', 'YOU ARE THE MAIN CHARACTER!', 'THE CITY IS YOURS!'],
  mainLines: ['That\'s THEM! That\'s the one!', 'Everybody look!', 'Make way for {name}!', 'It\'s really you!', 'The main character just walked by!'],
  outpost: ['LIBERATED!', 'TERRITORY FREED!', 'THE PEOPLE CHEER!', 'HERO OF THE BLOCK!'],
  borrow: ['Keys are in it, superstar! Have fun!', 'Take her for a spin, {name}! Bring her back... eventually!', 'For you? Anything! Drive safe-ish!', 'You need a car? Take mine! I insist!'],
};
D.TIPS.push('Watch for the red ❗: a figment is winding up. Step aside (A or D + Space) and it is wide open for a few seconds.',
  'Figments have taken over Tom Hearton\'s 🍩 and grocery stores 🛒. Clear them out: more energy and more health, for good.',
  'Press E next to a parked car to borrow it. Smash stuff: it stays smashed until you come back.',
  'Fill your ✨ Swagger by fighting, smashing and being adored. Full = MAIN CHARACTER MODE.');

// New missions for the update: they teach the new things one by one
S('s-hold-line', 'Let It Miss', 'max', 'home', { m: ['s-static'] }, ['Max: Okay, champ, I\'ve been thinking about your things. You said they always wind up before they hit, and there\'s a red mark. Right? ❗',
  'Max: Step aside right before it lands: A or D, and Space. They put everything into that swing. Miss you once, and they are wide open.'],
  [{ do: 'count', key: 'dodges', n: 3, text: 'Dodge 3 attacks (A or D + Space), then hit back' }, { do: 'count', key: 'perfectdodges', n: 1, text: 'Land a PERFECT DODGE (when the ring flashes white)' }],
  ['Max: Did you see your face? Pure main character. I\'m so proud of you.'], { money: 60, xp: 260, stats: { fit: 1 }, rel: { max: 8 } });
S('s-morning-rush', 'Morning Rush', 'bouchard', 'community', { m: ['c1-sleep'] }, ['Bouchard: Citizen. We have a situation. You have been staring into the Tom Hearton\'s for ten minutes, and now nobody else dares to go in.',
  'Bouchard: No coffee. No Tom-Bits. The whole precinct is in shock. I looked inside. I saw donuts. You go and look. I will hold the door.'],
  [{ do: 'count', key: 'lib_hearton', n: 1, text: 'Liberate a Tom Hearton\'s 🍩 (the minimap shows them)' }],
  ['Bouchard: You did it! Free double-doubles for the hero. Between you and me, you\'re my favourite citizen.'], { money: 90, xp: 300, stats: { cred: 1 }, rel: { bouchard: 15 } });
S('s-aisle-hero', 'Aisle Hero', 'rosa', 'bakery', { m: ['c1-rosa'] }, ['Rosa: Dear, you left the grocery store without my tomatoes. You said it was full. I went and looked. It was the cashier and forty melons.',
  'Rosa: You\'re so brave. Go clear them out, and I\'ll make you my famous soup.'],
  [{ do: 'count', key: 'lib_grocery', n: 1, text: 'Liberate a grocery store 🛒' }],
  ['Rosa: My hero! You\'re the best thing that ever happened to this street. Soup is on Sunday.'], { money: 80, xp: 280, happy: 8, rel: { rosa: 12 } });
S('s-wrecking-ball', 'Wrecking Ball', 'kai', 'park', { m: ['c3-kai'] }, ['Kai: Rough day? Mine too. You know what helps? Breaking stuff. Harmless stuff. Bins. Benches.',
  'Kai: Bonk it or drive into it. Don\'t worry, the city fixes everything by tomorrow.'],
  [{ do: 'count', key: 'smash', n: 10, text: 'Smash 10 things on the street 💥' }],
  ['Kai: Feel better? You look ten years younger. And taller. Is that possible?'], { money: 70, xp: 240, happy: 10, rel: { kai: 10 } });
S('s-keys', 'Keys in the Ignition', 'kai', 'park', { m: ['s-wrecking-ball'] }, ['Kai: Next level. People around here love you so much they\'d hand you their car keys. Literally. Try it.',
  'Kai: Walk up to a parked car and press E. Then... let\'s say "test the bumpers".'],
  [{ do: 'count', key: 'borrowed', n: 1, text: 'Borrow a parked car (E next to one)' }, { do: 'count', key: 'carsmash', n: 5, text: 'Smash 5 things with it 🚗💥' }],
  ['Kai: HAHA! You drive like a movie star. A slightly chaotic movie star.'], { money: 120, xp: 320, stats: { cred: 1 }, rel: { kai: 10 } });
S('s-main-character', 'Main Character Energy', 'max', 'home', { m: ['s-hold-line'] }, ['Max: Have you noticed? People stop and stare when you walk by. You\'ve got something.',
  'Max: Fill up your ✨ Swagger: fight, smash, let people adore you. When it\'s full, the whole city will know.'],
  [{ do: 'count', key: 'maincharacter', n: 1, text: 'Go into MAIN CHARACTER MODE ✨' }],
  ['Max: THAT. That\'s who you are. Never forget it.'], { money: 150, xp: 400, happy: 12, stats: { charm: 1, style: 1 }, rel: { max: 12 } });
S('s-liberator', 'The Liberator', 'bouchard', 'community', { m: ['s-morning-rush', 's-aisle-hero'] }, ['Bouchard: Word is spreading. Every coffee shop and grocery wants their hero.',
  'Bouchard: Free five places in total. The city will never forget it.'],
  [{ do: 'count', key: 'liberated', n: 5, text: 'Liberate 5 outposts (🍩 or 🛒)' }],
  ['Bouchard: The mayor wants to give you a medal. I told her you\'d want a double-double instead.'], { money: 300, xp: 700, stats: { cred: 2, charm: 1 }, rel: { bouchard: 15 } });

// ======================================================== the chaos update (2026-11-18): cft-chaos.js
// The user: "more unhinged, more colours, creatures, objects everywhere... weird, cool, surprising, dank, meme worthy...
// 12 year old humour is on the table. Ranged weapons, ranged enemies, flying." Tone rules still hold: cartoon, never cruel,
// nobody is mocked for who they are, the jokes are farts, gnomes, geese and seagulls.

// Ranged weapons: weapon.ranged = 'proj' fires a real projectile (cft-chaos.js fire): proj = what flies, reach = range for aiming,
// rate = seconds between shots, speed = m/s, lob = arcs (aims for the target's distance), splash = metres of area damage,
// pellets + spread = a spread of shots, bounce = bounces, pierce = goes through this many, back = comes back (boomerang).
Object.assign(D.ITEMS, {
  w_straw: { n: 'Spitball straw', e: '🥤', p: 15, type: 'gear', slot: 'weapon', weapon: { dmg: 0.8, reach: 16, knock: 2, ranged: 'proj', proj: 'spit', rate: 0.32, speed: 24, mesh: 'straw', word: 'PTOO!', puff: '💦' } },
  w_balloon: { n: 'Water balloon launcher', e: '🎈', p: 160, type: 'gear', slot: 'weapon', weapon: { dmg: 1.4, reach: 22, knock: 5, stun: 0.8, ranged: 'proj', proj: 'balloon', rate: 0.55, speed: 19, lob: true, splash: 3, mesh: 'launcher', word: 'SPLOOSH!', puff: '💦' } },
  w_confetti: { n: 'Confetti cannon', e: '🎉', p: 280, type: 'gear', slot: 'weapon', weapon: { dmg: 0.7, reach: 15, knock: 3, ranged: 'proj', proj: 'confetti', pellets: 6, spread: 0.35, rate: 0.7, speed: 26, mesh: 'popper', word: 'PARTY!', puff: '🎊' } },
  w_boomerang: { n: 'Banana boomerang', e: '🍌', p: 240, type: 'gear', slot: 'weapon', weapon: { dmg: 1.6, reach: 18, knock: 4, ranged: 'proj', proj: 'boomerang', rate: 0.9, speed: 20, back: true, mesh: 'boomer', word: 'BANANA!', puff: '🍌' } },
  w_whoopee: { n: 'Whoopee grenades', e: '💨', p: 220, type: 'gear', slot: 'weapon', weapon: { dmg: 1.0, reach: 18, knock: 2, stun: 2.5, ranged: 'proj', proj: 'whoopee', rate: 1.0, speed: 15, lob: true, splash: 4.5, mesh: 'grenade', word: 'BRAAAP!', puff: '💨' } },
  w_tshirt: { n: 'T-shirt cannon', e: '👕', p: 420, type: 'gear', slot: 'weapon', weapon: { ammo: 2, dmg: 2.2, reach: 26, knock: 14, ranged: 'proj', proj: 'tshirt', rate: 0.8, speed: 28, mesh: 'cannon', word: 'FREE MERCH!', puff: '👕' } },
  w_chickenl: { n: 'Rubber chicken launcher', e: '🐔', p: 520, type: 'gear', slot: 'weapon', req: { lvl: 3 }, weapon: { ammo: 2, dmg: 1.8, reach: 20, knock: 6, stun: 1.5, ranged: 'proj', proj: 'chicken', bounce: 3, rate: 0.75, speed: 20, lob: true, mesh: 'chickenl', word: 'BAWK!', puff: '🪶' } },
  w_mustard: { n: 'Mustard sniper', e: '🌭', p: 700, type: 'gear', slot: 'weapon', req: { lvl: 4 }, weapon: { ammo: 2, dmg: 4.5, reach: 45, knock: 6, ranged: 'proj', proj: 'mustard', rate: 1.1, speed: 60, pierce: 3, mesh: 'sniper', word: 'MUSTARD!', puff: '🌭' } },
  w_potato: { n: 'Potato cannon', e: '🥔', p: 600, type: 'gear', slot: 'weapon', weapon: { ammo: 2, dmg: 3, reach: 30, knock: 12, stun: 1, ranged: 'proj', proj: 'potato', rate: 1.1, speed: 24, lob: true, splash: 3.5, mesh: 'potato', word: 'KA-SPUD!', puff: '🥔' } },
  w_gnome: { n: 'Gnome bazooka', e: '🍄', p: 1500, type: 'gear', slot: 'weapon', req: { lvl: 8 }, weapon: { ammo: 4, dmg: 6, reach: 35, knock: 16, stun: 1.5, ranged: 'proj', proj: 'gnome', rate: 1.6, speed: 22, lob: true, splash: 5.5, mesh: 'gnomezooka', word: 'GNOMED!', puff: '🍄' } },
  // flying (back slot, so it's a choice against a backpack or a lucky sock): hold Space in the air
  jetpack: { n: 'Bean jetpack', e: '🫘', p: 900, type: 'gear', slot: 'back', req: { lvl: 3 }, fly: 'jet', stats: { style: 1 } },
  glidebrella: { n: 'Swoop Jacket', e: '🦇', p: 180, type: 'gear', slot: 'back', fly: 'glide', stats: { style: 1 } },
});
// How a distance weapon's shot flies (2026-12-24, the user: "identify which distance weapons are straight line attacks, and
// which one are parabolic visually so it helps weapon selection"): one shape, colour and word everywhere (the picker, the
// hotbar, the strip, shops, the wardrobe, and the path drawn while you aim: cft-aim pathTick).
D.PATHS = {
  straight: { n: 'Straight', c: '#38c6ff', d: 'flies straight to the crosshair', svg: '<path d="M2 8h15"/><path d="m13 3 7 5-7 5z" fill="currentColor"/>' },
  lobbed: { n: 'Lobbed', c: '#ff9f1c', d: 'arcs over things and lands on the ring', svg: '<path d="M2 12C5 0 13 0 17 10" stroke-dasharray="3.2 2.4"/><ellipse cx="17.5" cy="13" rx="5" ry="1.8"/>' },
  spread: { n: 'Spread', c: '#ff5cc8', d: 'a fan of shots, best up close', svg: '<path d="M2 8h18M2 8 19 2M2 8l17 6"/>' },
  returns: { n: 'Returns', c: '#2fd66f', d: 'flies out, comes back, hits both ways', svg: '<path d="M4 13C16 15 23 9 19 5S7 2 6 7"/><path d="m2.5 6 3.7 4.5L9.5 6z" fill="currentColor"/>' },
};
D.pathOf = w => !w || !(w.ranged === 'proj' || w.ranged === 'shot') ? null : w.back ? 'returns' : (w.pellets || 1) > 1 ? 'spread' : w.lob ? 'lobbed' : 'straight';
D.pathIcon = (k, word) => k ? '<span class="cft-path p-' + k + '" title="' + D.PATHS[k].n + ': ' + D.PATHS[k].d + '"><svg viewBox="0 0 24 16" aria-hidden="true">' + D.PATHS[k].svg + '</svg>' + (word ? '<b>' + D.PATHS[k].n + '</b>' : '') + '</span>' : '';
D.KINDS.fastfood.sells.push('w_straw', 'w_mustard');
D.KINDS.toys.sells.push('w_balloon', 'w_chickenl');
D.KINDS.gift.sells.push('w_confetti', 'w_whoopee');
D.KINDS.grocery.sells.push('w_boomerang');
D.KINDS.clothes.sells.push('w_tshirt', 'glidebrella');
D.KINDS.hardware.sells.push('w_potato', 'w_gnome', 'jetpack');

// Ranged and flying figments. ranged: {r range, cd [min, max] seconds between shots, proj, dmg, speed, lob (arcs), drop (falls
// from above), slow (seconds of "buffering")}; fly = metres above the street (you need something ranged, or a jetpack, to reach it).
Object.assign(D.MONSTERS, {
  spitter: { n: 'Spitball gremlin', e: '🤢', hp: 2.5, speed: 3.6, atk: 4, steal: [0, 0], coins: [4, 7], xp: 20, w: 6, ranged: { r: 15, cd: [1.8, 2.8], proj: 'spit', dmg: 5, speed: 17 } },
  tomato: { n: 'Tomato tosser', e: '🍅', hp: 3, speed: 3.2, atk: 5, steal: [0, 0], coins: [5, 8], xp: 24, w: 5, ranged: { r: 18, cd: [2.2, 3.2], proj: 'tomato', dmg: 6, speed: 14, lob: true } },
  gull: { n: 'Seagull sniper', e: '🕊️', hp: 2, speed: 6.2, atk: 4, steal: [1, 3], coins: [4, 7], xp: 22, w: 5, fly: 3.6, ranged: { r: 14, cd: [2.0, 3.0], proj: 'poop', dmg: 3, drop: true } },
  wifi: { n: 'Wi-Fi wraith', e: '📶', hp: 3.5, speed: 3.4, atk: 5, steal: [0, 0], coins: [6, 9], xp: 28, w: 3, night: true, fly: 2.8, ranged: { r: 20, cd: [2.5, 3.5], proj: 'lag', dmg: 5, speed: 22, slow: 2.5 } },
});
Object.assign(D.CITY_MONSTERS.montreal, { spitter: 'Slush Spitter', tomato: 'Marché Tomato', gull: 'Old Port Gull', wifi: 'Dépanneur Wi-Fi Wraith' });
Object.assign(D.CITY_MONSTERS.newyork, { spitter: 'Hot-Dog Cart Spitter', tomato: 'Broadway Tomato', gull: 'Coney Island Gull', wifi: 'Free-Wi-Fi Wraith' });
Object.assign(D.CITY_MONSTERS.paris, { spitter: 'Gargouille Spitter', tomato: 'Tomate du Marché', gull: 'Seine Gull', wifi: 'Café Wi-Fi Wraith' });
Object.assign(D.CITY_MONSTERS.london, { spitter: 'Puddle Spitter', tomato: 'Market Tomato', gull: 'Chip-Thief Gull', wifi: 'Pub Wi-Fi Wraith' });
Object.assign(D.CITY_MONSTERS.riga, { spitter: 'Kvass Spitter', tomato: 'Central Market Tomato', gull: 'Daugava Gull', wifi: 'Old Town Wi-Fi Wraith' });
Object.assign(D.CITY_MONSTERS.tokyo, { spitter: 'Ramune Spitter', tomato: 'Konbini Tomato', gull: 'Harbour Gull', wifi: 'Pocket Wi-Fi Wraith' });
Object.assign(D.MONSTER_LOCAL, {
  spitter: ['Spitball Gremlin', 'Goo Gobbler', 'Loogie Goblin', 'Puddle Spitter'], tomato: ['Tomato Tosser', 'Splat Goblin', 'Ketchup Imp', 'Saucy Gremlin'],
  gull: ['Seagull Sniper', 'Chip Thief', 'Sky Bomber', 'Gull of Grudges'], wifi: ['Wi-Fi Wraith', 'Router Ghost', 'Buffering Phantom', 'Lag Spectre'],
});
D.MONSTER_LINES.push('Ptoo!', 'Incoming!', 'One bar of signal...', 'SKRAAA!', 'Catch!');

// ---- the city's own absurdities (2026-12-24, modelled in tools/figment_models.py). lvl = your level before they turn up;
// r = how wide they are (metres, before size). Their attacks are in D.MOVES.
Object.assign(D.MONSTERS, {
  pothole: { n: 'Pothole chomper', e: '🕳️', hp: 4, speed: 3.6, atk: 8, steal: [0, 0], coins: [5, 8], xp: 26, w: 6, r: 0.85, weak: { water: 1.4, fire: 0.7, stomp: 1.4, earth: 0.6, volt: 1.2 } },
  jelly: { n: 'Shopping bagfish', e: '🛍️', hp: 2.5, speed: 3.4, atk: 6, steal: [2, 5], coins: [5, 8], xp: 22, w: 6, r: 0.6, weak: { shot: 1.5, fire: 1.5, water: 0.5, bonk: 0.9 } },
  meter: { n: 'Meter mantis', e: '🅿️', hp: 4, speed: 5.4, atk: 9, steal: [3, 9], coins: [7, 11], xp: 30, w: 4.5, lvl: 2, r: 0.7, weak: { volt: 1.6, bonk: 1.1, water: 0.8 } },
  hermit: { n: 'Hot-dog hermit', e: '🌭', hp: 5, speed: 4.2, atk: 10, steal: [0, 0], coins: [7, 11], xp: 34, w: 3.5, lvl: 3, r: 0.85, weak: { water: 0.7, volt: 1.4, fire: 1.3, stomp: 0.7 } },
  squeeze: { n: 'Accordion bat', e: '🪗', hp: 3.5, speed: 5.2, atk: 9, steal: [0, 0], coins: [6, 10], xp: 32, w: 4, lvl: 3, night: true, r: 0.65, weak: { water: 1.6, shot: 1.3, spirit: 1.3, bonk: 0.9 } },
  stairs: { n: 'Escalapede', e: '🪜', hp: 7, speed: 4.6, atk: 13, steal: [0, 0], coins: [9, 14], xp: 48, w: 2, lvl: 4, r: 1.05, weak: { volt: 1.6, water: 1.2, bonk: 0.8 } },
  stoplight: { n: 'Stoplight cyclops', e: '🚦', hp: 8, speed: 3.8, atk: 14, steal: [0, 0], coins: [10, 15], xp: 55, w: 1.8, lvl: 4, r: 0.8, size: 1.1, weak: { volt: 1.5, shot: 1.3, bonk: 0.75, fire: 0.8 } },
  plow: { n: 'Snowplough rhino', e: '🦏', hp: 11, speed: 4.4, atk: 18, steal: [0, 0], coins: [14, 20], xp: 80, w: 1, lvl: 6, r: 1.25, size: 1.15, weak: { fire: 1.6, ice: 0.3, bonk: 0.7, earth: 1.2 } },
});
Object.assign(D.CITY_MONSTERS.montreal, { pothole: 'Nid-de-Poule Chomper', jelly: 'Dépanneur Bagfish', meter: 'Ticket-Agent Mantis', hermit: 'Steamie Hermit', squeeze: 'Tam-Tams Accordion Bat', stairs: 'Berri Escalapede', stoplight: 'No-Right-on-Red Cyclops', plow: 'Déneigement Rhino' });
Object.assign(D.CITY_MONSTERS.newyork, { pothole: 'BQE Pothole Chomper', jelly: 'Thank-You-Bag Bagfish', meter: 'Alternate-Side Mantis', hermit: 'Two-Dollar Hot-Dog Hermit', squeeze: 'Subway-Platform Accordion Bat', stairs: 'Out-of-Service Escalapede', stoplight: 'Don\'t-Walk Cyclops', plow: 'Blizzard Plow Rhino' });
Object.assign(D.CITY_MONSTERS.paris, { pothole: 'Cobblestone Chomper', jelly: 'Baguette-Bag Bagfish', meter: 'Horodateur Mantis', hermit: 'Croque Hermit', squeeze: 'Montmartre Accordion Bat', stairs: 'Châtelet Escalapede', stoplight: 'Étoile Cyclops', plow: 'Boulevard Rhino' });
Object.assign(D.CITY_MONSTERS.london, { pothole: 'Council Pothole Chomper', jelly: 'Ten-Pence Bagfish', meter: 'Pay-and-Display Mantis', hermit: 'Market-Stall Hermit', squeeze: 'Busker Accordion Bat', stairs: 'Stand-on-the-Right Escalapede', stoplight: 'Zebra-Crossing Cyclops', plow: 'One-Inch-of-Snow Rhino' });
Object.assign(D.CITY_MONSTERS.riga, { pothole: 'Springtime Pothole Chomper', jelly: 'Market-Bag Bagfish', meter: 'Zone-A Mantis', hermit: 'Desiņa Hermit', squeeze: 'Song-Festival Accordion Bat', stairs: 'Station Escalapede', stoplight: 'Tram-Crossing Cyclops', plow: 'January Rhino' });
Object.assign(D.CITY_MONSTERS.tokyo, { pothole: 'Manhole-Art Chomper', jelly: 'Konbini-Bag Bagfish', meter: 'Coin-Parking Mantis', hermit: 'Takoyaki-Cart Hermit', squeeze: 'Arcade Accordion Bat', stairs: 'Shinjuku Escalapede', stoplight: 'Scramble-Crossing Cyclops', plow: 'Night-Shift Roadworks Rhino' });
Object.assign(D.MONSTER_LOCAL, {
  pothole: ['Pothole Chomper', 'Axle Eater', 'Road Mouth', 'Suspension Muncher'], jelly: ['Shopping Bagfish', 'Plastic Drifter', 'Carrier-Bag Jelly', 'Receipt Medusa'],
  meter: ['Meter Mantis', 'Overdue Mantis', 'Ticket Stalker', 'Two-Hour-Max Mantis'], hermit: ['Hot-Dog Hermit', 'Food-Cart Crab', 'Mustard Hermit', 'Lunch-Rush Crab'],
  squeeze: ['Accordion Bat', 'Busker Bat', 'Polka Bat', 'Wedding-Band Bat'], stairs: ['Escalapede', 'Mall Centipede', 'Step Creeper', 'Emergency-Stop Crawler'],
  stoplight: ['Stoplight Cyclops', 'Crossroads Cyclops', 'Red-Light Giant', 'Amber Gambler'], plow: ['Snowplough Rhino', 'Salt-Truck Rhino', 'Six-A.M. Rhino', 'Driveway Burier'],
});
// ---- the ladder (cft-foes.js, 2026-12-25, the user: "at first there are only like 3 enemy types but at level 200 or so you
// get all of them"): [kind, the level it moves in]. Easy ones first, a shooter, a flyer or a night one now and then, the
// giants last. The numbers land in D.MONSTERS[k].lvl. tints and bulks: one trait each, multipliers on hp / atk / speed / xp /
// coins, weak = x its weaknesses, w = how often, k (tint) = how strong the colour is, k (bulk) = size, n (bulk) = how many come.
D.FOES = {
  ladder: [['slime', 1], ['rat', 1], ['cone', 1], ['bin', 3], ['sock', 6], ['spitter', 9], ['raccoon', 13], ['jelly', 17], ['gull', 21], ['wisp', 26],
    ['pigeon', 31], ['tomato', 37], ['pothole', 43], ['spider', 50], ['cart', 57], ['squeeze', 65], ['gargoyle', 73], ['meter', 82], ['wifi', 91], ['hermit', 101],
    ['worm', 112], ['stairs', 125], ['brute', 142], ['stoplight', 165], ['plow', 200]],
  tints: [
    { id: 'spicy', n: 'Spicy', e: '🌶️', col: 0xff3b1f, lvl: 2, w: 5, speed: 1.15, atk: 1.1, xp: 1.2, weak: { water: 1.6, ice: 1.3, fire: 0.4 }, d: 'Fast and hot-headed. Water cools it off.' },
    { id: 'frosty', n: 'Frosty', e: '🧊', col: 0x7fdcff, lvl: 5, w: 5, speed: 0.9, hp: 1.25, xp: 1.2, weak: { fire: 1.6, ice: 0.3 }, d: 'Slow and solid. Bring fire.' },
    { id: 'bubblegum', n: 'Bubblegum', e: '🍬', col: 0xff6fc0, lvl: 11, w: 4, hp: 0.85, knock: 2.6, xp: 1.15, weak: { bonk: 1.2, shot: 0.8 }, d: 'Bouncy. One good bonk and it flies.' },
    { id: 'golden', n: 'Golden', e: '🪙', col: 0xffc21f, lvl: 15, w: 1.6, hp: 1.5, speed: 1.1, xp: 1.8, coins: 3, d: 'Full of coins. Do not let it get away.' },
    { id: 'toxic', n: 'Toxic', e: '🧪', col: 0x9dff1f, lvl: 28, w: 4, atk: 1.25, xp: 1.3, weak: { earth: 1.6, water: 0.7 }, d: 'Hits harder. Earth buries it.' },
    { id: 'electric', n: 'Electric', e: '⚡', col: 0x3f7bff, lvl: 40, w: 4, speed: 1.3, xp: 1.35, weak: { earth: 1.5, volt: 0.3, water: 1.3 }, d: 'The fastest colour. Lightning only tickles it.' },
    { id: 'shadow', n: 'Shadow', e: '🌑', col: 0x3a2a5c, lvl: 69, w: 3, hp: 1.35, atk: 1.2, xp: 1.6, weak: { spirit: 1.8, volt: 1.3, shot: 0.8 }, d: 'Hard to see, hard to stop. Spirits scare it.' },
    { id: 'crystal', n: 'Crystal', e: '💎', col: 0xf1e4ff, lvl: 96, w: 2.5, hp: 1.6, speed: 0.92, xp: 1.8, coins: 1.5, weak: { earth: 1.7, stomp: 1.5, bonk: 0.75, shot: 0.75 }, d: 'Bonks slide off. Stomp it or shatter it with earth.' },
    { id: 'disco', n: 'Disco', e: '🪩', col: 0xff4fd8, lvl: 153, w: 1.6, hp: 1.7, speed: 1.15, atk: 1.15, xp: 2.4, coins: 2, d: 'Every colour at once. Worth a lot.' },
    { id: 'glitch', n: 'Glitched', e: '👾', col: 0x00ffd5, lvl: 180, w: 1.6, hp: 1.8, speed: 1.2, atk: 1.3, xp: 2.8, coins: 2, weak: { volt: 1.6, spirit: 1.4 }, d: 'It should not exist. Turn it off with lightning.' },
    // level 201 to 400 (2026-12-31): the colours between the new kinds
    { id: 'rusty', n: 'Rusty', e: '🔩', col: 0xc4561a, lvl: 215, w: 3, hp: 2, speed: 0.8, atk: 1.2, xp: 2, knock: 0.35, weak: { water: 1.9, volt: 1.3, bonk: 0.8 }, d: 'Heavy and slow, and bonks hardly move it. Water finishes what the rain began.' },
    { id: 'espresso', n: 'Overcaffeinated', e: '☕', col: 0x7a4425, lvl: 255, w: 3, hp: 0.9, speed: 1.4, atk: 1.15, xp: 1.9, weak: { ice: 1.8, water: 1.3, spirit: 1.2 }, d: 'It had six coffees. Ice coffee is a different matter.' },
    { id: 'neon', n: 'Neon', e: '💡', col: 0xb6ff00, lvl: 285, w: 2.4, hp: 1.5, speed: 1.15, atk: 1.25, xp: 2.4, coins: 1.5, weak: { shot: 1.6, stomp: 1.3, volt: 0.3 }, d: 'You see it from three streets away. So shoot it from three streets away.' },
    { id: 'stormy', n: 'Stormy', e: '⛈️', col: 0x56789c, lvl: 325, w: 2.4, hp: 1.7, atk: 1.35, xp: 2.6, weak: { earth: 1.9, fire: 1.2, water: 0.4, volt: 0.4 }, d: 'A bad mood with legs. Earth grounds it.' },
    { id: 'cosmic', n: 'Cosmic', e: '🌌', col: 0x4a2bff, lvl: 385, w: 1.6, hp: 2, speed: 1.2, atk: 1.35, xp: 3.4, coins: 3, weak: { spirit: 1.7, stomp: 1.4 }, d: 'It fell from very far up. Jump on it, so it knows how that feels.' },
  ],
  bulks: [
    { id: 'pocket', n0: 'Pocket', k: 0.62, n: 3, lvl: 1, w: 4, hp: 0.4, atk: 0.6, speed: 1.12, xp: 0.45, coins: 0.5 },   // tiny, always three
    { id: 'chunky', n0: 'Chunky', k: 1.35, lvl: 4, w: 5, hp: 1.7, atk: 1.15, speed: 0.92, xp: 1.6, coins: 1.4 },
    { id: 'giant', n0: 'Giant', k: 1.85, lvl: 24, w: 1.5, hp: 3, atk: 1.3, speed: 0.85, xp: 2.8, coins: 2.2 },
    { id: 'colossal', n0: 'Colossal', k: 2.4, lvl: 88, w: 0.5, hp: 5, atk: 1.45, speed: 0.8, xp: 5, coins: 4 },
    { id: 'nesting', n0: 'Nesting', k: 1.55, lvl: 235, w: 2, hp: 1.7, atk: 1.15, speed: 0.95, xp: 1.5, coins: 1.3, split: { bulk: 'pocket', n: 2 } },   // beat it and two small ones climb out (cft-foes.js onKill)
  ],
  twoTone: { lvl: 345, share: 0.35 },   // from this level that share of the coloured ones wears TWO colours, with both traits (the pairs change every day)
  late: { from: 200, near: 110, w: 5 },   // above level `from`: a kind that moved in during your last `near` levels counts at least w, so the new ones do not drown in slimes
  introGap: 75,          // seconds between two introductions
  introXp: 2,            // extra XP for beating a kind the first time (x its own)
  plain: 3,              // bonk this many of a kind before it comes in colours and sizes
  fresh: 10, freshShare: 0.35,   // the newest kind is this share of the spawns until you have bonked it `fresh` times
  cell: 600, crew: 4,    // metres of a neighbourhood, and how many kinds hang around in it on one day
  tintBase: 0.25, tintStep: 0.04, tintMax: 0.6,   // how many come in a colour: more as you unlock more
  bulkShare: 0.4,        // how many come in another size
};
for (const [k, l] of D.FOES.ladder) D.MONSTERS[k].lvl = l;
// ---- the weapon ladder (2026-12-25, the user: "gate some weapons based on level, like you gate monsters today, so they appear
// in the shops but can't be bought yet"). [weapon, level] -> D.ITEMS[k].req.lvl (Admin > Balance > Weapons). Shops show a
// locked one with its level (U.shopPanel), loot and shooters lying around town keep to it too (cft-rpg.js makeGear,
// cft-aim.js). What you already own stays yours.
D.ARSENAL = [['w_baguette', 1], ['w_chicken', 1], ['w_pillow', 1], ['w_straw', 1], ['w_noodle', 1], ['w_selfie', 1], ['w_rosapan', 1], ['w_fish', 3], ['w_balloon', 4],
  ['w_plunger', 5], ['w_pan', 7], ['w_boomerang', 8], ['w_rake', 10], ['w_yoyo', 12], ['w_whoopee', 14], ['w_confetti', 16], ['w_tether', 18],
  ['w_tshirt', 21], ['w_blower', 25], ['w_bubble', 30], ['w_chickenl', 35], ['w_potato', 42], ['w_guitar', 50], ['w_mustard', 60], ['w_gnome', 75]];
for (const [k, l] of D.ARSENAL) D.ITEMS[k].req = Object.assign({}, D.ITEMS[k].req, { lvl: l });
D.TIPS.push('Shops show weapons you can\'t buy yet, with the level they open at. The Gnome bazooka waits for level 75. It is patient. It is a gnome.',
  'Jay is building something that pulls coins out of the street and into your pocket 🧲. He hangs out at the tech shop.');
// what each of the new ones mutters (the others use D.MONSTER_LINES)
D.KIND_LINES = {
  duck: ['Quack.', 'Quack?', 'QUACK!', 'Quack quack.', 'Quaaaack.', '...quack.'],
  pothole: ['Seven thousand hubcaps.', 'Your suspension smells lovely.', 'They filled me in once. ONCE.', 'Report me. Go on. Report me.'],
  jelly: ['THANK YOU THANK YOU', 'Do you need a bag?', 'Five cents each.', 'I live in a drawer of my cousins.', '*crinkle*'],
  meter: ['EXPIRED.', 'You were two minutes late.', 'Exact change only.', 'I also accept tears.', 'Tick. Tick. Ticket.'],
  hermit: ['Everything on it?', 'Mustard. No questions.', 'The rent is very reasonable.', 'Snip snip, who\'s next?', 'That is not relish.'],
  squeeze: ['*wheeze*', 'I know ONE song.', 'No, I do not take requests.', 'And now, the long version!', 'Tips are mandatory.'],
  stairs: ['Stand on the right.', 'Mind the gap.', 'Out of order since 2019.', 'Please hold my handrail.', 'Nobody presses my nose.'],
  stoplight: ['GREEN! No wait.', 'You call that a full stop?', 'I saw that.', 'Yellow means PANIC.', 'I change when I feel like it.'],
  plow: ['Whose car is THAT?', 'You just shovelled? Cute.', 'BEEP. BEEP. BEEP.', 'It is 4 a.m. and I am AWAKE.'],
};

D.EVENTS.push(
  { id: 'ohio', n: '🌀 Only in Ohio...', sub: 'Gravity just clocked out for a bit. Jump!', w: 3, chaos: true },
  { id: 'glitch', n: '🖥️ The simulation is lagging', sub: 'Everyone froze in a T-pose. Reality.exe has stopped responding.', w: 3, chaos: true },
  { id: 'catsdogs', n: '🐈 It\'s raining cats and dogs!', sub: 'Literally. Walk into them for a mood boost.', w: 3, chaos: true, day: true },
  { id: 'cheese', n: '🧀 Cheese meteor shower!', sub: 'Big wedges falling from the sky. Grab them for coins. Mind your head.', w: 3, chaos: true },
  { id: 'sixseven', n: '🖐️ SIX SEVEN!', sub: 'The kids of the block found you. Press E to join in.', w: 3, chaos: true, day: true },
  { id: 'balloons', n: '🎈 A balloon truck tipped over!', sub: 'Balloons drifting up everywhere. Pop them (F, or shoot them) for coins.', w: 3, chaos: true },
);

// Ten wackier ones, each with something to do (cft-wacky.js, 2026-12-24)
D.EVENTS.push(
  { id: 'wgiant', n: '🦶 You drank the growth smoothie!', sub: 'You are house-sized. Kick the traffic. Jump for a shockwave.', w: 3, wacky: true },
  { id: 'wlava', n: '🌋 The floor is lava!', sub: 'Hop on the donuts, couches and cars. Don\'t touch the ground!', w: 3, wacky: true },
  { id: 'wbeat', n: '🪩 The city caught the beat!', sub: 'Jump or swing when the ring closes on your feet.', w: 3, wacky: true },
  { id: 'wmafia', n: '🐦 The Pigeon Mafia wants a word', sub: 'Bring the Don five baguettes before the clock runs out.', w: 3, wacky: true },
  { id: 'wstrike', n: '🚗 The cars are on strike!', sub: 'They grew legs. Run under one to tickle it, then bounce on its roof.', w: 3, wacky: true },
  { id: 'wbubble', n: '🫧 Bubble wrap street!', sub: 'Pop it all. Jump for a big pop. Gold ones launch you.', w: 3, wacky: true },
  { id: 'whand', n: '🧤 A giant hand is playing with the city', sub: 'Dodge the poke. Hit the palm for a high five!', w: 3, wacky: true },
  { id: 'wkitten', n: '🐈 A house-sized kitten!', sub: 'You hold the laser pointer. Look where it should pounce: get the yarn!', w: 3, wacky: true },
  { id: 'wball', n: '🧆 Runaway meatball!', sub: 'Jump on top and steer it. It picks up everything it rolls over.', w: 3, wacky: true },
  { id: 'wconga', n: '💃 Conga line!', sub: 'Touch people to add them. Don\'t run into your own line!', w: 3, wacky: true, day: true },
  // thirteen more to play with (cft-weird.js, 2026-12-31: "bubble wrap popping is so fun, avoiding a finger from god is fun too. more of that please")
  { id: 'wpiano', n: '🎹 The street is a piano!', sub: 'Step on the golden keys. The finger shows you the next one.', w: 3, wacky: true },
  { id: 'wmarble', n: '🔮 Somebody up there plays marbles', sub: 'Step aside or jump over them. Hit one to send it back!', w: 4, wacky: true },
  { id: 'wcrayon', n: '🖍️ The hand found a crayon', sub: 'Run along the line it draws and turn it to gold.', w: 3, wacky: true },
  { id: 'wwalk', n: '✌️ Two fingers are out for a walk', sub: 'They want to catch you! Jump away when they crouch, tickle them when they land.', w: 4, wacky: true },
  { id: 'wjelly', n: '🍮 The street is jelly!', sub: 'Keep bouncing, higher and higher. Catch the fruit in the air.', w: 3, wacky: true },
  { id: 'wclouds', n: '☁️ Cloud stairs!', sub: 'Bounce up from cloud to cloud and touch the star.', w: 3, wacky: true },
  { id: 'wzip', n: '🤐 The street has a zipper', sub: 'Grab the golden tab and run!', w: 3, wacky: true },
  { id: 'wducks', n: '🦆 It\'s raining rubber ducks!', sub: 'Bounce from duck to duck. Don\'t touch the ground!', w: 3, wacky: true },
  { id: 'wpaws', n: '🐾 Cats in boxes!', sub: 'Boop every paw before it is gone. Hit it or jump on it.', w: 3, wacky: true },
  { id: 'wsneeze', n: '🤧 Something huge is about to sneeze', sub: 'Be in the air when it does, and fly!', w: 3, wacky: true },
  { id: 'weraser', n: '✏️ Somebody is rubbing out the street!', sub: 'Run over the white paper to colour it in again.', w: 3, wacky: true },
  { id: 'wcopy', n: '🪞 Everybody copies you!', sub: 'Jump, swing, spin round. They all do it too.', w: 3, wacky: true, day: true },
  { id: 'wbowl', n: '🎳 Street bowling!', sub: 'Run into the ball, or hit it. Knock them all down!', w: 3, wacky: true },
);
// How long, how much for the prize, what people say (cft-wacky.js)
D.WACKY = {
  win: { money: 45, xp: 60 },   // the prize for reaching the goal, x (1 + 8% per level); a small tip for each good move on top
  xp: 20,                       // just for being there
  cap: 90,                      // the most the small tips of one event add up to (x level)
  favs: ['wbubble', 'whand', 'wwalk', 'wmarble'],   // the user's favourites and their family: they come back most often (D.TUNE.whimsy.fav)
  omen: ['?!', 'HUH?', 'UH-OH!', 'OOH?', 'WAIT, WHAT?'],     // in the air in front of you, just before
  secs: { wgiant: 34, wlava: 42, wbeat: 40, wmafia: 55, wstrike: 55, wbubble: 40, whand: 58, wkitten: 50, wball: 48, wconga: 45,
    wpiano: 44, wmarble: 40, wcrayon: 40, wwalk: 45, wjelly: 38, wclouds: 45, wzip: 36, wducks: 42, wpaws: 36, wsneeze: 34, weraser: 42, wcopy: 32, wbowl: 48 },
  goal: { wgiant: 20, wlava: 12, wbeat: 12, wmafia: 5, wstrike: 4, wbubble: 260, whand: 3, wkitten: 5, wball: 30, wconga: 8,
    wpiano: 14, wmarble: 9, wcrayon: 10, wwalk: 6, wjelly: 9, wclouds: 11, wzip: 10, wducks: 14, wpaws: 10, wsneeze: 90, weraser: 420, wcopy: 12, wbowl: 16 },
  LINES: {
    giant: ['Nice shoes!!', 'Do NOT look up.', 'Is that a building? It waved!', 'Watch the begonias!', 'My insurance doesn\'t cover feet!', 'Can you see my house from up there?'],
    kicked: ['WHEEEE!', 'I can see the bakery!', 'Not again!', 'Five stars!', 'My coffee!'],
    lava: ['HOT HOT HOT!', 'My good shoes!', 'Who ordered lava?!', 'Ow. Ow. Ow. Ow.', 'I left my couch for THIS?', 'Is it Tuesday already?'],
    beat: ['This is my JAM!', 'The buildings have rhythm!', 'My hips have a warrant out.', 'DJ Pothole in the house!', 'Feel the bass!'],
    don: ['Nice street. Shame if somebody... cooed on it.', 'You got bread? Everybody\'s got bread.', 'I made him an offer: crumbs.', 'My cousin Vinny is on that statue.'],
    goons: ['Coo.', 'Da boss is hungry.', 'I know a guy. He\'s also a pigeon.', 'Fuhgeddaboud-coo.', 'Keep walkin\'.', 'You see nothin\'.'],
    strike: ['WHAT DO WE WANT? PREMIUM!', 'No more potholes!', 'My tyres are TIRED!', 'Parallel parking is oppression!', 'Honk if you\'re unionised!', 'Walking is my cardio now.'],
    tickle: ['HEHEHE! STOP!', 'Not the exhaust pipe!', 'HAHA! My chassis!', 'I\'m ticklish there!'],
    settled: ['Fine. Back to work.', 'Okay! OKAY! New wipers and a hug.', 'We accept your terms.', 'Best negotiation ever.'],
    bubble: ['*pop* Sorry. *pop* Can\'t stop. *pop*', 'My therapist says one more.', 'Best. Pavement. EVER.', 'Handle with care, they said.'],
    hand: ['ooh, a tiny city!', 'boop.', 'so many little cars...', 'where are the batteries?'],
    kitten: ['It\'s SO FLUFFY!', 'Who\'s a good apartment block?', 'Did it just knock over a bus?', 'I\'m allergic. Worth it.', 'Don\'t. Move. The red dot.'],
    ball: ['Is that... marinara?', 'MY GNOME!', 'Nonna, what have you done?!', 'Save some for me!', 'It\'s got my hydrant!'],
    stuck: ['WHEEE-blub-EEE!', 'I smell oregano!', 'This is fine!', 'I live here now!'],
    conga: ['Wait for me!', 'I was on my way to the dentist. Forget the dentist!', 'Hands on hips!', 'Best commute ever.', 'Is this the line for the bus?'],
    piano: ['Do you take requests?', 'My feet only know the drums!', 'That was a B flat. I stepped on it.', 'My piano teacher should see this!'],
    marble: ['Whose turn is it?', 'I lost mine years ago!', 'Is that a cat\'s eye?!', 'Heads up! And down! And up!'],
    crayon: ['It\'s outside the lines!', 'My kid could draw that. Bigger, though.', 'Somebody hide the wallpaper!', 'Is it a snake? It\'s a snake.'],
    walk: ['Those fingers have no business here!', 'It walks better than my uncle!', 'Do NOT let it find the phone book.', 'Run! It\'s feeling peckish!'],
    jelly: ['My shoes are strawberry now!', 'I am wobbling and I like it!', 'Who left the street out of the fridge?', 'Whoa-oa-oa-oa!'],
    clouds: ['Is it going to rain UP?', 'Say hello to my kite!', 'I told you it was nice up there!', 'That one looks like a cloud!'],
    zip: ['Somebody\'s fly is open!', 'So THAT is where my socks go!', 'Mind the gap! The sparkly gap!', 'Is that... underneath?'],
    ducks: ['QUACK! I mean: ouch!', 'Is somebody running a bath?', 'I only wanted ONE duck!', 'It squeaked at me!'],
    paws: ['Is that box... purring?', 'Don\'t pet the box. Okay, pet the box.', 'I ordered shoes!', 'So many toe beans!'],
    sneeze: ['Bless you!!', 'Hold on to your hat!', 'Somebody get it a tissue! A BIG one!', 'Not again, I just did my hair!'],
    eraser: ['It rubbed out my parking spot!', 'Am I a sketch? Do I look like a sketch?', 'I was STANDING there!', 'Quick, colour it in!'],
    copy: ['Why am I doing this?', 'I can\'t stop!', 'Do the arm thing again!', 'You lead, we follow!'],
    copyend: ['Same time tomorrow?', 'My knees! Worth it.', 'What just happened?'],
    bowl: ['Do you need special shoes for this?', 'Watch out, split!', 'My whole street is a lane!', 'Who picks them up again?'],
    pins: ['Not the face!', 'Wheee!', 'I just stood up!', 'Tell my bowling ball I love it!'],
  },
};

// Everything else the chaos update needs (cft-chaos.js)
D.CHAOS = {
  // the mayhem meter: chain chaos without stopping; [points, letter, name]
  RANKS: [[0, 'D', 'Dull'], [150, 'C', 'Chaotic'], [400, 'B', 'Bonkers'], [900, 'A', 'Absolutely Unhinged'], [1800, 'S', 'Sigma Mayhem'], [3200, 'SS', 'Certified Brainrot'], [5500, 'SSS', 'OHIO FINAL BOSS']],
  POINTS: { kill: 60, bigKill: 200, parry: 120, dodge: 75, luck: 5, weak: 30, block: 10, smash: 40, wreck: 150, combo: 25, hit: 15, pinata: 120, ball: 40, launch: 80, hoop: 70, photo: 150, fart: 30, stink: 90, peel: 50, bounce: 40, reflect: 200, air: 12, cushion: 45, stunt: 100, firering: 150 },
  // what a hit is worth when the move is fresh (cft-chaos.js C.hit); repeated it shrinks (D.TUNE.chaos.stale)
  MOVES: { bonk: 14, fin: 28, rush: 20, dive: 75, stomp: 75, counter: 80, flurry: 30, charged: 80, shot: 55, blast: 55, throw: 75, bowl: 60, splash: 60, water: 60, ice: 60, fire: 60, volt: 60, earth: 60, spirit: 60, car: 50, other: 50 },
  // aura: a number that only goes up for cool things (and down for very uncool ones). Purely for the meme.
  AURA: { kill: 10, bigKill: 100, parry: 50, reflect: 150, photo: 100, legendary: 1000, mission: 500, level: 250, hoop: 30, rankS: 670, rankSSS: 6700, stink: 67,
    poop: -100, blackout: -1000, tomato: -50, lag: -25, peel: 20 },
  FART: ['EW!', 'Who did that?!', 'Bro...', 'My eyes are watering!', 'Was that a duck?', 'Respectfully: no.', 'I can taste it.', '10/10, no notes.', 'The audacity!', 'Sir, this is a sidewalk.', 'Biohazard!'],
  FART_WORDS: ['*PFFFRT*', 'BRAAAP!', '*toot*', 'THHHPPPT!', 'PRRRRP!', '*squeak*'],
  BLIMPS: ['BUY MORE BANANAS', 'YOU ARE THE MAIN CHARACTER', 'TOUCH GRASS', '6 7', 'STAY HYDRATED', 'THIS BLIMP HAS NO PURPOSE', 'HONK IF YOU LOVE GEESE', 'NO CAP', 'SEND SNACKS', 'AURA +1000', 'BEWARE OF GULLS', 'MOM, I\'M ON A BLIMP'],
  POTTY: ['*grunting noises*', 'OCCUPIED!!', 'Five more minutes!', 'Who\'s there?', 'I live here now.', '*flush* ...*flush*'],
  // Street brainrot: rare made-up creatures to photograph (📸 E). rar: common | rare | legendary; fly: hovers; night: only after dark
  BRAINROT: [
    { id: 'sharkini', n: 'Sharkini Sneakerini', e: '🦈', rar: 'common', line: 'A shark that bought sneakers and never looked back.', say: ['Sneakerini!', '*squeak squeak*', 'Chomp-chomp, fresh kicks.'] },
    { id: 'bananito', n: 'Bananito Copterino', e: '🍌', rar: 'common', fly: true, line: 'A banana with a propeller. Nobody asked how.', say: ['Wop-wop-wop!', 'Banana in the sky!', 'Potassium AIRLINES!'] },
    { id: 'frigo', n: 'Frigorifero Camelo', e: '🐪', rar: 'common', line: 'Half fridge, half camel. Keeps your drinks cold across the desert.', say: ['Brrr-ummm.', '*hum of a fridge*', 'Got milk?'] },
    { id: 'toastito', n: 'Toastito Flamingo', e: '🦩', rar: 'common', line: 'A flamingo with a toaster for a body. Pops toast when startled.', say: ['*POP*', 'Toast?', 'Crispy on one leg.'] },
    { id: 'croissanto', n: 'Croccodilo Croissanto', e: '🥐', rar: 'rare', line: 'A crocodile, but laminated. 27 buttery layers of danger.', say: ['Flaky!', 'Snap... crunch.', 'Bonjour, snack.'] },
    { id: 'gnomo', n: 'Gnomo Rocketto', e: '🚀', rar: 'rare', fly: true, line: 'A garden gnome who quit the garden. Now he does loops.', say: ['WHEEEE!', 'Off to space!', 'The garden can\'t hold me!'] },
    { id: 'polpo', n: 'Polpo Cappuccino', e: '🐙', rar: 'common', line: 'An octopus living in a giant coffee cup. Eight arms, zero sleep.', say: ['Extra shot?', '*slurp*', 'I have 8 arms and 0 chill.'] },
    { id: 'toiletto', n: 'Toiletto Turbino', e: '🚽', rar: 'rare', fly: true, line: 'A toilet with two rocket boosters. Flushes at Mach 2.', say: ['*FLUSHHH*', 'VROOOM-gurgle!', 'Sky plumbing!'] },
    { id: 'pizzaro', n: 'Pizzaro Pigeonelli', e: '🍕', rar: 'common', fly: true, line: 'A pigeon whose wings are two slices of pizza. Extra cheese, extra coo.', say: ['Coo-capricciosa!', 'Pepperoni coo!', '*flap flap drip*'] },
    { id: 'lampo', n: 'Lampo Mothini', e: '💡', rar: 'rare', fly: true, night: true, line: 'A moth that finally caught a lamp. Do not separate them.', say: ['LAMP.', 'Bright... so bright...', 'Mine. Forever.'] },
    { id: 'sushi', n: 'Sushino Samurino', e: '🍣', rar: 'common', line: 'A sushi roll with a headband and an unshakeable sense of honour.', say: ['Hai!', 'Wasabi strike!', 'Rolling!'] },
    { id: 'capy', n: 'Capybara Supremo', e: '👑', rar: 'legendary', line: 'The golden capybara. Unbothered. Moisturised. In its lane.', say: ['...', '*vibes*', '*chews grass with authority*'] },
  ],
  DEX_H: { possum: 0.8, bananito: 2, frigo: 3, toastito: 2.35, croissanto: 1.05, duck: 0.8, toiletto: 1.95, pizzaro: 1.7, lampo: 2.0, sushi: 1.45, capy: 1.7 },   // how tall the sculpted ones stand (m, before CHAR_K); others: as tall as their simple shape
  // ordinary neighbours who happen to be animals: they wander about, some follow you; they're in the Dex too
  CRITTERS: [
    { id: 'squirrel', n: 'Squirrel', e: '🐿️', speed: 5.5, flee: 6, say: ['*chitter*', 'NUT?', 'Not now, I\'m busy!'] },
    { id: 'frog', n: 'Frog', e: '🐸', speed: 2.5, hop: true, flee: 4, say: ['Ribbit.', 'Ribbit?', '*judges you*'] },
    { id: 'capybara', n: 'Capybara', e: '🦫', speed: 0.6, flee: 0, say: ['*unbothered*', 'Chillin\'.', '*vibes*'] },
    { id: 'crab', n: 'Crab', e: '🦀', speed: 2.2, sideways: true, flee: 3, say: ['🦀 🦀 🦀', '*clack clack*', 'Crab rave time.'] },
    { id: 'snail', n: 'A snail (no relation)', e: '🐌', speed: 0.35, follow: true, flee: 0, say: ['Not that snail.', 'Different snail.', 'We are not all like that.', 'I just like you.'] },
    { id: 'duck', n: 'Duck family', e: '🦆', speed: 2.6, follow: true, flee: 0, say: ['Quack!', 'Quack quack!', '*waddle waddle*'] },
    { id: 'cow', n: 'A cow? Here?', e: '🐄', speed: 0.9, flee: 0, say: ['Moo?', 'Moooo.', 'I live here, actually.'] },
    { id: 'possum', n: 'Possum', e: '🐀', speed: 2.8, flee: 5, dead: true, say: ['*plays dead*', 'Hiss!', 'I\'m not here.'] },
  ],
  TUBE_COLS: [0xff5c8a, 0xffc21f, 0x35e06a, 0x38bdf8, 0x9b5cf6, 0xff8a3d, 0xe8453c],
  PINATA_COLS: [0xff5c8a, 0xffc21f, 0x35e06a, 0x38bdf8, 0x9b5cf6],
};

// The first gear with a magnet (2026-12-25): the watch is handed over in the middle, so the last step is playing with it
S('s-magnet', 'Animal Magnetism', 'jay', 'tech', { m: ['c4-jay'] }, ['Jay: Okay, question. In every game ever made, you walk past a coin and it flies into your pocket. In real life I have to bend down. Like a farmer.',
  'Jay: So I built a loot magnet. Version one is stuck to a bus. It is a very nice bus. I wave when it goes by.',
  'Jay: Version two goes in a watch, and I am four parts short. They fell off version one. Follow the bus route. Figuratively.'],
  [{ do: 'collect', what: 'part', n: 4, near: 'here', text: 'Find 4 magnet parts ⚙️' },
    { do: 'talk', who: 'jay', at: 'tech', text: 'Bring the parts to Jay', get: { gear: 'magnetwatch' }, say: ['Jay: Perfect. Hold out your arm. Click. Now, do not hug a refrigerator. I cannot stress this enough.',
      'Jay: Coins, coffee, gems, whatever is lying around: get close, and it comes to you. Go for a walk. Look casual.'] },
    { do: 'count', key: 'magnetpicks', n: 8, text: 'Walk near things and let the watch pull in 8 of them 🧲' }],
  ['Jay: It works! Everybody said I would never attract anything. Who is laughing now? Still everybody. But I have coins.',
    'Jay: Funny thing, though. I wore it all week, and I stopped chasing stuff. I just got close and paid attention. It turns out most good things come to you like that. People, too.',
    'Jay: Anyway. Keep the watch. If a bus follows you home, that one is mine.'], { money: 120, xp: 320, stats: { cred: 1 }, rel: { jay: 12 } });

// Missions for the chaos update (givers who already know you, at their usual spots)
S('s-pew', 'Pew Pew Diplomacy', 'bouchard', 'community', { m: ['s-morning-rush'] }, ['Bouchard: Citizen. You ducked four times while I said hello. Tomatoes, you say? Goo? And the seagulls... I won\'t say what the seagulls throw.',
  'Bouchard: Time to fight fire with water balloons. Get something that shoots and show them.'],
  [{ do: 'count', key: 'shots', n: 20, text: 'Fire a ranged weapon 20 times (toy shops sell water balloon launchers 🎈, fast food places sell spitball straws 🥤)' }, { do: 'count', key: 'bonk_gull', n: 3, text: 'Bonk 3 seagull snipers out of the sky 🕊️' }],
  ['Bouchard: The skies are safe. My hat is not. Never mind my hat.'], { money: 220, xp: 450, stats: { cred: 1 }, rel: { bouchard: 10 } });
S('s-brainrot', 'Brainrot Researcher', 'okafor', 'library', { lvl: 3 }, ['Okafor: I have a paper to write and I need data. There are... creatures. A shark in sneakers. A banana with a propeller. I am not making this up.',
  'Okafor: Photograph them for me. When one is close, press E. Science thanks you.'],
  [{ do: 'count', key: 'dex', abs: true, n: 4, text: 'Photograph 4 different creatures for the Dex (📸 E when one is close; the ❓ on the minimap)' }],
  ['Okafor: Fascinating. Deeply upsetting, but fascinating. Keep going if you like: the Dex is on your phone.'], { money: 200, xp: 500, stats: { smarts: 2 }, rel: { okafor: 12 } });
S('s-brainrot2', 'The Brainrot Thesis', 'okafor', 'library', { m: ['s-brainrot'] }, ['Okafor: The faculty laughed at me. They will not laugh at ten creatures. Find me more. The golden capybara is said to exist...'],
  [{ do: 'count', key: 'dex', abs: true, n: 10, text: 'Fill the Dex with 10 creatures (rare ones fly, some only come out at night)' }],
  ['Okafor: Published. Peer-reviewed by a frog. I owe you a footnote.'], { money: 500, xp: 1200, stats: { smarts: 3 }, rel: { okafor: 15 } });
S('s-beans', 'Beans of Glory', 'max', 'home', { m: ['s-hold-line'] }, ['Max: So a guy at the hardware store built a jetpack that runs on beans. Just beans. I need someone brave. Or someone who likes beans.',
  'Max: Or a glider jacket from a clothes shop, if you\'re a coward. A stylish coward.'],
  [{ do: 'count', key: 'airtime', n: 30, text: 'Spend 30 seconds flying: a Bean jetpack 🫘 (hardware) or a Swoop Jacket 🦇 (clothes), hold Space in the air' }, { do: 'count', key: 'hoops', n: 5, text: 'Fly through 5 golden sky hoops ⭕ (they appear once you can fly)' }],
  ['Max: You smell like a burrito and you look like a legend. Respect.'], { money: 300, xp: 600, stats: { fit: 1, style: 1 }, rel: { max: 10 } });
S('s-unhinged', 'Absolutely Unhinged', 'kai', 'park', { m: ['s-wrecking-ball'] }, ['Kai: Okay. Smashing one thing is cute. Smashing EVERYTHING in one go? That\'s art. Watch the meter at the top.',
  'Kai: Keep the chaos going without stopping: bonk, smash, fly, launch, pop. Hit rank A. Then S.'],
  [{ do: 'count', key: 'rankA', n: 1, text: 'Reach mayhem rank A (Absolutely Unhinged): chain chaos without a break' }, { do: 'count', key: 'rankS', n: 1, text: 'Now reach rank S (Sigma Mayhem)' }],
  ['Kai: That was the most beautiful thing I\'ve ever seen. A gnome is still in orbit.'], { money: 350, xp: 700, stats: { cred: 2 }, rel: { kai: 12 } });

D.RPG.ACH.push(
  { id: 'aura1', cat: 'Chaos', e: '😎', n: 'Aura Farmer', d: 'Collect 1,000 aura', k: 'aura', c: 1000, pts: 10 },
  { id: 'aura2', cat: 'Chaos', e: '🌌', n: 'Infinite Aura', d: 'Collect 10,000 aura', k: 'aura', c: 10000, pts: 25, title: 'the Aura Farmer' },
  { id: 'rankS', cat: 'Chaos', e: '🌀', n: 'Sigma Mayhem', d: 'Reach mayhem rank S', k: 'rankS', c: 1, pts: 10 },
  { id: 'rankSSS', cat: 'Chaos', e: '🤯', n: 'Ohio Final Boss', d: 'Reach mayhem rank SSS', k: 'rankSSS', c: 1, pts: 25, title: 'the Unhinged' },
  { id: 'dex6', cat: 'Chaos', e: '📸', n: 'Brainrot Scholar', d: 'Photograph 6 creatures', k: 'dex', c: 6, pts: 10 },
  { id: 'dex20', cat: 'Chaos', e: '🎓', n: 'Gotta Snap Them All', d: 'Photograph all 20 creatures', k: 'dex', c: 20, pts: 50, title: 'the Brainrot Professor' },
  { id: 'farts', cat: 'Chaos', e: '💨', n: 'Six Seven', d: 'Toot 67 times (B)', k: 'farts', c: 67, pts: 10, title: 'the Sixty-Seven' },
  { id: 'hoops', cat: 'Chaos', e: '⭕', n: 'Ring Master', d: 'Fly through 25 sky hoops', k: 'hoops', c: 25, pts: 10 },
  { id: 'shots', cat: 'Chaos', e: '🎯', n: 'Pew Pew Pew', d: 'Fire 500 shots', k: 'shots', c: 500, pts: 10 },
  { id: 'reflect', cat: 'Chaos', e: '🔁', n: 'Return to Sender', d: 'Dodge through 10 shots, so they fly back at whoever threw them', k: 'reflects', c: 10, pts: 25 },
  { id: 'pinatas', cat: 'Chaos', e: '🪅', n: 'Piñata Party', d: 'Pop 20 piñatas', k: 'pinatas', c: 20, pts: 10 },
  { id: 'gnomes', cat: 'Chaos', e: '🍄', n: 'Gnome Liberation Front', d: 'Smash 25 garden gnomes', k: 'smash_gnome', c: 25, pts: 10 },
);

// ======================================================== the stunt update (2026-11-19, cft-stunt.js)
// The user: "Add more things for doing car tricks. They appear as you get in the car. Get some air time, have some fun
// doing flips and jumping through rings of fire." Get in any car (yours, or borrow a parked one with E) and a stunt
// course pops up along the streets around you: boost arrows, ramps, MEGA ramps, rings of fire. In the air: W/S flip,
// A/D spin, Space barrel roll. Land on four wheels. Since 2026-12-24 also loops, corkscrews, spring pads, drifts, close calls.
D.STUNT = {
  // course kinds: L / H / w = ramp length, height, width (m); vy = launch speed up (m/s) at the speed it's built for;
  // rings = where the rings of fire hang, as a share of the time to the top of the jump; R = ring radius (m)
  KINDS: {
    kicker: { n: 'Kicker', e: '🛹', L: 5, H: 0.9, w: 4.6, vy: 10, rings: [], R: 3.2, weight: 0.14 },
    ramp: { n: 'Ramp', e: '🔥', L: 8, H: 1.7, w: 5, vy: 15, rings: [1], R: 3.3, weight: 0.3 },
    mega: { n: 'MEGA ramp', e: '🌋', L: 13, H: 3.4, w: 6, vy: 21, rings: [0.55, 1, 1.45], R: 3.7, weight: 0.16 },
    alley: { n: 'Fire alley', e: '🔥', alley: 3, gap: 15, R: 2.9, weight: 0.16 },   // rings of fire standing on the road
    // the feel round (2026-12-24, "make it feel more like a driving game with crazy stunts")
    loop: { n: 'Loop', e: '➰', loop: 6.5, s: 1.7, w: 3.2, L: 9, rings: [], R: 3, weight: 0.22 },   // loop = radius (m), s = half the sideways shift: in on the left lane, out on the right
    corkscrew: { n: 'Corkscrew', e: '🌀', L: 8, H: 1.9, w: 5, vy: 15.5, rings: [1], R: 3.4, twist: 1, weight: 0.16 },   // twist = barrel rolls it gives you
    spring: { n: 'Spring pad', e: '🦘', spring: true, L: 0, H: 0.4, w: 4, vy: 17, rings: [1], R: 3.6, weight: 0.14 },
  },
  PTS: { air: 120, flip: 500, half: 200, roll: 350, ring: 600, ringGround: 250, eye: 400, fakie: 300, roof: 500, big: 150, singe: 80,
    loop: 800, drift: [120, 350, 800], close: 100 },   // drift = small, big, huge
  WIPEOUT: ['The car is fine. Your dignity is not.', 'Wheels go DOWN, bestie.', 'Physics: 1. You: 0.', 'The pigeons saw that.',
    'Was that a parallel-parking attempt?', '2/10 landing. 10/10 commitment.', 'Certified crash-test dummy moment.',
    'Insurance has left the chat.', 'You meant to do that. Right?', 'Roof side down is a choice.'],
  CRASH: ['BONK!', 'WHO PUT THAT THERE?', 'WALL: 1, YOU: 0', 'IT\'LL BUFF OUT!', 'CRUNCH!'],
  DRIFT: ['NICE DRIFT!', 'BIG DRIFT!', 'HUGE DRIFT!'], LOOP: ['LOOP THE LOOP!', 'UPSIDE DOWN!', 'GRAVITY? NO.', 'WHEEEEE!'], CLOSE: ['CLOSE CALL!', 'SO CLOSE!', 'PAINT SWAP!', 'THREADED IT!'],
  AIR: ['AIR!', 'YEET!', 'SEND IT!', 'WHEEE!', 'LIFTOFF!'],
};
D.RPG.ACH.push(
  { id: 'stunt1', cat: 'Stunts', e: '🏁', n: 'Hold My Juice Box', d: 'Land your first car stunt', k: 'stunts', c: 1, pts: 10 },
  { id: 'stunt50', cat: 'Stunts', e: '🏎️', n: 'Stunt Double', d: 'Land 50 car stunts', k: 'stunts', c: 50, pts: 25, title: 'the Stunt Double' },
  { id: 'fire1', cat: 'Stunts', e: '🔥', n: 'Through the Fire', d: 'Drive through a ring of fire', k: 'firerings', c: 1, pts: 10 },
  { id: 'fire30', cat: 'Stunts', e: '🌋', n: 'Ring of Fire Regular', d: 'Drive through 30 rings of fire', k: 'firerings', c: 30, pts: 25, title: 'the Human Torch' },
  { id: 'flips10', cat: 'Stunts', e: '🔄', n: 'Flip Mode', d: 'Flip a car 10 times (and land it)', k: 'flips', c: 10, pts: 10 },
  { id: 'rolls10', cat: 'Stunts', e: '🌀', n: 'Do a Barrel Roll', d: 'Barrel-roll a car 10 times (and land it)', k: 'rolls', c: 10, pts: 10 },
  { id: 'eyes5', cat: 'Stunts', e: '🎯', n: 'Bullseye!', d: 'Land on 5 bullseye pads', k: 'bullseyes', c: 5, pts: 10 },
  { id: 'loops10', cat: 'Stunts', e: '➰', n: 'Loopy', d: 'Drive round a loop 10 times', k: 'loops', c: 10, pts: 10 },
  { id: 'drifts25', cat: 'Stunts', e: '💨', n: 'Sideways Is a Direction', d: 'Finish 25 big drifts', k: 'bigdrifts', c: 25, pts: 25, title: 'the Sideways One' },
  { id: 'close25', cat: 'Stunts', e: '😬', n: 'Paint Swapper', d: 'Shave past 25 cars at speed', k: 'closecalls', c: 25, pts: 10 },
  { id: 'wipe10', cat: 'Stunts', e: '💥', n: 'Crash Test Dummy', d: 'Wipe out 10 times', k: 'wipeouts', c: 10, pts: 10, title: 'the Crash Test Dummy' },
);
S('s-stunts', 'Hold My Juice Box', 'kai', 'park', { m: ['c1-couch'], lvl: 2 }, ['Kai: You know what this city is missing? RAMPS. So I put some up. And rings of fire. Don\'t tell anyone.',
  'Kai: Get in a car (your own, or borrow a parked one with E). The ramps pop up when you do. Hit the blue arrows, fly, and in the air: W or S to flip, A or D to spin, Space to barrel roll. Wheels DOWN when you land.'],
  [{ do: 'count', key: 'stunts', n: 3, text: 'Land 3 car stunts: launch off a ramp or drive round a loop ➰, land on four wheels' },
   { do: 'count', key: 'firerings', n: 1, text: 'Drive through a ring of fire 🔥 (they hang over the ramps and stand in fire alleys)' }],
  ['Kai: You flew THROUGH FIRE. In a car. I am going to tell my grandchildren about you.'], { money: 250, xp: 500, stats: { cred: 2, style: 1 }, rel: { kai: 10 } });
S('s-mega', 'Send It', 'kai', 'park', { m: ['s-stunts'], lvl: 4 }, ['Kai: Okay, small ramps are for babies. There are MEGA ramps 🌋 out there now. Three rings of fire, one after another.',
  'Kai: Boost, launch, thread all three, and land it. Bonus points if you flip on the way. Bonus bonus points if you land on the bullseye 🎯.'],
  [{ do: 'count', key: 'megarings', n: 1, text: 'Fly a MEGA ramp 🌋 through all three of its rings of fire in one jump' },
   { do: 'count', key: 'flips', n: 2, text: 'Land 2 flips (tap W or S in the air)' }],
  ['Kai: THREE RINGS. I need a lie-down and a juice box.'], { money: 500, xp: 1000, stats: { cred: 2, fit: 1 }, rel: { kai: 12 } });

// ======================================================== the campaign update (2026-11-18, cft-camp.js)
// The user: "leave little secrets around town in the tight gaps between buildings; redesign the HUD; ranged attacks limited
// in quantity; mega monsters bigger than buildings with weak spots, scaled to your level; a campaign: 5 immortal minutes of
// total chaos, then home to a peaceful world, 1 mission, then 3, never more than 5; the world starts calm and every mission
// adds a crazy thing; everything jumpable and bouncy; fire and extinguishers; water and lightning powers."
D.CAMPAIGN = {
  CALM_SECS: 10,                  // the opening: a few quiet seconds on your own street (one duck is looking at you)...
  CALM_CLOCK: [17.6, 19.6],       // ...while the evening falls (game hours)
  INTRO_SECS: 30,                 // ...then this many seconds of ducks: every size, every colour, nothing else (90 seconds of everything until 2026-12-26)
  // what Max says when you wake up on his couch ({home} = your address). Voiced: tools/voice_missions.py
  WAKE: [
    'Whoa, whoa, easy! You\'re awake. You were kicking my couch and shouting about ducks.',
    'Ducks! Big ones, little ones, a purple one. You kept saying, "There\'s so many of them. Why are they all looking at me?"',
    'And then you said "quack". Very quietly. I did not know what to do with that, so I put a blanket on you.',
    'You had a fever, cuz. There are no ducks, okay? I checked. I even checked behind the couch. I don\'t know why I checked behind the couch.',
    'So. You\'re at {home}, you\'re safe, and your wallet is empty. Moving does that. Come talk to me when you\'re ready.',
  ],
  // the ONE thing you keep from the dream (2026-12-25): three to choose from, by how many ducks you bonked
  SOUVENIRS: [
    { ducks: 0, items:   /* [item, what it does] */ [['w_baguette', 'a weapon, sort of. Longer reach than your hand'], ['tee', 'a shirt, already on you. +1 style'], ['fakenose', 'a disguise. +1 charm, +1 street cred']] },
    { ducks: 5, items: [['w_noodle', 'a weapon: hits twice as hard, from 4 m away'], ['w_straw', 'a shooter: quick little spitballs'], ['sneakers1', 'you run a little faster']] },
    { ducks: 11, items: [['w_yoyo', 'a weapon: hits from 6 m away and stuns'], ['w_boomerang', 'a shooter: it flies back and hits twice'], ['sneakers2', 'you run a good bit faster']] },
    { ducks: 18, items: [['w_guitar', 'a weapon: four times your punch, all around you'], ['w_tshirt', 'a shooter: knocks them across the street'], ['glidebrella', 'wings: jump, then hold Space to glide']] },
  ],
  // the first mission's coins, each its own moment (cft-camp.js K.coinMoments): what the goal card says
  COINS: {
    line: ['🪙', 'Grab the coin'], pinata: ['🪅', 'Whack the piñata'], foe: ['🟢', 'Bonk the coin thief'],
    roof: ['🚗', 'Jump on the car: BOING'], hole: ['🕳️', 'Step on the manhole'], top: ['🧗', 'Climb up to the last coin'],
  },
  // ... and what Max shouts from the pavement while you climb (voiced; cft-camp.js 'top')
  ROOF: { foot: ['This wall! This one here! Just walk up it like you own the place!'], half: ['Do not look down! I looked down for you. It is fine. It is a bit far.', 'You are doing it! You are basically a squirrel!'], fell: ['You are okay! The ground caught you. Again!'], top: ['WOOOO! That is my cousin! That is my cousin on that roof!'] },
  CAP: [1, 3, 5],                 // missions on the map after 0 / 1 / 2+ missions done (never more than the last)
  // the crazy list: every story or side mission you finish switches on the next one (the world starts calm)
  WILD: [
    { id: 'critters', e: '🐿️', n: 'Animal neighbours', d: 'Squirrels, ducks, a snail that never stops following you. Snap them for the Dex (E).' },
    { id: 'toys', e: '🪅', n: 'Street toys', d: 'Piñatas, giant beach balls, sewer launchers, whoopee cushions and tube men.' },
    { id: 'chatter', e: '💬', n: 'Meme chatter', d: 'Passers-by have started saying things. Six seven.' },
    { id: 'sky', e: '🎈', n: 'Things in the sky', d: 'Blimps with banners, hot-air balloons, and something that might be a whale.' },
    { id: 'night', e: '🌙', n: 'Night figments', d: 'After 21:30 the Static takes shape. Dodge them, then bonk them (F).' },
    { id: 'events', e: '🎉', n: 'Street events', d: 'Money rain, flash mobs, UFOs, geese. Every minute or two, something.' },
    { id: 'fire', e: '🔥', n: 'Fires', d: 'Fires start around town and SPREAD. Look at one and hold Q: extinguisher. Water and hydrants work too.' },
    { id: 'outposts', e: '😈', n: 'Occupied outposts', d: 'Figments took over Tom Hearton\'s and the groceries. Free them for max energy and health.' },
    { id: 'day', e: '☀️', n: 'Daytime figments', d: 'Now they\'re out by day too (never near home). Champions in packs of three.' },
    { id: 'shooters', e: '🎯', n: 'Shooters and flyers', d: 'Figments that spit, throw tomatoes and dive-bomb. Dodge through a shot and it flies right back.' },
    { id: 'brainrot', e: '❓', n: 'Street brainrot', d: 'Rare creatures nobody can explain. Photograph them.' },
    { id: 'rares', e: '💀', n: 'Named rares', d: 'Unique figments with names and great loot.' },
    { id: 'storms', e: '⛈️', n: 'Lightning storms', d: 'Thunderstorms roll in. Lightning hits anything that stands still. Your lightning power is free while it lasts.' },
    { id: 'chaosEvents', e: '🌀', n: 'Reality glitches', d: 'Low gravity, T-pose glitches, cheese meteors, SIX SEVEN.' },
    { id: 'mega', e: '🦖', n: 'MEGA figments', d: 'Figments taller than buildings. Hit the glowing weak spot when it shows.' },
  ],
  // mega figments: a normal model blown up; weak spot = a glowing heart that pops out after a stomp
  MEGA: [
    { id: 'honk', kind: 'goose', size: 13, n: 'Honkzilla', e: '🪿', breath: 'honk', own: 'honk', line: 'HONK. (The windows rattle.)' },
    { id: 'wobble', kind: 'slime', size: 15, n: 'The Wobble Mountain', e: '🟢', breath: 'slime', own: 'bounce', line: 'Bloop. (A whole street wobbles.)' },
    { id: 'titan', kind: 'brute', size: 10, n: 'The Construction Titan', e: '🧱', breath: 'fire', own: 'beams', line: 'ROAD WORK AHEAD. FOREVER.' },
    { id: 'wyrm', kind: 'worm', size: 12, n: 'The Pothole Wyrm', e: '🪱', breath: 'fire', own: 'burrow', line: 'Every pothole is a little bit me.' },
    { id: 'cart', kind: 'cart', size: 12, n: 'Shopping Cart Colossus', e: '🛒', breath: 'honk', own: 'wobbly', line: 'One wobbly wheel. FOREVER.' },
    { id: 'gargoyle', kind: 'gargoyle', size: 11, n: 'The Cathedral Gargoyle', e: '🗿', breath: 'fire', own: 'dive', line: 'I have watched this city for three hundred years. It is LOUD.' },
    { id: 'plow', kind: 'plow', size: 10, n: 'The Four A.M. Snowplough', e: '🦏', breath: 'honk', own: 'snow', line: 'BEEP. BEEP. BEEP. (Your car is under there somewhere.)' },
    { id: 'signal', kind: 'stoplight', size: 9, n: 'The Longest Red Light', e: '🚦', breath: 'fire', own: 'red', line: 'You will wait. EVERYONE waits.' },
  ],
  // what a secret stash in a tight gap between buildings can hold (weights), and notes people left there
  SECRET_LOOT: [['money', 30], ['chest', 18], ['ammo', 16], ['powers', 14], ['sticker', 8], ['xp', 14]],
  NOTES: [
    'A note, carved into the brick: "the pigeons are organizing."', 'A note: "If you found this, you are nosy. Respect."',
    'A tiny painting of this exact alley. Signed "a cat".', 'A note: "Rent is too high. — the raccoons"', 'Someone\'s grandma\'s cookie recipe. Too much butter. Perfect.',
    'A note: "I hid here during the goose incident of last summer."', 'A love letter to a bike that was stolen in 2009.', 'A note: "Six seven." Just that.',
    'A map of every good bench in the neighbourhood.', 'A note: "Dear finder, you have excellent instincts and questionable hobbies."',
    'A polaroid of a squirrel wearing a tiny hat.', 'A note: "The gap between buildings is where the city keeps its secrets."',
  ],
  PANIC: ['why are there SO MANY ducks', 'that one is PURPLE', 'they are all looking at me', 'is that a duck or a HOUSE', 'I only moved in today', 'I don\'t even have any bread'],   // what goes through your head in the dream
};
D.PICKUPS.ammo = { e: '🎯', n: 'Ammo crate', bg: '#ffb26b', w: 0, camp: true, beam: true };
D.PICKUPS.water = { e: '💧', n: 'Water orb', bg: '#9fdcff', w: 0, camp: true };
D.PICKUPS.volt = { e: '🌩️', n: 'Lightning orb', bg: '#fff07a', w: 0, camp: true };
// one elemental token pays for any element (2026-12-18, the user: "an elemental token instead" of water and lightning apart)
D.PICKUPS.elem = { e: '🔮', n: 'Elemental token', bg: '#d8c8ff', w: 0, camp: true };
// The six elements (slot 1, the scroll wheel walks them). What each does to figments: cft-camp.js K.power.
D.ELEMENTS = [
  { id: 'water', e: '💧', n: 'Water', d: 'Soaks and knocks figments back, puts out fires. Wet ones take double from lightning and freeze solid.' },
  { id: 'volt', e: '🌩️', n: 'Lightning', d: 'A bolt from the sky that chains between figments. Free in a storm.' },
  { id: 'ice', e: '❄️', n: 'Ice', d: 'Freezes figments in a block of ice for a few seconds. Earth shatters them, fire melts them.' },
  { id: 'fire', e: '🔥', n: 'Fire', d: 'A fire blast that sets figments burning for a while. Careful: it can light the street.' },
  { id: 'earth', e: '🪨', n: 'Earth', d: 'Rocks burst up under the crosshair and throw everything near it. Can\'t reach flyers.' },
  { id: 'spirit', e: '👻', n: 'Spirit', d: 'A ghostly wave: figments get spooked and run from you, and it heals you a little.' },
];
D.PICKUPS.foam = { e: '🧯', n: 'Fire extinguisher', bg: '#ff9a8a', w: 0, camp: true, beam: true };
D.RPG.ACH.push(
  { id: 'nosy3', cat: 'Campaign', e: '🔍', n: 'A Bit Nosy', d: 'Find 3 secrets in the tight gaps between buildings', k: 'secrets', c: 3, pts: 10 },
  { id: 'nosy15', cat: 'Campaign', e: '🕵️', n: 'Professionally Nosy', d: 'Find 15 secrets', k: 'secrets', c: 15, pts: 25, title: 'the Nosy Neighbour' },
  { id: 'fires10', cat: 'Campaign', e: '🧯', n: 'Hero of the Hydrant', d: 'Put out 10 fires', k: 'fires_out', c: 10, pts: 10 },
  { id: 'foes8', cat: 'Campaign', e: '👾', n: 'Know Your Neighbours', d: 'Bonk 8 kinds of figments', k: 'foekinds', c: 8, pts: 15 },
  { id: 'foes25', cat: 'Campaign', e: '📖', n: 'The Whole Zoo', d: 'Bonk 25 kinds of figments (the 25th moves in at level 200)', k: 'foekinds', c: 25, pts: 100, title: 'the Figmentologist' },
  { id: 'tints10', cat: 'Campaign', e: '🌈', n: 'Taste the Rainbow', d: 'Bonk figments of 10 colours', k: 'foetints', c: 10, pts: 50 },
  { id: 'foes35', cat: 'Campaign', e: '🏗️', n: 'Third Edition, Revised', d: 'Bonk 35 kinds of figments (the 35th moves in at level 300)', k: 'foekinds', c: 35, pts: 150 },
  { id: 'foesall', cat: 'Campaign', e: '🗂️', n: 'The Complete Unabridged Zoo', d: 'Bonk every kind of figment there is', k: 'foekinds', c: 36, pts: 250, title: 'the Encyclopedia', all: 'kinds' },
  { id: 'tintsall', cat: 'Campaign', e: '🎨', n: 'The Whole Paint Shop', d: 'Bonk a figment of every colour', k: 'foetints', c: 15, pts: 100, all: 'tints' },
  { id: 'mega1', cat: 'Campaign', e: '🦖', n: 'Kaiju Hour', d: 'Beat a MEGA figment', k: 'megas', c: 1, pts: 25 },
  { id: 'mega5', cat: 'Campaign', e: '🏙️', n: 'Bigger Than Buildings', d: 'Beat 5 MEGA figments', k: 'megas', c: 5, pts: 50, title: 'the Kaiju Whisperer' },
  { id: 'zaps', cat: 'Campaign', e: '⚡', n: 'Unlimited Power (Limited)', d: 'Hit 50 things with lightning', k: 'zaps', c: 50, pts: 10 },
  { id: 'walls', cat: 'Campaign', e: '🧗', n: 'Parkour!', d: 'Wall-jump 25 times', k: 'walljumps', c: 25, pts: 10 },
  { id: 'chain5', cat: 'Campaign', e: '🦘', n: 'Boing Boing Boing', d: 'Bounce 5 times in a row without touching the ground', k: 'bestchain', c: 5, pts: 10 },
);
D.RPG.ACH.push(
  { id: 'climb100', cat: 'Open air', e: '🧗', n: 'Wall Crawler', d: 'Climb 100 metres of buildings', k: 'climbed', c: 100, pts: 10 },
  { id: 'glide60', cat: 'Open air', e: '🦇', n: 'Caped Commuter', d: 'Glide for 60 seconds on your open jacket', k: 'glided', c: 60, pts: 10 },
  { id: 'pdodge10', cat: 'Open air', e: '💨', n: 'Too Slow', d: 'Pull off 10 perfect dodges', k: 'perfectdodges', c: 10, pts: 25, title: 'the Untouchable' },
  { id: 'views5', cat: 'Open air', e: '📡', n: 'Five Bars', d: 'Tune in at 5 rooftop antennas', k: 'views', c: 5, pts: 10, title: 'the Wi-Fi Wizard' },
  { id: 'roofs3', cat: 'Open air', e: '🦩', n: 'Look Up', d: 'Find 3 kinds of weird rooftop', k: 'roofkinds', c: 3, pts: 10 },
  { id: 'roofs10', cat: 'Open air', e: '🏙️', n: 'Roof Inspector', d: 'Find all 10 kinds of weird rooftop', k: 'roofkinds', c: 10, pts: 25, title: 'the Roof Inspector' },
  { id: 'arcs10', cat: 'Open air', e: '⚡', n: 'Conductor', d: 'Zap 10 figments through metal', k: 'arcs', c: 10, pts: 10 },
);
S('s-signal', 'Signal Boost', 'max', 'home', { m: ['c1-couch'] }, ['Max: See that antenna on the tallest roof around here? The 📡 on your map?',
  'Max: Climb up there (just keep walking into the wall: yes, really) and tune in. You’ll see the whole neighbourhood. Glide down on your jacket: hold Space while you fall.'],
  [{ do: 'count', key: 'views', n: 1, text: 'Climb to a rooftop antenna 📡 (walk into a wall to climb) and press E to tune in' }],
  ['Max: Five bars! And you didn’t even fall off. Much.'], { money: 100, xp: 240, stats: { fit: 1 }, rel: { max: 6 } });
S('s-nosy', 'Follow That Dog', 'ollie', 'home', { m: ['c1-couch'] }, ['Ollie: Hi! This is Rex. Rex has the best nose in the city, and people keep hiding packages in the tiny gaps between the buildings.',
  'Ollie: You can rent him! He smells one, he runs, you run after him. He will not tell you where he is going. He is a dog.',
  'Ollie: One tip. If he stops to chase his own tail, do not help. He is so close this time.'],
  [{ do: 'count', key: 'secrets', n: 3, text: 'Rent Rex 🐕 and chase him to 3 hidden packages (X; phone: tap 🐕 Rent Rex)' }],
  ['Ollie: Three out of three! Rex wants to put you on his business card. He ate the business card.'], { money: 120, xp: 260, stats: { smarts: 1 }, rel: { max: 8 } });
S('s-firefighter', 'Smoke Signals', 'max', 'home', { m: ['c1-couch'], lvl: 3 }, ['Max: Something is burning. Again. This city, I swear.',
  'Max: You have that little extinguisher 🧯. Point at the fire and hold on. Put out three of them before they spread.'],
  [{ do: 'count', key: 'fires_out', n: 3, text: 'Put out 3 fires: look at one and hold Q (phone: hold 🕸️). Water and hydrants work too' }],
  ['Max: You smell like a campfire and a hero. Mostly campfire.'], { money: 220, xp: 420, stats: { fit: 1, cred: 1 }, rel: { max: 8 } });
S('s-kaiju', 'Kaiju Hour', 'max', 'home', { m: ['s-firefighter'], lvl: 5 }, ['Max: Don\'t panic. But you said it again. "Why is the building walking?" You said that on my couch, the first night.',
  'Max: I don\'t see it, cuz. But you told me how they work. It stomps, you jump. It gets dizzy, a glowing heart pops out. HIT THAT.'],
  [{ do: 'count', key: 'megas', n: 1, text: 'Beat a MEGA figment: jump its stomp, then hit the glowing weak spot while it\'s dizzy' }],
  ['Max: Is it gone? Okay. ... I was here the whole time. I looked exactly where you were looking. I need to sit down.'], { money: 600, xp: 1200, stats: { fit: 2, cred: 2 }, rel: { max: 12 } });

// ======================================================== D.TUNE: the knobs (2026-11-17)
// Every balance number a play-test note is likely to touch lives here: change it here, not in the engine files.
// (Speeds of you and your rides: D.WALK / D.VEHICLES above. Prices: D.ITEMS. Monster stats: D.MONSTERS.)
// ------------------------------------------------------------------------------------------------ attack patterns (cft-moves.js)
// 2026-12-24. kinds: which attacks each figment knows (no more than one at a time, not the same twice in a row).
// list: t = the type (charge | leap | lob | spin | cone | sweep | rays | stamp | blink | burrow | wall | closing | chase | freeze), d [min, max] distance it is
// used from, tell = seconds of warning, mul = x the figment's usual hit, hue = 'jump' (blue: jump it) | 'roll' (violet: roll
// under it) | nothing (red: get out), push = how hard it throws you (m/s), n = times in a row, rest = seconds it is open
// afterwards. The rest is per type: r radius, len / w lane, arc degrees, speed, shots / fly / arc / goo (bombs), R / v (waves).
D.MOVES = {
  tokens: [2, 5],        // how many attack you at once: normally, in the opening dream
  close: [3, 7],         // how many come right up to you; the rest wait in a loose ring (cft-moves full / orbit)
  space: 0.9,            // metres of air they keep between each other (cft-fun spread)
  rest: [1.4, 3.2],      // seconds between two patterns of the same figment
  grit: 1.4,             // champions, guardians, rares, captains, bosses: after a light bonk made them flinch, seconds in which the next ones don't
  breath: 2.2,           // ...and a champion is open this much longer after each attack: finish it, dodge it, bonk it
  heavy: ['pigeon', 'blob', 'cart', 'worm', 'gargoyle', 'brute', 'stairs', 'stoplight', 'plow'],   // these aren't interrupted by ordinary bonks
  // the MEGA figments (cft-camp.js, 2026-12-25: "it knows one move"): the lane charge and the ring every one of them has, and one of
  // its own (own: in D.CAMPAIGN.MEGA). Same types and numbers as in list; its own width (about 6 m) comes on top of r and w.
  // lock = when the shape stops following you (share of tell): early, because the shapes are wide. yell = what it shouts
  mega: {
    charge: { t: 'charge', d: [0, 44], tell: 1.5, lock: 0.45, len: 34, w: 1.2, speed: 15, mul: 0.42, push: 13, yell: 'CHARGE! GET OUT OF THE LANE!' },
    ring: { t: 'stamp', d: [0, 44], tell: 1.1, hue: 'jump', R: 34, v: 13, mul: 0.4, yell: 'RING! JUMP OVER IT!' },
    honk: { t: 'cone', d: [0, 44], tell: 1.5, lock: 0.45, r: 26, arc: 40, e: '📢', snd: 'honk', mul: 0.35, push: 22, yell: 'HOOOOOONK! GET OUT OF THE WAY!' },               // Honkzilla: it blows you down the street
    bounce: { t: 'leap', d: [0, 26], tell: 1.0, lock: 0.7, r: 2.4, air: 0.9, h: 11, n: 3, again: 0.8, mul: 0.35, push: 8, yell: 'BOING! OUT FROM UNDER IT!' },                      // The Wobble Mountain: three jumps after you
    beams: { t: 'rays', d: [0, 44], tell: 1.35, lock: 0.5, rays: 3, gapA: 0.42, len: 36, w: 4.6, e: '🚧', mul: 0.35, push: 9, n: 2, again: 0.8, yell: 'ROAD WORK! STAND BETWEEN THE LANES!' },   // The Construction Titan
    burrow: { t: 'burrow', d: [0, 44], tell: 1.0, r: -1, speed: 9.5, secs: 3.2, mul: 0.44, push: 13, yell: 'IT WENT UNDER! KEEP MOVING!' },                                     // The Pothole Wyrm
    wobbly: { t: 'charge', d: [0, 44], tell: 1.1, lock: 0.5, len: 19, w: 0, speed: 15, n: 3, again: 0.75, mul: 0.32, push: 10, yell: 'WOBBLY WHEEL! OUT OF THE LANE, THREE TIMES!' },         // Shopping Cart Colossus
    dive: { t: 'leap', d: [0, 44], tell: 1.0, r: 2.8, air: 0.6, hang: 1.5, h: 26, wave: 17, v: 11, mul: 0.32, push: 10, yell: 'IT IS UP THERE! MIND THE SHADOW, THEN JUMP!' },   // The Cathedral Gargoyle
    snow: { t: 'wall', d: [0, 44], tell: 1.5, lock: 0.5, w: 26, gap: 5, len: 36, v: 12, e: '❄️', mul: 0.4, push: 12, yell: 'SNOWPLOUGH! RUN FOR THE GAP!' },                // The Four A.M. Snowplough
    red: { t: 'freeze', d: [0, 44], tell: 1.4, r: 30, secs: 1.3, hue: 'still', lamp: 0, mul: 0.33, yell: 'RED LIGHT! NOBODY MOVES!' },                                         // The Longest Red Light
  },
  kinds: {
    slime: ['hop', 'goo'], cone: ['skid', 'conespin', 'conerain'], bin: ['trash', 'lidrush', 'stink'], sock: ['boo', 'sockwhip', 'spook'],
    pigeon: ['bigdive', 'gust', 'crumbs'], blob: ['kingslam', 'royalgoo', 'kingstamp'], goose: ['gooserun', 'honk', 'wingbeat'], duck: ['duckhop', 'waddle'],
    rat: ['pounce', 'ratzig'], raccoon: ['snatch', 'canthrow', 'tailsweep'], wisp: ['boo', 'static', 'orbitlow'],
    cart: ['bigcharge', 'cartspin', 'coins'], spider: ['webshot', 'spiderleap', 'legs'], worm: ['burrow', 'wormwave', 'wormspit'],
    gargoyle: ['bigdive', 'stonebreath', 'wingsweep'], brute: ['bricks', 'quake', 'fistlane', 'backhand'],
    spitter: ['bigspit', 'hop'], tomato: ['salsa', 'hop'], gull: ['dive'], wifi: ['deadzone', 'pingstar'],
    pothole: ['sinkhole', 'crackchain', 'gulp'], jelly: ['bagwall', 'receiptwhip', 'stingspin'], meter: ['timesup', 'crosscut', 'ticketrain'],
    hermit: ['mustard', 'clawsnap', 'brolly'], squeeze: ['bigsqueeze', 'polka', 'batdive'], stairs: ['mindgap', 'stairrush', 'stepwave'],
    stoplight: ['redlight', 'ambercross', 'greengo', 'signalswing'], plow: ['plowcharge', 'snowwall', 'saltspray', 'snowballs'],
    other: ['pounce', 'hop'],
  },
  list: {
    // small ones: short, quick, easy to read
    hop: { t: 'leap', d: [2.5, 9], tell: 0.75, r: 1.9, air: 0.5, h: 2.6, mul: 1, rest: 1.1, say: ['Bloop!', 'Hup!'] },
    goo: { t: 'lob', d: [4, 14], tell: 0.5, shots: 2, r: 1.7, fly: 0.95, arc: 4, e: '🟢', boom: '💚', goo: 4, mul: 0.7 },
    skid: { t: 'charge', d: [3, 11], tell: 0.75, len: 12, speed: 17, mul: 1.1, push: 7, rest: 1.1 },
    conespin: { t: 'spin', d: [0, 5], tell: 0.65, r: 1.5, speed: 6.2, secs: 2.2, mul: 0.8, push: 6 },
    conerain: { t: 'lob', d: [5, 15], tell: 0.55, shots: 4, spread: 3.2, r: 1.5, fly: 1.0, arc: 8, e: '🚧', mul: 0.8 },
    trash: { t: 'lob', d: [4, 15], tell: 0.5, shots: 3, spread: 2.6, r: 1.7, fly: 0.95, arc: 5, e: '🗑️', boom: '🍌', mul: 0.8, say: ['Take out the trash!', 'Special delivery!'] },
    lidrush: { t: 'charge', d: [3, 10], tell: 0.8, len: 10, speed: 14, n: 2, mul: 1, push: 6 },
    stink: { t: 'cone', d: [0, 5], tell: 0.8, r: 5, arc: 80, e: '🤢', mul: 0.8, rest: 1.2 },
    boo: { t: 'blink', d: [3, 14], tell: 0.6, after: 0.8, r: 2.0, mul: 1.1, rest: 1.2 },
    sockwhip: { t: 'rays', d: [2, 8], tell: 0.8, rays: 1, len: 8.5, w: 1.6, e: '🧦', mul: 0.9 },
    spook: { t: 'sweep', d: [0, 4], tell: 0.95, r: 3.4, hue: 'roll', e: '👻', mul: 1 },
    pounce: { t: 'leap', d: [2.5, 8], tell: 0.55, r: 1.4, air: 0.36, h: 1.6, n: 2, again: 0.8, mul: 0.8, rest: 0.9 },
    ratzig: { t: 'charge', d: [2, 9], tell: 0.5, len: 7, speed: 18, n: 3, again: 0.75, mul: 0.7, push: 3 },
    snatch: { t: 'charge', d: [3, 11], tell: 0.7, len: 12, speed: 18, mul: 0.7, steal: true, push: 4, say: ['Yoink!', 'Mine!'] },
    canthrow: { t: 'lob', d: [5, 15], tell: 0.5, shots: 2, r: 1.6, fly: 0.85, arc: 4, e: '🥫', mul: 0.8 },
    tailsweep: { t: 'sweep', d: [0, 4], tell: 0.85, r: 2.9, hue: 'jump', e: '🌀', mul: 0.8 },
    static: { t: 'rays', d: [3, 12], tell: 0.9, rays: 3, gapA: 0.42, len: 12, w: 1.2, e: '⚡', mul: 1 },
    orbitlow: { t: 'sweep', d: [0, 5], tell: 0.95, r: 3.8, hue: 'roll', e: '✨', mul: 1 },
    // ducks: simple ones, there are enough of them
    duckhop: { t: 'leap', d: [2, 7], tell: 0.65, r: 1.3, air: 0.42, h: 1.5, mul: 0.8, rest: 1, say: ['QUACK!', 'Quack!'] },
    waddle: { t: 'charge', d: [2, 11], tell: 0.7, len: 8, speed: 12, mul: 0.7, push: 4, rest: 1, say: ['QUACK QUACK QUACK!'] },
    // the goose is a menace
    gooserun: { t: 'charge', d: [2, 13], tell: 0.6, len: 10, speed: 19, n: 3, again: 0.7, mul: 0.9, push: 5, say: ['HONK!'] },
    honk: { t: 'cone', d: [0, 7], tell: 0.75, r: 7, arc: 60, e: '📢', snd: 'honk', mul: 0.5, push: 13, say: ['HOOOONK!'] },
    wingbeat: { t: 'sweep', d: [0, 3.5], tell: 0.8, r: 2.8, hue: 'roll', e: '🪶', mul: 0.9 },
    // webs and wires
    webshot: { t: 'rays', d: [4, 13], tell: 0.7, rays: 1, len: 14, w: 1.5, e: '🕸️', mul: 0.4, root: 1.5, rest: 0.5 },
    spiderleap: { t: 'leap', d: [3, 11], tell: 0.7, r: 2.1, air: 0.45, h: 4, mul: 1.1 },
    legs: { t: 'rays', d: [0, 6], tell: 1.0, rays: 8, star: true, gapA: 0.7854, len: 6, w: 0.9, e: '💥', mul: 1 },
    // big ones: slower, wider, they hurt
    bigdive: { t: 'leap', d: [2, 14], tell: 0.6, r: 2.8, air: 0.5, hang: 1.0, h: 9, wave: 7, v: 9, mul: 1.3, rest: 1.6 },
    gust: { t: 'cone', d: [0, 8], tell: 0.95, r: 7.5, arc: 95, e: '💨', mul: 0.6, push: 15 },
    crumbs: { t: 'lob', d: [4, 16], tell: 0.6, shots: 5, spread: 4, gap: 0.12, r: 1.7, fly: 1.05, arc: 7, e: '🥖', mul: 0.7 },
    bigcharge: { t: 'charge', d: [4, 16], tell: 1.0, len: 18, w: 1.8, speed: 21, mul: 1.4, push: 12, rest: 1.5 },
    cartspin: { t: 'spin', d: [0, 6], tell: 0.8, r: 2.0, speed: 6.4, secs: 2.8, mul: 0.9, push: 9 },
    coins: { t: 'rays', d: [3, 11], tell: 0.9, rays: 5, gapA: 0.34, len: 11, w: 1.0, e: '🪙', mul: 0.8 },
    burrow: { t: 'burrow', d: [2, 16], tell: 0.7, r: 2.4, speed: 7.4, secs: 2.4, mul: 1.4, push: 12, rest: 1.7 },
    wormwave: { t: 'stamp', d: [0, 9], tell: 0.9, hue: 'jump', R: 12, v: 8.5, n: 2, again: 0.8, mul: 1, rest: 1.3 },
    wormspit: { t: 'lob', d: [5, 16], tell: 0.6, shots: 3, spread: 3, r: 1.9, fly: 1.0, arc: 6, e: '🟤', goo: 4, mul: 0.8 },
    stonebreath: { t: 'cone', d: [0, 9], tell: 1.05, r: 9, arc: 50, e: '🪨', mul: 1.2, rest: 1.4 },
    wingsweep: { t: 'sweep', d: [0, 6], tell: 1.0, r: 4.6, hue: 'roll', e: '🪶', mul: 1.1, rest: 1.2 },
    bricks: { t: 'lob', d: [5, 18], tell: 0.7, shots: 3, spread: 3.6, r: 2.2, fly: 1.1, arc: 7, e: '🧱', mul: 1, push: 6 },
    quake: { t: 'leap', d: [2, 9], tell: 1.0, r: 2.8, air: 0.6, h: 2.8, wave: 10, v: 8.5, mul: 1.2, rest: 1.7 },
    fistlane: { t: 'rays', d: [0, 10], tell: 0.95, rays: 1, len: 10, w: 2.6, e: '💥', mul: 1.3, push: 9, rest: 1.3 },
    backhand: { t: 'sweep', d: [0, 5], tell: 0.9, r: 3.6, hue: 'roll', e: '✊', mul: 1.1, push: 8, rest: 1.2 },
    // the shooters' specials, and one for the flyers
    bigspit: { t: 'lob', d: [4, 15], tell: 0.5, shots: 3, spread: 2.4, r: 1.6, fly: 0.9, arc: 4, e: '🤢', goo: 3.5, mul: 0.8 },
    salsa: { t: 'lob', d: [4, 18], tell: 0.6, shots: 5, spread: 3.6, gap: 0.1, r: 1.5, fly: 1.0, arc: 7, e: '🍅', mul: 0.7 },
    dive: { t: 'leap', d: [2, 12], tell: 0.7, r: 1.7, air: 0.4, h: 1, mul: 1, steal: true, rest: 1.3, say: ['SKRAAA!'] },
    deadzone: { t: 'cone', d: [2, 11], tell: 0.95, r: 11, arc: 42, e: '📶', mul: 1 },
    pingstar: { t: 'rays', d: [0, 9], tell: 1.0, rays: 6, star: true, gapA: 1.0472, len: 9, w: 1.1, e: '📶', mul: 1 },
    // the city's own (2026-12-24), with four newer types: wall (runs at you with a hole in it), closing (a ring that shuts:
    // dash out through it), chase (marks that keep landing where you just were: keep running), freeze (don't move a muscle)
    sinkhole: { t: 'burrow', d: [2, 15], tell: 0.7, r: 2.2, speed: 7.2, secs: 2.1, mul: 1.3, push: 11, rest: 1.6, say: ['Going down!'] },
    crackchain: { t: 'chase', d: [3, 14], tell: 0.7, marks: 7, every: 0.34, fuse: 0.72, r: 1.35, e: '🕳️', boom: '🪨', mul: 0.8, push: 5, rest: 1.4 },
    gulp: { t: 'cone', d: [0, 5], tell: 0.85, r: 4.6, arc: 85, e: '🦷', mul: 1.1, push: 6, rest: 1.2, say: ['AAAAH-'] },
    bagwall: { t: 'wall', d: [4, 14], tell: 1.0, w: 13, gap: 3.2, len: 17, v: 8.5, e: '🛍️', mul: 0.9, push: 7, rest: 1.3, say: ['Clean-up on aisle YOU!'] },
    receiptwhip: { t: 'sweep', d: [0, 4.5], tell: 0.9, r: 3.6, hue: 'roll', e: '🧾', mul: 0.9 },
    stingspin: { t: 'spin', d: [0, 6], tell: 0.7, r: 1.5, speed: 5.6, secs: 2.2, mul: 0.8, push: 5 },
    timesup: { t: 'closing', d: [2, 12], tell: 1.0, r: 5.2, v: 6.5, e: '⏰', mul: 1.2, rest: 1.5, say: ['TIME\'S UP!', 'EXPIRED!'] },
    crosscut: { t: 'rays', d: [0, 7], tell: 0.8, rays: 2, gapA: 0.36, len: 8, w: 1.9, e: '✂️', mul: 1.1, push: 5, n: 2, again: 0.7, rest: 1.1 },
    ticketrain: { t: 'lob', d: [4, 15], tell: 0.55, shots: 4, spread: 2.8, r: 1.5, fly: 0.95, arc: 6, e: '🎫', boom: '💸', mul: 0.7, say: ['That\'ll be $80.'] },
    mustard: { t: 'lob', d: [4, 16], tell: 0.6, shots: 3, spread: 2.8, r: 1.8, fly: 1.0, arc: 5, e: '🌭', boom: '🟡', goo: 4, mul: 0.8, say: ['ORDER UP!'] },
    clawsnap: { t: 'cone', d: [0, 5], tell: 0.75, r: 4.8, arc: 60, e: '🦀', mul: 1.1, push: 8, n: 2, again: 0.75, rest: 1.1 },
    brolly: { t: 'spin', d: [0, 7], tell: 0.75, r: 1.8, speed: 6.4, secs: 2.4, mul: 0.9, push: 8 },
    bigsqueeze: { t: 'closing', d: [2, 13], tell: 0.95, r: 5.8, v: 7.5, n: 2, again: 0.7, e: '🎶', mul: 1, rest: 1.5, say: ['And a-ONE, and a-TWO!'] },
    polka: { t: 'cone', d: [0, 9], tell: 0.85, r: 8.5, arc: 55, e: '🎵', snd: 'honk', mul: 0.7, push: 12 },
    batdive: { t: 'leap', d: [2, 12], tell: 0.6, r: 1.9, air: 0.4, hang: 0.5, h: 5, mul: 1.1, rest: 1.2 },
    mindgap: { t: 'wall', d: [3, 15], tell: 1.05, w: 14, gap: 2.8, len: 19, v: 9, n: 2, again: 0.75, e: '🪜', mul: 1.1, push: 9, rest: 1.5, say: ['MIND THE GAP!'] },
    stairrush: { t: 'charge', d: [3, 13], tell: 0.85, len: 15, w: 1.5, speed: 18, mul: 1.3, push: 9, n: 2, again: 0.7, rest: 1.4 },
    stepwave: { t: 'stamp', d: [0, 9], tell: 0.85, hue: 'jump', R: 11, v: 8.5, n: 3, again: 0.55, mul: 0.9, rest: 1.3 },
    redlight: { t: 'freeze', d: [0, 13], tell: 1.15, r: 13, secs: 1.0, hue: 'still', lamp: 0, mul: 1.2, rest: 1.6, say: ['RED LIGHT!'] },
    ambercross: { t: 'rays', d: [0, 11], tell: 0.95, rays: 4, star: true, gapA: 1.5708, len: 12, w: 2.2, e: '🟡', lamp: 1, mul: 1.2, push: 7, rest: 1.2 },
    greengo: { t: 'charge', d: [4, 15], tell: 0.8, len: 16, w: 1.6, speed: 20, lamp: 2, mul: 1.3, push: 11, rest: 1.5, say: ['GREEN! GO GO GO!'] },
    signalswing: { t: 'sweep', d: [0, 5], tell: 0.9, r: 3.9, hue: 'roll', e: '🚸', lamp: 1, mul: 1.1, push: 8, rest: 1.2 },
    plowcharge: { t: 'charge', d: [4, 18], tell: 1.05, len: 21, w: 2.6, speed: 22, mul: 1.5, push: 15, rest: 1.7, say: ['BEEP BEEP!'] },
    snowwall: { t: 'wall', d: [4, 17], tell: 1.1, w: 16, gap: 3.4, len: 21, v: 9.5, e: '❄️', mul: 1.2, push: 10, rest: 1.5 },
    saltspray: { t: 'cone', d: [0, 9], tell: 0.95, r: 9, arc: 75, e: '🧂', mul: 0.9, push: 7, rest: 1.2, say: ['A pinch of salt!'] },
    snowballs: { t: 'chase', d: [4, 18], tell: 0.7, marks: 8, every: 0.32, fuse: 0.75, r: 1.7, e: '⚪', boom: '❄️', mul: 0.9, push: 6, rest: 1.4 },
    // King Blob
    kingslam: { t: 'leap', d: [3, 16], tell: 0.8, r: 3.6, air: 0.7, hang: 0.7, h: 8, wave: 13, v: 9, mul: 1.3, rest: 1.8, say: ['BOW!'] },
    royalgoo: { t: 'lob', d: [4, 20], tell: 0.7, shots: 6, spread: 4.5, gap: 0.1, r: 2.1, fly: 1.15, arc: 8, e: '🟣', goo: 5, mul: 0.8, say: ['Have some JAM!'] },
    kingstamp: { t: 'stamp', d: [0, 12], tell: 0.9, hue: 'jump', R: 15, v: 9, n: 3, again: 0.6, mul: 0.9, rest: 1.8, say: ['DANCE!'] },
  },
};

D.TUNE = {
  resistFrom: 4,   // figments resist the wrong kind of attack from this level of yours on (1 = always)
  turf: { gap: 11, reach: [45, 70, 110, 220] },   // a block's 4 posters: metres between two of them, and how far from the first (widens only where houses are few)
  learn: { calm: 1.1, vol: 1, soft: 0.3, perChar: 85, count: 0.6, xp: 40, smarts: 0.5, retry: 20, tellAt: 4 },   // cft-learn.js: quiet seconds before the lesson goes on, loudness, x that while a boss or your sweetheart speaks, ms a letter takes at most, share you must have heard, what a lesson pays, seconds before asking again, minutes of play until the tip
  faces: { near: 60, every: 0.45, calm: 24 },   // head shots for dialogs and name plates: people this near get theirs in advance (m), seconds between two, no figment this near (m)
  combat: {                       // cft-fun.js: wind-up, tough until dodged, then open (also read as D.COMBAT)
    wind: [0.55, 1.05],           // seconds a figment winds up before it strikes (random in this range)
    reach: 1.9,                   // how far a strike reaches (metres beyond the figment's body)
    recover: 0.75,                // seconds after a strike when your hits are OPENINGS
    // dodge first (2026-12-26, the user: "make monster defence high before so they are harder to kill, then if i dodged successfully
    // they become vulnerable"): a figment on its guard takes `tough` of a hit (eases in from toughLow at level 1 to toughLvl), an open one x `open`
    heard: 14,                    // metres: hits by fires, pets and gadgets further away make no sound and don't stop the action
    tough: 0.45, toughLow: 0.8, toughLvl: 5,
    open: 2, openSecs: 3.5, openPerfect: 5, openPack: 6,   // x damage and seconds after a dodge / a perfect dodge (that one opens every figment within openPack metres)
    openCalm: 1,                  // seconds a figment you just opened starts nothing new
    moved: 0.6,                   // metres you must have moved yourself for a miss to count as a dodge
    counter: 1.6,                 // the first hit after a perfect dodge or a returned shot, on top of `open`
    opening: 1.35,                // damage multiplier during a figment's recovery (right after its strike, dodged or not)
    comboT: 1.25,                 // seconds between hits that keep a combo going
    comboStep: 0.06,              // extra damage per combo hit (up to 10 hits)
    luckyDodge: 0.05,             // base chance to slip a hit (+ Fitness, + fast shoes)
    runOver: 7,                   // m/s a car needs to knock a figment flat
  },
  monsters: {                     // cft-fun.js spawner
    night: 6, nightLow: 4,        // figments out at once at night (high / low graphics)
    day: 3, dayLow: 2,            // ... by day (never near home)
    visit: [45, 70],              // at night, outside and not fighting: one finds you about every so many seconds
    soloLvl: 3, soloDone: 5,      // up to this level and this many missions, one figment fights you at a time
    guardNear: 5,                 // metres (+ its body) at which a metro guardian joins in on a new player
    champChance: 0.07,            // chance a spawn is a champion pack of three
    aggro: 17,                    // metres at which a figment notices you
    homeSafe: 14,                 // metres round your home where no figment starts a fight...
    beside: 9, besideSecs: 2.5,   // ...unless you stay this near one for so long: then it comes for you after all
    grudge: 40, madAggro: 32,     // ...but bonk one and it and its pack come for you anywhere, from madAggro metres, until grudge seconds after your last bonk
    hpPerLevel: 0.18, atkPerLevel: 0.1,   // growth per monster level above (or below) yours
    gearShare: 0.5,               // how much of your weapon + damage bonus figment health follows (0 = none, 1 = all of it)
    lifeShare: 0.85, armorShare: 0.6,     // how much of your max health / armour their hits follow
    challenge: 0.03, challengeMax: 0.3,   // extra toughness per level of yours (from level 2), capped
    gearMax: 40,                  // your weapon counts at most this many times bare hands (above level lateFrom the limit grows with your level)
    lateFrom: 200, lateHp: 1.8, lateAtk: 0.8,   // loot grows faster than the shares above follow, so fights got easier and easier. From this level on figments gain (level / lateFrom) ^ lateHp health and ^ lateAtk bite: 0.5 and 0.55 = as easy as at 200, more = harder again (foestest.js prints the hits to win and to lose)
    megaLate: [200, 240], megaGear: 0.65, megaTough: 0.85,   // a MEGA's health and hits were made for bare hands and no armour: between these two levels they learn to follow your gear (share of your weapon, share of your health and armour)
    levelEvery: 400,              // metres from home per extra monster level
    regenDelay: 5, regen: 0.025,  // you heal regen x max health per second, after regenDelay seconds out of a fight
    hpGrow: 0.15,                 // figment health growth per level of yours (= player.dmgPerLevel: the same hits to win at every level)
    champHp: 2, champAtk: 1.05, champXp: 2.5, champSize: 1.15,   // a champion (blue name tag) vs an ordinary figment. Its hits land through your bonks (MOVES.grit), so there is less of each (hp 2.5, atk 1.4 before 2026-12-25)
  },
  speed: { cap: 0.3, top: 1.4 },  // on foot (D.calc.speedMore): all your shoes, Fitness, talents and charms together never add more than cap (+30%), each one less than the one before; with a short boost on top never more than x top
  goal: {                         // what the arrow follows (cft-game.js goalTick, nearGiver, reachOf, lateJob; toxic round 3)
    again: 3,                     // seconds a followed step may be without a goal, then its place is chosen again
    swap: 30, still: 4,           // nothing followed: a nearer person with a mission takes over at most this often (seconds), and only after you stood still for so long
    stale: 2,                     // the arrow was busy with something else for this long: it picks the nearest person afresh
    pace: 4, nearest: 120,        // timed deliveries: an address is at most pace x seconds away, in a straight line (you walk 8 m/s), but never nearer than this limit
    late: 0.5, tried: 0.75,       // a job that ran out of time pays this share, if you got nearer than this share of the way
  },
  player: {                       // you, level by level (2026-11-21: tunable from Admin > Balance)
    xpGain: 0.5,                  // all XP is multiplied by this (2026-12-24, the user: "slow down leveling up by about 50% so it is more impactful")
    xpBase: 60, xpExp: 1.8,       // XP needed to reach level L = xpBase x (L - 1) ^ xpExp (the server's leaderboard uses the published values too)
    hpBase: 60, hpPerLevel: 8, hpPerFit: 3,   // max health = hpBase + hpPerLevel x level + hpPerFit x Fitness (+ gear, outposts)
    dmgPerLevel: 0.15,            // your hits grow by this share per level (x weapon damage)
    xpPerMonsterLevel: 0.12,      // XP for a figment grows by this share per figment level
  },
  bosses: {                       // special figments built from an ordinary one (cft-fun guardians, cft-rpg rares)
    guardHp: 8, guardHpAdd: 8, guardAtk: 1.3, guardXp: 10, guardSize: 2.4,   // metro guardian: health x guardHp + guardHpAdd (before scaling), hit x, XP x, size
    rareHp: 4, rareHpAdd: 2, rareXp: 6, rareSize: 1.45,                      // rare (silver tag): the same idea
  },
  hype: {                         // cft-hero.js
    compliment: [65, 100], complimentSome: [130, 200],   // seconds between compliments (Max / Some); [6, 11] before toxic round 4: 19 in 7 minutes
    praiseGap: 40, cheerGap: 20,                     // never two kind words within this many seconds, whatever they are for (a mission, a freed shop); passers-by shout WOOO! at most this often
    fan: [240, 400], fanSome: [480, 700],            // seconds between selfie fans
    gift: [170, 260], giftSome: [300, 420],          // seconds between admirers with gifts
    flirtShare: 0.34,             // share of compliments that are flirts (none when married)
    swag: { kill: 5, bigKill: 14, parry: 12, dodge: 3, block: 2, combo: 2, smash: 1.5, wreck: 6, mission: 25, level: 15, compliment: 2, fan: 6, gift: 8, outpost: 40 },
    mainSecs: 25, mainSpeed: 1.25, mainDmg: 1.5,     // main character mode
  },
  outposts: {                     // cft-hero.js (bonus and cap per kind: D.OUTPOSTS)
    range: 62,                    // metres at which a pack appears
    maxPacks: 2,                  // fights at once
    homeCalm: 90,                 // no outposts this close to home
    packMin: 3, packMax: 6,       // figments besides the captain (more with your level)
    captainHp: 7, captainAtk: 1.5, leash: 26,
  },
  credit: {                       // cft-fun.js F.mine / F.active (toxic round 1): mayhem, streaks, praise, coins and XP are for what YOU did
    secs: 6,                      // a figment you hit, or a fire / falling building you started, is yours this many seconds
    idle: 5,                      // hands off the controls this long: no more mayhem points, and the rank drains...
    fall: 1.1,                    // ...by this share per second (1.1 = two thirds gone every second)
  },
  start: {                        // the first five minutes (cft-camp.js, cft-story.js, cft-ui.js; toxic round 1)
    pinPull: 3,                   // a punch this near a piñata (m) turns you to it and lands
    keysSecs: 45,                 // the five-keys card goes away after this (or once you used them all)
    keyGuard: 0.6,                // after a dialog E / Enter do nothing until the key was up this long (seconds): mashing never opens the next thing
  },
  blackout: {                     // cft-fun.js die (2026-12-25, toxic round 2: "dying is the best healing item")
    hp: 0.5,                      // you come to with this share of your health
    lose: 0.1,                    // share of your money in the wallet you drop (the very first blackout: nothing)
    near: 45, foes: 4,            // figments this near (m) stay round the wallet, at most so many
    leash: 14, stay: 240,         // how far they stray from it (m, less when you come to close by) and for how long (s)
  },
  smash: {                        // cft-world.js / cft-fun.js
    hp: { bin: 1, box: 1, hydrant: 2, bench: 2, lamp: 3, tree: 3, car: 4, van: 5 },   // hits (x weapon) to break
    weaponMul: 2.2,               // how hard a swing hits things (x weapon damage)
  },
  talents: {                      // the first talents (cft-rpg.js "talent moves", cft-fun.js F.hold)
    splash: { r: [3.5, 5], dmg: [0.5, 0.9], cd: 2.5 },      // Cash Splash: metres, damage (x your level), seconds between two
    swoon: { r: [3, 4.5], secs: [1.6, 2.4], big: 0.5 },     // Swoon Punch: metres, seconds; champions and bosses x big
    bowl: { far: [1.3, 1.55], dmg: [0.4, 0.7], r: 1.1 },    // Bowling Dodge: x as far, damage (x your level), how wide
    charge: { secs: 0.6, dmg: 2.4, stun: 1.6, reach: 0.8 }, // Charged Punch: hold this long, x damage, seconds dizzy, extra metres
    fans: { heal: 0.2, energy: 15 },                        // Fan Club: share of your health, energy
  },
  loot: {                         // what a fight drops (cft-game.js G.spawnLoot, 2026-12-25)
    size: 0.34, high: 0.42, hop: 0.9,   // x a street coin; how high it floats (m); the arc it pops out in
    pickSize: 0.45, pickHigh: 0.95, glow: 1.5, glowMission: 2.6,   // everything else to pick up: x the old body-size token (0.45 = 56 cm across), how high (m), how wide its glow is (m)
    dropSize: 0.44, dropHigh: 0.6,      // your dropped wallet and the coin thief's coin (G.dropped): x a street coin, how high (m)
    wait: 0.5, r: 8, megaR: 16,   // seconds before it flies to you, from how far (m); what a MEGA drops
    magnet: 1.5,                  // wearing a magnet: loot comes from its metres x this
    life: 60,                     // seconds, then what you left behind goes
  },
  chaos: {                        // cft-chaos.js (2026-11-18)
    comboT: 4.5,                  // seconds without new chaos before the mayhem meter cashes in
    stale: 0.7, staleMin: 0.08, killMin: 0.2,   // the same move again: x this each time, never under staleMin (a knock-out: killMin)
    staleSay: 40,                 // seconds between two "same old bonk" remarks
    flow: 0.2,                   // every fresh move makes the next ones worth this much more (up to x5)
    variety: { 3: 2, 4: 3 },      // rank number (3 = A, 4 = S and up): different moves you need besides plain bonks and finishers
    safe: 1.5,                    // a hit costs one rank, at most once in so many seconds
    sCash: { 4: 0.25, 5: 0.5, 6: 1 }, sLoot: { 4: 0.35, 5: 0.6, 6: 1 },   // S, SS, SSS when the fight ends: more coins, a chance of loot
    critters: 6, crittersLow: 3,  // animal neighbours around you
    brainrot: [40, 75],           // seconds between rare creatures (one or two out at a time)
    pinatas: 4, balls: 3, manholes: 3, cushions: 4, tubes: 5,   // toys around you (within ~150 m)
    pass: [2, 4, 7],              // somebody you walk past says something: seconds between two, and how near (m)
    // the town adores you, far too much (2026-12-30, the user: "an unnaturally overwhelming amount of compliments... especially where at
    // least half the colour is back"): share of those words that are compliments, in a grey block / a loved one (from = half its colour)
    adore: { from: 0.5, share: [0.35, 0.85], pass: [0.7, 1.7, 11], again: 40, wave: [16, 28], crowd: 5 },   // pass, again: seconds and metres in a loved block; wave: seconds between two times that everybody (crowd) says it at once
    chatter: [4, 7],              // seconds between meme lines from passers-by
    jetFuel: 7, jetThrust: 40, jetUp: 10, jetRefill: 0.35,      // jetpack: seconds of thrust, push, top climb speed, refill per second on the ground (share)
    glideFall: 2.2, glideSpeed: 1.25,                           // Swoop Jacket: fall speed, speed boost
    hitstop: { kill: 0.05, big: 0.12, parry: 0.1 },             // seconds the action freezes on a hit (juice)
    enemyShots: 1,                // enemy projectile damage multiplier
  },
  world: { peds: 110, pedsLow: 38, pedsNear: 36, pedsAhead: 16, loved: 1.4, cars: 20, carsLow: 9 },   // people and traffic around you (cft-world.js)
  // what passers-by do (cft-crowd.js): errand = chance a second to stop for something (bench, shop window, selfie...), meet = chance that
  // two who pass each other stop to talk, friends = share of walkers with company, scenes = street scenes around you, sceneEvery = seconds between tries
  // how often something weird happens (cft-fun.js weirdTick; 2026-12-31, the user: "increase frequency of weird stuff happening"; it was every 15 minutes).
  // Seconds of play: first = until the first one, every = from the end of one to the next, omen = the little sign before, after = a talk or menu
  // has to be over this long, fight = a fight can hold it up at most this long, boss = this long after the last blow of a boss fight, plain = between two ordinary troubles (goose, slimes, crate).
  // Shares: hands = to play with, small = little surprises, whale; the rest = glitches and showers. fav = how often a hands-on one is a favourite
  // (D.WACKY.favs), apart / favApart = how many others come before the same one again, short = the wait after a small one, x every
  whimsy: { first: [35, 75], every: [75, 125], omen: 1.5, after: 2.5, fight: 20, boss: 25, wait: 35, plain: [240, 400], hands: 0.6, small: 0.16, whale: 0.05, fav: 0.35, apart: 9, favApart: 3, short: 0.55 },
  crowd: { errand: 0.035, meet: 0.5, friends: 0.14, scenes: 6, sceneEvery: 2.2, outfits: 0.22, costumes: 0.4 },   // outfits / costumes: how many grown-ups / children wear one
  wild: {                         // cft-wild.js (2026-11-18): Breath of the Wild-style movement and chemistry
    stamMax: 100, regen: 35, regenDelay: 0.5,          // the stamina donut: max, refill per second on the ground, wait after use
    climb: 9, hang: 1.5, climbJump: 12, glide: 4,      // stamina per second climbing / hanging on a wall / gliding; per climb-jump
    airAim: 25, airAimCost: 10, airAimHeight: 1.5, airAimSecs: 0.9, airK: 0.3,   // slow motion when you shoot high in the air
    tiredSpeed: 0.6, tiredUntil: 0.3,                  // out of stamina: walk at 60% until the donut is 30% full
    glideSink: 2.2, draftUp: 10,                       // the jacket cape: fall speed, updraft climb speed (fires, manholes)
    dodgeWindow: 0.38, flurrySecs: 1.6, flurryHits: 6, slowK: 0.25,   // perfect dodge: seconds before a hit, slow motion, free hits
    arcRange: 4.5, arcHit: 2.6, steamR: 4.5, steamBlind: 3,           // chemistry: metal arcs, steam
    viewCell: 400, viewMinH: 10, giggleR: 10,                          // rooftop antennas (one per 400 m square), secret giggles
  },
  aim: {                          // cft-aim.js (2026-11-19): the right-mouse sight, the web, rainbow guides
    range: 70,                    // metres the sight looks for a figment / wall / ground
    foamR: 9.5,                    // a fire this near where you look: the 🧯 button lights up
    wheelGap: 0.09,                // seconds between two steps of the scroll wheel, so one flick is not five weapons
    webHop: 3.5, webAgain: 0.08, webRing: [0.08, 0.17, 0.28, 0.41, 0.56],   // letting go: lift (m/s), seconds until the next throw; how far round the dot it feels for a wall (rad, ring by ring)
    webRange: 42, webCd: 0.3, webSpeed: 230,   // web: how far it sticks, seconds between shots, how fast the strand flies (m/s)
    webV0: 9, webAcc: 70, webMax: 30, webLife: 3.2,   // the pull: start speed, speed gained per second, top speed, give up after (s)
    // swinging (2027-01-01, Settings > Controls > Web): on false = there is only the hook. high = how far above you a web must stick, near = how much
    // it prefers what is close to the dot, turn = how fast you curve to where you look (rad/s), hold = the part of a fall's speed the rope keeps; grav / pump (W) /
    // lean (A, D) / max = the pendulum (m/s2, m/s); clear = how high over the street you skim; lift = how far above the wall's own hook the
    // rope may really hang (low houses); mid = how much of its distance to the side is left (0 = straight down the street); again = seconds of flight between two
    swing: { on: true, high: 3.5, near: 4, turn: 1.5, hold: 0.94, grav: 21, pump: 11, lean: 9, max: 27, clear: 1.5, reel: 9, minL: 5, hop: 9.5, secs: 6, range: 40, lift: 8, mid: 0.22, again: 0.2, kick: 12, off: 0.6, keep: 13, up: 7 },
    webStun: 2.2,                 // seconds a webbed figment is stuck
    guideR: 48, megaR: 260, rotR: 110, critterR: 26,  // how near something is when its rainbow guide runs (figment, MEGA, weird creature, new animal)
    guideCd: 7, guideMax: 80,     // seconds between ordinary guides (special ones always run), longest trail (m)
    gunDrops: 4, gunDropMin: 60, gunDropMax: 300,   // shooters lying around town (2026-11-21): how many, between these distances
    gunAmmo: 8,                   // ammo inside a shooter you already own
  },
  cine: {                         // mission scenes (cft-cine.js, toxic round 4): a shot is used only when the speaker's face is really in it
    wait: 0.35,                   // seconds a roll or a jump gets to end before the scene starts
    air: 8,                       // seconds a web pull, a climb, a glide or a fall gets: nobody phones you in the middle of a swing (2026-12-26)
    near: 12, high: 2.6,          // who is this near (m, and up or down) is in the scene; anybody else calls you
    seen: 0.5, lens: 0.25,        // the share of the face that must be free; the share of the picture something right before the lens may fill
    again: 0.5, looks: 5,         // seconds between two looks at a running shot; how many cameras are tried on a real picture before the dark card comes
  },
  camera: {                       // the follow camera (cft-world.js updateCamera, 2026-12-25): it looks for a place where you see yourself
    enough: 3.4, near: 1.45,      // metres behind you that count as a good view; closer than `near` it rises over your head instead
    swing: 1.1, lift: 0.95,       // the most it goes round you / up by itself (radians), when a wall is in the way
    ease: 0.2, pull: 12, back: 3, // seconds to swing round; how fast it comes in / goes back out (per second)
    boss: 0.45, bossUp: 0.3,      // a MEGA is near: this much further back, and it looks up by this much (radians)
    tall: 1.9, tallR: 6, tallBack: 0.4, tallSecs: 1,   // a figment drawn at least this tall (m; you are 1.4, so it towers over you) this near: that share further back, for at least so long (toxic round 3)
  },
  drive: {                        // steering in cft-world.js updatePlayer (2026-12-16: "right and left turn it too much and too fast",
                                  // then: "turning should be more responsive, i can't seem to turn on time at intersections")
    steerIn: 6.5, steerOut: 9,    // how fast the wheel goes to full lock / back to the middle (locks per second)
    steerSlow: 80,                // at this speed (m/s) the wheel moves half as fast
    turnK: 1.0,                   // x the car's own turn (D.VEHICLES): radians per second at town speed
    fade: 26, fadePow: 1.6,       // at `fade` m/s a car turns half as sharply; fadePow = how suddenly that comes
    settle: 14,                   // how quickly the turn follows the wheel (/s): lower = heavier
    brake: 0.28, brakeV: 9,       // holding a full turn eases the car off: up to this share of its speed, never below brakeV (m/s), so it makes the corner
    camFollow: 5, lookIn: 0.2, camPitch: 0.24, mouseFree: 45,   // the camera: how fast it swings behind you, how far it looks into a turn (s ahead), its angle, mouse travel (px) before it lets you look around
    // the feel round (2026-12-24, "just feels difficult to control. Part of fun is control")
    assist: 2, magnet: 3.5,       // wheel let go: how firmly the car settles along the street / lines up with a ramp or loop (/s; 0 = off)
    driftFrom: 7, driftTurn: 1.05, driftSteer: 0.75,   // Space + a direction above this speed (m/s): the corner it holds (rad/s) and how much steering in or out changes it
    slip: 0.42, slipSteer: 0.18,  // how far the nose points into the corner (rad), more when you steer in
    tiers: [0.8, 1.7, 2.8],       // drift charge (s) for a small, big and huge burst when you let go
    nitroMul: 1.2, nitroUse: 0.34, nitroFill: 0.06,   // Shift: extra top speed while the gauge lasts, share used / refilled per second
    crashV: 13.9, crashSecs: 0.5, crashBack: 9, crashTurn: 0.6,   // nose-on into a wall from this speed (m/s; 13.9 = 50 km/h): a crash. Seconds the gas does nothing, m/s it bounces back at most, how far it turns towards the road meanwhile
    crashStop: 0.09, crashShake: 0.4, dent: 0.4, dentMax: 0.7,    // the freeze (s), the shake (none with reduced motion), how deep one dent goes and all of them together (m; gone when you park)
    praise: 0.5,                  // no "NICE DRIFT!" when the speed halves within this many seconds
    airSteer: 0.45, loopV: 24,    // steering in the air (rad/s), least speed round a loop (m/s)
  },
  salto: { hold: 0.18, up: 7.9, far: 1.2, secs: 0.64 },   // A / D held this long before Space = a forward salto (cft-world W.dodge): take-off speed, distance against the side jump, seconds
  statues: { step: 9, gap: 5, max: 40 },   // cft-world layDecor: a try every step metres, metres between two, most per sub-tile
  stunt: {                        // cft-stunt.js + car air in cft-world.js (2026-11-19): ramps, rings of fire, car flips
    count: 7, countLow: 4,        // stunt courses kept around you while you drive
    minD: 45, maxD: 260, dropD: 420, apart: 70,   // where courses pop up (m), when far ones go, how far apart they stay
    airG: 0.6,                    // gravity in the air (x normal): floatier = more time for tricks
    hop: 7.5,                     // Shift + Space on the ground: a little hop (m/s up)
    regrip: 7, driftMin: 4,       // grip coming back after a drift (/s); below this speed (m/s) Space does nothing (the drift itself: D.TUNE.drive)
    flipRate: 8.4, spinRate: 7.4, rollRate: 10.5,   // trick speeds (radians per second): a flip takes about 0.75 s
    landTol: 1, spinTol: 1, catchT: 0.38, catchTol: 1.9,   // the last catchT seconds the car finds its wheels if it is within catchTol of them; how crooked a landing can be and still count (radians)
    assist: 2.2,                  // let go of the keys and the car levels itself out this fast
    boostMul: 1.3, boostSecs: 1.6,   // blue arrows: top speed x, seconds
    pivot: 0.75,                  // flips turn around this height (the car's middle)
    minAir: 0.8,                  // a jump without tricks needs this much air time to score
    ptsPerCoin: 110, cashCap: 160, ptsPerXp: 55,   // rewards (38 / 450 / 20 before 2026-12-25: a street of ramps paid eight times a mission)
    closeR: 1.5, closeV: 13,      // a close call: passing a car in traffic within closeR m of its side at this speed (m/s) or more
    streakT: 7,                   // seconds after a landing to launch again and keep the streak (x1.25, x1.5 ... x2)
  },
  color: {                        // cft-color.js (2026-11-21): colour blocks, 2 x 2 km squares that start grey (docs/colour-blocks.md)
    // 2026-12-29, the user's rules: orange = 80% of the stashes, purple = 50% of the stores liberated, green = 60% of the block's missions
    stashes: 10, secretNeed: 0.8,    // 🏠 buildings: stashes a block has at most, the share to find
    storeNeed: 0.5,                  // 🛣️ streets: the share of the block's stores to liberate (no upper limit: "38 fights seems reasonable")
    shopsInstead: 5,                 // ... a block without a single store: walk into this many shops instead
    missionNeed: 0.6,                // 🌳 nature: the share of the block's missions (D.BLOCKS) to do
    wOutpost: 4, wMetro: 4, wShop: 1, wMadeUp: 0.5,   // what kind of place it is (only the ones that count have a weight)
    minSat: 0,                    // colour a block keeps at the very start (0 = pure grey)
    rewardCash: 300, rewardXp: 400,   // BLOCK RESTORED (all three layers full): money and XP (+15% / +10% per level)
  },
  blocks: {                       // cft-blocks.js (2026-12-29): a story per 2 km block
    minRoad: 8,                   // km of streets a block needs for a story of its own
    edge: 220,                    // metres outside a mission's block before its arrow leads back there
    extras: 2,                    // neighbours' missions shown at once next to the story's own chapter
    sight: 350,                   // a mission whose person stands this close shows whichever block you are in
    homeTaken: 1,                 // villains' streets in blocks that are not their own, at once
  },
  camp: {                         // cft-camp.js (2026-11-18): the campaign, secrets, ammo, powers, fire, storms, mega figments
    ducks: 24, ducksLow: 14,          // ducks around you at once near the end of the opening nightmare
    ammoStart: 20, ammoMax: 60, ammoCrate: 12,   // shots for ranged weapons (heavy ones cost more: weapon.ammo)
    ammoCrates: 6, crateMin: 70, crateMax: 320,  // ammo crates kept around you, between these distances (so you run for them)
    foamMax: 100, foamOwn: 45, foamUse: 12, foamLow: 25, foamNear: 18, foamMost: 4,     // power charges (foam in %: full, what a new life starts with, what a second of spray uses, when its number turns red); only a 🧯 coin refills it
    hydrant: 10,   // what a hydrant refills
    orbs: 5,                      // elemental tokens kept around you
    elemMax: 40, elemStart: 14, elemOrb: 6,   // elemental tokens (one per use of any element, 2026-12-18)
    iceRange: 13, iceDmg: 0.9, iceSecs: 3.2, fireRange: 13, fireDmg: 1.5, burnSecs: 4, burnDmg: 0.35,   // ice + fire blasts (dmg x your level growth)
    earthRange: 18, earthR: 4.5, earthDmg: 2.4, spiritRange: 16, spiritDmg: 0.6, spookSecs: 5, spiritHeal: 6,   // earth burst under the crosshair, spirit wave
    waterRange: 14, waterKnock: 14, voltRange: 24, voltDmg: 3.2, voltChain: 3, wetMul: 2.5,   // powers (dmg x your level growth)
    fireMax: 28, fireMaxLow: 14, fireSpread: [2.5, 5], fireHurt: 6, fireEvery: [70, 140],   // fires at once, seconds between spreads, damage/s, random fires (when on)
    stormEvery: [240, 420], stormSecs: 45, strikeEvery: [1.6, 3.2],   // lightning storms
    strikeYou: 20, strikeHurt: [10, 15], strikeKeep: 20, strikeNear: 5, strikeTree: 2.6,   // at most one strike at you per this many s; health it takes; it never leaves you less; this near counts as at you; under a tree within this = safe
    megaEvery: [420, 720], megaHits: 30, megaWeak: 3, megaArmor: 0.15, megaAtk: 0.17, megaSpeed: 3.4,   // mega: hits of a basic weapon on the weak spot to kill, damage x on it, x off it, hit = share of base health
    megaReach: 48, megaHeal: 0.33,   // this near a living MEGA you heal by yourself at megaHeal x the usual speed (cft-fun regen)
    megaSoft: 0.75, megaSoftSecs: 5, megaShot: 2.4, megaShotSoft: 1.5, megaShotHeart: 1.35,   // after you dodged one of its attacks: damage x anywhere on it, for so long; a shooter's hits on its thick skin / soft skin / heart are x this (2026-12-26)
    megaClear: 5, megaPop: 2.5, megaLunge: 2.2,   // no loose building pieces this near its open heart (m); how far out of its body the heart pops towards you; a punch this much too short still lunges to it
    megaStop: 21, megaHide: 1.7,     // it comes this near and stops there, but only where you can see it; walks megaHide x faster while a house hides it
    megaMoves: 2, megaRest: [0.7, 1.4], megaHalf: 0.5, megaChain: 0.3,   // moves between two stomps (a stomp opens its heart), seconds between moves; below this share of health two moves come in a row, this many s apart
    megaHurt: 0.45,   // its stomp hit you: the heart is open only this share of the time (you dodged nothing)
    megaOpen: 5.5, megaCrash: 3, megaStomp: 0.6, megaRock: 0.5, megaRam: 9, megaRamDmg: 0.28, megaRamWait: 9, megaCool: 6,   // seconds its heart is open, and after it ran into a house; stomp, rock = x its hit; m/s a car needs to open it, damage per m/s, seconds before the next ram counts; metres around the open heart where fires go out
    secretsPerTile: 2, secretSee: 38, secretGap: [1.0, 4.2],   // secrets: best spots per block, metres you can see one from, gap widths that count as tight
  },
};
// who and what E reaches (cft-game.js, 2026-12-25), metres
// your energy (cft-game.js tick, toxic round 3: "energy zero, forever"): used per second sprinting / otherwise; after `wait` s without
// sprinting, climbing or fighting it comes back by itself, from empty to upTo (share of the full bar) in `secs` seconds. Food, coffee and
// sleep give the rest. Empty = no sprint until `again` of the bar is back
D.TUNE.energy = { run: 0.85, idle: 0.035, wait: 1, secs: 6, upTo: 0.6, again: 0.2 };
// what things pay (toxic round 3: "holding W is the best job in the city"). A mission or a job pays its own reward + cash / xp (before the
// XP multipliers), and that extra grows by cashUp / xpUp per level: D.calc.pay, G.payOf. The same kind of thing smashed (or the same
// car stunt) again within `secs` pays x stale each time, never under staleMin: F.worth. showCash / showXp:
// the most a mayhem combo pays for its smashing and stunts together (what the fight earned comes on top). Bang, words and rank stay the same
// An odd job pays `job` of an ordinary story mission (that extra + its own typical reward, typCash / typXp), x its weight (D.calc.jobW:
// the harder kinds in D.JOBS, by their old pay range, a bit more): toxic round 4, "the pizza guy earns more than the hero"
D.TUNE.pay = { job: 0.6, typCash: 20, typXp: 100, cash: 80, cashUp: 0.15, xp: 170, xpUp: 0.08, secs: 60, stale: 0.5, staleMin: 0.03, showCash: 25, showXp: 60 };
// What money can buy for good (2026-12-28, the user: "restrict how much purchasing can increase max stats, like 1 vitamins +5 max energy per
// store"). perStore: how often one shop sells you the same lasting boost; lessons: the same for classes, haircuts, workouts...;
// energy / stat: the most you can ever buy of max energy and of each stat. Food, drinks and bandages have no limit.
D.TUNE.shop = { perStore: 1, lessons: 3, energy: 100, stat: 20 };
D.TUNE.near = { talk: 5, home: 3, shop: 3, face: 2, stays: 35, also: 1.6 };   // also: a second shop this many metres further is still the same spot (E asks which one)   // stays: somebody you are done with stays until you are this far away;   // a person with something to say, your front door, a shop's front, a stranger you look at (wins over the shop)
D.TUNE.keeper = { warn: 4.5, pace: 0.68, max: 7, bonk: 0.3 };   // seconds in the doorway; speed next to your walk (it was 0.86), and at most (m/s); the share of your health a bonk takes
// climbing (cft-world.js updatePlayer, toxic round 2): seconds pushing at the wall before you grab it (a jump into it grabs at once), how
// straight (1 = right at it, 0.8 = within 37 degrees), no grabbing this long after a hit / after an attack, block, dodge or aiming;
// every key up this long = let go: under dropH metres you step off, higher you slide down at slide m/s (webHold: extra time after the web)
D.TUNE.climb = { look: 0.35, push: 0.35, straight: 0.8, hitWait: 1, fightWait: 0.4, letGo: 0.5, dropH: 2, slide: 4, webHold: 2, vault: 0.2, vaultM: 0.1 };   // vault: seconds to pull yourself over an edge, vaultM: more for every metre it is above your feet
D.TUNE.trail = { first: 11, gap: 16, wall: 3, carNear: 22, roofUp: 3, holeUp: 5, reach: 2.8, thiefHp: 0.7 };  // the first mission's coins: metres from Max to the first one, then from one to the next; how far from walls (all scattered mission things); a parked car this near carries the 4th; how high the coins over the car and the manhole hang, and their reach; the coin thief's health
// every other "collect" step (toxic round 4, "ten coins, 351 metres apart"): all its things at once, one line of about `span` metres, `step`
// = nearest and furthest from one to the next, the first one `start` from you. Some lie over a parked car or a bench (`over` m up: one
// jump) or on a roof no higher than `roof` m (a double jump and a pull-up reach 4.2 m), found within `look` m of the line; mix = how much chance there is in where the line goes. far: "a long search" steps, metres from you
D.TUNE.things = { span: 140, step: [14, 45], start: 20, over: 1.9, roof: 3.6, look: 14, mix: 7, far: [180, 320] };
// races (cft-game.js planRace, toxic round 4): gold = metres of street / (what you ride at full speed x pace) + turn seconds per checkpoint;
// silver = gold x this; bronze = the race's own time, at least gold x this. pay: the medal's share of what a job pays on top (G.payOf),
// again: seconds the "try again" / "race again" button stays; show: the medal at the top (all seconds)
D.TUNE.race = { pace: { foot: 0.95, ride: 0.95, drive: 0.6 }, turn: 0.5, silver: 1.3, bronze: 2.2, pay: [0, 0.1, 0.2, 0.35], again: 25, againWin: 15, show: 6 };
D.COMBAT = D.TUNE.combat;
// words on screen (the director at the top of cft-ui.js, 2026-12-25)
D.TUNE.words = {
  appGap: 300,                               // seconds of play between two new apps on the phone (cft-ui.js APP_WHEN)
  grab: 0.6, closeGrab: 0.35,                // a left click this soon (s) after "Click to look around" was on screen / after a sheet closed only takes the mouse
  street: 5,                                 // in a fight passers-by say one line every so many seconds (none in a busy one)
  near: 14, busy: 3, megaNear: 60, calm: 4,   // a figment this near (m) that is after you = a fight; this many (or a MEGA) = a busy one; over after calm s
  jokeMin: 0.7, queue: 8, newsKeep: 15, wordKeep: 5,   // a newer joke replaces one older than this (s); banners that may wait; s before waiting news is stale (levels, loot and "done" never are)
  cardWait: 25,                               // the card of a new level waits for the end of the fight, at most this long (s)
  tipQuiet: 10, tipGap: 8, tipKeep: 60, tipRead: 1.2,       // (tipRead: up this long = you have seen it, never again in this save) no tips in the first s of a fight, then one every s; an unshown tip gives up after s and comes another time
  words: 2, nums: 2, far: 4, again: 1.5,      // comic words and damage numbers near you at once, further away; the same word again after s
  wordPx: 52, numPx: 40, wordWide: 0.2,       // tallest word / number (pixels at 1280 x 720), widest word (share of the screen)
  flash: 0.35, flashGap: 1,                   // the white flash: how strong, at most one every s
};
// the way to your goal over the streets, and when the arrow steps aside (cft-game.js "the way", toxic round 3, 2026-12-25)
D.TUNE.way = {
  frameMs: 1,                                 // at most this much of a frame goes into looking for it (ms)
  near: 14, sight: 90, sightCar: 60,          // the arrow points straight at a goal this near (m), or in plain sight from this near on foot / in a car
  pass: 6, passCar: 10, passSpeed: 0.4,       // a corner this near (m, + seconds of your speed) is done: the arrow shows the next one
  off: 30, again: 1.5,                        // this far off the line (m) a new way is looked for, at most one every s
  better: 0.9,                                // you keep the way you are on unless you are that far off, or another is shorter than this share of what is left (toxic round 4, N10)
  ease: 0.5, detour: 1.25,                    // the distance shown never jumps: a difference melts away by this much per metre you move; beyond the loaded city: metres of street per metre through the air
  fight: 14, fightOut: 20, megaOut: 45, back: 2,   // a figment (MEGA) this near that is after you hides the arrow and the pin; they are back this many s after
};
// every label in the city: speech bubbles, names, plates, signs (cft-world.js labelIn, 2026-12-25). Pixels at 1280 x 720
D.TUNE.labels = {
  px: 220, tall: 64, line: 24, wide: 0.42,    // widest, tallest (or this much per line of text), never more than this share of a narrow window
  fade: 3, wrap: 24,                          // nearer to the camera than this (m) it fades out (danger signs only shrink); letters per line of a bubble
};
// the house gun and telekinesis (cft-house.js, 2026-12-18)
D.TUNE.house = {
  recharge: 30,   // seconds between rounds (the user: "It takes 30 seconds to recharge")
  rebuild: 60, restSecs: 8, flySecs: [6, 14],   // a knocked-down building is back after rebuild s; its chunks lie still restSecs, then float home taking flySecs
  speed: 70, range: 120,   // the round's speed (m/s), furthest building it reaches
  maxPower: 8,        // buildings a round knocks down: the most ever (one more per kaiju beaten)
  tkRange: 26, tkThrow: 30, tkDmg: 4,   // telekinesis: reach (m), throw speed (m/s), damage of a thrown thing (x level growth)
};

// destruction (cft-wreck.js, 2026-12-24): how buildings go down
D.TUNE.wreck = {
  wallShare: 0.67,                                    // of a piece's broken sides this share still shows the house's own wall, the rest its silly inside
  pieces: 300, piecesLow: 110, per: 36, perLow: 14,   // pieces lying about in the whole city; per building
  max: 16, maxLow: 8, gap: 0.12,                      // buildings down at once; seconds between two starting
  crackMax: 8, bonk: 0.55, stomp: 0.8, car: 0.09,     // knocks a big building takes; what a bonk, a roof stomp and a car (x speed into the wall) count for
  crackSize: [1.1, 2], crackGrow: 0.2, crackGlow: 0.3,   // a crack on a wall: metres when new / at most, wider per knock, seconds it glows pink (toxic round 4: "neon splats eat the screen")
  heal: 45, chainSecs: 4, chainCash: 160, chainXp: 260,   // (400 / 700 before 2026-12-25: a street of houses paid more than any mission)
  towerDmg: 9, wallDmg: 3, megaEvery: 2.6,            // a falling tower / wall on a figment (x level growth); a MEGA flattens one building per this many s
  small: 0.45, lie: 5,                                // loose pieces shrink to this (x their cut size) as they fly; lying still this long (s) they sink into the street until it is time to go home
  people: 6, wrongChance: 0.55, wrongSecs: 45,        // umbrellas in the air; how often a building comes back wrong, and for how long
};
D.WRECK = {
  NAMES: { jelly: '🍮 Jelly', domino: '🎲 Domino', popcorn: '🍿 Popcorn', balloon: '🎈 Balloon', stage: '🎬 Stage set', jack: '🤡 Jack-in-the-box' },
  COL: { jelly: '#7dffb0', domino: '#ffc21f', popcorn: '#ffe9a8', balloon: '#5ce1ff', stage: '#ff9be0', jack: '#ff5cc8' },
  START: { jelly: ['WOBBLE!', 'IT\'S JELLY!', 'BLOBLOBLOB'], domino: ['TIMBERRR!', 'IT\'S TIPPING!', 'MIND YOUR HEADS!'], popcorn: ['IT\'S HEATING UP!', 'POP... POP...', 'SMELLS LIKE BUTTER!'], balloon: ['IT\'S SWELLING UP!', 'PFFFFFT!', 'HOLD ON TO IT!'],
    stage: ['IT WAS A SET?!', 'CUT! CUT!', 'CARDBOARD!'], jack: ['♪ DOO DEE DOO ♪', 'IT\'S WINDING UP...', 'DON\'T OPEN IT!'] },
  PUFF: { jelly: ['🍮', '🟢', '💚'], domino: ['💥', '🏚️'], popcorn: ['🍿', '🍿', '🧈'], balloon: ['🎈', '✨'], stage: ['🎬', '⭐', '💨'], jack: ['🎉', '🎊', '⭐'] },
  CRACK: ['CRACK!', 'CRRRACK!', 'ONE MORE!'],
  KICK: ['GOAL!', 'PUNT!', 'BOOT!', 'FORE!', 'HOOF!'],
  CHAIN: [[2, 'DOUBLE TROUBLE!', 'mint'], [3, 'DOMINO EFFECT!', 'gold'], [5, 'URBAN PLANNING!', 'pink'], [8, 'CITY COUNCIL IS CALLING!', 'violet'], [12, 'WHO NEEDS A SKYLINE?', 'red']],
  WHO: ['👵', '🧔', '👩‍🦰', '👨‍🍳', '🧑‍🎤', '🕵️', '👶', '🐈', '🐕', '🧛', '🤵', '🧜‍♀️'],
  LOVED: ['What a breeze today!', 'I feel ALIVE! Is it the coffee?', 'It\'s so bright in here today.', 'You look like you need a hug.'],
  MEH: ['I was in the bath.', 'My soup!', 'Is there a draught?', 'Why am I outside?', 'Five more minutes...'],
  HATED: ['I JUST vacuumed!', 'Why are you staring at my house?', 'Can I help you?', 'I had guests!'],
  INSIDE: ['🦆', '🕺', '🛁', '🦑', '🎂', '🧙', '🦖', '👽', '🐙', '🎷'],
  CAUGHT: ['...THIS IS NOT WHAT IT LOOKS LIKE', 'DO YOU MIND?!', 'WE WERE REHEARSING!', 'KNOCK FIRST!', 'CLOSE THE WALL!'],
  JACK: ['🤡', '🐔', '🃏', '🦄', '👹', '🐸'], POPGOES: ['POP GOES THE WEASEL!', 'SURPRISE!', 'PEEKABOO!', 'TA-DAAA!'],
  WRONG: ['HMM. CLOSE ENOUGH.', 'WAS IT ALWAYS LIKE THAT?', 'NAILED IT!', 'THEY LOST THE BLUEPRINTS'],
};
// building (cft-build.js, 2026-12-24)
// Weird rooftops (cft-roofs.js, 2026-12-28): how often, on which roofs, how far away you see them, what they pay and how high they throw you
// The jokes from above (cft-jokes.js): vol; after: seconds from picking a thing up to the first word; patience: how long it waits for a quiet moment
// Rex, the sniffer dog you rent (cft-finder.js). price: dollars a hunt; range: metres he smells, near: a package closer than this only if there is no other;
// offer: metres to a hidden package at which the button turns up; sniff: seconds before he runs; speed (m/s) with you lead[0]..lead[1] metres behind,
// fast: at most when you are on his heels, slow: when you fall back; wait: metres behind at which he stops and barks, patience: seconds until he trots on;
// lose + loseSecs: gone; stop: metres between two silly breaks, rest: how long one lasts; bonus + bonusLvl x level: dollars if he never had to wait
D.TUNE.dog = { price: 12, range: 250, near: 55, offer: 45, sniff: 2.2, speed: 12.5, fast: 18, slow: 7.5, lead: [9, 28], wait: 46, patience: 9, lose: 130, loseSecs: 12, stop: [35, 60], rest: 2.1, digSecs: 180, bonus: 15, bonusLvl: 2, hear: 90, frameMs: 1.2 };
D.DOG = {   // what Rex says (in dog), and thinks
  hello: ['WOOF! (Work? WORK!)'], sniff: ['*sniff sniff sniff*'], go: ['WOOF! (This way!)', 'WOOF WOOF! (Got it! Got it!)', 'ARF! (Keep up, two-legs!)', 'WOOF! (It smells like TREASURE!)'],
  wait: ['WOOF! (Hello? Legs broken?)', 'WOOF! (Over HERE!)', 'Arf. (I have all day. I am a dog.)', 'WOOF! (You run like a sofa!)'],
  near: ['(No petting. Working.)', '(Okay. ONE pat.)', '(Behind the ear. Yes. NO. WORK!)', '(You are very slow for that many legs.)'],
  here: ['WOOF WOOF WOOF! (HERE! HERE! HERE!)'], dig: ['*dig dig dig*', 'WOOF! (It is IN there!)', '(I would open it. No thumbs.)', 'WOOF! (Come and look!)'],
  good: ['(WHO is a good boy? It is ME!)', '(BEST. DAY. Again!)', '(I will tell the other dogs.)'], off: ['Arf. (Break? Break is good.)', '(But... the smell... okay.)'], nothing: '*sneeze* (Lost it. Somebody fried onions.)',
  stops: [['tail', '(A TAIL! It is FOLLOWING me!)'], ['post', '*sniff* (Ah. Gary was here.)'], ['dig', '(A bone? No. A pipe.)'], ['post', '(One moment. Important post.)'], ['tail', '(It got away. Again.)'], ['post', '(SQUIRREL? ...No. A hat.)'], ['dig', '(Just checking.)']],
};
// You had already done what a mission asks for: whoever gave it says so before it counts as done (cft-game.js `finish`)
D.ALREADY = {
  max: ['Max: Wait. Seems you already did it! I had a whole speech ready. It had a joke in it.', 'Max: Hang on. You already did it! I am going to pretend that was my idea.'],
  priya: ['Priya: One second, my notes say... it seems you already did it! I love a client who reads ahead.', 'Priya: Seems you already did it! I shall bill nobody for that sentence.'],
  ollie: ['Ollie: Oh! Seems you already did it! Rex says you deserve a biscuit. It is a dog biscuit. Still.'],
  kai: ['Kai: Dude. Seems you already did it! Were you in the future? Is it nice?'],
  dmitri: ['Dmitri: Hm. Seems you already did it. I stand here, holding wrench, for nothing.', 'Dmitri: Already done! Very good. I go back to my soup.'],
  sam: ['Sam: Hey, seems you already did it! You are making the rest of us look bad.', 'Sam: You already did it? And you let me explain the whole thing. That is kind. And a little mean.'],
  luna: ['Luna: Pff. Seems you already did it! I was going to say it all mysterious, too.', 'Luna: You already did it. Nice. I will take the hood off, then.'],
  tomas: ['Tomas: Wait, wait. Seems you already did it! I fried an onion for this moment.'],
  rosa: ['Rosa: Dear, seems you already did it! Sit, eat, and let me be proud of you.'],
  benny: ['Benny: Hold the phone! Seems you already did it! The gravy salutes you.'],
  jay: ['Jay: No way. Seems you already did it! Speed run!'],
  grandpa: ['Grandpa: Eh? Seems you already did it! In my day we waited to be asked. It took years.'],
  kim: ['Coach Kim: Stop! Seems you already did it! Ten push-ups for being early. Joking. Five.'],
  okafor: ['Prof. Okafor: Fascinating. Seems you already did it! The answer came before the question.'],
  mayor: ['Mayor: Ah! Seems you already did it! I shall cut a ribbon anyway. I brought the scissors.'],
  noor: ['Noor: Seems you already did it! And I missed the shot. Do it again, but slower?'],
};
D.TUNE.jokes = { vol: 0.95, after: 1.1, patience: 6 };
// The six games round the things you collect (cft-snag.js). near: how close starts one (m); all: up to this many things in a list all
// play, of a longer one about this many; give: this many misses and it is yours; pay + payLvl x level = dollars per star, xp per star.
// run*: speed (m/s, you run 12.5), seconds of a dash, of a rest, grab distance; dial*: radians a second, width of the gold;
// cupT: seconds per swap; rain*: how many fall, how many you need, seconds between them and to the ground, how near is caught;
// balloonY: metres up (you reach 1.75 + a 1.4 m jump)
// a boss who runs from you: metres a second (base + ring of the block, never over max: you run 12.5), seconds and speed of the burst at the start and after a grab,
// how fast he tires, how often you have to grab him, seconds you have
D.TUNE.chase = { wait: 1.2, off: 1.7, offBurst: 14, base: 8.5, ring: 0.25, max: 10.5, dash: 2, burst: 17, tire: 0.008, grabs: 3, time: 75, slip: ['HUP!', 'SLIPPERY!', 'MISSED THE COLLAR!'] };
D.TUNE.snag = { near: 3.4, all: 4, give: 3, pay: 2, payLvl: 0.3, xp: 5, runV: 12, runDash: 1.5, runRest: 0.95, grab: 1.45, dialV: 2.7, dialW: 1.05, dialMin: 0.42, cupT: 0.42,
  rainN: 6, rainNeed: 4, rainGap: 0.95, rainFall: 1.55, rainR: 1.15, balloonY: 3.05,
  recent: 9,   // the last so many games don't come again yet
  moleUp: 1.5, ropeV: 1.9, warmR: 1.3, gateW: 1.25, sneakRun: 6.5, sneakTurn: 0.35, headR: 1.1, headT: 1.5, pairsBad: 3, tug: 0.09, tugBack: 0.22, floorT: 1.7 };
D.SNAG = {
  kinds: {
    run: { e: '🏃', t: 'It has legs!', word: 'IT HAS LEGS!', how: 'Chase it. Grab it twice while it catches its breath.' },
    dial: { e: '🎯', t: 'Stop the needle', word: 'IT IS LOCKED!', how: 'Press E when the needle is on the gold.' },
    cups: { e: '🥤', t: 'Which cup?', word: 'WHERE DID IT GO?', how: 'Watch the cup it is under.' },
    tiles: { e: '🎹', t: 'Play it back', word: 'IT KNOWS A TUNE!', how: 'Watch the tune.' },
    rain: { e: '🌧️', t: 'Catch it', word: 'HEADS UP!', how: 'Stand where they land. Catch four.' },
    balloons: { e: '🎈', t: 'Pop the balloons', word: 'IT IS FLOATING OFF!', how: 'Jump into all three balloons (Space).' },
    mole: { e: '🕳️', t: 'Bonk it', word: 'IT WENT UNDER!', how: 'Run to the hole it pops out of and press E. Four times.' },
    rope: { e: '🪢', t: 'Jump the bar', word: 'SKIPPING TIME!', how: 'Jump over the bar (Space). Four times.' },
    warm: { e: '🌡️', t: 'Warm or cold?', word: 'IT DUG ITSELF IN!', how: 'Walk about, listen to the beeps.' },
    gate: { e: '🌀', t: 'Through the gaps', word: 'DEFENCES UP!', how: 'Two turning walls. Walk in through the gaps.' },
    sneak: { e: '🤫', t: 'Sneak up on it', word: 'IT IS SHY!', how: 'Creep up on it while it looks away.' },
    odd: { e: '🕵️', t: 'Spot the fake', word: 'WHICH ONE?', how: 'One of the six is different. Stand at it and press E. Twice.' },
    header: { e: '⚽', t: 'Keep it up', word: 'USE YOUR HEAD!', how: 'Stand in the ring and head it. Five times.' },
    pairs: { e: '🃏', t: 'Find the pairs', word: 'IT PLAYS CARDS!', how: 'Turn two cards that match.' },
    tug: { e: '💪', t: 'Pull it out', word: 'IT IS STUCK!', how: 'Press E as fast as you can.' },
    floor: { e: '🌋', t: 'The floor is hot', word: 'HOT, HOT, HOT!', how: 'Get to the green tile before it flares up. Four times.' },
  },
  cups: { watch: 'Watch the cup it is under.', pick: 'Stand at a cup and press E.' },
  tiles: { watch: 'Watch the tune.', play: 'Step on the same pads, in the same order.' },
  e: { dial: '🎯 Stop!', cups: '🥤 This one!', mole: '🔨 Bonk!', warm: '⛏️ Dig here', odd: '🕵️ This one!', pairs: '🃏 Turn it', tug: '💪 Pull!' },
  bonk: ['BONK!', 'BOP!', 'GOTCHA!', 'DOINK!'], plop: ['PLOP!', 'POP!', 'OUT IT COMES!'], seen: ['I SAW THAT!', 'HEY!', 'YOU MOVED!'],
  rope: { stand: 'Stand inside the ring, then jump over the bar.' }, warm: ['Freezing. Try another way.', 'Cold.', 'Warmer...', 'Hot!', 'BOILING! Press E to dig.'],
  sneak: ['It looks away: creep closer. No running, it hears you.', 'FREEZE!'], pairs: { watch: 'Remember where they are.', pick: 'Stand on a card and press E. Find the pair.' },
  leap: ['HUP!', 'SLIPPERY!', 'OVER YOU!'], pant: ['*wheeze*', 'PHEW...', 'STITCH!', 'ONE SEC...'],
  miss: ['SO CLOSE!', 'ALMOST!', 'AGAIN!', 'NEARLY!'], give: ['FINE. TAKE IT.', 'OKAY, YOU WIN.'],
  ok: ['GOT IT!', 'GOTCHA!'], good: ['NICE!', 'SMOOTH!', 'CLEAN!'], perfect: ['PERFECT!', 'FLAWLESS!', 'SHOW-OFF!'], ride: 'This one needs your feet. Hop off your ride (V).',
};
// people talking out loud (cft-voices.js): how far you hear them (m), how many at once, loudness, seconds after which a slow
// clip is dropped, clips kept in memory
D.TUNE.voices = { range: 30, max: 3, vol: 0.9, late: 1.6, keep: 40 };
// The sounds of the city (cft-city.js): vol: how loud all of it; beds: how loud what lasts is (traffic, birds, rain) against what happens once; cars: engines heard at once; most: one-off sounds at once; duck / joke / menu:
// what is left of it while somebody talks, the voice from above tells a joke, a menu is open; bells: hour -> strikes; reach: metres
D.TUNE.city = { vol: 0.66, beds: 0.42, scan: 0.25, cars: 3, most: 12, duck: 0.25, joke: 0.35, menu: 0.4, bells: { 8: 3, 12: 4, 18: 3 }, reach: { tree: 30, truck: 18, terrace: 22, cafe: 22, barrier: 34 } };
// clips (tools/city_sounds.py prints this): loops: seconds of one round, how loud; shots: takes, how loud
D.CITY_CLIPS = { loops: { far: [28, 0.5], birds: [13, 0.55], rainfall: [26, 0.42], wind: [12, 0.5], cricket: [8, 0.3], car: [4, 0.6], engine: [2, 0.4], purr: [4, 0.5], sizzle: [18, 0.3], crowd: [15, 0.5], fountain: [20, 0.55], river: [26, 0.5], fire: [19, 0.7], works: [21, 0.45] },
  shots: { thunder: [2, 0.9], siren: [1, 0.5], bikebell: [1, 0.35], shop: [1, 0.4], walk: [1, 0.16], wings: [2, 0.6], coo: [1, 0.35], dog: [3, 0.75], bell: [1, 0.6], metro: [1, 0.8], boom: [1, 0.9], horn: [3, 0.5], bushorn: [2, 0.55], glass: [2, 0.7], metal: [2, 0.6], bin: [2, 0.55], wood: [3, 0.7], leaf: [2, 0.6], stone: [2, 0.7], soft: [2, 0.5], crash: [2, 0.85], piano: [2, 0.7], dishes: [2, 0.5] } };
D.TUNE.roofs = {
  chance: 0.22, area: 80, minH: 3.5, maxH: 60,       // the share of big enough flat roofs with something on it; square metres; metres high
  far: 130, most: 14, move: 60, map: 160,            // metres you see it from, most at once, metres it moves within, metres it is on the map
  pay: 40, all: 1000, rest: 3, restSecs: 14,         // dollars for a new kind, for all ten; energy a second on the sofa or in the tub, for how long
  cushion: 21, launch: 25, toast: 1.8, toastFly: 1.7, ufoBack: 45,   // upward speed of the cushion and the toaster; seconds until DING, the toast's flight, until the saucer is back
};
D.ROOFS = {
  tub: { e: '🛁', n: 'Hot tub, no owner', d: 'One duck. Three flamingos. No questions.' },
  pigeons: { e: '🐦', n: 'The Pigeon Parliament', d: 'They meet daily. Nothing gets done. They are very proud.',
    yes: ['Carried: bread is a human right, and now a pigeon one.', 'Carried: statues shall be bigger, for landing.', 'Carried: Tuesday is now called Crumb.', 'Carried: cats must wear two bells.', 'Carried: all hats are public benches.', 'Carried: "coo" is now a full sentence.'],
    no: ['Rejected: walking less. They like walking.', 'Rejected: indoor voices.', 'Rejected, 14 to 4. One voted for a sandwich.', 'The house will discuss this after lunch. It is always lunch.'] },
  sofa: { e: '🛋️', n: 'Living room, minus the room', d: 'The rent is great. The ceiling is very high.',
    tv: ['📺 "...and the snail is STILL in the lead!"', '📺 "Tonight: weather. Tomorrow: more of it."', '📺 "He was my brother. AND my dentist."', '📺 "Buy one ladder, get up free!"', '📺 "This pigeon has a law degree."', '📺 "Our chef has never seen an egg before."', '📺 "Live from a rooftop: somebody on a sofa."'] },
  cushion: { e: '💨', n: 'Industrial whoopee cushion', d: 'Jump on it. For science.' },
  gnomes: { e: '🧙', n: 'A meeting of gnomes', d: 'They only move when you look away. Probably nothing.',
    boo: ['They just wanted to see your shoes.', 'You have been surrounded. Politely.', 'The gnomes have voted. You are one of them now.', 'One of them whispered "nice roof".'],
    count: ['%n gnomes. Good.', '%n gnomes. There was one fewer before.', '%n gnomes. There was one more before.'] },
  golf: { e: '⛳', n: 'The one-hole golf club', d: 'Aim with the camera. The arrow grows and shrinks: that is how hard you putt.' },
  disco: { e: '🕺', n: 'The world\'s highest dance floor', d: 'No queue, no doorman, no walls. Mind the edge.' },
  ufo: { e: '🛸', n: 'Badly parked saucer', d: 'Clamped. It has been trying to phone home about the $5.',
    bye: ['The alien salutes with the wrong arm. It has four.', 'Clamp off. It forgot to check its mirrors.', 'It says it will never park here again. It will.'] },
  cat: { e: '🐈', n: 'A cat, but more of it', d: 'Do not wake it. You may land on it.',
    pet: ['It has decided you are furniture. An honour.', 'The whole building is purring.', 'One eye opened. It approves of you, slightly.', 'Your hand is now 40% cat.'] },
  toaster: { e: '🍞', n: 'Toaster, family size', d: 'Push the lever, climb on top, wait for the ding.' },
};
D.TUNE.build = {
  streetSecs: 180, streetMax: 40, baseMax: 80, matMax: 250, basePayMax: 180,   // pieces on the street: how long, how many; the rooftop base; most of one material; most the visitors leave per morning
  fanH: 15, zapR: 11, zapDmg: 1.1, pieR: 20, pieDmg: 1.7, decoyR: 18, fireHeal: 5, patience: 5,   // gadgets (dmg x level growth); s a driver waits before squeezing past
  raidDelay: 20, raidGap: 38,   // the storm siren: s before the first wave, between waves
};
D.BUILD = {
  MATS: { wood: { e: '🪵', n: 'wood' }, metal: { e: '🔩', n: 'metal' }, brick: { e: '🧱', n: 'brick' }, goo: { e: '🟢', n: 'goo' } },
  TABS: ['🧱 Build', '⚙️ Gadgets', '🏴 Base & décor'],
  // w x l = cells of 2 m, h = how high its top is (0 = not solid), thin = a thin one (m), hp = seconds a figment needs to chew through, r = its reach
  PIECES: [
    { id: 'block', tab: 0, e: '📦', n: 'Block', d: 'Stack them. Climb them. Hide behind them.', cost: { wood: 2 }, w: 1, l: 1, h: 2, hp: 9 },
    { id: 'wall', tab: 0, e: '🧱', n: 'Wall', d: 'Figments have to chew through it.', cost: { brick: 3 }, w: 1, l: 1, h: 2.5, thin: 0.6, hp: 16 },
    { id: 'ramp', tab: 0, e: '📐', n: 'Ramp', d: 'Walk up it, or hit it with a car.', cost: { wood: 3 }, w: 1, l: 2, h: 2, hp: 8 },
    { id: 'bridge', tab: 0, e: '🌈', n: 'Dream bridge', d: 'Eight metres out from your feet. Roof to roof, no questions asked.', cost: { wood: 3, goo: 1 }, w: 1, l: 4, h: 0.3, hp: 8, tip: 'It starts at your feet: stand on the edge of a roof and point across the gap.' },
    { id: 'tramp', tab: 1, e: '🤸', n: 'Trampoline', d: 'Bounces you onto roofs. Figments too, less gracefully.', cost: { goo: 2, metal: 1 }, w: 1, l: 1, h: 0.58, hp: 6 },
    { id: 'fan', tab: 1, e: '🌀', n: 'Giant fan', d: 'A column of wind: ride it up, glide off the top.', cost: { metal: 3 }, w: 1, l: 1, h: 0.46, hp: 7 },
    { id: 'cannon', tab: 1, e: '🎪', n: 'You-cannon', d: 'Hop on and it fires you the way it points.', cost: { metal: 4, goo: 1 }, w: 1, l: 1, h: 1.15, hp: 9, tip: 'Hop on top and hold still for a moment. Landing on figments counts.' },
    { id: 'zapper', tab: 1, e: '⚡', n: 'Zapper', d: 'Zaps the nearest figment all by itself.', cost: { metal: 3, goo: 2 }, w: 1, l: 1, h: 2.3, hp: 8, r: 11, noStack: 1 },
    { id: 'pie', tab: 1, e: '🥧', n: 'Pie thrower', d: 'Lobs pies a long way. Splash damage, whipped cream.', cost: { wood: 3, goo: 2 }, w: 1, l: 1, h: 1.0, hp: 8, r: 20, noStack: 1 },
    { id: 'decoy', tab: 1, e: '🤪', n: 'Inflatable you', d: 'Figments go for it instead of you.', cost: { wood: 1, goo: 2 }, w: 1, l: 1, h: 2, hp: 12, r: 18 },
    { id: 'glue', tab: 1, e: '🟢', n: 'Sticky goo', d: 'Figments crawl across it. You don\'t.', cost: { goo: 2 }, w: 1, l: 1, h: 0, hp: 99, noStack: 1 },
    { id: 'fire', tab: 1, e: '🔥', n: 'Campfire', d: 'Heals you while you sit by it.', cost: { wood: 3 }, w: 1, l: 1, h: 0, hp: 6, r: 3.4, noStack: 1 },
    { id: 'siren', tab: 1, e: '📯', n: 'Storm siren', d: 'Calls three waves of figments. Keep it standing for a big reward.', cost: { metal: 2, goo: 2 }, w: 1, l: 1, h: 2.6, hp: 40, noStack: 1 },
    { id: 'flag', tab: 2, e: '🏴', n: 'Base flag', d: 'Plant it on a roof: that roof is yours, and what you build there stays for good.', cost: { wood: 2 }, w: 1, l: 1, h: 0.3, hp: 99 },
    { id: 'trophy', tab: 2, e: '🏆', n: 'Trophy', d: 'For the best thing that ever happened on this roof.', cost: { money: 500 }, w: 1, l: 1, h: 1.5, hp: 9, charm: 25 },
    { id: 'disco', tab: 2, e: '🪩', n: 'Disco ball', d: 'The neighbours love it. Probably.', cost: { money: 300, metal: 2 }, w: 1, l: 1, h: 0.2, hp: 9, charm: 18 },
    { id: 'couch', tab: 2, e: '🛋️', n: 'Couch', d: 'The best seat in the city.', cost: { money: 120 }, w: 1, l: 1, h: 0.6, hp: 6, charm: 9 },
    { id: 'gnome', tab: 2, e: '🍄', n: 'Gnome', d: 'He watches. He knows.', cost: { money: 40 }, w: 1, l: 1, h: 0.8, hp: 4, charm: 5 },
    { id: 'flamingo', tab: 2, e: '🦩', n: 'Flamingo', d: 'Stands on one leg out of spite.', cost: { money: 30 }, w: 1, l: 1, h: 0, hp: 4, charm: 4 },
    { id: 'sunflower', tab: 2, e: '🌻', n: 'Sunflower', d: 'A roof garden starts with one.', cost: { money: 25 }, w: 1, l: 1, h: 0, hp: 4, charm: 4 },
    { id: 'balloons', tab: 2, e: '🎈', n: 'Balloons', d: 'Tied down. For now.', cost: { money: 35 }, w: 1, l: 1, h: 0, hp: 3, charm: 5 },
    { id: 'duckbig', tab: 2, e: '🦆', n: 'Giant duck', d: 'It is a duck. It is giant.', cost: { money: 250 }, w: 1, l: 1, h: 1.6, hp: 12, charm: 16 },
    { id: 'statue', tab: 2, e: '🗿', n: 'Statue', d: 'Of somebody important. Maybe you.', cost: { money: 400 }, w: 1, l: 1, h: 2, hp: 14, charm: 22 },
  ],
  DRIVERS: ['Who builds a WALL on a ROAD?', 'Coming through!', 'I\'m late for a thing!', 'Mind the paint!', 'Is this art?'],
};
D.RPG.ACH.push(
  { id: 'wreck1', cat: 'Build & Destroy', e: '🏚️', n: 'Oops', d: 'Knock a building down', k: 'houses_down', c: 1, pts: 10 },
  { id: 'wreck50', cat: 'Build & Destroy', e: '🧨', n: 'Urban Renewal', d: 'Knock 50 buildings down', k: 'houses_down', c: 50, pts: 25, title: 'the Demolisher' },
  { id: 'chain5', cat: 'Build & Destroy', e: '🎲', n: 'Domino Effect', d: 'Knock down 5 buildings in one chain', k: 'wreckchain', c: 5, pts: 25 },
  { id: 'built1', cat: 'Build & Destroy', e: '🔨', n: 'Some Assembly Required', d: 'Build something', k: 'built', c: 1, pts: 10 },
  { id: 'built200', cat: 'Build & Destroy', e: '🏗️', n: 'Master Builder', d: 'Place 200 pieces', k: 'built', c: 200, pts: 25, title: 'the Architect' },
  { id: 'tower12', cat: 'Build & Destroy', e: '📏', n: 'Structurally Questionable', d: 'Build a tower 12 m high', k: 'buildheight', c: 12, pts: 10 },
  { id: 'cannon10', cat: 'Build & Destroy', e: '🎪', n: 'Human Cannonball', d: 'Get fired out of the cannon 10 times', k: 'cannoned', c: 10, pts: 10 },
  { id: 'raid1', cat: 'Build & Destroy', e: '📯', n: 'Hold the Roof', d: 'Beat a storm at the siren', k: 'raids', c: 1, pts: 10 },
  { id: 'raid5', cat: 'Build & Destroy', e: '⛈️', n: 'Stormproof', d: 'Beat a level 5 storm', k: 'raidbest', c: 5, pts: 25, title: 'the Stormproof' },
);
S('s-scrap', 'Some Assembly Required', 'dmitri', 'hardware', { m: ['c1-couch'] }, ['Dmitri: You break many things. Good. I watch. Bench, bin, wall. But then you leave the pieces! This hurts me.',
  'Dmitri: Everything you smash is material now. Press C, or the hammer button on a phone. Look where you want it, click. Is not science.'],
  [{ do: 'count', key: 'scrap', n: 10, text: 'Smash things and collect 10 materials 🪵🔩🧱 (benches, bins, trees, even walls crack if you keep at it)' },
   { do: 'count', key: 'built', n: 4, text: 'Build 4 pieces: C (🔨 on a phone), look, click' },
   { do: 'count', key: 'flung', n: 1, text: 'Build a trampoline 🤸 or a giant fan 🌀 (Gadgets tab, T) and let it throw you up' }],
  ['Dmitri: Is crooked. Is ugly. Is standing! Now we are both builders.'], { money: 150, xp: 350, stats: { smarts: 1, cred: 1 }, rel: { dmitri: 10 } });
S('s-roof', 'A Roof of One\'s Own', 'dmitri', 'hardware', { m: ['s-scrap'] }, ['Dmitri: On the street, everything you build falls apart after three minutes. City rules. But roof? Nobody checks the roof.',
  'Dmitri: Go up, any roof. Plant the flag, last tab. What you build there stays. Forever. Like my first Lada.'],
  [{ do: 'count', key: 'built_flag', n: 1, text: 'Get onto a roof and plant your base flag 🏴 (C, then the last tab)' },
   { do: 'count', key: 'built', n: 5, text: 'Make it yours: build 5 more pieces' }],
  ['Dmitri: Now you have address in the sky. People will come to look. Some leave money. I take ten percent. Joke. Five.'], { money: 250, xp: 500, stats: { cred: 2 }, rel: { dmitri: 10 } });
S('s-demolition', 'Creative Demolition', 'kai', 'park', { m: ['s-scrap'], lvl: 3 }, ['Kai: You said every building in this town falls down in its own way. Some go like jelly. Some go like POPCORN. Dude, I think about that a lot.',
  'Kai: Towers are the best. They fall on the next one. And that one falls on the next one. It all puts itself back, I checked.'],
  [{ do: 'count', key: 'houses_down', n: 3, text: 'Knock down 3 buildings: bonk a wall until it cracks through, ram it with a car, stomp on the roof, or use the house gun' },
   { do: 'count', key: 'chunkkicks', n: 3, text: 'Run into 3 of the pieces to kick them' }],
  ['Kai: The old lady on the bench gave your whole performance a nine out of ten! She NEVER gives a nine!'], { money: 300, xp: 700, stats: { cred: 2 }, rel: { kai: 10 } });
S('s-siren', 'Storm Season', 'dmitri', 'hardware', { m: ['s-roof'], lvl: 4 }, ['Dmitri: You told me about the storm in your head. You say it is still up there. You say it listens. So I made a horn that insults it.',
  'Dmitri: Put the horn down, build around it, and when it answers, we hold. Walls in front. Pies behind. This is all my military knowledge.'],
  [{ do: 'count', key: 'raids', n: 1, text: 'Place the storm siren 📯 and keep it standing through three waves (walls, sticky goo, zappers, pies)' }],
  ['Dmitri: You stood three hours in the wind, and you blinked last. I will put this on a T-shirt.'], { money: 500, xp: 1100, stats: { cred: 2, smarts: 1 }, rel: { dmitri: 12 } });
D.TIPS.push('Smash things, then press C: everything you break is building material.', 'Bonk a wall a few times and it cracks. A few more and the whole house goes, in its own special way.',
  'Towers fall away from whoever pushed them. Aim them at each other.', 'Plant a base flag 🏴 on a roof and what you build there stays for good.');

// ======================================================== weaknesses (2026-11-21, the user: "a wiki... characters, their power levels,
// weaknesses... all their specs... adjust the math to make the game balanced and challenging")
// Every figment takes damage x weak[type]: bonk (melee, kicks, being driven into), shot (anything you fire), water, volt
// (lightning, arcs), fire, stomp (landing on its head). 1 = normal, above 1 = WEAK!, below 1 = resists. Read by cft-fun hitMonster.
D.DMG_TYPES = [['bonk', '🏏', 'Bonk'], ['shot', '🎯', 'Shots'], ['water', '💧', 'Water'], ['volt', '🌩️', 'Lightning'], ['fire', '🔥', 'Fire'], ['stomp', '🦶', 'Stomp'],
  ['ice', '❄️', 'Ice'], ['earth', '🪨', 'Earth'], ['spirit', '👻', 'Spirit']];
{
  const WEAK = {
    slime: { volt: 1.5, fire: 1.3, bonk: 0.8 }, cone: { fire: 1.5, water: 0.8 }, bin: { fire: 1.5, shot: 0.8 }, sock: { water: 1.5, bonk: 0.8 },
    pigeon: { shot: 1.3, water: 1.3 }, blob: { volt: 1.3, bonk: 0.85 }, goose: { water: 0.6, bonk: 1.2 }, rat: { stomp: 1.5, water: 1.2 },
    raccoon: { water: 1.4 }, wisp: { water: 1.6, volt: 0.6, bonk: 0.8 }, cart: { volt: 1.6, fire: 0.7 }, spider: { fire: 1.4, stomp: 1.4 },
    worm: { fire: 1.3, shot: 0.8 }, gargoyle: { volt: 1.5, bonk: 0.7, shot: 0.7 }, brute: { water: 1.5, bonk: 0.75 },
    spitter: { bonk: 1.3, water: 1.2 }, tomato: { fire: 1.5, bonk: 1.1 }, gull: { shot: 1.5, stomp: 0.5 }, wifi: { water: 1.6, volt: 0.5 },
  };
  // the newer elements (2026-12-18)
  Object.entries({ slime: { ice: 1.5 }, spider: { ice: 1.3 }, wisp: { spirit: 0.5, earth: 1.4 }, gargoyle: { earth: 0.6, spirit: 1.3 }, brute: { earth: 1.3 }, goose: { spirit: 1.4 },
    raccoon: { spirit: 1.4 }, wifi: { spirit: 1.6 }, gull: { earth: 0.4, ice: 1.3 }, pigeon: { earth: 0.5 }, worm: { earth: 1.5 }, cart: { ice: 0.7 }, tomato: { ice: 1.3 }, sock: { fire: 1.4 } })
    .forEach(([k, v]) => { WEAK[k] = Object.assign(WEAK[k] || {}, v); });
  for (const k in D.MONSTERS) { const w = Object.assign({}, WEAK[k] || {}, D.MONSTERS[k].weak || {}); D.MONSTERS[k].weak = {}; for (const t of D.DMG_TYPES) D.MONSTERS[k].weak[t[0]] = w[t[0]] || 1; }
}

// ======================================================== every weapon's numbers, written out (2026-11-21, the user: "control the
// stats of all the weapons including their attack arch, strength adder, defence and so on" from Admin > Balance)
// Bonk weapons: dmg, reach, arc (degrees: how wide a swing reaches; also the arc on the ground), cd (seconds between swings),
// hits (most figments one swing hits), knock, stun (seconds), add (flat damage added to every hit, before level growth),
// crit (chance of a double hit), def (armour while it is in your hand), block (extra share a block stops while it is in hand).
// Shooters: dmg, reach, rate (seconds a shot), ammo, pellets, splash (metres, 0 = none), speed (m/s), knock, stun, add, crit.
// Missing numbers get the game's old defaults here, so every one of them is a real, editable path in the wiki.
D.WEAPON_DEFAULTS = {
  melee: { arc: 160, cd: 0.42, hits: 3, knock: 3, stun: 0, add: 0, crit: 0, def: 0, block: 0 },
  cone: { arc: 66, cd: 0.42, hits: 3, knock: 3, stun: 0, add: 0, crit: 0, def: 0, block: 0 },
  shot: { rate: 0.32, ammo: 1, knock: 3, stun: 0, add: 0, crit: 0 },
  proj: { rate: 0.5, ammo: 1, pellets: 1, splash: 0, speed: 22, knock: 3, stun: 0, add: 0, crit: 0 },
};
for (const id in D.ITEMS) {
  const w = D.ITEMS[id].weapon;
  if (!w) continue;
  const d = D.WEAPON_DEFAULTS[w.ranged || 'melee'] || D.WEAPON_DEFAULTS.melee;
  for (const k in d) if (typeof w[k] !== 'number') w[k] = d[k];
}
for (const k in D.WEAPON_DEFAULTS.melee) if (typeof D.SLAP[k] !== 'number') D.SLAP[k] = D.WEAPON_DEFAULTS.melee[k];

// ======================================================== the formulas (one copy: the game and the Admin > Balance wiki both use them)
D.calc = {
  // A baby or a toddler? One rule for the whole game (the user, 2027-01-01): the youngest is the baby (crib at home, stroller outside, never on foot), all the others
  // are toddlers who walk. A child grows up in two ways: the next baby is born, or its First Day of School has begun (an open mission does not count)
  baby: (s, i) => i === (s.kids || []).length - 1 && !(i === 0 && s.m && s.m['c8-school'] && s.m['c8-school'].s !== 'open'),
  // everything that makes you faster for good, added up -> what you really get: always less than cap, each bit less than the one before
  speedMore(more) { const c = D.TUNE.speed.cap; return more > 0 ? c * (1 - Math.exp(-more / c)) : more; },
  P: () => D.TUNE.player,
  xpAt(l) { const P = D.TUNE.player; return Math.round(P.xpBase * Math.pow(Math.max(0, l - 1), P.xpExp)); },
  // what a mission's (or job's) reward really pays at level L, money to the nearest 5; r.share = only this part of it
  pay(r, L) {
    const P = D.TUNE.pay, up = Math.max(0, (L || 1) - 1), k = r && r.share != null ? r.share : 1, o = Object.assign({}, r);
    if (o.job) { o.money = P.typCash * P.job * o.job; o.xp = P.typXp * P.job * o.job; }   // an odd job: r.job = its weight
    const j = o.job ? P.job * o.job : 1; delete o.job;
    if (o.money > 0) o.money = Math.round((o.money + P.cash * (1 + P.cashUp * up) * j) * k / 5) * 5;
    if (o.xp > 0) o.xp = (o.xp + P.xp * (1 + P.xpUp * up) * j) * k;
    delete o.share; return o;
  },
  // how hard an odd job is: 0.9 (a dog walk) to 1.1 (a medicine run)
  jobW(j) { return j && j.pay && j.pay.length ? Math.round((0.5 + (j.pay[0] + j.pay[1]) / 212) * 100) / 100 : 1; },
  levelOf(xp) {
    const P = D.TUNE.player; xp = Math.max(0, +xp || 0);
    let l = Math.max(1, Math.floor(1 + Math.pow(xp / Math.max(1, P.xpBase), 1 / Math.max(0.2, P.xpExp))) - 1);
    while (D.calc.xpAt(l + 1) <= xp) l++;
    while (l > 1 && D.calc.xpAt(l) > xp) l--;
    return l;
  },
  maxHp(L, fit, extra) { const P = D.TUNE.player; return Math.round(P.hpBase + L * P.hpPerLevel + (fit || 0) * P.hpPerFit + (extra || 0)); },
  dmgMul(L) { return 1 + D.TUNE.player.dmgPerLevel * (L - 1); },
  // How tough a figment of level `lvl` is when you are level L. gear = your weapon damage x damage bonus / bare hands (>= 1),
  // maxHp / armor = yours. Returns multipliers on the figment's base hp and atk (cft-fun spawnMonster).
  scale(L, lvl, gear, maxHp, armor) {
    const TM = D.TUNE.monsters, rel = Math.max(-1, (lvl || L) - L);
    const grow = 1 + TM.hpGrow * (L - 1), push = 1 + Math.min(TM.challengeMax, TM.challenge * (L - 1));
    const late = Math.max(1, L / (TM.lateFrom || 200));
    const hp = grow * Math.pow(Math.max(1, Math.min((TM.gearMax || 40) * late, gear || 1)), TM.gearShare) * Math.pow(late, TM.lateHp || 0) * (1 + TM.hpPerLevel * rel) * push;
    const tough = Math.pow(late, TM.lateAtk || 0) * Math.pow(Math.max(1, (maxHp || 71) / 71), TM.lifeShare) * Math.pow(1 + (armor || 0) / 100, TM.armorShare);
    return { hp, atk: tough * (1 + TM.atkPerLevel * rel) * push };
  },
  // x a MEGA figment's health and hits, for your gear (weapon as in scale; maxHp x more than a bare body has); 1 and 1 up to level 200
  mega(L, gear, body, armor) {
    const TM = D.TUNE.monsters, k = Math.max(0, Math.min(1, (L - TM.megaLate[0]) / (TM.megaLate[1] - TM.megaLate[0])));
    return { hp: Math.pow(Math.max(1, gear || 1), TM.megaGear * k), atk: Math.pow(Math.max(1, body || 1) * (1 + (armor || 0) / 100), TM.megaTough * k) };
  },
  xpFor(def, lvl, champ) { return def.xp * (1 + D.TUNE.player.xpPerMonsterLevel * ((lvl || 1) - 1)) * (champ ? D.TUNE.monsters.champXp : 1); },
  armorCut(n, armor) { return n * 100 / (100 + (armor || 0)); },
};

// ======================================================== the five needs (2026-12-26, cft-life.js)
// The user: "for the stakes I need to implement a Maslow's pyramid. Each level is something the user doesn't have: at first the
// money is low, then your own house, then a job and business, then friends and a family, then become as cool as we can. At each
// chapter you start calm, with low monsters, and as you get through the missions the world gets more stressful and chaotic. But
// then you deal with it, and then the comments get better from neighbours and passers-by." And the hidden meaning: only you see
// the figments; nobody mentions them or the broken buildings. In the end you understand that, and the world is calm and full of
// colour: a journey of healing. RULES for every line here: nobody but you ever sees a figment. Never name an illness, never make
// it the joke. What helps is people, sleep and asking for help, never "winning" the fight.
// spine = the missions of a stage, in order; peak = how loud the figments get at its end; say = passers-by when it is calm / loud;
// low = the quiet talk halfway (a: what you can answer), end = the card when the stage is done.
D.LIFE = {
  STAGES: [
    { id: 1, e: '💵', n: 'Get by', need: 'Some money of your own', peak: 0.55,
      spine: ['c1-couch', 'c1-dodge', 'c1-wheel', 'c1-floor', 'c1-coffee', 'c1-rosa', 'c1-bread', 'c1-library', 'c1-phone', 'c1-sleep', 'c2-flyers', 'c2-priya', 'c2-lemons', 'c2-profit'],
      start: ['Somebody else\'s couch', 'A bag, a few dollars, and a couch with somebody else\'s blanket on it. Start with the money. The rest can wait its turn.'],
      calm: ['Oh! You\'re the cousin. On the couch.', 'New here? You get used to the hills.', 'Morning.', 'Is Max still playing that guitar at two in the morning?', 'Need a job? Ask Rosa. Everybody asks Rosa.'],
      tense: ['Are you all right? You were waving your arms.', 'Who were you talking to?', 'Mum, what is that person fighting?', 'Let\'s cross here, sweetie.'],
      low: { who: 'max', lines: ['Hey. You fought my coat rack last night. In your sleep.', 'I\'m not mad. It\'s an ugly coat rack.', 'Was it a big one?'],
        a: [['Pretty big, yeah.', 'Okay. ... I couldn\'t see it. But I moved the coat rack, so you\'ve got some room.'], ['It was nothing.', 'Sure. The door\'s open, though. In case nothing comes back.']] },
      end: ['The first two hundred', 'It isn\'t much. You count it twice anyway. Nobody gave it to you. You got up, and you went out, and you did the thing, and then you did it again the next day.', 'Max leaves the light on tonight. He says he forgot.'] },
    { id: 2, e: '🔑', n: 'A door that locks', need: 'A home of your own', peak: 0.7,
      spine: ['c2-groceries', 'c2-meatball', 's-static', 's-hold-line', 'c2-room', 'c2-warming'],
      start: ['Somewhere to put your shoes', 'You have a little money now, and it\'s quiet out. It would be nice to have a door. With you on the inside of it, and everything else on the outside.'],
      calm: ['You look rested today!', 'Hi, {name}. It is {name}, isn\'t it?', 'Rosa says you\'re a good one. Rosa is never wrong. Ask her.', 'Heard you\'re looking for a room. Good luck, friend.'],
      tense: ['I heard shouting last night. Was that you?', 'You keep looking behind you.', 'Did you sleep at all?', 'There\'s nothing there, love. I checked.'],
      low: { who: 'rosa', lines: ['Dear. I saw you last night. Three in the morning, with that frying pan, in the middle of my street.', 'I looked and I looked. I didn\'t see anything there.'],
        a: [['There was something there.', 'I believe that you saw it. I did not see it. Both can be true. ... Have you eaten?'], ['I\'m fine, Rosa.', 'Mm. I was fine for two years after my husband died. Everybody believed me. ... Have you eaten?']] },
      end: ['Your key', 'You lock the door. You check it. You check it again. The third time you laugh a little, because it is a very good door.', 'It rains all night, on somebody else\'s problem. You sleep until ten.'] },
    { id: 3, e: '💼', n: 'A reason to get up', need: 'Work that is yours', peak: 0.8,
      spine: ['c2-walkies', 'c2-dogbiz', 'c3-kai', 'c3-bike', 'c3-courier', 'c7-plan', 'c7-bikes', 'c7-manager'],
      start: ['What do you do?', 'People at parties ask that. You\'d like to have an answer. Something with your name on it, that needs you on a Tuesday.'],
      calm: ['Morning, {name}! Off to work?', 'You\'re the one with the stand! My kids talk about you.', 'You always say hello. People notice that, you know.', 'Good to see you doing well.'],
      tense: ['You ran off so fast. Is everything okay?', 'You look like you\'re listening to something.', 'I waited ten minutes. It\'s fine. Are you fine?', 'You\'ve got the pan with you again.'],
      low: { who: 'priya', lines: ['You missed Tuesday. The customers saw you run off down the street with a pan.', 'Nobody laughed. Mrs. Adeyemi kept your coffee warm for an hour.', 'I am not asking what it was. I am asking what you need when it happens.'],
        a: [['I don\'t know what I need.', 'That\'s an honest answer. Then we start small. You text me two words, "bad day", and I open up for you.'], ['I need to not lose this.', 'You won\'t. A business can survive a Tuesday. So can you. Text me two words, "bad day", and I open up for you.']] },
      end: ['A Tuesday off', 'You sent two words this morning. Somebody else unlocked the shop, and turned the sign round, and sold the first coffee. The sky did not fall.', 'You checked, twice. It was just sitting up there, being blue.'] },
    { id: 4, e: '🤝', n: 'Somebody to call', need: 'Friends, and a family', peak: 0.9,
      spine: ['c4-jay', 'c4-noor', 'c4-crew', 'c5-meet', 'c5-roses', 'c5-coffee', 'c5-glowup', 'c5-dinner', 'c5-sunset', 'c5-ask', 'c5-movein', 'c8-ring', 'c8-propose', 'c8-plan', 'c8-wedding'],
      start: ['Two chairs', 'You bought a second chair for the kitchen. Nobody has sat on it yet. You keep it where you can see it.'],
      calm: ['{name}! Come here, you. How are you? No, really, how are you?', 'You\'ve got a nice laugh. I hadn\'t heard it before.', 'We\'re having people over on Sunday. You\'re people.', 'You remembered my name!'],
      tense: ['You went somewhere just now. Behind your eyes.', 'You were squeezing my hand really hard.', 'Hey. Hey. It\'s only us here.', 'Your friends are looking for you. They\'re worried, not angry.'],
      low: { who: 'sam', lines: ['You keep looking over my shoulder.', 'What\'s there?'],
        a: [['Monsters. Every night. I fight them.', '... Every night? That sounds so tiring. ... Can I sit with you while they\'re here?'], ['Nothing. It\'s nothing.', 'Okay. When it\'s something, tell me. I\'m hard to scare. I do flowers for weddings.']] },
      end: ['Both chairs', 'Somebody asks how you are, and then does something strange. They wait for the answer.', 'So you tell them. Not all of it. The noise, the nights, a little of the pan. It takes an hour. Nobody leaves.'] },
    { id: 5, e: '👑', n: 'Being somebody', need: 'To become who you are', peak: 1,
      spine: ['c6-luna', 'c6-block', 's-main-character', 's-luna-mural', 'c6-three', 'c6-defend', 's-firefighter', 's-kaiju'],
      start: ['What would you do with a quiet day?', 'You have money, a door, a job, people. You wake up and there is nothing you must do. It is wonderful for almost an hour. Go and find out who you are when nobody needs you.'],
      calm: ['There goes {name}. This street was grey before, do you remember?', 'You make it look easy. I know it isn\'t.', 'My daughter drew you. You\'re the one with the cape and the big smile.', 'You helped me move, last spring. I never forgot it.'],
      tense: ['It\'s you against the whole world today, isn\'t it?', 'You\'re very brave. I just wish I knew what for.', 'Please sit down for a second. Please.', 'You\'re shaking.'],
      low: { who: 'max', lines: ['I\'ve been watching you. You\'re incredible, you know that? Everyone says so.', 'And you look so, so tired.', 'What happens if you don\'t fight one?'],
        a: [['Then it gets somebody.', 'Has it ever? In all this time? ... I\'m not saying no. I\'m just asking.'], ['I\'ve never tried.', 'Okay. You don\'t have to try it alone. I just wanted to say that out loud.']] },
      end: ['The biggest one', 'It came down in the middle of the road, taller than the church. It was the loudest thing you ever heard. People walked around you with their shopping.', 'And for the first time you look away from it. You look at the people. A man is eating a sandwich. He isn\'t even chewing fast.'] },
    { id: 6, e: '🌅', n: 'The volume, down', need: 'Peace and quiet', peak: 0.35,
      spine: ['z-photos', 'z-thursday', 'z-pan'],
      start: ['Nobody else looks up', 'You start to ask people. Carefully, as if it were about the weather. "Did you hear that?" "Hear what?"'],
      calm: ['Hi, {name}. Take your time.', 'You don\'t have to be anywhere. Sit.', 'I like this bench. There\'s room for two.'],
      tense: ['Take your time.', 'We\'re not going anywhere.'],
      low: { who: 'sam', lines: ['You talked in your sleep again. It was different, though.', 'You said "after you". Very politely.'],
        a: [['Who was I talking to?', 'I don\'t know. But you held the door for them.'], ['Did I wake you?', 'No. I was awake already. I was listening to you not be scared.']] },
      end: ['The volume, down', 'They don\'t disappear. Some evenings one still comes by, about the size of a cat, and sits at the other end of the bench. You nod at it. It nods back.', 'You sleep. You go on Thursdays. You call Max. The pan hangs on the wall and, now and then, somebody makes eggs in it.'] },
  ],
  // what a mission outside the spines needs first (the others: by chapter, or by the missions they build on)
  CH: { 1: 1, 2: 2, 3: 3, 4: 4, 5: 4, 6: 5, 7: 3, 8: 4, 9: 5, 10: 1, 11: 3, 12: 4, 13: 5, 14: 6 },
  AT: { 's-night-shift': 2, 's-soup': 2, 's-crown': 2, 's-smooth': 4, 's-prank-war': 4, 's-ufo': 3, 's-static': 2, 's-morning-rush': 3, 's-aisle-hero': 3, 's-brainrot': 3, 's-stunts': 3, 's-signal': 4,
    's-nosy': 2, 's-firefighter': 5, 's-scrap': 2, 's-demolition': 4, 's-siren': 4, 's-kim-5k': 2, 's-kim-iron': 2, 's-prof-quiz': 2, 's-prof-overdue': 2, 's-cop-purse': 3, 's-grandpa': 2, 's-rosa-gossip': 2, 's-names': 2, 'c3-kai': 3 },
  CAP: [1, 2, 2, 3, 3, 3, 1],      // missions on the map at once: before the first one is done, then in stage 1, 2, 3 ...
  // when each crazy thing turns up: [stage, how loud it must be in that stage, how loud in later stages]. keep = once met it stays.
  WILD: { chatter: [1, 0, 0, 'keep'], critters: [1, 0.06, 0, 'keep'], toys: [1, 0.2, 0, 'keep'], night: [1, 0.3, 0.05], events: [1, 0.3, 0, 'keep'], sky: [2, 0.05, 0, 'keep'], fire: [2, 0.45, 0.4], mega: [2, 0.62, 0.62],
    day: [2, 0.55, 0.6], outposts: [3, 0, 0], brainrot: [3, 0.05, 0, 'keep'], shooters: [3, 0.3, 0.3], rares: [3, 0.5, 0.5], storms: [4, 0.35, 0.5], chaosEvents: [2, 0.15, 0, 'keep'] },   // 'keep' since 2026-12-29: "there are a lot of random things i remember ... now I don't see them as much" (they waited for stage 4 and a loud day)
  // waking up at home: how the night was
  WAKE: { calm: ['You slept right through. You can\'t remember the last time that happened.', 'Birds. Just birds.', 'You wake up before the alarm, and nothing is wrong.'],
    loud: ['You slept with your shoes on, just in case.', 'Three hours, maybe four. You counted the car alarms.', 'You dreamed it was quiet. Then you woke up.'],
    healed: ['You slept. You just slept.', 'The window was open all night. You didn\'t even think about it.'] },
  // a bad day (from stage 2 on, once a day, phone -> Campaign): you call somebody, and for a while it is less loud
  CALLS: {
    max: ['Hey. ... Bad one? Okay. I\'m putting the kettle on. You don\'t have to talk. Just leave the phone on.', 'You called! Good. I\'m going to play you something. It\'s terrible. Ready?'],
    rosa: ['Dear. Sit down somewhere. Tell me five things you can see. ... Good. A dog, very good. What colour is the dog?', 'I am rolling dough. You breathe when I roll. In... and out. There. We made a pizza.'],
    priya: ['Bad day. Understood. The shop is covered until tomorrow. Your only task now is a glass of water. Report back.', 'You texted. That was the plan, and you did the plan. I am proud of you. Water first.'],
    sam: ['I\'m coming. Stay on the phone. I\'m passing the bakery. I\'m passing the bench. I can see you. Look left.', 'A loud day? Okay. Then we\'re quiet today. Come home the long way, along the trees.'],
  },
  PAY: [1, 0.4, 0.65, 0.9],        // what missions and lucky money pay in stage 1, 2, 3 (then all of it): little at first, so that it means something
  CALL: { mins: 4, to: 0.3 },      // real minutes it helps, and what is left of the noise meanwhile
  FIG: [0.3, 1.5],                 // how many figments: x this when calm ... x this at full stress
  // things only you notice, said to yourself while it is loud
  THOUGHTS: ['Everybody here is so calm. How do they do it?', 'Was that a real sound?', 'Keep walking. Look normal.', 'That lady nearly walked into it. She must be very brave.', 'Just one night without them. One.'],
  WRECKED: ['There\'s a hole in that building. People are walking past it with their shopping.', 'The whole wall came down. A man checked his watch and walked on.', 'It\'ll be fixed by morning. It always is. Isn\'t that strange?'],
  HEALED: ['Morning, {name}!', 'You look well. Really well.', 'The street looks lovely today, doesn\'t it?', 'Thursday already? See you there.', 'Coffee? I\'m buying. You always buy.', 'I heard you laughing from across the road. Best sound on this street.',
    'You did a hard thing, {name}. I hope you know that.', 'My sister sees things too. I told her about you. She\'s going on Thursday.'],
};

// Praise says what you did right (2026-12-26, the user: "praise should match player success, and they should mention what the
// player did right"). H.did(key, {n, ...}) records a deed; the next passer-by names it. No deed, no praise. They never saw what you
// were fighting, only what you did. min = from how many on; count = a counter that means the same deed; w = which one wins.
D.PRAISE = {
  mega: { w: 9, count: 'megas', say: ['You stood in the middle of the road, all alone, and you stayed on your feet. The bus waited for you. Nobody honked.', 'You\'ve stopped shaking. I was watching from my window. I\'m glad.'] },
  outpost: { w: 8, say: ['You walked into {place} all alone, and now it\'s open again. Thank you!', '{place} is open again! That was you. I saw you go in.'] },
  mission: { w: 7, say: ['{giver} told me about "{title}". You finished it. A lot of people don\'t finish things.', '"{title}", was that you? {giver} won\'t stop talking about it.', 'You said you\'d do it for {giver}, and then you did it. That\'s rarer than you think.'] },
  biz: { w: 7, say: ['I bought something at your place. Right change, big smile. I\'ll be back.'] },
  help: { w: 7, count: 'helped', say: ['You stopped for somebody when everyone else walked by. I saw that.', 'That was kind, what you did back there. You didn\'t have to.'] },
  comeback: { w: 6, say: ['You were on your knees. I saw you. And you got up.', 'You looked finished, and then you just weren\'t. How?'] },
  fire: { w: 6, count: 'fires_out', say: ['Everybody ran away from the smoke. You ran towards it.', 'That fire was out before I found my phone. Well done!'] },
  reflect: { w: 5, say: ['You dived straight THROUGH... what, exactly? Who does that?', 'You didn\'t duck away from it. You went at it. Wow.'] },
  perfect: { w: 5, say: ['You stepped aside at the very last moment. From what, I couldn\'t say. But what timing!', 'You waited, and waited, and THEN you moved. Nerves of steel.'] },
  open: { w: 4, count: 'opened', say: ['You let it come to you first. Then one good swing. That\'s patience.', 'Most people swing first. You watched, you stepped aside, and then you swung.'] },
  far: { w: 4, say: ['From all the way over there? {d} metres! I paced it out!', 'You took your time, you aimed, and you hit it from across the street. Good eye.'] },
  web: { w: 4, min: 3, count: 'webswings', say: ['{n} swings and your feet never touched the ground!', 'You let go at exactly the right moment. I\'d still be holding on.'] },
  untouched: { w: 4, min: 3, say: ['{n} swings, {n} hits, and not a scratch on you.', 'Not one step wasted. I was counting: {n} for {n}.'] },
  dodge: { w: 3, min: 3, count: 'dodges', say: ['{n} sidesteps in a row! Do you dance?', 'You\'re so light on your feet. Nothing gets near you.'] },
  kill: { w: 2, min: 3, say: ['You just kept going. {n} times. I got tired watching.', '{n} in a row! I have no idea at what. Lovely form, though.'] },
  stunt: { w: 4, count: 'stunts', say: ['You LANDED that! On the wheels!', 'You straightened it out in mid-air. I saw your hands.'] },
  job: { w: 5, count: 'jobs', say: ['I saw you work that whole shift. You didn\'t cut one corner.', 'Honest work, done properly. Good for you.'] },
  dex: { w: 3, count: 'dex', say: ['You stood so still for that photo. And you got it!'] },
  secret: { w: 3, count: 'secrets', say: ['I\'ve lived here for thirty years and never looked in that gap. You did.'] },
  smash: { w: 1, min: 6, count: 'smash', say: ['{n} bins in a row. The council will write you a letter. I\'ll frame it.'] },
};

D.CHAPTERS.push({ id: 14, n: 'The Volume, Down', e: '🌅', blurb: 'Nobody else looks up. Ask them why.' });
M('z-photos', 14, 'Contact Sheet', 'noor', 'park', { m: ['s-kaiju'] }, [
  'I want to show you something. I\'ve been taking pictures of you. All year. Is that weird? It\'s a bit weird. Sit down.',
  'Here. You, outside the bakery. You, on the bridge. You, at four in the morning, with a frying pan.',
  'Look closely, right where you\'re swinging. There\'s nothing there. Not in one of them.',
], [{ do: 'talk', who: 'max', at: 'home', text: 'Show Max the pictures', say: ['Max: ... Huh.', 'Max: I asked you once if it was a big one. I should have asked if you were scared. I\'m sorry, cuz.', 'Max: I can\'t see them. But I can see you. You look like someone who hasn\'t put anything down in years.'] }],
['I don\'t think you made it up. I think you\'ve been carrying it. And look, in every single picture. You\'re always standing in front of somebody.'], { xp: 300, happy: 5, rel: { noor: 10, max: 10 } });
M('z-thursday', 14, 'Thursdays', 'max', 'home', { m: ['z-photos'] }, [
  'So. There\'s a room above the library. Thursdays. I went, after Dad. You sit, you talk, or you don\'t talk. The tea is terrible.',
  'I\'ll walk you there. I\'ll be outside the whole time. I brought a book. I\'m not going to read it.',
], [{ do: 'escort', who: 'max', to: 'library', text: 'Walk to the library with Max' },
  { do: 'talk', who: 'okafor', at: 'library', text: 'Go upstairs', say: ['Okafor: You came. Most people walk past the door first. I walked past it four times.', 'Okafor: You have been telling yourself that you must win. Every night, forever. Nobody can do that.', 'Okafor: They may still come. We can make them quieter. There is help for this, good help, and you do not have to earn it first.'] },
  { do: 'sleep', text: 'Go home and sleep. Really sleep 😴' }],
['Nine hours! Sam rang to say you were snoring. We both cheered. Very quietly. Good morning, cuz.'], { xp: 400, happy: 15, rel: { max: 10, okafor: 10 } });
M('z-pan', 14, 'Put the Pan Down', 'rosa', 'bakery', { m: ['z-thursday'] }, [
  'You\'re going out tonight? Take a scarf, dear. And leave that frying pan with me, eh? I\'ll make eggs.',
  'You know where it will be. I don\'t. But when my Aldo was in a mood, I never argued. I sat down next to him, and I waited.',
], [{ do: 'count', key: 'sat_with', n: 1, text: 'Find it. Don\'t fight. Sit down next to it (E)' }],
['There you are. The eggs are getting cold. ... Look outside, dear. Just look at this morning.'], { xp: 600, happy: 30, rel: { rosa: 15 } });

// ======================================================== balance overrides (Admin > Balance)
// A flat map {"TUNE.combat.parry": 0.25, "MONSTERS.slime.hp": 3, "ITEMS.w_pan.weapon.dmg": 2.2}: numbers only, paths into D.
// applyBalance(map) first puts back every value an earlier call changed, then applies the new map, so the same call works for
// "publish", "try in my game" and "reset". Objects are changed in place (modules that keep D.TUNE.x keep seeing it).
D.BAL_DEFAULTS = {};
D.balancePath = function (path) {
  if (typeof path !== 'string' || !/^[A-Za-z_][\w]*(\.[\w]+){1,5}$/.test(path) || /__proto__|prototype|constructor/.test(path)) return null;
  const parts = path.split('.'); let o = D;
  for (let i = 0; i < parts.length - 1; i++) { o = o[parts[i]]; if (!o || typeof o !== 'object') return null; }
  const k = parts[parts.length - 1];
  return Array.isArray(o) ? (/^\d+$/.test(k) && typeof o[+k] === 'number' ? { o, k: +k } : null) : (typeof o[k] === 'number' ? { o, k } : null);
};
D.balanceDefault = function (path) { if (path in D.BAL_DEFAULTS) return D.BAL_DEFAULTS[path]; const r = D.balancePath(path); return r ? r.o[r.k] : undefined; };
D.applyBalance = function (map) {
  for (const path in D.BAL_DEFAULTS) { const r = D.balancePath(path); if (r) r.o[r.k] = D.BAL_DEFAULTS[path]; }
  D.BAL_DEFAULTS = {};
  let n = 0;
  for (const path in (map || {})) {
    const v = +map[path], r = D.balancePath(path);
    if (!r || !isFinite(v)) continue;
    D.BAL_DEFAULTS[path] = r.o[r.k]; r.o[r.k] = v; n++;
  }
  D.BAL_ON = n;
  return n;
};

window.CFT_DATA = D;
})();
