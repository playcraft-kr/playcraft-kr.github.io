// Zany Studio player: runs a world made in Zany Studio with the player's avatar (third person).
// Used by the Studio's Test button and copied into every game the Studio sends in.
//   ZanyPlay.TYPES / GROUPS / GAME_TYPES / WEAPONS   what can be placed and chosen
//   ZanyPlay.clean(world)                          only allowed values survive
//   ZanyPlay.start(THREE, host, world, { look, onWin, onExit }) -> { stop(), state(), ... }
(function () {
  // box: [width, height, depth] of what you bump into, as parts of the thing's size (default: all of it)
  const TYPES = {
    block: { name: 'Block', icon: '🧱', solid: true },
    glass: { name: 'Glass', icon: '🔷', solid: true },
    ice: { name: 'Ice', icon: '🧊', solid: true },
    jump: { name: 'Jump pad', icon: '🦘', solid: true },
    boost: { name: 'Speed pad', icon: '⚡', solid: true },
    lava: { name: 'Lava', icon: '🔥', solid: true },
    water: { name: 'Water', icon: '🌊', solid: false },
    vanish: { name: 'Vanishing', icon: '💨', solid: true },
    move: { name: 'Moving', icon: '↔️', solid: true },
    check: { name: 'Checkpoint', icon: '🚩', solid: true },
    goal: { name: 'Finish', icon: '🏁', solid: true },
    spawn: { name: 'Start', icon: '⭐', solid: true },
    wedge: { name: 'Ramp / roof', icon: '📐', solid: false, ramp: true, group: 'house' },
    stairs: { name: 'Stairs', icon: '🪜', solid: false, ramp: true, group: 'house' },
    wall: { name: 'Wall', icon: '🏠', solid: true, group: 'house' },
    window: { name: 'Window', icon: '🪟', solid: true, group: 'house' },
    door: { name: 'Door', icon: '🚪', solid: false, group: 'house' },
    pillar: { name: 'Pillar', icon: '🏛️', solid: true, box: [0.5, 1, 0.5], group: 'house' },
    table: { name: 'Table', icon: '🍽️', solid: true, box: [0.9, 0.6, 0.9], group: 'house' },
    chair: { name: 'Chair', icon: '🪑', solid: true, box: [0.7, 0.5, 0.7], group: 'house' },
    bed: { name: 'Bed', icon: '🛏️', solid: true, box: [1, 0.45, 1], group: 'house' },
    crate: { name: 'Crate', icon: '📦', solid: true, group: 'house' },
    barrel: { name: 'Barrel', icon: '🛢️', solid: true, box: [0.75, 1, 0.75], group: 'house' },
    bridge: { name: 'Bridge', icon: '🌉', solid: true, box: [1, 0.2, 1], group: 'house' },
    lamp: { name: 'Lamp', icon: '💡', solid: true, box: [0.25, 1, 0.25], group: 'house' },
    torch: { name: 'Torch', icon: '🔦', solid: false, group: 'house' },
    tree: { name: 'Tree', icon: '🌳', solid: true, box: [0.35, 1, 0.35], group: 'garden' },
    pine: { name: 'Pine', icon: '🌲', solid: true, box: [0.3, 1, 0.3], group: 'garden' },
    palm: { name: 'Palm', icon: '🌴', solid: true, box: [0.3, 1, 0.3], group: 'garden' },
    flower: { name: 'Flowers', icon: '🌷', solid: false, group: 'garden' },
    bush: { name: 'Bush', icon: '🌿', solid: false, group: 'garden' },
    mushroom: { name: 'Bouncy mushroom', icon: '🍄', solid: true, box: [0.8, 0.6, 0.8], group: 'garden' },
    fence: { name: 'Fence', icon: '🪵', solid: true, box: [1, 0.9, 0.25], group: 'garden' },
    rock: { name: 'Rock', icon: '🪨', solid: true, box: [0.9, 0.7, 0.9], group: 'garden' },
    crystal: { name: 'Crystal', icon: '💎', solid: true, box: [0.6, 0.9, 0.6], group: 'garden' },
    cloud: { name: 'Cloud', icon: '☁️', solid: true, box: [1, 0.5, 1], group: 'garden' },
    coin: { name: 'Coin', icon: '🪙', solid: false, group: 'items' },
    heart: { name: 'Heart', icon: '❤️', solid: false, group: 'items' },
    chest: { name: 'Treasure', icon: '🧰', solid: false, group: 'items' },
    zombie: { name: 'Zombie', icon: '🧟', solid: false, char: true, group: 'chars' },
    fighter: { name: 'Fighter', icon: '🤺', solid: false, char: true, group: 'chars' },
    spawner: { name: 'Enemy portal', icon: '🌀', solid: false, group: 'chars' },
    bot: { name: 'Talking bot', icon: '🤖', solid: false, char: true, group: 'chars' },
    // ---- asset library (v3): designed models. def: the size they are placed at; c: their starting color; tags: search words ----
    grass: { name: 'Grass', icon: '🟩', solid: true, c: 0, tags: 'ground lawn field' },
    dirt: { name: 'Dirt', icon: '🟫', solid: true, c: 12, tags: 'ground soil mud' },
    sand: { name: 'Sand', icon: '🏖️', solid: true, c: 11, tags: 'ground beach desert' },
    snow: { name: 'Snow', icon: '❄️', solid: true, c: 13, tags: 'ground winter ice' },
    stone: { name: 'Stone', icon: '🪨', solid: true, c: 14, tags: 'ground cobble rock floor' },
    brick: { name: 'Brick', icon: '🧱', solid: true, c: 8, tags: 'wall bricks' },
    planks: { name: 'Wood planks', icon: '🪵', solid: true, c: 12, tags: 'wood floor boards' },
    cottage: { name: 'Cottage', icon: '🏡', solid: true, group: 'build', def: [4, 4, 4], c: 11, tags: 'house home building' },
    shop: { name: 'Shop', icon: '🏪', solid: true, group: 'build', def: [4, 4, 3], c: 3, tags: 'store market building' },
    apartment: { name: 'Apartments', icon: '🏢', solid: true, group: 'build', def: [4, 8, 4], c: 8, tags: 'flats city building tall' },
    tower: { name: 'Glass tower', icon: '🏙️', solid: true, group: 'build', def: [3, 8, 3], c: 2, tags: 'skyscraper city office tall' },
    school: { name: 'School', icon: '🏫', solid: true, group: 'build', def: [6, 4, 4], c: 7, tags: 'building clock' },
    keep: { name: 'Castle tower', icon: '🏰', solid: true, group: 'build', def: [3, 6, 3], c: 14, box: [0.9, 1, 0.9], tags: 'castle turret medieval' },
    rampart: { name: 'Castle wall', icon: '🧱', solid: true, group: 'build', def: [4, 3, 1], c: 14, tags: 'castle wall medieval fort' },
    barn: { name: 'Barn', icon: '🛖', solid: true, group: 'build', def: [4, 4, 5], c: 7, tags: 'farm building' },
    tent: { name: 'Tent', icon: '⛺', solid: true, group: 'build', def: [3, 2, 3], c: 8, box: [0.8, 0.6, 1], tags: 'camp camping' },
    lighthouse: { name: 'Lighthouse', icon: '🗼', solid: true, group: 'build', def: [2, 7, 2], c: 7, box: [0.8, 1, 0.8], tags: 'sea beach tower' },
    windmill: { name: 'Windmill', icon: '🌬️', solid: true, group: 'build', def: [3, 6, 3], c: 11, box: [0.75, 0.75, 0.75], tags: 'farm mill' },
    well: { name: 'Well', icon: '🪣', solid: true, group: 'build', def: [2, 2, 2], c: 14, box: [0.85, 0.4, 0.85], tags: 'water village' },
    birch: { name: 'Birch', icon: '🌳', solid: true, group: 'garden', def: [1, 3, 1], c: 0, box: [0.25, 1, 0.25], tags: 'tree forest' },
    autumn: { name: 'Autumn tree', icon: '🍂', solid: true, group: 'garden', def: [2, 3, 2], c: 8, box: [0.2, 1, 0.2], tags: 'tree fall orange forest' },
    snowpine: { name: 'Snowy pine', icon: '🎄', solid: true, group: 'garden', def: [2, 4, 2], c: 1, box: [0.2, 1, 0.2], tags: 'tree winter christmas forest' },
    cactus: { name: 'Cactus', icon: '🌵', solid: true, group: 'garden', def: [1, 2, 1], c: 1, box: [0.5, 1, 0.5], tags: 'desert plant' },
    tallgrass: { name: 'Tall grass', icon: '🌾', solid: false, group: 'garden', c: 0, tags: 'plant field weeds' },
    sunflower: { name: 'Sunflower', icon: '🌻', solid: false, group: 'garden', def: [1, 2, 1], c: 10, tags: 'flower plant garden' },
    pumpkin: { name: 'Pumpkin', icon: '🎃', solid: true, group: 'garden', c: 8, box: [0.8, 0.6, 0.8], tags: 'farm halloween vegetable' },
    hedge: { name: 'Hedge', icon: '🟢', solid: true, group: 'garden', def: [2, 1, 1], c: 1, box: [1, 1, 0.8], tags: 'bush wall garden' },
    log: { name: 'Log', icon: '🪵', solid: true, group: 'garden', def: [2, 1, 1], c: 12, box: [1, 0.7, 0.8], tags: 'wood tree forest' },
    stump: { name: 'Tree stump', icon: '🪵', solid: true, group: 'garden', c: 12, box: [0.8, 0.5, 0.8], tags: 'wood tree forest' },
    lilypad: { name: 'Lily pad', icon: '🪷', solid: false, group: 'garden', c: 1, tags: 'pond water flower' },
    hill: { name: 'Hill', icon: '⛰️', solid: true, group: 'garden', def: [6, 2, 6], c: 0, box: [0.7, 0.75, 0.7], tags: 'ground grass land' },
    mountain: { name: 'Mountain', icon: '🏔️', solid: true, group: 'garden', def: [6, 5, 6], c: 14, box: [0.5, 0.6, 0.5], tags: 'snow peak rock land' },
    bench: { name: 'Bench', icon: '🪑', solid: true, group: 'props', def: [2, 1, 1], c: 12, box: [1, 0.5, 0.6], tags: 'park seat' },
    streetlight: { name: 'Street light', icon: '🚦', solid: true, group: 'props', def: [1, 4, 1], c: 15, box: [0.2, 1, 0.2], tags: 'lamp road city' },
    signpost: { name: 'Signpost', icon: '🪧', solid: true, group: 'props', def: [1, 2, 1], c: 10, box: [0.15, 1, 0.15], tags: 'sign arrow way' },
    mailbox: { name: 'Mailbox', icon: '📫', solid: true, group: 'props', c: 3, box: [0.35, 1, 0.5], tags: 'post letter' },
    trashcan: { name: 'Trash can', icon: '🗑️', solid: true, group: 'props', c: 14, box: [0.6, 0.9, 0.6], tags: 'bin garbage' },
    cone: { name: 'Traffic cone', icon: '🔶', solid: true, group: 'props', c: 8, box: [0.5, 0.75, 0.5], tags: 'road' },
    hydrant: { name: 'Fire hydrant', icon: '🧯', solid: true, group: 'props', c: 7, box: [0.4, 0.8, 0.4], tags: 'street city' },
    fountain: { name: 'Fountain', icon: '⛲', solid: true, group: 'props', def: [3, 2, 3], c: 2, box: [0.95, 0.25, 0.95], tags: 'water park' },
    campfire: { name: 'Campfire', icon: '🔥', solid: false, group: 'props', c: 8, tags: 'fire camp' },
    flag: { name: 'Flag', icon: '🚩', solid: true, group: 'props', def: [1, 3, 1], c: 7, box: [0.15, 1, 0.15], tags: 'pole banner' },
    umbrella: { name: 'Beach umbrella', icon: '⛱️', solid: true, group: 'props', def: [2, 2, 2], c: 6, box: [0.1, 1, 0.1], tags: 'beach parasol' },
    picnic: { name: 'Picnic table', icon: '🧺', solid: true, group: 'props', def: [2, 1, 2], c: 12, box: [1, 0.5, 1], tags: 'park table' },
    swings: { name: 'Swing set', icon: '🛝', solid: false, group: 'props', def: [3, 3, 2], c: 3, tags: 'playground park' },
    bookshelf: { name: 'Bookshelf', icon: '📚', solid: true, group: 'house', def: [2, 2, 1], c: 12, box: [1, 1, 0.8], tags: 'books furniture' },
    sofa: { name: 'Sofa', icon: '🛋️', solid: true, group: 'house', def: [2, 1, 1], c: 4, box: [1, 0.55, 1], tags: 'couch furniture' },
    plant: { name: 'Potted plant', icon: '🪴', solid: true, group: 'house', c: 1, box: [0.5, 0.9, 0.5], tags: 'pot furniture' },
    rug: { name: 'Rug', icon: '🟥', solid: false, group: 'house', def: [2, 1, 3], c: 6, tags: 'carpet floor furniture' },
    car: { name: 'Car', icon: '🚗', solid: true, group: 'vehicles', def: [2, 2, 4], c: 7, box: [0.95, 0.6, 0.95], tags: 'vehicle road drive' },
    truck: { name: 'Truck', icon: '🚚', solid: true, group: 'vehicles', def: [2, 3, 5], c: 3, box: [1, 0.85, 1], tags: 'vehicle lorry road' },
    bus: { name: 'Bus', icon: '🚌', solid: true, group: 'vehicles', def: [3, 3, 7], c: 10, box: [0.85, 0.95, 1], tags: 'vehicle school road' },
    motorbike: { name: 'Motorbike', icon: '🏍️', solid: true, group: 'vehicles', def: [1, 1, 2], c: 7, box: [0.5, 0.9, 0.95], tags: 'vehicle bike road' },
    tractor: { name: 'Tractor', icon: '🚜', solid: true, group: 'vehicles', def: [2, 2, 3], c: 1, box: [1, 0.8, 1], tags: 'vehicle farm' },
    boat: { name: 'Boat', icon: '🚤', solid: true, group: 'vehicles', def: [2, 1, 4], c: 13, box: [0.85, 0.7, 0.95], tags: 'vehicle water sea' },
    plane: { name: 'Airplane', icon: '✈️', solid: true, group: 'vehicles', def: [6, 2, 6], c: 3, box: [0.95, 0.45, 0.95], tags: 'vehicle aircraft fly sky' },
    rocket: { name: 'Rocket', icon: '🚀', solid: true, group: 'vehicles', def: [2, 6, 2], c: 7, box: [0.6, 1, 0.6], tags: 'space vehicle' },
    gate: { name: 'Castle gate', icon: '🏰', solid: false, group: 'fantasy', def: [3, 4, 1], c: 14, tags: 'castle door entrance knight' },
    throne: { name: 'Throne', icon: '👑', solid: true, group: 'fantasy', def: [1, 2, 1], c: 4, box: [0.8, 0.3, 0.7], tags: 'king queen castle seat chair' },
    banner: { name: 'Banner', icon: '🎌', solid: true, group: 'fantasy', def: [1, 3, 1], c: 7, box: [0.15, 1, 0.15], tags: 'castle flag knight' },
    cannon: { name: 'Cannon', icon: '💣', solid: true, group: 'fantasy', def: [1, 1, 2], c: 15, box: [0.6, 0.7, 0.9], tags: 'pirate castle ship' },
    armor: { name: 'Knight statue', icon: '🛡️', solid: true, group: 'fantasy', def: [1, 2, 1], c: 7, box: [0.6, 1, 0.6], tags: 'castle armour sword shield' },
    cauldron: { name: 'Magic pot', icon: '🧪', solid: true, group: 'fantasy', c: 0, box: [0.8, 0.7, 0.8], tags: 'witch wizard potion cauldron' },
    portal: { name: 'Portal', icon: '🌀', solid: false, group: 'fantasy', def: [2, 3, 1], c: 5, tags: 'magic teleport gate space' },
    ufo: { name: 'Flying saucer', icon: '🛸', solid: true, group: 'fantasy', def: [3, 1, 3], c: 2, box: [0.95, 0.7, 0.95], tags: 'ufo alien space ship' },
    planet: { name: 'Planet', icon: '🪐', solid: true, group: 'fantasy', def: [2, 2, 2], c: 8, box: [0.65, 0.83, 0.65], tags: 'space ring moon star' },
    satdish: { name: 'Satellite dish', icon: '📡', solid: true, group: 'fantasy', def: [2, 2, 2], c: 7, box: [0.4, 0.5, 0.4], tags: 'space antenna radio' },
    rover: { name: 'Moon rover', icon: '🤖', solid: true, group: 'fantasy', def: [2, 1, 3], c: 10, box: [0.75, 0.7, 0.8], tags: 'space moon robot vehicle' },
    moonbase: { name: 'Space dome', icon: '🛖', solid: true, group: 'fantasy', def: [3, 2, 3], c: 3, box: [0.85, 0.7, 0.85], tags: 'space base moon house' },
    tv: { name: 'TV', icon: '📺', solid: true, group: 'house', def: [2, 2, 1], c: 15, box: [1, 0.55, 0.5], tags: 'television screen furniture' },
    fridge: { name: 'Fridge', icon: '🧊', solid: true, group: 'house', def: [1, 2, 1], c: 13, box: [0.9, 1, 0.9], tags: 'kitchen cold furniture' },
    piano: { name: 'Piano', icon: '🎹', solid: true, group: 'house', def: [2, 2, 1], c: 15, box: [1, 0.65, 0.8], tags: 'music keys furniture' },
    bathtub: { name: 'Bathtub', icon: '🛁', solid: true, group: 'house', def: [2, 1, 1], c: 13, box: [1, 0.55, 0.9], tags: 'bath bathroom furniture' },
    clock: { name: 'Tall clock', icon: '🕰️', solid: true, group: 'house', def: [1, 2, 1], c: 12, box: [0.6, 1, 0.5], tags: 'time furniture' },
    soccer: { name: 'Soccer goal', icon: '🥅', solid: false, group: 'props', def: [3, 2, 1], c: 13, tags: 'sport football net' },
    hoop: { name: 'Basketball hoop', icon: '🏀', solid: true, group: 'props', def: [1, 3, 1], c: 8, box: [0.2, 1, 0.2], tags: 'sport ball net' },
    ball: { name: 'Big ball', icon: '⚽', solid: true, group: 'props', c: 13, box: [0.8, 0.8, 0.8], tags: 'sport football toy' },
    trampoline: { name: 'Trampoline', icon: '🤸', solid: true, group: 'props', def: [2, 1, 2], c: 3, box: [1, 0.5, 1], tags: 'jump bounce playground' },
    firetruck: { name: 'Fire truck', icon: '🚒', solid: true, group: 'vehicles', def: [2, 2, 5], c: 7, box: [1, 0.85, 1], tags: 'vehicle fire rescue' },
    scooter: { name: 'Scooter', icon: '🛴', solid: true, group: 'vehicles', c: 2, box: [0.4, 0.9, 0.9], tags: 'vehicle kick ride' },
    console: { name: 'Control desk', icon: '🖥️', solid: true, group: 'fantasy', def: [2, 1, 1], c: 2, box: [1, 0.9, 0.9], tags: 'space ship computer screen' },
    holotable: { name: 'Hologram table', icon: '🔷', solid: true, group: 'fantasy', def: [2, 1, 2], c: 2, box: [0.9, 0.6, 0.9], tags: 'space map future' },
    core: { name: 'Energy core', icon: '🔋', solid: true, group: 'fantasy', def: [1, 2, 1], c: 0, box: [0.7, 1, 0.7], tags: 'space power glow' },
    coral: { name: 'Coral', icon: '🪸', solid: true, group: 'sea', c: 6, box: [0.6, 0.8, 0.6], tags: 'sea reef ocean' },
    seaweed: { name: 'Seaweed', icon: '🌿', solid: false, group: 'sea', def: [1, 2, 1], c: 1, tags: 'sea plant ocean kelp' },
    shell: { name: 'Shell', icon: '🐚', solid: false, group: 'sea', c: 11, tags: 'sea beach ocean' },
    starfish: { name: 'Starfish', icon: '⭐', solid: false, group: 'sea', c: 8, tags: 'sea beach ocean' },
    fishes: { name: 'Fish school', icon: '🐠', solid: false, group: 'sea', def: [2, 1, 2], c: 9, tags: 'sea fish ocean swim' },
    jelly: { name: 'Jellyfish', icon: '🪼', solid: false, group: 'sea', c: 5, tags: 'sea glow ocean' },
    anchor: { name: 'Anchor', icon: '⚓', solid: true, group: 'sea', def: [1, 2, 1], c: 14, box: [0.6, 1, 0.3], tags: 'sea ship pirate' },
    sub: { name: 'Submarine', icon: '🟡', solid: true, group: 'sea', def: [2, 2, 4], c: 10, box: [0.8, 0.7, 0.95], tags: 'sea vehicle ocean' },
    dog: { name: 'Dog', icon: '🐕', solid: false, group: 'animals', c: 12, tags: 'pet puppy animal' },
    cat: { name: 'Cat', icon: '🐈', solid: false, group: 'animals', c: 9, tags: 'pet kitten animal' },
    cow: { name: 'Cow', icon: '🐄', solid: true, group: 'animals', def: [1, 1, 2], c: 13, box: [0.8, 0.9, 0.8], tags: 'farm animal' },
    pig: { name: 'Pig', icon: '🐖', solid: false, group: 'animals', c: 6, tags: 'farm animal' },
    sheep: { name: 'Sheep', icon: '🐑', solid: false, group: 'animals', c: 13, tags: 'farm animal wool' },
    horse: { name: 'Horse', icon: '🐎', solid: true, group: 'animals', def: [1, 2, 2], c: 12, box: [0.6, 0.75, 0.8], tags: 'farm animal pony' },
    chicken: { name: 'Chicken', icon: '🐔', solid: false, group: 'animals', c: 13, tags: 'farm bird animal' },
    duck: { name: 'Duck', icon: '🦆', solid: false, group: 'animals', c: 10, tags: 'pond bird animal' },
    bunny: { name: 'Bunny', icon: '🐇', solid: false, group: 'animals', c: 13, tags: 'rabbit pet animal' },
    penguin: { name: 'Penguin', icon: '🐧', solid: false, group: 'animals', c: 15, tags: 'snow bird animal' },
    // effects: moving dots (fire, smoke, sparkles...) that you walk through; their color comes from the color you pick
    fire: { name: 'Flames', icon: '🔥', solid: false, group: 'fx', fx: 'fire', c: 9, tags: 'effect burn hot torch' },
    smoke: { name: 'Smoke', icon: '💨', solid: false, group: 'fx', fx: 'smoke', c: 14, tags: 'effect chimney fog steam' },
    sparkles: { name: 'Sparkles', icon: '✨', solid: false, group: 'fx', fx: 'sparkle', c: 10, tags: 'effect magic shine glitter' },
    fireflies: { name: 'Fireflies', icon: '🪲', solid: false, group: 'fx', fx: 'fireflies', c: 10, tags: 'effect bugs night glow' },
    magic: { name: 'Magic swirl', icon: '🌀', solid: false, group: 'fx', fx: 'magic', c: 5, tags: 'effect spell portal' },
    confetti: { name: 'Confetti', icon: '🎉', solid: false, group: 'fx', fx: 'confetti', c: 6, tags: 'effect party celebrate' },
    snowfall: { name: 'Snow cloud', icon: '🌨️', solid: false, group: 'fx', fx: 'snowfall', c: 13, tags: 'effect snow winter weather' },
    // one of the 30,000 Block Kit blocks (blockkit.js); which one is in its settings: b[8].kid
    kit: { name: 'Block Kit', icon: '🧩', solid: true, group: 'kit', hide: true },
  };
  const GROUPS = [['blocks', '🧱 Blocks'], ['build', '🏠 Buildings'], ['house', '🛋️ House'], ['garden', '🌳 Nature'], ['props', '🏙️ Town'], ['vehicles', '🚗 Vehicles'], ['fantasy', '🏰 Castle & Space'], ['sea', '🐠 Underwater'], ['animals', '🐶 Animals'], ['items', '🪙 Pick-ups'], ['chars', '🧟 Characters'], ['fx', '✨ Effects']];
  // ---------- sounds and music: all made right here with Web Audio (no sound files to download) ----------
  const SKEY = 'zany.sound';
  const SOUNDS = { pop: '🫧 Pop', coin: '🪙 Coin', jump: '🦘 Boing', bell: '🔔 Bell', power: '⭐ Power-up', win: '🏆 Win', lose: '💀 Lose', hurt: '💢 Ouch', boom: '💥 Boom', laser: '🔫 Laser', door: '🚪 Door', teleport: '🌀 Teleport', magic: '✨ Magic', click: '🔘 Click', splash: '💦 Splash', horn: '📯 Horn' };
  const MUSIC = { none: '🔇 None', happy: '😊 Happy', adventure: '🗺️ Adventure', spooky: '👻 Spooky', race: '🏎️ Racing', chill: '🌙 Chill', space: '🚀 Space', battle: '⚔️ Battle' };
  const Sound = (() => {
    let ac = null, out = null, mus = null, noiseBuf = null, muted = false;
    try { muted = localStorage.getItem(SKEY) === 'off'; } catch {}
    const ctx = () => {
      if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
      try { ac = new A(); } catch { return null; }
      out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return ac;
    };
    // one note: wave type, start/end pitch, length, loudness, when (seconds from now)
    const tone = (type, f0, f1, len, vol = 0.3, at = 0, dest) => {
      const a = ac, t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(dest || out); o.start(t); o.stop(t + len + 0.02);
    };
    const noise = (len, vol = 0.3, at = 0, lo = 200, hi = 4000) => {
      const a = ac, t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.setValueAtTime(hi, t); f.frequency.exponentialRampToValueAtTime(lo, t + len); f.Q.value = 0.7;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + len + 0.02);
    };
    const SFX = {
      pop: () => tone('sine', 500, 900, 0.09, 0.3),
      coin: () => { tone('square', 988, 988, 0.07, 0.12); tone('square', 1319, 1319, 0.22, 0.12, 0.07); },
      jump: () => tone('sine', 260, 620, 0.18, 0.22),
      bell: () => { for (const [f, v] of [[880, 0.2], [1760, 0.07], [2640, 0.04]]) tone('sine', f, f, 0.9, v); },
      power: () => [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.12, 0.1, i * 0.07)),
      win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('triangle', f, f, i === 5 ? 0.6 : 0.16, 0.22, i * 0.12)),
      lose: () => [392, 330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.97, 0.3, 0.22, i * 0.22)),
      hurt: () => { tone('sawtooth', 300, 120, 0.22, 0.16); noise(0.12, 0.15, 0, 300, 1500); },
      boom: () => { noise(0.55, 0.5, 0, 60, 900); tone('sine', 140, 40, 0.4, 0.35); },
      laser: () => tone('square', 1400, 220, 0.16, 0.09),
      door: () => { tone('sawtooth', 90, 60, 0.5, 0.1); noise(0.5, 0.12, 0, 150, 500); },
      teleport: () => { tone('sine', 300, 1600, 0.35, 0.2); tone('triangle', 600, 2400, 0.35, 0.08, 0.05); },
      magic: () => [1568, 2093, 1760, 2637, 2349].forEach((f, i) => tone('sine', f, f, 0.25, 0.08, i * 0.05)),
      click: () => tone('square', 1200, 800, 0.04, 0.12),
      splash: () => noise(0.4, 0.3, 0, 400, 3000),
      horn: () => { tone('sawtooth', 392, 392, 0.25, 0.1); tone('sawtooth', 523, 523, 0.45, 0.1, 0.25); },
    };
    // music: a small loop of chords, bass and a tune, played a little ahead of time
    const N = n => 440 * Math.pow(2, (n - 69) / 12);
    const TRACKS = {
      happy: { bpm: 120, wave: 'square', root: 60, prog: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [5, 9, 12]], tune: [12, 14, 16, 19, 16, 14, 12, -1, 17, 16, 14, 12, 14, -1, 12, -1] },
      adventure: { bpm: 104, wave: 'triangle', root: 57, prog: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], tune: [12, -1, 15, 17, 19, -1, 17, 15, 20, 19, 17, -1, 15, 14, 12, -1] },
      spooky: { bpm: 80, wave: 'sine', root: 50, prog: [[0, 3, 6], [1, 4, 8], [0, 3, 7], [-1, 3, 6]], tune: [12, -1, 13, -1, 15, 13, 12, -1, 18, -1, 17, -1, 15, -1, 12, -1] },
      race: { bpm: 152, wave: 'sawtooth', root: 62, prog: [[0, 4, 7], [0, 4, 7], [5, 9, 12], [7, 11, 14]], tune: [12, 16, 19, 16, 12, 16, 19, 24, 17, 21, 24, 21, 19, 23, 26, 23] },
      chill: { bpm: 76, wave: 'sine', root: 57, prog: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]], tune: [16, -1, -1, 19, -1, 17, -1, -1, 16, -1, 14, -1, 12, -1, -1, -1] },
      space: { bpm: 110, wave: 'triangle', root: 55, prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-2, 2, 5]], tune: [12, 15, 19, 24, 19, 15, 12, 15, 10, 14, 17, 22, 17, 14, 10, 14] },
      battle: { bpm: 138, wave: 'sawtooth', root: 52, prog: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 2, 5]], tune: [12, 12, 15, 12, 17, 12, 18, 17, 15, 15, 19, 15, 20, 19, 17, 15] },
    };
    const stopMusic = () => { if (mus) { clearInterval(mus.timer); try { mus.g.gain.setTargetAtTime(0, ac.currentTime, 0.1); setTimeout(() => mus && mus.g && mus.g.disconnect && 0, 400); } catch {} mus = null; } };
    function music(name) {
      stopMusic(); const T = TRACKS[name]; if (!T || !ctx()) return;
      const g = ac.createGain(); g.gain.value = 0.55; g.connect(out);
      const st = 60 / T.bpm / 2; let step = 0, next = ac.currentTime + 0.1;
      mus = { g, timer: setInterval(() => {
        while (next < ac.currentTime + 0.25) {
          const at = next - ac.currentTime, bar = Math.floor(step / 16) % T.prog.length, ch = T.prog[bar], i = step % 16;
          if (i % 8 === 0) for (const n of ch) tone('triangle', N(T.root + n), 0, st * 7.5, 0.035, at, g);
          if (i % 2 === 0) tone(T.bpm > 130 ? 'square' : 'triangle', N(T.root - 12 + ch[0] + (i % 4 === 2 ? 7 : 0)), 0, st * 1.6, 0.07, at, g);
          const m = T.tune[i]; if (m >= 0 && Math.floor(step / 16) % 2 === 0) tone(T.wave, N(T.root + m + (bar === 1 ? ch[0] % 12 : 0)), 0, st * 1.8, T.wave === 'sawtooth' || T.wave === 'square' ? 0.03 : 0.06, at, g);
          if (T.bpm > 115 && i % 4 === 0) noise(0.05, 0.05, at, 2000, 8000);
          step++; next += st;
        }
      }, 80) };
    }
    return {
      played: [],
      play(name) { this.played.push(name); if (this.played.length > 30) this.played.shift(); if (muted || !SFX[name] || !ctx()) return; try { SFX[name](); } catch {} },
      music, stopMusic,
      unlock() { ctx(); },
      get muted() { return muted; },
      setMuted(v) { muted = !!v; try { localStorage.setItem(SKEY, muted ? 'off' : 'on'); } catch {} if (out) out.gain.value = muted ? 0 : 0.5; },
    };
  })();
  // ---------- behaviors: what a thing does in the game (Properties → Behaviors), up to 4 per thing ----------
  // each setting: [key, label, min, max, default] for numbers, [key, label, [choices], default] for choices, [key, label, 'text', default]
  const CH_NAMES = ['None', '🔴 Red', '🔵 Blue', '🟢 Green', '🟡 Yellow', '🟣 Purple', '🟠 Orange'], CH_COLORS = ['#9aa3b5', '#e63946', '#3b82f6', '#2fbf71', '#ffd84d', '#7a4fd0', '#f26b3a'];
  const CHS = [0, 1, 2, 3, 4, 5, 6], CHS1 = [1, 2, 3, 4, 5, 6];
  const BEHAVIORS = {
    spin: { name: 'Spin', icon: '🔄', blurb: 'Turns around and around.', move: 1, p: [['s', 'Speed', 1, 10, 3], ['ax', 'Around', ['y', 'x', 'z'], 'y']] },
    float: { name: 'Float', icon: '🎈', blurb: 'Bobs gently up and down.', move: 1, p: [['h', 'Height', 1, 8, 2], ['s', 'Speed', 1, 10, 3]] },
    slide: { name: 'Move back and forth', icon: '↔️', blurb: 'Goes one way and comes back. You can ride it.', move: 1, p: [['ax', 'Way', ['x', 'z', 'y'], 'x'], ['d', 'Distance', 1, 20, 4], ['s', 'Speed', 1, 10, 3]] },
    orbit: { name: 'Go in circles', icon: '⭕', blurb: 'Moves around a circle. You can ride it.', move: 1, p: [['r', 'Circle size', 1, 12, 3], ['s', 'Speed', 1, 10, 3]] },
    follow: { name: 'Follow me', icon: '🐾', blurb: 'Walks after the player when they come close (like a pet).', move: 1, walk: 1, p: [['r', 'Notices from', 2, 30, 10], ['s', 'Speed', 1, 10, 4]] },
    chase: { name: 'Enemy', icon: '👾', blurb: 'Chases the player and hurts them. Jump on it or hit it to beat it.', move: 1, walk: 1, p: [['r', 'Notices from', 2, 30, 12], ['s', 'Speed', 1, 10, 3], ['n', 'Damage', 1, 5, 1], ['hp', 'Health', 1, 20, 3], ['way', 'Attack', ['walks', 'hops', 'dashes', 'throws'], 'walks']] },
    collect: { name: 'Collectible', icon: '⭐', blurb: 'Touch it to get points; then it’s gone. Can unlock doors of a color.', p: [['pts', 'Points', 1, 100, 1], ['ch', 'Unlocks', CHS, 0]] },
    hurt: { name: 'Hurts', icon: '💢', blurb: 'Hurts the player who touches it.', p: [['n', 'Damage', 1, 5, 1]] },
    heal: { name: 'Heals', icon: '💖', blurb: 'Gives health back, then it’s gone.', p: [['n', 'Health', 1, 10, 2]] },
    bounce: { name: 'Bounce', icon: '🦘', blurb: 'Bounces players up high.', p: [['p', 'Power', 1, 10, 5]] },
    speed: { name: 'Speed boost', icon: '⚡', blurb: 'Makes players fast for a moment.', p: [['p', 'Power', 1, 10, 5]] },
    teleport: { name: 'Teleporter', icon: '🌀', blurb: 'Sends players to the next teleporter of the same color.', p: [['ch', 'Color', CHS1, 1]] },
    button: { name: 'Button', icon: '🔘', blurb: 'Touch it to open doors of the same color.', p: [['ch', 'Color', CHS1, 1]] },
    door: { name: 'Door', icon: '🚪', blurb: 'Opens when a button or key of its color is used.', p: [['ch', 'Color', CHS1, 1], ['how', 'Then it', ['slides up', 'disappears', 'appears'], 'slides up']] },
    drive: { name: 'Drive it', icon: '🚗', blurb: 'Walk up and press E (or tap 🚗) to get in. Steer with WASD or the stick, E again to get out. Boats drive on water.', move: 1, p: [['s', 'Speed', 1, 10, 6]] },
    checkpoint: { name: 'Checkpoint', icon: '🚩', blurb: 'Players come back here after falling.', p: [] },
    win: { name: 'Win zone', icon: '🏆', blurb: 'Touch it to win.', p: [] },
    lose: { name: 'Danger zone', icon: '☠️', blurb: 'Touching it costs a life and sends you back.', p: [] },
    quest: { name: 'Quest giver', icon: '📜', blurb: 'Gives the player a job (find stars or coins, beat enemies). Come back when it’s done for a reward.', p: [['want', 'Wants', ['stars', 'coins', 'enemies'], 'stars'], ['n', 'How many', 1, 50, 3], ['text', 'Asks', 'text', 'Can you find 3 stars for me?'], ['ch', 'Then opens', CHS, 0], ['fin', 'Then', ['nothing', 'win'], 'nothing']] },
    ask: { name: 'Ask a question', icon: '🗨️', blurb: 'Asks the player something with two answers to pick. Each answer gets its own reply and can open doors, give points, win or lose.', p: [['text', 'Asks', 'text', 'Will you help me find my cat?'], ['a1', 'Answer 1', 'text', 'Yes, I will help!'], ['r1', 'Reply to 1', 'text', 'Thank you! I opened the gate for you.'], ['d1', 'Then 1', ['nothing', 'opens', 'points', 'win', 'lose', 'asks again'], 'opens'], ['a2', 'Answer 2', 'text', 'No, sorry.'], ['r2', 'Reply to 2', 'text', 'Oh okay. Come back if you change your mind!'], ['d2', 'Then 2', ['nothing', 'opens', 'points', 'win', 'lose', 'asks again'], 'asks again'], ['ch', 'Opens', CHS1, 1]] },
    say: { name: 'Talk', icon: '💬', blurb: 'Shows words when the player is close.', p: [['text', 'Words', 'text', 'Hello!']] },
    sound: { name: 'Sound', icon: '🔊', blurb: 'Plays a sound when touched.', p: [['snd', 'Sound', Object.keys(SOUNDS), 'pop']] },
  };
  const BH_MAX = 4;
  // characters already walk and talk by themselves, effects are only for looks
  const canBh = t => t === 'bot' || !TYPES[t] || (!TYPES[t].char && !TYPES[t].fx && t !== 'spawn');
  // a talking bot can only do the talking behaviors (it stands still and faces you)
  const TALKBH = new Set(['say', 'quest', 'ask']), bhFor = (k, t) => t !== 'bot' || TALKBH.has(k);
  const canDrive = t => !!TYPES[t] && TYPES[t].group === 'vehicles';
  const canMoveBh = t => !TYPES[t] || (!TYPES[t].ramp && !['water', 'move', 'spawn', 'goal', 'check'].includes(t));
  // only known behaviors with allowed settings survive; characters can't use moving behaviors (they walk by themselves)
  function cleanBh(list, t) {
    if (!Array.isArray(list) || !canBh(t)) return null;
    const out = [], seen = new Set();
    for (const x of list) {
      if (out.length >= BH_MAX || !x || typeof x !== 'object' || !BEHAVIORS[x.k] || seen.has(x.k)) continue;
      const B = BEHAVIORS[x.k]; if (B.move && !canMoveBh(t)) continue; if (!bhFor(x.k, t)) continue; if (x.k === 'drive' && !canDrive(t)) continue;
      seen.add(x.k); const o = { k: x.k };
      for (const [key, , a, b, d] of B.p) {
        if (Array.isArray(a)) o[key] = a.includes(x[key]) ? x[key] : b;
        else if (a === 'text') o[key] = sayText(x[key]) || b;
        else o[key] = Number.isInteger(x[key]) && x[key] >= a && x[key] <= b ? x[key] : d;
      }
      out.push(o);
    }
    return out.length ? out : null;
  }
  const bhDefault = k => { const o = { k }; for (const [key, , a, b, d] of BEHAVIORS[k].p) o[key] = Array.isArray(a) || a === 'text' ? b : d; return o; };
  // what each thing's extra settings can change (Studio inspector): see-through/material/shadow for all;
  // hiding only for things that don't come and go; collision only for plain solid things
  const canHide = t => !!TYPES[t] && !TYPES[t].char && !TYPES[t].fx && !['coin', 'heart', 'chest', 'vanish', 'spawner', 'spawn', 'goal', 'check'].includes(t);
  const canPass = t => !!TYPES[t] && (TYPES[t].solid || !!TYPES[t].ramp) && !['move', 'vanish', 'jump', 'boost', 'lava', 'check', 'goal', 'spawn'].includes(t);
  // tilting (leaning over sideways/forwards) only for things that don't walk, slide, get picked up or act as ramps/water
  const canTilt = t => !!TYPES[t] && !TYPES[t].char && !TYPES[t].ramp && !TYPES[t].fx && !['coin', 'heart', 'chest', 'spawn', 'check', 'goal', 'move', 'water', 'spawner'].includes(t);
  // turn (b[5]) is in quarter turns: 0-3 are the old 90° steps; any angle is allowed, kept to whole degrees
  const cleanTurn = r => { if (typeof r !== 'number' || !isFinite(r)) return 0; const d = ((Math.round(r * 90) % 360) + 360) % 360; return d / 90; };
  const cleanTilt = v => { if (!Number.isInteger(v)) return 0; const d = ((v % 360) + 540) % 360 - 180; return d === -180 ? 180 : d; };
  // extra settings (Studio → Properties → Light & effects / Surface & timing), shared by every thing that can have them
  const KIT_N = 30000;
  const XFX = { fire: '🔥 Fire', smoke: '💨 Smoke', sparkle: '✨ Sparkles', fireflies: '🪲 Fireflies', magic: '🌀 Magic', confetti: '🎉 Confetti', snowfall: '🌨️ Snow' };
  const XAN = { pulse: '💓 Pulse', wobble: '〰️ Wobble', bob: '🎐 Bob', rainbow: '🌈 Rainbow', flicker: '💡 Flicker' };
  const XSF = { none: 'Normal', ice: '🧊 Slippery', sticky: '🍯 Sticky', conv: '➡️ Conveyor', fall: '🍂 Falls' };
  const XBL = [1, 2, 3, 5];
  // surfaces only for solid things you stand on; effects and blinking not for characters
  const canSurf = t => t === 'kit' || canPass(t) || t === 'vanish' || t === 'ice';
  const canXtra = t => !!TYPES[t] && !TYPES[t].char && !TYPES[t].fx && t !== 'spawn';
  function cleanProps(p, t) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    const o = {};
    const tx = cleanTilt(p.tx), tz = cleanTilt(p.tz); if (tx) o.tx = tx; if (tz) o.tz = tz;
    if (Number.isInteger(p.op) && p.op >= 10 && p.op < 100) o.op = p.op;
    if (['shiny', 'metal', 'glow', 'neon', 'glass', 'matte'].includes(p.mat)) o.mat = p.mat;
    if (PATTERNS[p.tex]) o.tex = p.tex;
    if (p.nc === true) o.nc = true;
    if (p.hide === true) o.hide = true;
    if (p.ns === true) o.ns = true;
    // Studio only (the game ignores them): locked, hidden while building, group number
    if (p.lk === true) o.lk = true; if (p.eh === true) o.eh = true; if (Number.isInteger(p.g) && p.g >= 1 && p.g <= 99999) o.g = p.g;
    const bh = cleanBh(p.bh, t); if (bh) o.bh = bh;
    // Block Kit and extra settings: which kit block, own color / second color, glow, light, effect, motion, surface, blinking, label
    if (t === 'kit' && Number.isInteger(p.kid) && p.kid >= 0 && p.kid < KIT_N) o.kid = p.kid;
    if (p.cu === true && t === 'kit') o.cu = true;
    const ci = v => Number.isInteger(v) && v >= 0 && v < COLORS.length;
    if (ci(p.c2) && t === 'kit') o.c2 = p.c2;
    if (Number.isInteger(p.gl) && p.gl >= 1 && p.gl <= 10) o.gl = p.gl;
    if (ci(p.lt)) { o.lt = p.lt; o.lr = Number.isInteger(p.lr) && p.lr >= 2 && p.lr <= 20 ? p.lr : 8; }
    if (XFX[p.pt]) o.pt = p.pt;
    if (XAN[p.an]) o.an = p.an;
    if (XSF[p.sf] && p.sf !== 'none') { o.sf = p.sf; if (p.sf === 'conv') o.cs = Number.isInteger(p.cs) && p.cs >= 1 && p.cs <= 10 ? p.cs : 4; }
    if (XBL.includes(p.bl)) o.bl = p.bl;
    { const lb = sayText(p.lb).slice(0, 30).trim(); if (lb) o.lb = lb; }
    return Object.keys(o).length ? o : null;
  }
  const GAME_TYPES = {
    obby: { name: 'Obstacle course', icon: '🏃', blurb: 'Jump to the finish flag.' },
    adventure: { name: 'Adventure', icon: '🗺️', blurb: 'Explore, find treasure, beat enemies, reach the flag.' },
    action: { name: 'Action', icon: '💥', blurb: 'Survive waves of enemies from portals.' },
    fight: { name: 'Fighting', icon: '🥊', blurb: 'Knock out every fighter in the arena.' },
    race: { name: 'Racing', icon: '🏎️', blurb: 'Pass every checkpoint and reach the finish fast.' },
    hangout: { name: 'Hangout', icon: '🏡', blurb: 'A place to explore and hang out with friends.' },
  };
  const WEAPONS = { none: 'No weapon', sword: '🗡️ Sword', hammer: '🔨 Hammer', blaster: '🔫 Blaster', staff: '🪄 Magic staff' };
  const COMBAT = t => t === 'adventure' || t === 'action' || t === 'fight';
  // game settings: [default, min, max]
  const KNOBS = { hp: [5, 1, 20], dmg: [3, 1, 10], rate: [4, 1, 10], range: [3, 1, 10], speed: [5, 1, 10], jump: [5, 1, 10], ehp: [3, 1, 20], edmg: [1, 1, 10], espeed: [4, 1, 10], waves: [3, 1, 10] };
  const sayText = t => typeof t === 'string' ? t.replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N} '!?.,:;()-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  const SENS_KEY = 'zany.camsens';
  const getSens = () => { try { const v = +localStorage.getItem(SENS_KEY); return v >= 0.2 && v <= 3 ? v : 1; } catch { return 1; } };
  const COLORS = ['#8ee05a', '#2fbf71', '#3fc6d9', '#3b82f6', '#7a4fd0', '#b28bff', '#ff6fae', '#e63946', '#f26b3a', '#ffa15c', '#ffd84d', '#f5e6c8', '#8b5a2b', '#ffffff', '#9aa3b5', '#3a3f4b'];
  const MAX = 4000, MAXS = 8;

  function cleanGame(g) {
    const o = { type: 'obby', weapon: 'none', wcolor: 14, wshape: 0, wsize: 2, wcolor2: 12, wglow: false, fweapon: 'sword' };
    for (const k in KNOBS) o[k] = KNOBS[k][0];
    if (!g || typeof g !== 'object') return o;
    if (GAME_TYPES[g.type]) o.type = g.type;
    if (WEAPONS[g.weapon]) o.weapon = g.weapon;
    if (Number.isInteger(g.wcolor) && g.wcolor >= 0 && g.wcolor < COLORS.length) o.wcolor = g.wcolor;
    for (const k in KNOBS) if (Number.isInteger(g[k]) && g[k] >= KNOBS[k][1] && g[k] <= KNOBS[k][2]) o[k] = g[k];
    if (Number.isInteger(g.wshape) && g.wshape >= 0 && g.wshape <= 2) o.wshape = g.wshape;
    if (Number.isInteger(g.wsize) && g.wsize >= 1 && g.wsize <= 3) o.wsize = g.wsize;
    if (Number.isInteger(g.wcolor2) && g.wcolor2 >= 0 && g.wcolor2 < COLORS.length) o.wcolor2 = g.wcolor2;
    if (g.wglow === true) o.wglow = true;
    if (FWEAPONS.includes(g.fweapon)) o.fweapon = g.fweapon;
    // rules (stored only when set): lives, score to win, time limit (lose or survive), music
    if (Number.isInteger(g.lives) && g.lives >= 1 && g.lives <= 9) o.lives = g.lives;
    if (Number.isInteger(g.sgoal) && g.sgoal >= 1 && g.sgoal <= 999) o.sgoal = g.sgoal;
    if (Number.isInteger(g.tlimit) && g.tlimit >= 10 && g.tlimit <= 600) o.tlimit = g.tlimit;
    if (g.tmode === 'win') o.tmode = 'win';
    if (MUSIC[g.music] && g.music !== 'none') o.music = g.music;
    const z = cleanLook(g.zlook), f = cleanLook(g.flook); if (z) o.zlook = z; if (f) o.flook = f;
    return o;
  }
  // Size of a placed thing: [width, height, depth] in blocks (1-8). Characters and pick-ups grow evenly.
  function ext(b) {
    let [sx, sy, sz] = Array.isArray(b[7]) ? b[7] : [1, 1, 1]; const t = b[3];
    if (TYPES[t] && TYPES[t].char) sx = sz = sy;
    if (t === 'coin' || t === 'heart') sx = sy = sz = Math.max(sx, sy, sz);
    const r = Math.round(b[5] || 0) % 2, ex = r ? sz : sx, ez = r ? sx : sz;
    return { sx, sy, sz, ex, ey: sy, ez, cx: b[0] + (ex - 1) / 2, cz: b[2] + (ez - 1) / 2, big: sx > 1 || sy > 1 || sz > 1 };
  }
  // ---------- smooth ground: a height map (97 × 97 corners, heights in quarter blocks, a ground kind per corner) ----------
  // smooth ground: 96 or 192 blocks across
  const TNS = [97, 193], TN = 97, THMAX = 160, TMATS = ['', '#62c04c', '#9a6a3a', '#e6d197', '#9aa3b5', '#f4f7ff', '#3f8a3e', '#c4b190', '#bfe4f4', '#a77de0', '#c9503a'], TMAT_NAMES = ['', 'grass', 'dirt', 'sand', 'stone', 'snow', 'forest', 'path', 'ice', 'magic', 'red rock'];
  const rle = a => { const out = []; for (let i = 0; i < a.length;) { let j = i; while (j < a.length && a[j] === a[i]) j++; out.push(j - i > 1 ? a[i] + '*' + (j - i) : String(a[i])); i = j; } return out.join(','); };
  function unrle(s, n, lo, hi) {
    if (typeof s !== 'string' || s.length > 200000) return null; const a = new Array(n).fill(0); let i = 0;
    for (const tok of s.split(',')) { const q = tok.split('*'); let v = parseInt(q[0], 10), k = q.length > 1 ? parseInt(q[1], 10) : 1; if (!Number.isFinite(v) || !Number.isFinite(k) || k < 1) return null; v = Math.max(lo, Math.min(hi, v)); while (k-- > 0 && i < n) a[i++] = v; }
    return a;
  }
  function terrainData(t) {
    if (!t || typeof t !== 'object' || !TNS.includes(t.n) || !Number.isInteger(t.x0) || !Number.isInteger(t.z0) || Math.abs(t.x0) > 300 || Math.abs(t.z0) > 300) return null;
    const N = t.n, h = unrle(t.h, N * N, 0, THMAX), m = unrle(t.m, N * N, 0, TMATS.length - 1); if (!h || !m || !m.some(v => v)) return null;
    return { n: N, x0: t.x0, z0: t.z0, h, m, wl: Number.isInteger(t.wl) && t.wl > 0 && t.wl <= THMAX ? t.wl : 0 };
  }
  const packTerrain = D => { if (!D || !D.m.some(v => v)) return null; const o = { n: D.n, x0: D.x0, z0: D.z0, h: rle(D.h), m: rle(D.m) }; if (D.wl > 0) o.wl = D.wl; return o; };
  // the water over smooth ground (its level is set in the terrain brush): a see-through sheet over the whole ground area
  function terrainWater(THREE, D, cache) {
    if (!D || !D.wl) return null; const n = D.n - 1;
    // the same moving ripples as water blocks (one ripple tile every 4 blocks)
    const mat = cache.terrW || (cache.terrW = new THREE.MeshStandardMaterial({ color: '#2f9ad6', transparent: true, opacity: 0.62, roughness: 0.12, metalness: 0.1, depthWrite: false, map: surfTex(THREE, 'water', cache) }));
    const g = new THREE.PlaneGeometry(n, n), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * n / 4, uv.getY(i) * n / 4);
    const me = new THREE.Mesh(g, mat); me.rotation.x = -Math.PI / 2; me.position.set(D.x0 - 0.5 + n / 2, D.wl / 4, D.z0 - 0.5 + n / 2); me.renderOrder = 2; me.userData.terrain = true; me.userData.water = true; return me;
  }
  const cleanTerrain = t => packTerrain(terrainData(t));
  // height of the smooth ground at (x, z), or null where there is none (matches the triangles that are drawn)
  // a square is ground when its 4 corners are set, and it is raised or painted (flat untouched grass is left to the floor)
  const cellOn = (D, k) => { const m = D.m, h = D.h, n = D.n, a = k + 1, b = k + n, c = k + n + 1; return !!(m[k] && m[a] && m[b] && m[c]) && (h[k] > 0 || h[a] > 0 || h[b] > 0 || h[c] > 0 || m[k] !== 1 || m[a] !== 1 || m[b] !== 1 || m[c] !== 1); };
  function terrainAt(D, x, z) {
    if (!D) return null; const u = x - D.x0 + 0.5, v = z - D.z0 + 0.5, i = Math.floor(u), j = Math.floor(v), n = D.n;
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return null;
    const k = j * n + i; if (!cellOn(D, k)) return null;
    const fu = u - i, fv = v - j, h = D.h, h00 = h[k], h10 = h[k + 1], h01 = h[k + n], h11 = h[k + n + 1];
    return (fu >= fv ? h00 + fu * (h10 - h00) + fv * (h11 - h10) : h00 + fv * (h01 - h00) + fu * (h11 - h01)) / 4 + 0.01;
  }
  function terrainMesh(THREE, D, cache) {
    const n = D.n, pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), idx = [], C = new THREE.Color(), C2 = new THREE.Color();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; pos[k * 3] = D.x0 + i - 0.5; pos[k * 3 + 1] = D.h[k] / 4 + 0.01; pos[k * 3 + 2] = D.z0 + j - 0.5; }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const k = j * n + i; if (cellOn(D, k)) idx.push(k, k + n, k + n + 1, k, k + n + 1, k + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const nr = g.attributes.normal.array;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, mm = D.m[k] || 1, ny = nr[k * 3 + 1], hh = D.h[k] / 4; C.set(TMATS[mm]);
      // steep grass shows dirt, high stone turns snowy, tiny color changes so it doesn't look flat
      if (mm === 1 && ny < 0.72) C.lerp(C2.set(TMATS[2]), Math.min(0.55, (0.72 - ny) * 2));
      if (mm === 4 && hh > 14) C.lerp(C2.set(TMATS[5]), Math.min(0.7, (hh - 14) / 8));
      const nz = (((i * 73856093) ^ (j * 19349663)) & 255) / 255; C.multiplyScalar(0.9 + nz * 0.14);
      col[k * 3] = C.r; col[k * 3 + 1] = C.g; col[k * 3 + 2] = C.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = cache.terrM || (cache.terrM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    const me = new THREE.Mesh(g, mat); me.receiveShadow = true; me.castShadow = true; me.userData.terrain = true; return me;
  }
  function clean(w) {
    const o = { v: 2, name: 'My world', sky: 'day', game: cleanGame(w && w.game), blocks: [] };
    if (!w || typeof w !== 'object') return o;
    if (typeof w.name === 'string') o.name = w.name.replace(/[^\p{L}\p{N} '!?.-]/gu, '').slice(0, 30).trim() || 'My world';
    if (SKIES[w.sky]) o.sky = w.sky;
    if (Number.isInteger(w.fog) && w.fog >= 0 && w.fog <= 3 && w.fog !== 1) o.fog = w.fog;
    if (WEATHER[w.weather] && w.weather !== 'none') o.weather = w.weather;
    { const sh = w.shot, ok = a => Array.isArray(a) && a.length === 3 && a.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 600); if (sh && ok(sh.p) && ok(sh.t)) o.shot = { p: sh.p.map(v => Math.round(v * 100) / 100), t: sh.t.map(v => Math.round(v * 100) / 100) }; }
    { const tr = cleanTerrain(w.terrain); if (tr) o.terrain = tr; }
    const seen = new Set();
    for (const b of Array.isArray(w.blocks) ? w.blocks : []) {
      if (!Array.isArray(b) || o.blocks.length >= MAX) continue;
      const [x, y, z, t, c] = b; if (![x, y, z].every(n => Number.isInteger(n) && Math.abs(n) <= 200) || !TYPES[t]) continue;
      const k = x + ',' + y + ',' + z; if (seen.has(k)) continue; seen.add(k);
      const nb = [x, y, z, t, Number.isInteger(c) && c >= 0 && c < COLORS.length ? c : 0, cleanTurn(b[5])];
      nb.push(t === 'bot' ? sayText(b[6]) || 'Hi! Good luck!' : null);
      const sz = Array.isArray(b[7]) && b[7].length === 3 && b[7].every(n => Number.isInteger(n) && n >= 1 && n <= MAXS) ? b[7] : null;
      if (sz && sz.some(n => n > 1)) nb.push(sz.slice()); else if (t !== 'bot') nb.pop();
      // [8]: extra settings from the Studio inspector (see-through, material, no collision, hidden, no shadow)
      const pr = cleanProps(b[8], t);
      let pr2 = pr;
      if (pr2) { if (pr2.hide && !canHide(t)) delete pr2.hide; if (pr2.nc && !canPass(t)) delete pr2.nc; if (!canTilt(t)) { delete pr2.tx; delete pr2.tz; } if (!canSurf(t)) { delete pr2.sf; delete pr2.cs; } if (!canXtra(t)) for (const k of ['gl', 'lt', 'lr', 'pt', 'an', 'bl', 'lb']) delete pr2[k]; }
      if (t === 'kit') { pr2 = pr2 || {}; if (pr2.kid == null) pr2.kid = 0; }
      if (pr2 && Object.keys(pr2).length) { while (nb.length < 8) nb.push(null); nb.push(pr2); }
      o.blocks.push(nb);
    }
    return o;
  }

  // ---------- how things look ----------
  let THREE_ = null;
  function blockMesh(THREE, t, c, cache) {
    const key = t + c; let m = cache[key];
    if (!m) {
      const col = t === 'lava' ? '#ff5a1f' : t === 'jump' ? '#ffd84d' : t === 'boost' ? '#3a3f4b' : t === 'check' ? '#2fbf71' : t === 'goal' ? '#ffffff' : t === 'spawn' ? '#3fc6d9' : COLORS[c];
      const o = { color: col, roughness: 0.7 };
      if (t === 'glass') Object.assign(o, { transparent: true, opacity: 0.35, roughness: 0.1 });
      if (t === 'ice') Object.assign(o, { color: '#bfefff', roughness: 0.15, metalness: 0.1 });
      if (t === 'lava') { const tx = surfTex(THREE, 'lava', cache); Object.assign(o, { color: '#ffffff', emissive: '#ff5a1f', emissiveIntensity: 0.75, map: tx, emissiveMap: tx }); }
      if (t === 'coin') Object.assign(o, { color: '#ffd84d', metalness: 0.6, roughness: 0.25, emissive: '#7a5a00', emissiveIntensity: 0.4 });
      if (t === 'vanish') Object.assign(o, { transparent: true, opacity: 0.8 });
      if (t === 'water') Object.assign(o, { color: c ? COLORS[c] : '#3b82f6', transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.1, depthWrite: false, map: surfTex(THREE, 'water', cache) });
      m = cache[key] = new THREE.MeshStandardMaterial(o);
    }
    return m;
  }
  function wedgeGeo(THREE) {
    const sh = new THREE.Shape(); sh.moveTo(-0.5, -0.5); sh.lineTo(0.5, -0.5); sh.lineTo(0.5, 0.5); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(0.5, 0, 0); return g;
  }
  const LOOKS = {
    zombie: { skin: '#8ee05a', body: '#8ee05a', accent: '#2fbf71', trim: '#3a3f4b', eyes: '#e63946', face: 'square', shirt: 'tee', shirtColor: '#3a3f4b', pants: 'long', pantsColor: '#8b5a2b', shoes: 'boots', shoeColor: '#3a3f4b' },
    fighter: c => ({ body: '#9aa3b5', accent: '#f5e6c8', trim: COLORS[c], eyes: '#e63946', face: 'visor', hat: 'cap', hatColor: COLORS[c], shirt: 'jacket', shirtColor: COLORS[c], pants: 'long', pantsColor: '#3a3f4b', shoes: 'boots', shoeColor: '#3a3f4b' }),
    bot: c => ({ v: 2, kind: 'robot', body: COLORS[c], accent: '#ffd84d', trim: '#ffffff', eyes: '#3fc6d9', face: 'happy', hat: 'antenna', hatColor: '#ffd84d' }),
  };
  // Weapon design: shape (3 per weapon), size, main color, second color, glow. Enemy design: avatar parts and colors.
  const WSHAPES = { sword: ['Classic', 'Broadsword', 'Katana'], hammer: ['Hammer', 'Axe', 'Spiky mace'], blaster: ['Blaster', 'Ray gun', 'Cannon'], staff: ['Orb staff', 'Crystal staff', 'Star wand'] };
  const FWEAPONS = ['sword', 'hammer', 'staff', 'none'];
  const LOOK_KEYS = () => window.ZanyAvatar ? { opt: window.ZanyAvatar.OPT, cols: Object.keys(window.ZanyAvatar.COLORS), pal: window.ZanyAvatar.PALETTE } : null;
  function cleanLook(x) {
    const K = LOOK_KEYS(); if (!K || !x || typeof x !== 'object') return null;
    const o = {}; for (const k in K.opt) if (K.opt[k].includes(x[k])) o[k] = x[k];
    for (const k of K.cols) if (typeof x[k] === 'string' && K.pal.includes(x[k].toLowerCase())) o[k] = x[k].toLowerCase();
    return Object.keys(o).length ? o : null;
  }
  let CUR = null; // the game whose enemy design makeBlock uses
  function useGame(g) { CUR = cleanGame(g); return CUR; }
  function weaponModel(THREE, kind, color, d) {
    d = d || {}; const shape = d.wshape || 0, c2 = COLORS[d.wcolor2 == null ? 12 : d.wcolor2], glow = d.wglow ? { emissive: color, emissiveIntensity: 0.7 } : {};
    const g = new THREE.Group(), M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.3, ...(o || {}) });
    const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
    const steel = M('#e9eef7', { metalness: 0.8, roughness: 0.2, ...(d.wglow ? { emissive: color, emissiveIntensity: 0.5 } : {}) });
    if (kind === 'sword') {
      add(new THREE.BoxGeometry(0.06, 0.22, 0.06), M(c2), 0, 0, 0);
      if (shape === 0) { add(new THREE.BoxGeometry(0.3, 0.05, 0.08), M(color), 0, -0.12, 0); add(new THREE.BoxGeometry(0.09, 0.85, 0.025), steel, 0, -0.57, 0); }
      if (shape === 1) { add(new THREE.BoxGeometry(0.42, 0.07, 0.1), M(color), 0, -0.13, 0); add(new THREE.BoxGeometry(0.17, 0.95, 0.04), steel, 0, -0.64, 0); const tip = add(new THREE.ConeGeometry(0.12, 0.2, 4), steel, 0, -1.2, 0); tip.rotation.x = Math.PI; tip.rotation.y = Math.PI / 4; }
      if (shape === 2) { add(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), M(color), 0, -0.12, 0); const b = add(new THREE.BoxGeometry(0.05, 1.0, 0.02), steel, 0.03, -0.64, 0); b.rotation.z = 0.06; }
    }
    if (kind === 'hammer') {
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8), M(c2), 0, -0.3, 0);
      if (shape === 0) add(new THREE.BoxGeometry(0.45, 0.24, 0.24), M(color, { metalness: 0.5, ...glow }), 0, -0.75, 0);
      if (shape === 1) { const a = add(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 16, 1, false, 0, Math.PI), M(color, { metalness: 0.6, ...glow }), 0.02, -0.68, 0); a.rotation.x = Math.PI / 2; a.rotation.z = -Math.PI / 2; }
      if (shape === 2) { add(new THREE.SphereGeometry(0.2, 14, 10), M(color, { metalness: 0.5, ...glow }), 0, -0.78, 0); for (let i = 0; i < 6; i++) { const sp = add(new THREE.ConeGeometry(0.05, 0.16, 6), M('#e9eef7', { metalness: 0.8 }), 0, -0.78, 0); const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][i]; sp.position.x += v[0] * 0.22; sp.position.y += v[1] * 0.22; sp.position.z += v[2] * 0.22; sp.lookAt(sp.position.x + v[0], sp.position.y + v[1], sp.position.z + v[2]); sp.rotateX(Math.PI / 2); } }
    }
    if (kind === 'blaster') {
      const light = M(color === '#3fc6d9' ? '#ffd84d' : '#3fc6d9', { emissive: color === '#3fc6d9' ? '#ffd84d' : '#3fc6d9', emissiveIntensity: 1 });
      if (shape === 0) { add(new THREE.BoxGeometry(0.14, 0.3, 0.18), M(color, glow), 0, -0.1, 0); add(new THREE.CylinderGeometry(0.045, 0.045, 0.35, 10), M(c2), 0, -0.38, 0.02); add(new THREE.SphereGeometry(0.05, 8, 6), light, 0, -0.56, 0.02); }
      if (shape === 1) { add(new THREE.SphereGeometry(0.13, 12, 10), M(color, glow), 0, -0.12, 0); add(new THREE.CylinderGeometry(0.03, 0.05, 0.32, 10), M(c2), 0, -0.38, 0); for (const y of [-0.3, -0.42]) { const r = add(new THREE.TorusGeometry(0.07, 0.015, 6, 16), light, 0, y, 0); r.rotation.x = Math.PI / 2; } }
      if (shape === 2) { add(new THREE.BoxGeometry(0.2, 0.28, 0.22), M(color, glow), 0, -0.1, 0); add(new THREE.CylinderGeometry(0.11, 0.09, 0.5, 14), M(c2), 0, -0.45, 0.02); add(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14), light, 0, -0.71, 0.02); }
    }
    if (kind === 'staff') {
      const orb = M(color, { emissive: color, emissiveIntensity: d.wglow ? 1.4 : 0.9 });
      if (shape === 0) { add(new THREE.CylinderGeometry(0.03, 0.035, 1.1, 8), M(c2), 0, -0.35, 0); add(new THREE.IcosahedronGeometry(0.12, 0), orb, 0, -0.95, 0); }
      if (shape === 1) { add(new THREE.CylinderGeometry(0.03, 0.04, 1.2, 6), M(c2), 0, -0.38, 0); for (const [x, r] of [[0, 0], [0.07, 0.5], [-0.07, -0.5]]) { const c = add(new THREE.OctahedronGeometry(0.1, 0), orb, x, -1.05, 0); c.scale.y = 1.8; c.rotation.z = r; } }
      if (shape === 2) { add(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), M(c2), 0, -0.1, 0); const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.07 : 0.17; st[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } const m = add(new THREE.ExtrudeGeometry(st, { depth: 0.04, bevelEnabled: false }), orb, 0, -0.52, -0.02); m.rotation.z = Math.PI; }
    }
    g.scale.setScalar([0.8, 1, 1.3][(d.wsize || 2) - 1]); g.position.y = -0.58; return g;
  }
  function charModel(THREE, t, c) {
    const G = CUR || cleanGame(null), mine = t === 'zombie' ? G.zlook : t === 'fighter' ? G.flook : null;
    const base = t === 'zombie' ? LOOKS.zombie : LOOKS[t](c), L = mine ? { ...base, ...mine } : base, ch = window.ZanyAvatar.build(THREE, L);
    if (t === 'fighter' && G.fweapon !== 'none') ch.getObjectByName('armR').add(weaponModel(THREE, G.fweapon, mine && mine.trim ? mine.trim : COLORS[c], { wsize: 2 }));
    return ch;
  }
  function place(me, b) {
    const E = ext(b), pr = b[8] || {}; me.rotation.set((pr.tx || 0) * Math.PI / 180, (b[5] || 0) * Math.PI / 2, (pr.tz || 0) * Math.PI / 180);
    me.scale.set(E.sx, E.sy, E.sz); me.position.set(E.cx, b[1] + E.ey / 2, E.cz);
    me.userData.block = b; me.userData.base = [E.sx, E.sy, E.sz]; return me;
  }
  // ---------- asset library models (v3) ----------
  // Each model is drawn at its placed size (TYPES[t].def) in block units: y = 0 is the floor, x/z centered, front is +z.
  function kit(THREE, cache, geo) {
    const G = (k, f) => geo[k] || (geo[k] = f());
    const M = (cl, o) => { const k = 'p' + cl + JSON.stringify(o || {}); return cache[k] || (cache[k] = new THREE.MeshStandardMaterial({ color: cl, roughness: 0.75, ...(o || {}) })); };
    const add = (p, g, m, x, y, z) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = true; q.receiveShadow = true; p.add(q); return q; };
    const ub = G('U:box', () => new THREE.BoxGeometry(1, 1, 1));
    return {
      THREE, M,
      b: (p, w, h, d, m, x, y, z) => { const q = add(p, ub, m, x, y, z); q.scale.set(w, h, d); return q; },
      c: (p, rt, rb, h, m, x, y, z, n = 14) => add(p, G('U:c' + [rt, rb, h, n], () => new THREE.CylinderGeometry(rt, rb, h, n)), m, x, y, z),
      s: (p, r, m, x, y, z) => add(p, G('U:s' + r, () => new THREE.SphereGeometry(r, 18, 12)), m, x, y, z),
      i: (p, r, m, x, y, z, d = 0) => add(p, G('U:i' + [r, d], () => new THREE.IcosahedronGeometry(r, d)), m, x, y, z),
      k: (p, r, h, m, x, y, z, n = 14) => add(p, G('U:k' + [r, h, n], () => new THREE.ConeGeometry(r, h, n)), m, x, y, z),
      t: (p, R, r, m, x, y, z) => add(p, G('U:t' + [R, r], () => new THREE.TorusGeometry(R, r, 8, 22)), m, x, y, z),
      half: (p, r, m, x, y, z) => add(p, G('U:h' + r, () => new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)), m, x, y, z),
      disc: (p, r, cut, m, x, y, z) => { const q = add(p, G('U:d' + [r, cut], () => new THREE.CircleGeometry(r, 20, cut / 2, Math.PI * 2 - cut)), m, x, y, z); q.rotation.x = -Math.PI / 2; return q; },
      // a gable roof / tent: triangle across x, ridge along z, bottom at y
      roof: (p, w, h, d, m, x, y, z) => { const q = add(p, G('U:roof', () => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; }), m, x, y, z); q.scale.set(w, h, d); return q; },
      // a flat shape seen from above ([x, z] points), raised h
      slab: (p, pts, h, m, x, y, z) => add(p, G('U:sl' + pts.join() + ',' + h, () => { const s = new THREE.Shape(); pts.forEach(([a, c], i) => s[i ? 'lineTo' : 'moveTo'](a, -c)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; }), m, x, y, z),
      sh: (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString(),
      group: (p, x, y, z) => { const q = new THREE.Group(); q.position.set(x, y, z); p.add(q); return q; },
    };
  }
  const PI = Math.PI, BOOKS = ['#e63946', '#3b82f6', '#ffd84d', '#2fbf71', '#7a4fd0', '#f26b3a', '#3fc6d9'];
  function assetModel(t, k, g, col) {
    const { b, c, s, i, M } = k, W = M('#ffffff'), DK = M('#2b2f3a'), WOOD = M('#8b5a2b'), GL = M('#9fd8ff', { roughness: 0.1, metalness: 0.2 }), TIRE = M('#22252c', { roughness: 0.9 }), HUB = M('#c9ced8', { metalness: 0.6, roughness: 0.3 });
    const LIGHT = M('#fff3b0', { emissive: '#ffe08a', emissiveIntensity: 1 }), TAIL = M('#ff3b3b', { emissive: '#ff2020', emissiveIntensity: 0.8 }), BUMP = M('#3a3f4b');
    const wheel = (x, y, z, r, w) => { c(g, r, r, w, TIRE, x, y, z, 18).rotation.z = PI / 2; c(g, r * 0.55, r * 0.55, w + 0.01, HUB, x, y, z, 12).rotation.z = PI / 2; };
    const leaf = col === '#ffffff' ? '#2fbf71' : col;
    switch (t) {
      // ---- buildings ----
      case 'cottage': {
        const wall = M(col, { roughness: 0.9 }), rf = M('#c0452f', { roughness: 0.8 }), st = M('#9aa3b5');
        b(g, 3.4, 2.3, 3.4, wall, 0, 1.15, 0); b(g, 3.6, 0.14, 3.6, W, 0, 2.33, 0); k.roof(g, 4, 1.5, 4, rf, 0, 2.4, 0);
        b(g, 0.5, 1.1, 0.5, st, 1, 3.3, -0.7); b(g, 0.85, 1.45, 0.08, WOOD, 0, 0.73, 1.72); s(g, 0.05, M('#ffd84d', { metalness: 0.6 }), 0.28, 0.75, 1.78);
        for (const x of [-1.05, 1.05]) { b(g, 0.9, 0.9, 0.06, W, x, 1.35, 1.71); b(g, 0.72, 0.72, 0.08, GL, x, 1.35, 1.72); b(g, 0.06, 0.72, 0.09, W, x, 1.35, 1.73); }
        for (const sx of [-1, 1]) { b(g, 0.06, 0.9, 0.9, W, sx * 1.71, 1.35, 0); b(g, 0.08, 0.72, 0.72, GL, sx * 1.72, 1.35, 0); }
        b(g, 0.9, 0.9, 0.06, W, 0, 1.35, -1.71); b(g, 0.72, 0.72, 0.08, GL, 0, 1.35, -1.72); b(g, 1.3, 0.14, 0.5, st, 0, 0.07, 1.95);
        break;
      }
      case 'shop': {
        const cc = M(col);
        b(g, 3.6, 2.8, 2.6, M('#f5e6c8', { roughness: 0.9 }), 0, 1.4, 0); b(g, 3.8, 0.3, 2.8, cc, 0, 2.95, 0);
        b(g, 2.36, 1.46, 0.06, W, -0.5, 1.15, 1.3); b(g, 2.2, 1.3, 0.08, GL, -0.5, 1.15, 1.31); b(g, 0.8, 1.7, 0.08, M(k.sh(col, 0.6)), 1.15, 0.85, 1.31);
        for (let n = 0; n < 6; n++) b(g, 0.6, 0.06, 0.9, n % 2 ? W : cc, -1.5 + n * 0.6, 2.1, 1.7).rotation.x = 0.38;
        b(g, 2.2, 0.45, 0.08, W, 0, 2.58, 1.33); b(g, 1.8, 0.14, 0.09, cc, 0, 2.58, 1.34);
        break;
      }
      case 'apartment': {
        const wall = M(col, { roughness: 0.9 }), trim = M('#f5e6c8'), gl = M('#bfe3ff', { roughness: 0.15, metalness: 0.2 });
        b(g, 3.6, 7.5, 3.6, wall, 0, 3.75, 0); b(g, 3.8, 0.3, 3.8, trim, 0, 7.6, 0); b(g, 1, 0.35, 1, M('#9aa3b5'), 0.8, 7.9, -0.6);
        for (const y of [2.3, 3.9, 5.5, 7.0]) {
          b(g, 3.66, 0.1, 3.66, trim, 0, y - 0.75, 0);
          for (const o of [-0.85, 0.85]) for (const sd of [-1, 1]) {
            b(g, 0.7, 0.8, 0.08, gl, o, y, sd * 1.81); b(g, 0.85, 0.08, 0.14, trim, o, y - 0.45, sd * 1.84);
            b(g, 0.08, 0.8, 0.7, gl, sd * 1.81, y, o); b(g, 0.14, 0.08, 0.85, trim, sd * 1.84, y - 0.45, o);
          }
        }
        b(g, 1, 1.4, 0.08, GL, 0, 0.7, 1.81); b(g, 1.4, 0.08, 0.6, trim, 0, 1.5, 2.05);
        break;
      }
      case 'tower': {
        const gl = M(col, { roughness: 0.15, metalness: 0.45 }), fr = M('#e9eef7', { metalness: 0.4, roughness: 0.35 });
        b(g, 2.6, 7.2, 2.6, gl, 0, 3.6, 0);
        for (let n = 0; n < 9; n++) b(g, 2.68, 0.1, 2.68, fr, 0, 0.2 + n * 0.85, 0);
        for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) b(g, 0.16, 7.2, 0.16, fr, x, 3.6, z);
        b(g, 0.08, 7.2, 2.66, fr, 0, 3.6, 0); b(g, 2.66, 7.2, 0.08, fr, 0, 3.6, 0);
        b(g, 2, 0.5, 2, fr, 0, 7.45, 0); c(g, 0.04, 0.05, 0.9, DK, 0.4, 8.1, 0.4, 6); s(g, 0.07, M('#e63946', { emissive: '#e63946', emissiveIntensity: 1 }), 0.4, 8.55, 0.4);
        b(g, 1, 1, 0.1, DK, 0, 0.5, 1.31);
        break;
      }
      case 'school': {
        const wall = M(col, { roughness: 0.9 }), trim = M('#f5e6c8');
        b(g, 5.6, 2.6, 3.4, wall, 0, 1.3, 0); b(g, 5.8, 0.22, 3.6, trim, 0, 2.7, 0);
        for (const x of [-2.1, -1.2, 1.2, 2.1]) { b(g, 0.65, 0.8, 0.08, GL, x, 1.55, 1.71); b(g, 0.8, 0.1, 0.12, trim, x, 1.1, 1.73); }
        b(g, 1.2, 1.4, 0.08, WOOD, 0, 0.7, 1.71); b(g, 0.06, 1.4, 0.09, trim, 0, 0.7, 1.72); b(g, 1.6, 0.1, 0.7, trim, 0, 1.5, 1.95);
        b(g, 1.3, 1.1, 1.3, wall, 0, 3.35, 0.4); c(g, 0.38, 0.38, 0.06, W, 0, 3.35, 1.08, 24).rotation.x = PI / 2;
        b(g, 0.04, 0.28, 0.02, DK, 0, 3.45, 1.12); b(g, 0.2, 0.04, 0.02, DK, 0.08, 3.35, 1.12);
        k.k(g, 1.05, 0.7, M('#3a3f4b'), 0, 4.25, 0.4, 4).rotation.y = PI / 4;
        c(g, 0.03, 0.03, 1.4, W, 2.3, 3.4, -1, 6); b(g, 0.5, 0.32, 0.03, M('#3b82f6'), 2.56, 3.9, -1);
        break;
      }
      case 'keep': {
        const st = M(col, { roughness: 0.95, flatShading: true }), r = y => 1.3 - 0.15 * (y / 4.6);
        c(g, 1.15, 1.3, 4.6, st, 0, 2.3, 0, 12); c(g, 1.4, 1.4, 0.35, st, 0, 4.75, 0, 12);
        for (let n = 0; n < 8; n++) { const a = n / 8 * PI * 2; b(g, 0.42, 0.45, 0.42, st, Math.sin(a) * 1.22, 5.15, Math.cos(a) * 1.22).rotation.y = a; }
        k.k(g, 1.05, 1.5, M('#7a4fd0'), 0, 5.67, 0, 12); c(g, 0.025, 0.025, 0.6, W, 0, 6.65, 0, 6); b(g, 0.35, 0.22, 0.02, M('#ffd84d'), 0.18, 6.85, 0);
        b(g, 0.75, 1.2, 0.1, WOOD, 0, 0.6, 1.26); c(g, 0.375, 0.375, 0.1, WOOD, 0, 1.2, 1.26, 12).rotation.x = PI / 2;
        for (const y of [2.2, 3.5]) { b(g, 0.16, 0.55, 0.1, DK, 0, y, r(y) + 0.02); for (const sd of [-1, 1]) b(g, 0.1, 0.55, 0.16, DK, sd * (r(y + 0.4) + 0.02), y + 0.4, 0); }
        break;
      }
      case 'rampart': {
        const st = M(col, { roughness: 0.95 }), d2 = M(k.sh(col, 0.8), { roughness: 0.95 });
        b(g, 4, 2.3, 0.9, st, 0, 1.15, 0); b(g, 4.1, 0.2, 1, d2, 0, 2.35, 0);
        for (const x of [-1.5, -0.5, 0.5, 1.5]) b(g, 0.6, 0.55, 0.9, st, x, 2.72, 0);
        for (const [x, y] of [[-1.2, 0.5], [0.3, 0.9], [1.4, 0.4], [-0.4, 1.5], [1, 1.7], [-1.6, 1.9], [0.6, 0.2]]) b(g, 0.5, 0.24, 0.94, d2, x, y, 0);
        break;
      }
      case 'barn': {
        const red = M(col, { roughness: 0.9 });
        b(g, 3.6, 2.4, 4.6, red, 0, 1.2, 0); k.roof(g, 4, 1.5, 5, M('#3a3f4b', { roughness: 0.8 }), 0, 2.4, 0);
        b(g, 1.8, 1.9, 0.06, W, 0, 0.95, 2.31); b(g, 1.6, 1.75, 0.08, red, 0, 0.92, 2.32);
        for (const r of [0.74, -0.74]) b(g, 0.12, 2.3, 0.09, W, 0, 0.92, 2.33).rotation.z = r;
        b(g, 0.8, 0.6, 0.04, W, 0, 2.95, 2.52); b(g, 0.6, 0.45, 0.05, M('#3a3f4b'), 0, 2.95, 2.53);
        for (const x of [-1.8, 1.8]) for (const z of [-2.3, 2.3]) b(g, 0.1, 2.4, 0.1, W, x, 1.2, z);
        break;
      }
      case 'tent': {
        k.roof(g, 2.8, 1.9, 2.8, M(col, { roughness: 0.95 }), 0, 0, 0); k.roof(g, 1, 1.1, 0.06, M(k.sh(col, 0.45)), 0, 0, 1.41);
        for (const z of [-1.4, 1.4]) c(g, 0.03, 0.03, 0.4, WOOD, 0, 1.95, z, 6);
        for (const x of [-1.6, 1.6]) for (const z of [-1.3, 1.3]) b(g, 0.06, 0.15, 0.06, WOOD, x, 0.07, z);
        break;
      }
      case 'lighthouse': {
        const cc = M(col);
        for (let n = 0; n < 5; n++) c(g, 0.9 - (n + 1) * 0.056, 0.9 - n * 0.056, 1, n % 2 ? W : cc, 0, n + 0.5, 0, 16);
        c(g, 0.85, 0.85, 0.12, DK, 0, 5.06, 0, 16); k.t(g, 0.8, 0.025, DK, 0, 5.4, 0).rotation.x = PI / 2;
        c(g, 0.42, 0.42, 0.8, M('#fff3b0', { emissive: '#ffd84d', emissiveIntensity: 1.1, roughness: 0.2 }), 0, 5.52, 0, 12);
        k.k(g, 0.6, 0.6, cc, 0, 6.22, 0, 16); s(g, 0.08, DK, 0, 6.58, 0);
        b(g, 0.4, 0.75, 0.1, WOOD, 0, 0.38, 0.88); b(g, 0.18, 0.3, 0.08, DK, 0, 2.3, 0.78); b(g, 0.18, 0.3, 0.08, DK, 0, 3.6, 0.72);
        break;
      }
      case 'windmill': {
        c(g, 0.85, 1.3, 4.2, M(col, { roughness: 0.9 }), 0, 2.1, 0, 8); k.k(g, 1.05, 1.2, M('#7a4a22'), 0, 4.8, 0, 8);
        c(g, 0.14, 0.14, 0.5, DK, 0, 4.1, 1.05, 10).rotation.x = PI / 2;
        const bl = k.group(g, 0, 4.1, 1.3); g.userData.turn = bl;
        for (let n = 0; n < 4; n++) { const arm = k.group(bl, 0, 0, 0); arm.rotation.z = n * PI / 2 + PI / 4; b(arm, 0.08, 2.4, 0.05, WOOD, 0, 1.25, 0); b(arm, 0.5, 1.9, 0.03, M('#f5e6c8'), 0.3, 1.45, 0.02); }
        b(g, 0.6, 1, 0.1, WOOD, 0, 0.5, 1.27); b(g, 0.35, 0.35, 0.08, DK, 0, 2.6, 1.03);
        break;
      }
      case 'well': {
        const st = M(col, { roughness: 0.95, flatShading: true });
        c(g, 0.8, 0.85, 0.75, st, 0, 0.375, 0, 10); c(g, 0.62, 0.62, 0.02, M('#1e3a6b'), 0, 0.76, 0, 16); c(g, 0.55, 0.55, 0.02, M('#3b82f6', { roughness: 0.1 }), 0, 0.775, 0, 16);
        k.t(g, 0.72, 0.08, st, 0, 0.76, 0).rotation.x = PI / 2;
        for (const x of [-0.72, 0.72]) b(g, 0.12, 1, 0.12, WOOD, x, 1.25, 0);
        k.roof(g, 1.9, 0.5, 1.3, M('#c0452f'), 0, 1.7, 0); c(g, 0.04, 0.04, 1.5, WOOD, 0, 1.5, 0, 6).rotation.z = PI / 2;
        c(g, 0.01, 0.01, 0.3, W, 0, 1.35, 0, 4); c(g, 0.12, 0.1, 0.18, HUB, 0, 1.12, 0, 10);
        break;
      }
      // ---- nature ----
      case 'birch': {
        const lv = M(leaf, { flatShading: true });
        c(g, 0.08, 0.11, 2.2, M('#f2f0ea'), 0, 1.1, 0, 8);
        for (const [y, sd] of [[0.5, 1], [1, -1], [1.5, 1], [1.9, -1]]) b(g, 0.1, 0.05, 0.04, DK, sd * 0.04, y, 0.09);
        i(g, 0.55, lv, 0, 2.3, 0, 1); i(g, 0.4, lv, 0.25, 2, 0.15, 1); i(g, 0.38, lv, -0.22, 2.05, -0.15, 1); i(g, 0.32, lv, 0, 2.75, 0, 1);
        break;
      }
      case 'autumn': {
        c(g, 0.14, 0.2, 1.5, WOOD, 0, 0.75, 0, 8); c(g, 0.05, 0.07, 0.6, WOOD, 0.2, 1.4, 0, 6).rotation.z = -0.6;
        const a = M(col, { flatShading: true }), a2 = M(k.sh(col, 0.8), { flatShading: true }), y = M('#ffd84d', { flatShading: true });
        for (const [x, yy, z, r, m] of [[0, 2, 0, 0.75, a], [0.5, 1.8, 0.2, 0.5, a2], [-0.45, 1.85, -0.15, 0.55, a2], [0.1, 2.5, -0.1, 0.5, a], [-0.2, 2.3, 0.4, 0.4, y]]) i(g, r, m, x, yy, z, 1);
        for (const [x, z] of [[0.6, 0.3], [-0.5, 0.5], [0.3, -0.6]]) b(g, 0.12, 0.02, 0.1, a, x, 0.01, z);
        break;
      }
      case 'snowpine': {
        const gr = M(col === '#8ee05a' ? '#1f8a55' : col, { flatShading: true }), sn = M('#ffffff', { flatShading: true, roughness: 0.9 });
        c(g, 0.12, 0.16, 0.8, WOOD, 0, 0.4, 0, 8);
        for (const [r, h, y] of [[0.95, 1.3, 0.9], [0.75, 1.1, 1.75], [0.52, 0.95, 2.55], [0.3, 0.7, 3.25]]) { k.k(g, r, h, gr, 0, y, 0, 8); k.k(g, r * 0.6, h * 0.55, sn, 0, y + h * 0.225, 0, 8); }
        break;
      }
      case 'cactus': {
        const gm = M(col, { roughness: 0.8 });
        c(g, 0.35, 0.4, 0.08, M('#f5e6c8'), 0, 0.04, 0, 12); c(g, 0.2, 0.22, 1.5, gm, 0, 0.75, 0, 10); s(g, 0.2, gm, 0, 1.5, 0);
        c(g, 0.1, 0.1, 0.3, gm, 0.3, 0.8, 0, 8).rotation.z = PI / 2; c(g, 0.1, 0.1, 0.45, gm, 0.42, 1, 0, 8); s(g, 0.1, gm, 0.42, 1.22, 0);
        c(g, 0.1, 0.1, 0.3, gm, -0.3, 0.6, 0, 8).rotation.z = PI / 2; c(g, 0.1, 0.1, 0.35, gm, -0.42, 0.75, 0, 8); s(g, 0.1, gm, -0.42, 0.93, 0);
        s(g, 0.08, M('#ff6fae'), 0, 1.72, 0);
        break;
      }
      case 'tallgrass': {
        const g1 = M(col), g2 = M(k.sh(col, 0.75));
        for (let n = 0; n < 11; n++) {
          const h = 0.45 + ((n * 29) % 5) / 10, q = k.k(g, 0.05, h, n % 2 ? g1 : g2, ((n * 37) % 10) / 10 - 0.45, h / 2, ((n * 53) % 10) / 10 - 0.45, 4);
          q.rotation.z = ((n % 3) - 1) * 0.2; q.rotation.x = (((n * 7) % 3) - 1) * 0.15;
        }
        break;
      }
      case 'sunflower': {
        const lf = M('#2fbf71');
        c(g, 0.035, 0.045, 1.5, lf, 0, 0.75, 0, 6);
        s(g, 0.16, lf, 0.15, 0.6, 0).scale.set(1.3, 0.25, 0.6); s(g, 0.16, lf, -0.15, 0.9, 0).scale.set(1.3, 0.25, 0.6);
        const hd = k.group(g, 0, 1.6, 0.05); hd.rotation.x = -0.2;
        c(hd, 0.17, 0.17, 0.06, M('#6b3f1f'), 0, 0, 0.03, 16).rotation.x = PI / 2;
        for (let n = 0; n < 12; n++) { const a = n / 12 * PI * 2; b(hd, 0.1, 0.22, 0.03, M(col), Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0).rotation.z = a - PI / 2; }
        break;
      }
      case 'pumpkin': {
        const pm = M(col, { roughness: 0.6 });
        for (let n = 0; n < 6; n++) { const a = n / 6 * PI * 2; s(g, 0.25, pm, Math.cos(a) * 0.16, 0.27, Math.sin(a) * 0.16).scale.set(1, 0.85, 1); }
        s(g, 0.26, pm, 0, 0.28, 0).scale.set(1, 0.9, 1); c(g, 0.04, 0.06, 0.18, M('#2f6b2a'), 0, 0.58, 0, 6); s(g, 0.08, M('#2fbf71'), 0.08, 0.55, 0).scale.set(1.4, 0.3, 0.8);
        break;
      }
      case 'hedge': {
        const hm = M(col, { flatShading: true, roughness: 0.95 });
        b(g, 1.9, 0.08, 0.82, M('#6b4a2b'), 0, 0.04, 0); b(g, 1.9, 0.8, 0.8, hm, 0, 0.45, 0);
        for (const x of [-0.7, -0.2, 0.3, 0.75]) i(g, 0.3, hm, x, 0.9, 0, 1);
        for (const [x, y] of [[-0.5, 0.6], [0.4, 0.35], [0.8, 0.7]]) s(g, 0.04, W, x, y, 0.41);
        break;
      }
      case 'log': {
        const ring = M('#e0b98a'), core = M('#c8935a');
        c(g, 0.32, 0.32, 1.8, M(col), 0, 0.32, 0, 14).rotation.z = PI / 2;
        for (const sd of [-1, 1]) { c(g, 0.3, 0.3, 0.02, ring, sd * 0.905, 0.32, 0, 14).rotation.z = PI / 2; c(g, 0.15, 0.15, 0.022, core, sd * 0.906, 0.32, 0, 14).rotation.z = PI / 2; }
        s(g, 0.1, M('#2fbf71'), 0.3, 0.62, 0.1).scale.set(1.5, 0.4, 1.2);
        break;
      }
      case 'stump': {
        const bk = M(col);
        c(g, 0.36, 0.42, 0.5, bk, 0, 0.25, 0, 12); c(g, 0.34, 0.34, 0.02, M('#e0b98a'), 0, 0.51, 0, 12); c(g, 0.18, 0.18, 0.022, M('#c8935a'), 0, 0.515, 0, 12);
        for (let n = 0; n < 4; n++) { const a = n * PI / 2 + 0.4; b(g, 0.14, 0.12, 0.3, bk, Math.cos(a) * 0.4, 0.06, Math.sin(a) * 0.4).rotation.y = PI / 2 - a; }
        c(g, 0.02, 0.02, 0.1, W, 0.15, 0.57, 0.1, 5); k.half(g, 0.06, M('#e63946'), 0.15, 0.61, 0.1);
        break;
      }
      case 'lilypad': {
        k.disc(g, 0.42, 0.6, M(col, { side: k.THREE.DoubleSide }), 0, 0.02, 0);
        for (let n = 0; n < 6; n++) { const a = n / 6 * PI * 2, q = k.k(g, 0.05, 0.14, M('#ff9ec3'), 0.12 + Math.cos(a) * 0.06, 0.09, 0.08 + Math.sin(a) * 0.06, 5); q.rotation.z = -Math.cos(a) * 0.5; q.rotation.x = Math.sin(a) * 0.5; }
        s(g, 0.04, M('#ffd84d'), 0.12, 0.08, 0.08);
        break;
      }
      case 'hill': {
        k.half(g, 1, M(col, { roughness: 0.95 }), 0, 0, 0).scale.set(2.95, 2, 2.95);
        for (const [x, z] of [[1.2, 1.6], [-1.6, 0.8], [0.4, -1.9]]) s(g, 0.07, M('#ffd84d'), x, Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 8.7)) * 2 + 0.02, z);
        i(g, 0.25, M('#9aa3b5', { flatShading: true }), 2.4, 0.1, -1.2, 0);
        break;
      }
      case 'mountain': {
        const rk = M(col, { flatShading: true, roughness: 0.95 }), rk2 = M(k.sh(col, 0.85), { flatShading: true, roughness: 0.95 }), sn = M('#ffffff', { flatShading: true });
        k.k(g, 2.9, 4.8, rk, 0, 2.4, 0, 9); k.k(g, 1.15, 1.75, sn, 0, 3.925, 0, 9);
        k.k(g, 1.6, 2.8, rk2, 1.6, 1.4, 1, 8); k.k(g, 0.62, 0.95, sn, 1.6, 2.33, 1, 8);
        break;
      }
      // ---- town & park ----
      case 'bench': {
        const wd = M(col), mt = M('#3a3f4b', { metalness: 0.5, roughness: 0.4 });
        for (const z of [-0.12, 0.04, 0.2]) b(g, 1.8, 0.06, 0.14, wd, 0, 0.45, z);
        for (const y of [0.68, 0.86]) b(g, 1.8, 0.12, 0.05, wd, 0, y, -0.28).rotation.x = -0.15;
        for (const x of [-0.75, 0.75]) { b(g, 0.07, 0.45, 0.07, mt, x, 0.22, 0.18); b(g, 0.07, 0.95, 0.07, mt, x, 0.47, -0.24); b(g, 0.07, 0.06, 0.5, mt, x, 0.64, -0.02); }
        break;
      }
      case 'streetlight': {
        const mt = M(col, { metalness: 0.4, roughness: 0.4 });
        c(g, 0.16, 0.2, 0.3, mt, 0, 0.15, 0, 10); c(g, 0.05, 0.07, 3.4, mt, 0, 1.85, 0, 8); b(g, 0.06, 0.06, 0.7, mt, 0, 3.45, 0.3);
        b(g, 0.22, 0.12, 0.42, mt, 0, 3.4, 0.6); b(g, 0.16, 0.04, 0.3, M('#fff3b0', { emissive: '#ffd84d', emissiveIntensity: 1.3 }), 0, 3.33, 0.6);
        break;
      }
      case 'signpost': {
        b(g, 0.1, 1.8, 0.1, WOOD, 0, 0.9, 0);
        for (const [y, r, m] of [[1.45, 0.3, M(col)], [1.1, PI - 0.4, W]]) {
          const ar = k.group(g, 0, y, 0); ar.rotation.y = r; b(ar, 0.7, 0.24, 0.05, m, 0.4, 0, 0);
          const tip = k.k(ar, 0.17, 0.17, m, 0.83, 0, 0, 3); tip.rotation.z = -PI / 2; tip.scale.set(1, 1, 0.3);
        }
        k.k(g, 0.08, 0.12, WOOD, 0, 1.86, 0, 4);
        break;
      }
      case 'mailbox': {
        const m = M(col);
        b(g, 0.08, 0.7, 0.08, WOOD, 0, 0.35, 0); b(g, 0.3, 0.22, 0.5, m, 0, 0.81, 0); c(g, 0.15, 0.15, 0.5, m, 0, 0.92, 0, 12).rotation.x = PI / 2;
        b(g, 0.26, 0.26, 0.02, M(k.sh(col, 0.7)), 0, 0.84, 0.255); b(g, 0.03, 0.22, 0.06, M('#e63946'), 0.17, 0.92, -0.1); b(g, 0.03, 0.08, 0.14, M('#e63946'), 0.17, 1, -0.06);
        break;
      }
      case 'trashcan': {
        const m = M(col, { metalness: 0.5, roughness: 0.4 }), dm = M(k.sh(col, 0.7), { metalness: 0.5, roughness: 0.4 });
        c(g, 0.28, 0.24, 0.75, m, 0, 0.375, 0, 14); for (const y of [0.2, 0.55]) c(g, 0.285, 0.285, 0.04, dm, 0, y, 0, 14);
        c(g, 0.31, 0.31, 0.06, m, 0, 0.78, 0, 14); b(g, 0.16, 0.05, 0.05, dm, 0, 0.84, 0);
        break;
      }
      case 'cone': {
        const m = M(col);
        b(g, 0.6, 0.05, 0.6, m, 0, 0.025, 0); c(g, 0.04, 0.24, 0.7, m, 0, 0.4, 0, 16); c(g, 0.105, 0.139, 0.12, W, 0, 0.48, 0, 16);
        break;
      }
      case 'hydrant': {
        const m = M(col), gy = M('#d0d4dc', { metalness: 0.5 });
        c(g, 0.2, 0.22, 0.08, m, 0, 0.04, 0, 12); c(g, 0.15, 0.16, 0.5, m, 0, 0.33, 0, 12); s(g, 0.15, m, 0, 0.58, 0); c(g, 0.04, 0.05, 0.08, m, 0, 0.75, 0, 8);
        c(g, 0.06, 0.06, 0.42, gy, 0, 0.42, 0, 10).rotation.z = PI / 2; c(g, 0.07, 0.07, 0.12, gy, 0, 0.38, 0.17, 10).rotation.x = PI / 2;
        break;
      }
      case 'fountain': {
        const st = M('#d8dce6', { roughness: 0.8 }), wa = M(col, { transparent: true, opacity: 0.75, roughness: 0.05, emissive: col, emissiveIntensity: 0.15 });
        c(g, 1.45, 1.5, 0.5, st, 0, 0.25, 0, 24); c(g, 1.28, 1.28, 0.04, wa, 0, 0.51, 0, 24); k.t(g, 1.37, 0.1, st, 0, 0.52, 0).rotation.x = PI / 2;
        c(g, 0.14, 0.2, 0.9, st, 0, 0.95, 0, 12); c(g, 0.55, 0.22, 0.25, st, 0, 1.45, 0, 16); c(g, 0.5, 0.5, 0.03, wa, 0, 1.58, 0, 16);
        c(g, 0.05, 0.07, 0.3, st, 0, 1.72, 0, 8); s(g, 0.12, wa, 0, 1.95, 0);
        for (let n = 0; n < 6; n++) { const a = n / 6 * PI * 2; s(g, 0.05, wa, Math.cos(a) * 0.62, 1.3, Math.sin(a) * 0.62); }
        break;
      }
      case 'campfire': {
        const st = M('#9aa3b5', { flatShading: true }), or = M('#ff6a00', { emissive: '#ff6a00', emissiveIntensity: 1.4 });
        c(g, 0.3, 0.3, 0.02, M('#3a3f4b'), 0, 0.01, 0, 12);
        for (let n = 0; n < 8; n++) { const a = n / 8 * PI * 2; i(g, 0.1, st, Math.cos(a) * 0.36, 0.07, Math.sin(a) * 0.36, 0); }
        for (let n = 0; n < 3; n++) { const q = c(g, 0.06, 0.06, 0.62, WOOD, 0, 0.1, 0, 7); q.rotation.z = PI / 2; q.rotation.y = n * PI / 3; }
        k.k(g, 0.2, 0.5, or, 0, 0.38, 0, 8); k.k(g, 0.12, 0.36, M('#ffd84d', { emissive: '#ffd84d', emissiveIntensity: 1.5 }), 0.05, 0.33, 0.04, 8); k.k(g, 0.09, 0.25, or, -0.1, 0.25, -0.06, 7);
        break;
      }
      case 'flag': {
        c(g, 0.12, 0.15, 0.1, DK, 0, 0.05, 0, 10); c(g, 0.03, 0.04, 2.8, HUB, 0, 1.4, 0, 8); s(g, 0.06, M('#ffd84d', { metalness: 0.6 }), 0, 2.84, 0);
        for (let n = 0; n < 3; n++) b(g, 0.32, 0.6, 0.03, M(col), 0.2 + n * 0.31, 2.45, Math.sin(n * 1.4) * 0.04).rotation.y = n % 2 ? 0.12 : -0.12;
        break;
      }
      case 'umbrella': {
        c(g, 0.2, 0.24, 0.06, DK, 0, 0.03, 0, 12); c(g, 0.03, 0.03, 1.9, W, 0, 0.95, 0, 8);
        k.k(g, 1, 0.45, M(col), 0, 1.75, 0, 8); k.t(g, 0.98, 0.03, W, 0, 1.53, 0).rotation.x = PI / 2; s(g, 0.05, W, 0, 2, 0);
        break;
      }
      case 'picnic': {
        const wd = M(col), wd2 = M(k.sh(col, 0.8));
        for (const x of [-0.3, 0, 0.3]) b(g, 0.28, 0.06, 1.6, wd, x, 0.72, 0);
        for (const sd of [-1, 1]) { b(g, 0.28, 0.06, 1.6, wd, sd * 0.75, 0.42, 0); for (const z of [-0.6, 0.6]) b(g, 0.07, 0.85, 0.07, wd2, sd * 0.35, 0.38, z).rotation.z = sd * 0.5; }
        for (const z of [-0.6, 0.6]) b(g, 1.7, 0.06, 0.07, wd2, 0, 0.38, z);
        b(g, 0.5, 0.01, 0.5, M('#e63946'), -0.05, 0.755, -0.2); c(g, 0.13, 0.11, 0.12, M('#c8935a'), 0.1, 0.81, 0.2, 10);
        break;
      }
      case 'swings': {
        const m = M(col, { metalness: 0.3, roughness: 0.5 }), seat = M('#e63946');
        for (const sx of [-1, 1]) for (const zz of [-1, 1]) c(g, 0.05, 0.05, 2.7, m, sx * 1.4, 1.275, zz * 0.45, 8).rotation.x = -zz * 0.34;
        c(g, 0.06, 0.06, 3, m, 0, 2.55, 0, 8).rotation.z = PI / 2;
        for (const x of [-0.6, 0.6]) { for (const r of [-0.2, 0.2]) c(g, 0.012, 0.012, 1.9, DK, x + r, 1.6, 0, 4); b(g, 0.5, 0.05, 0.22, seat, x, 0.65, 0); }
        break;
      }
      // ---- house & furniture ----
      case 'bookshelf': {
        const wd = M(col);
        for (const x of [-0.92, 0.92]) b(g, 0.08, 1.9, 0.5, wd, x, 0.95, 0);
        for (const y of [0.04, 0.66, 1.28, 1.88]) b(g, 1.92, 0.08, 0.5, wd, 0, y, 0);
        b(g, 1.84, 1.9, 0.04, M(k.sh(col, 0.7)), 0, 0.95, -0.23);
        for (const base of [0.08, 0.7, 1.32]) { let x = -0.86, n = Math.round(base * 10); while (x < 0.78) { const w = 0.08 + ((n * 7) % 4) * 0.02, h = 0.36 + ((n * 5) % 4) * 0.04; b(g, w, h, 0.36, M(BOOKS[n % 7]), x + w / 2, base + h / 2, 0.02); x += w + 0.01; if (n % 9 === 5) x += 0.15; n++; } }
        break;
      }
      case 'sofa': {
        const m = M(col, { roughness: 0.95 }), m2 = M(k.sh(col, 1.2), { roughness: 0.95 });
        b(g, 1.9, 0.35, 0.85, m, 0, 0.25, 0); b(g, 1.9, 0.5, 0.22, m, 0, 0.6, -0.32);
        for (const sd of [-1, 1]) { b(g, 0.2, 0.25, 0.85, m, sd * 0.85, 0.55, 0); b(g, 0.72, 0.14, 0.62, m2, sd * 0.37, 0.49, 0.07); b(g, 0.72, 0.36, 0.12, m2, sd * 0.37, 0.67, -0.16); for (const z of [-0.35, 0.35]) b(g, 0.06, 0.08, 0.06, WOOD, sd * 0.85, 0.04, z); }
        break;
      }
      case 'plant': {
        const tc = M('#c8643c'), lf = M(col);
        c(g, 0.22, 0.16, 0.35, tc, 0, 0.175, 0, 14); c(g, 0.24, 0.24, 0.06, tc, 0, 0.35, 0, 14); c(g, 0.2, 0.2, 0.02, M('#4a3220'), 0, 0.37, 0, 14);
        for (let n = 0; n < 7; n++) { const a = n / 7 * PI * 2, q = s(g, 0.12, lf, Math.cos(a) * 0.12, 0.6 + (n % 3) * 0.08, Math.sin(a) * 0.12); q.scale.set(0.6, 1.6, 0.35); q.rotation.z = -0.5; q.rotation.y = -a; }
        break;
      }
      case 'rug': {
        b(g, 1.9, 0.04, 2.8, M(col), 0, 0.02, 0); b(g, 1.7, 0.045, 2.6, M('#f5e6c8'), 0, 0.022, 0); b(g, 1.5, 0.05, 2.4, M(col), 0, 0.025, 0);
        b(g, 0.6, 0.055, 0.6, M('#ffd84d'), 0, 0.028, 0).rotation.y = PI / 4;
        break;
      }
      // ---- vehicles ----
      case 'car': {
        const bd = M(col, { roughness: 0.35, metalness: 0.25 }), gl = M('#1f2a44', { roughness: 0.1, metalness: 0.5 });
        b(g, 1.8, 0.55, 3.7, bd, 0, 0.62, 0); b(g, 1.6, 0.55, 1.9, bd, 0, 1.17, -0.25);
        b(g, 1.45, 0.48, 0.06, gl, 0, 1.17, 0.71); b(g, 1.45, 0.45, 0.06, gl, 0, 1.17, -1.21);
        for (const sd of [-1, 1]) { b(g, 0.06, 0.42, 1.65, gl, sd * 0.805, 1.18, -0.25); b(g, 0.07, 0.44, 0.08, bd, sd * 0.81, 1.18, -0.25); b(g, 0.32, 0.14, 0.05, LIGHT, sd * 0.6, 0.72, 1.86); b(g, 0.3, 0.12, 0.05, TAIL, sd * 0.62, 0.72, -1.86); }
        for (const x of [-0.85, 0.85]) for (const z of [-1.15, 1.15]) wheel(x, 0.36, z, 0.36, 0.26);
        b(g, 1.84, 0.16, 0.12, BUMP, 0, 0.44, 1.88); b(g, 1.84, 0.16, 0.12, BUMP, 0, 0.44, -1.88); b(g, 0.7, 0.16, 0.04, BUMP, 0, 0.66, 1.86); b(g, 0.36, 0.12, 0.02, W, 0, 0.5, -1.95);
        break;
      }
      case 'truck': {
        const bd = M(col, { roughness: 0.35, metalness: 0.25 });
        b(g, 1.6, 0.25, 4.7, DK, 0, 0.45, 0); b(g, 1.9, 1.5, 1.5, bd, 0, 1.2, 1.65);
        b(g, 1.6, 0.6, 0.06, GL, 0, 1.6, 2.41); for (const sd of [-1, 1]) { b(g, 0.06, 0.5, 0.8, GL, sd * 0.955, 1.62, 1.8); b(g, 0.3, 0.15, 0.05, LIGHT, sd * 0.65, 0.8, 2.41); b(g, 0.25, 0.15, 0.05, TAIL, sd * 0.8, 0.75, -2.36); }
        b(g, 2, 2.2, 3.2, M('#f2f4f8'), 0, 1.65, -0.75); b(g, 2.02, 0.25, 3.1, bd, 0, 1.1, -0.75);
        b(g, 1, 0.35, 0.05, BUMP, 0, 0.75, 2.41); b(g, 1.94, 0.18, 0.14, BUMP, 0, 0.45, 2.45);
        for (const x of [-0.85, 0.85]) for (const z of [1.7, -1.3, -2]) wheel(x, 0.42, z, 0.42, 0.3);
        break;
      }
      case 'bus': {
        const bd = M(col, { roughness: 0.4 });
        b(g, 2.5, 2.2, 6.8, bd, 0, 1.45, 0); b(g, 2.4, 0.1, 6.6, M(k.sh(col, 1.1)), 0, 2.6, 0); b(g, 2.54, 0.12, 6.84, DK, 0, 1.2, 0);
        for (const sd of [-1, 1]) { b(g, 0.06, 0.75, 5, GL, sd * 1.255, 1.85, -0.5); for (let n = 0; n < 6; n++) b(g, 0.07, 0.78, 0.1, bd, sd * 1.26, 1.85, -2.9 + n * 0.95); b(g, 0.36, 0.18, 0.05, LIGHT, sd * 0.9, 0.75, 3.41); b(g, 0.3, 0.18, 0.05, TAIL, sd * 0.95, 0.75, -3.41); }
        b(g, 2.2, 0.95, 0.06, GL, 0, 1.85, 3.41); b(g, 2, 0.7, 0.06, GL, 0, 1.9, -3.41); b(g, 0.06, 1.55, 0.85, GL, -1.256, 1.15, 2.55);
        b(g, 1.4, 0.25, 0.05, M('#ffb000', { emissive: '#ff9000', emissiveIntensity: 0.6 }), 0, 2.42, 3.41); b(g, 2.54, 0.2, 0.14, BUMP, 0, 0.45, 3.42);
        for (const x of [-1.1, 1.1]) for (const z of [-2.3, 2.3]) wheel(x, 0.45, z, 0.45, 0.32);
        break;
      }
      case 'motorbike': {
        const bd = M(col, { roughness: 0.3, metalness: 0.3 });
        for (const z of [-0.68, 0.68]) { k.t(g, 0.27, 0.08, TIRE, 0, 0.35, z).rotation.y = PI / 2; c(g, 0.08, 0.08, 0.18, HUB, 0, 0.35, z, 10).rotation.z = PI / 2; }
        b(g, 0.32, 0.26, 0.6, bd, 0, 0.75, 0.15); b(g, 0.3, 0.12, 0.55, DK, 0, 0.82, -0.32); b(g, 0.28, 0.25, 0.4, HUB, 0, 0.5, 0); b(g, 0.2, 0.06, 0.45, bd, 0, 0.68, -0.6);
        for (const x of [-0.09, 0.09]) c(g, 0.03, 0.03, 0.6, HUB, x, 0.62, 0.58, 6).rotation.x = -0.35;
        c(g, 0.02, 0.02, 0.6, DK, 0, 0.95, 0.45, 6).rotation.z = PI / 2; s(g, 0.08, LIGHT, 0, 0.85, 0.58); c(g, 0.04, 0.05, 0.6, HUB, 0.18, 0.42, -0.3, 8).rotation.x = PI / 2;
        break;
      }
      case 'tractor': {
        const bd = M(col, { roughness: 0.45 }), yl = M('#ffd84d');
        b(g, 0.9, 0.7, 1.4, bd, 0, 0.95, 0.55); b(g, 1.1, 0.4, 1.1, bd, 0, 0.85, -0.5); b(g, 0.6, 0.45, 0.05, DK, 0, 0.95, 1.26);
        for (const x of [-0.55, 0.55]) for (const z of [-0.95, 0.1]) b(g, 0.07, 0.8, 0.07, DK, x, 1.55, z);
        b(g, 1.3, 0.08, 1.25, bd, 0, 1.97, -0.42); b(g, 0.5, 0.1, 0.45, DK, 0, 1.1, -0.45); k.t(g, 0.15, 0.025, DK, 0, 1.45, 0.05).rotation.x = -1;
        for (const sd of [-1, 1]) { c(g, 0.62, 0.62, 0.4, TIRE, sd * 0.8, 0.62, -0.6, 18).rotation.z = PI / 2; c(g, 0.3, 0.3, 0.42, yl, sd * 0.8, 0.62, -0.6, 12).rotation.z = PI / 2; c(g, 0.35, 0.35, 0.25, TIRE, sd * 0.6, 0.35, 0.95, 14).rotation.z = PI / 2; c(g, 0.17, 0.17, 0.27, yl, sd * 0.6, 0.35, 0.95, 10).rotation.z = PI / 2; s(g, 0.06, LIGHT, sd * 0.3, 1.15, 1.26); }
        c(g, 0.05, 0.05, 0.7, DK, 0.3, 1.6, 0.9, 8);
        break;
      }
      case 'boat': {
        const hull = [[-0.8, -1.9], [0.8, -1.9], [0.8, 0.7], [0, 1.95], [-0.8, 0.7]], deck = [[-0.7, -1.8], [0.7, -1.8], [0.7, 0.65], [0, 1.75], [-0.7, 0.65]];
        k.slab(g, hull, 0.55, M(col, { roughness: 0.4 }), 0, 0, 0); k.slab(g, hull, 0.15, M('#e63946'), 0, -0.002, 0).scale.set(1.02, 1, 1.01);
        k.slab(g, deck, 0.05, M('#c8935a'), 0, 0.55, 0);
        b(g, 1.1, 0.45, 1, W, 0, 0.82, -0.3); b(g, 1.1, 0.35, 0.05, GL, 0, 1.05, 0.25).rotation.x = -0.4;
        b(g, 1, 0.2, 0.35, M('#3b82f6'), 0, 0.7, -1.4); b(g, 0.3, 0.45, 0.25, DK, 0, 0.55, -2);
        break;
      }
      case 'plane': {
        const bd = M('#f4f6fa', { roughness: 0.4 }), ac = M(col, { roughness: 0.4 });
        c(g, 0.42, 0.32, 4.6, bd, 0, 0.9, 0, 16).rotation.x = PI / 2; s(g, 0.42, bd, 0, 0.9, 2.3).scale.set(1, 1, 0.9);
        c(g, 0.405, 0.39, 1, ac, 0, 0.9, -0.3, 16).rotation.x = PI / 2;
        b(g, 5.8, 0.1, 1.1, ac, 0, 0.75, 0.4); b(g, 2, 0.08, 0.6, ac, 0, 1, -2.1); b(g, 0.08, 0.75, 0.7, ac, 0, 1.35, -2.1);
        s(g, 0.3, GL, 0, 1.22, 1.2).scale.set(1, 0.8, 1.5);
        for (const sd of [-1, 1]) for (let n = 0; n < 4; n++) s(g, 0.06, GL, sd * 0.37, 1, 0.5 - n * 0.45);
        c(g, 0.1, 0.12, 0.2, DK, 0, 0.9, 2.72, 10).rotation.x = PI / 2;
        const pr = k.group(g, 0, 0.9, 2.82); g.userData.turn = pr; b(pr, 0.12, 1.3, 0.04, DK, 0, 0, 0); b(pr, 1.3, 0.12, 0.04, DK, 0, 0, 0);
        for (const [x, z] of [[0.6, 0.6], [-0.6, 0.6], [0, -1.9]]) { c(g, 0.04, 0.04, 0.45, DK, x, 0.4, z, 6); c(g, 0.15, 0.15, 0.1, TIRE, x, 0.15, z, 12).rotation.z = PI / 2; }
        break;
      }
      case 'rocket': {
        const bd = M('#f4f6fa', { roughness: 0.35 }), ac = M(col);
        c(g, 0.55, 0.6, 3.2, bd, 0, 2.1, 0, 20); k.k(g, 0.55, 1.5, ac, 0, 4.45, 0, 20); s(g, 0.06, ac, 0, 5.2, 0); c(g, 0.565, 0.575, 0.25, ac, 0, 3.4, 0, 20);
        c(g, 0.22, 0.22, 0.06, GL, 0, 2.9, 0.56, 16).rotation.x = PI / 2; k.t(g, 0.22, 0.04, HUB, 0, 2.9, 0.58);
        for (let n = 0; n < 4; n++) { const a = n * PI / 2 + PI / 4; b(g, 0.06, 1.2, 0.6, ac, Math.sin(a) * 0.75, 0.6, Math.cos(a) * 0.75).rotation.y = a; }
        c(g, 0.3, 0.42, 0.5, DK, 0, 0.35, 0, 16);
        break;
      }
      // ---- castle & space ----
      case 'gate': {
        const st = M(col, { roughness: 0.95, flatShading: true }), dk = M(k.sh(col, 0.7), { roughness: 0.95 });
        for (const sx of [-1, 1]) { b(g, 0.9, 3.6, 1, st, sx * 1.05, 1.8, 0); b(g, 0.95, 0.12, 1.05, dk, sx * 1.05, 0.06, 0); s(g, 0.08, LIGHT, sx * 0.75, 2.3, 0.56); b(g, 0.06, 0.25, 0.1, WOOD, sx * 0.75, 2.12, 0.53); }
        b(g, 1.25, 0.6, 1, st, 0, 3.3, 0); b(g, 3, 0.1, 1.06, dk, 0, 3.0, 0);
        for (const x of [-1.27, -0.63, 0, 0.63, 1.27]) b(g, 0.42, 0.4, 1.02, st, x, 3.8, 0);
        for (let n = 0; n < 4; n++) { const x = -0.45 + n * 0.3; b(g, 0.05, 0.5, 0.05, DK, x, 2.8, 0); k.k(g, 0.05, 0.14, DK, x, 2.48, 0, 4).rotation.x = PI; }
        b(g, 1.2, 0.05, 0.05, DK, 0, 2.75, 0);
        for (const sx of [-1, 1]) b(g, 0.07, 2.9, 0.58, WOOD, sx * 0.62, 1.45, 0.78).rotation.y = sx * 0.25;
        break;
      }
      case 'throne': {
        const fr = M(col, { roughness: 0.5 }), GOLD = M('#ffd84d', { metalness: 0.6, roughness: 0.3 });
        b(g, 0.8, 0.45, 0.7, fr, 0, 0.225, 0); b(g, 0.7, 0.1, 0.6, M('#e63946'), 0, 0.5, 0.02); b(g, 0.8, 1.4, 0.12, fr, 0, 1.15, -0.3); b(g, 0.62, 1.05, 0.04, M('#e63946'), 0, 1.1, -0.235);
        for (const sx of [-1, 1]) { b(g, 0.1, 0.25, 0.7, GOLD, sx * 0.4, 0.6, 0); s(g, 0.06, GOLD, sx * 0.4, 0.74, 0.33); }
        for (const x of [-0.3, 0, 0.3]) k.k(g, 0.07, x ? 0.18 : 0.26, GOLD, x, x ? 1.94 : 1.98, -0.3, 6);
        b(g, 0.82, 0.06, 0.14, GOLD, 0, 1.84, -0.3); s(g, 0.07, M('#3fc6d9', { emissive: '#3fc6d9', emissiveIntensity: 0.6 }), 0, 1.58, -0.22);
        break;
      }
      case 'banner': {
        const GOLD = M('#ffd84d', { metalness: 0.6, roughness: 0.3 }), cl = M(col, { side: k.THREE.DoubleSide });
        c(g, 0.04, 0.05, 2.95, WOOD, 0, 1.47, -0.1, 8); c(g, 0.03, 0.03, 0.95, WOOD, 0, 2.8, -0.08, 6).rotation.z = PI / 2; s(g, 0.07, GOLD, 0, 3.0, -0.1);
        b(g, 0.8, 1.5, 0.03, cl, 0, 2.03, -0.06);
        for (const sx of [-1, 1]) b(g, 0.42, 0.3, 0.03, cl, sx * 0.2, 1.22, -0.06).rotation.z = sx * 0.45;
        b(g, 0.8, 0.06, 0.04, GOLD, 0, 2.76, -0.05); s(g, 0.16, GOLD, 0, 2.15, -0.04).scale.set(1, 1, 0.2); k.k(g, 0.1, 0.22, GOLD, 0, 2.15, -0.01, 3).rotation.x = PI / 2;
        break;
      }
      case 'cannon': {
        const mt = M(col, { metalness: 0.5, roughness: 0.4 });
        const br = c(g, 0.15, 0.22, 1.4, mt, 0, 0.62, 0.15, 16); br.rotation.x = PI / 2 - 0.22; k.t(g, 0.17, 0.04, mt, 0, 0.77, 0.83).rotation.x = -0.22; s(g, 0.2, mt, 0, 0.5, -0.55);
        b(g, 0.42, 0.28, 1.1, WOOD, 0, 0.32, -0.1);
        for (const sx of [-1, 1]) { c(g, 0.28, 0.28, 0.07, M('#6b3f1f'), sx * 0.3, 0.28, 0.1, 14).rotation.z = PI / 2; c(g, 0.08, 0.08, 0.08, mt, sx * 0.3, 0.28, 0.1, 8).rotation.z = PI / 2; }
        for (const [x, y, z] of [[-0.18, 0.1, -0.8], [0.06, 0.1, -0.8], [-0.06, 0.28, -0.8]]) s(g, 0.1, DK, x, y, z);
        break;
      }
      case 'armor': {
        const MT = M('#c9ced8', { metalness: 0.7, roughness: 0.3 }), MD = M('#8a93a6', { metalness: 0.6, roughness: 0.4 }), cl = M(col);
        b(g, 0.7, 0.15, 0.7, M('#9aa3b5', { roughness: 0.95 }), 0, 0.075, 0);
        for (const sx of [-1, 1]) { b(g, 0.14, 0.7, 0.16, MD, sx * 0.11, 0.5, 0); s(g, 0.13, MT, sx * 0.28, 1.38, 0); b(g, 0.11, 0.5, 0.12, MD, sx * 0.31, 1.08, 0); }
        b(g, 0.45, 0.55, 0.28, MT, 0, 1.13, 0); b(g, 0.46, 0.08, 0.29, cl, 0, 0.9, 0);
        c(g, 0.15, 0.15, 0.28, MT, 0, 1.6, 0, 14); k.half(g, 0.15, MT, 0, 1.74, 0); b(g, 0.2, 0.03, 0.02, DK, 0, 1.63, 0.15); k.k(g, 0.05, 0.3, cl, 0, 1.98, -0.03, 6);
        b(g, 0.05, 0.85, 0.025, MT, 0.33, 0.75, 0.16); b(g, 0.24, 0.04, 0.05, M('#ffd84d', { metalness: 0.6 }), 0.33, 1.15, 0.16); b(g, 0.04, 0.16, 0.04, WOOD, 0.33, 1.25, 0.16);
        b(g, 0.34, 0.46, 0.05, cl, -0.35, 1.02, 0.12); b(g, 0.06, 0.4, 0.06, M('#ffd84d', { metalness: 0.6 }), -0.35, 1.02, 0.15);
        break;
      }
      case 'cauldron': {
        const pot = M('#2b2f3a', { metalness: 0.4, roughness: 0.5 }), liq = M(col, { emissive: col, emissiveIntensity: 0.8, roughness: 0.3 });
        s(g, 0.38, pot, 0, 0.38, 0).scale.set(1, 0.8, 1); k.t(g, 0.33, 0.05, pot, 0, 0.6, 0).rotation.x = PI / 2; c(g, 0.31, 0.31, 0.02, liq, 0, 0.6, 0, 18);
        for (let n = 0; n < 3; n++) { const a = n / 3 * PI * 2; b(g, 0.06, 0.16, 0.06, pot, Math.cos(a) * 0.26, 0.06, Math.sin(a) * 0.26); }
        for (const [x, z, r] of [[0.1, 0.05, 0.06], [-0.12, -0.08, 0.045], [0.02, -0.15, 0.035]]) s(g, r, liq, x, 0.64, z);
        break;
      }
      case 'portal': {
        const st = M('#9aa3b5', { flatShading: true, roughness: 0.95 }), glow = M(col, { emissive: col, emissiveIntensity: 1, transparent: true, opacity: 0.7, side: k.THREE.DoubleSide });
        b(g, 1.9, 0.15, 0.7, st, 0, 0.075, 0);
        for (let n = 0; n < 12; n++) { const a = n / 12 * PI * 2; i(g, 0.24, st, Math.sin(a) * 0.8, 1.55 + Math.cos(a) * 1.25, 0, 0); }
        const ov = k.group(g, 0, 1.55, 0); ov.scale.set(1, 1.6, 1); const sw = k.group(ov, 0, 0, 0); g.userData.turn = sw;
        k.disc(sw, 0.66, 0, glow, 0, 0, 0).rotation.x = 0;
        const arm = M('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.8 });
        for (let n = 0; n < 3; n++) { const a = n / 3 * PI * 2; for (let m = 1; m <= 3; m++) s(sw, 0.035 + m * 0.012, arm, Math.cos(a + m * 0.5) * m * 0.17, Math.sin(a + m * 0.5) * m * 0.17, 0.02); }
        break;
      }
      case 'ufo': {
        const MT = M('#c9ced8', { metalness: 0.7, roughness: 0.25 }), cl = M(col, { emissive: col, emissiveIntensity: 0.7 });
        s(g, 1, MT, 0, 0.42, 0).scale.set(1.45, 0.2, 1.45); k.half(g, 0.62, M('#9fd8ff', { roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.75 }), 0, 0.5, 0);
        c(g, 0.55, 0.65, 0.14, cl, 0, 0.24, 0, 20); s(g, 0.18, M('#8ee05a'), 0, 0.62, 0); for (const sx of [-1, 1]) s(g, 0.05, DK, sx * 0.07, 0.68, 0.14);
        const rl = k.group(g, 0, 0.43, 0); rl.rotation.x = -PI / 2; const rt = k.group(rl, 0, 0, 0); g.userData.turn = rt;
        for (let n = 0; n < 10; n++) { const a = n / 10 * PI * 2; s(rt, 0.08, n % 2 ? LIGHT : cl, Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0); }
        break;
      }
      case 'planet': {
        const pl = M(col, { roughness: 0.6 }), dk = M(k.sh(col, 0.75), { roughness: 0.6 });
        s(g, 0.65, pl, 0, 1, 0); for (const [x, y, z, r] of [[0.3, 1.3, 0.45, 0.16], [-0.45, 0.85, 0.35, 0.12], [0.1, 0.7, -0.55, 0.18]]) s(g, r, dk, x, y, z).scale.set(1, 0.5, 1);
        const rg = k.t(g, 0.88, 0.07, M('#f5e6c8', { roughness: 0.5 }), 0, 1, 0); rg.rotation.x = PI / 2 - 0.4; rg.scale.z = 0.25;
        s(g, 0.12, M('#d8dce6'), 0.82, 1.65, 0.25);
        break;
      }
      case 'satdish': {
        const MT = M('#9aa3b5', { metalness: 0.5, roughness: 0.4 });
        c(g, 0.32, 0.42, 0.3, MT, 0, 0.15, 0, 14); c(g, 0.07, 0.07, 0.95, MT, 0, 0.75, 0, 8);
        const dg = k.group(g, 0, 1.25, 0.05); dg.rotation.x = 0.85;
        k.half(dg, 0.72, M('#f4f6fa', { side: k.THREE.DoubleSide, roughness: 0.4 }), 0, 0, 0).scale.set(1, -0.32, 1);
        c(dg, 0.015, 0.015, 0.6, DK, 0, 0.3, 0, 6); s(dg, 0.06, M(col, { emissive: col, emissiveIntensity: 0.8 }), 0, 0.6, 0);
        break;
      }
      case 'rover': {
        const bd = M('#f4f6fa', { roughness: 0.4 }), cl = M(col);
        b(g, 1.3, 0.32, 2, bd, 0, 0.5, 0); b(g, 1.32, 0.08, 2.02, cl, 0, 0.36, 0);
        for (const sx of [-1, 1]) for (const z of [-0.75, 0, 0.75]) wheel(sx * 0.75, 0.22, z, 0.22, 0.18);
        b(g, 1.5, 0.04, 1.1, M('#2a4a9a', { metalness: 0.4, roughness: 0.3 }), 0, 0.72, -0.4); c(g, 0.03, 0.03, 0.25, DK, 0, 0.78, 0.6, 6);
        b(g, 0.34, 0.14, 0.16, cl, 0, 0.9, 0.62); for (const sx of [-1, 1]) s(g, 0.045, GL, sx * 0.08, 0.9, 0.71);
        break;
      }
      case 'moonbase': {
        const wh = M('#f4f6fa', { roughness: 0.4 }), cl = M(col), MT = M('#9aa3b5', { metalness: 0.5, roughness: 0.4 });
        c(g, 1.42, 1.48, 0.16, MT, 0, 0.08, 0, 24); k.half(g, 1.3, wh, 0, 0.14, 0).scale.y = 1.25;
        for (const a of [-0.9, -0.3, 0.3, 0.9, PI - 0.5, PI + 0.5]) s(g, 0.13, GL, Math.sin(a) * 1.16, 0.9, Math.cos(a) * 1.16).scale.set(1, 1, 0.5);
        b(g, 0.64, 0.86, 0.5, cl, 0, 0.5, 1.15); b(g, 0.46, 0.72, 0.52, DK, 0, 0.45, 1.16);
        c(g, 0.02, 0.02, 0.45, DK, 0.45, 1.75, -0.35, 6); s(g, 0.05, TAIL, 0.45, 1.98, -0.35);
        break;
      }
      // ---- pack 2: home, sports, city, sci-fi, underwater ----
      case 'tv': {
        const bd = M(col, { roughness: 0.4 });
        b(g, 1.8, 0.5, 0.6, M('#8b5a2b'), 0, 0.25, 0); b(g, 1.7, 0.05, 0.55, M('#a8703f'), 0, 0.52, 0);
        b(g, 0.3, 0.06, 0.25, bd, 0, 0.56, 0); b(g, 0.08, 0.25, 0.08, bd, 0, 0.7, -0.02);
        b(g, 1.6, 0.95, 0.07, bd, 0, 1.3, 0); b(g, 1.48, 0.83, 0.02, M('#3b82f6', { emissive: '#3fc6d9', emissiveIntensity: 0.55, roughness: 0.2 }), 0, 1.3, 0.04);
        for (const [x, y, c2] of [[-0.4, 1.4, '#ffd84d'], [0.3, 1.2, '#8ee05a'], [0, 1.5, '#ffffff']]) s(g, 0.08, M(c2, { emissive: c2, emissiveIntensity: 0.6 }), x, y, 0.055).scale.z = 0.2;
        break;
      }
      case 'fridge': {
        const bd = M(col, { roughness: 0.3 }), hd = M('#9aa3b5', { metalness: 0.6, roughness: 0.3 });
        b(g, 0.9, 1.9, 0.85, bd, 0, 0.95, 0); b(g, 0.92, 0.02, 0.87, M('#c9ced8'), 0, 1.25, 0);
        for (const [y, hh] of [[1.55, 0.4], [0.75, 0.6]]) b(g, 0.05, hh, 0.06, hd, 0.35, y, 0.45);
        for (const [x, y, c2] of [[-0.2, 1.6, '#e63946'], [0, 1.45, '#ffd84d'], [-0.1, 0.9, '#3b82f6']]) b(g, 0.12, 0.12, 0.02, M(c2), x, y, 0.43);
        break;
      }
      case 'piano': {
        const bd = M(col, { roughness: 0.25, metalness: 0.1 });
        b(g, 1.8, 1.3, 0.55, bd, 0, 0.75, -0.15); b(g, 1.8, 0.1, 0.4, bd, 0, 0.75, 0.3);
        b(g, 1.66, 0.04, 0.24, W, 0, 0.82, 0.32); for (let n = 0; n < 11; n++) if (n % 7 !== 2 && n % 7 !== 6) b(g, 0.07, 0.05, 0.14, DK, -0.7 + n * 0.14 + 0.07, 0.85, 0.27);
        for (const x of [-0.8, 0.8]) b(g, 0.1, 0.7, 0.1, bd, x, 0.35, 0.4);
        b(g, 0.6, 0.35, 0.03, M('#f5e6c8'), 0, 1.2, 0.13).rotation.x = -0.2; b(g, 0.8, 0.45, 0.35, bd, 0, 0.22, 0.75 + 0.1);
        break;
      }
      case 'bathtub': {
        const bd = M(col, { roughness: 0.3 }), wa = M('#9fd8ff', { transparent: true, opacity: 0.75, roughness: 0.05 });
        b(g, 1.8, 0.45, 0.85, bd, 0, 0.32, 0); b(g, 1.6, 0.02, 0.65, wa, 0, 0.48, 0);
        for (const [x, z] of [[-0.75, -0.3], [0.75, -0.3], [-0.75, 0.3], [0.75, 0.3]]) s(g, 0.08, M('#ffd84d', { metalness: 0.6 }), x, 0.07, z);
        c(g, 0.03, 0.03, 0.3, M('#c9ced8', { metalness: 0.7, roughness: 0.2 }), -0.82, 0.68, 0, 8); b(g, 0.04, 0.04, 0.15, M('#c9ced8', { metalness: 0.7 }), -0.82, 0.82, 0.07);
        for (const [x, z, r] of [[0.3, 0.1, 0.1], [0.45, -0.1, 0.08], [0.15, -0.15, 0.07]]) s(g, r, W, x, 0.5, z);
        s(g, 0.07, M('#ffd84d'), -0.3, 0.53, 0.1); s(g, 0.04, M('#f26b3a'), -0.24, 0.55, 0.12);
        break;
      }
      case 'clock': {
        const wd = M(col), GOLD = M('#ffd84d', { metalness: 0.6, roughness: 0.3 });
        b(g, 0.6, 1.9, 0.45, wd, 0, 0.95, 0); b(g, 0.7, 0.12, 0.5, wd, 0, 1.94, 0); b(g, 0.7, 0.1, 0.5, wd, 0, 0.05, 0);
        c(g, 0.22, 0.22, 0.03, W, 0, 1.58, 0.23, 20).rotation.x = PI / 2; k.t(g, 0.22, 0.025, GOLD, 0, 1.58, 0.24);
        b(g, 0.02, 0.15, 0.02, DK, 0, 1.63, 0.26); b(g, 0.11, 0.02, 0.02, DK, 0.05, 1.58, 0.26);
        b(g, 0.36, 0.8, 0.02, M('#9fd8ff', { transparent: true, opacity: 0.5, roughness: 0.1 }), 0, 0.85, 0.23); c(g, 0.015, 0.015, 0.55, GOLD, 0, 1.0, 0.18, 6); c(g, 0.09, 0.09, 0.03, GOLD, 0, 0.7, 0.18, 14).rotation.x = PI / 2;
        break;
      }
      case 'soccer': {
        const pst = M(col, { roughness: 0.4 }), net = M('#ffffff', { transparent: true, opacity: 0.35, side: k.THREE.DoubleSide });
        for (const x of [-1.4, 1.4]) c(g, 0.06, 0.06, 1.8, pst, x, 0.9, 0.35, 10); c(g, 0.06, 0.06, 2.86, pst, 0, 1.8, 0.35, 10).rotation.z = PI / 2;
        b(g, 2.8, 1.8, 0.01, net, 0, 0.9, -0.4); for (const x of [-1.4, 1.4]) b(g, 0.01, 1.8, 0.75, net, x, 0.9, -0.03); b(g, 2.8, 0.01, 0.75, net, 0, 1.8, -0.03);
        for (let n = 1; n < 9; n++) b(g, 0.015, 1.8, 0.015, pst, -1.4 + n * 0.31, 0.9, -0.4);
        break;
      }
      case 'hoop': {
        const pole = M('#3a3f4b', { metalness: 0.5, roughness: 0.4 });
        b(g, 0.6, 0.12, 0.6, pole, 0, 0.06, 0); c(g, 0.06, 0.06, 2.5, pole, 0, 1.3, -0.1, 10);
        b(g, 0.9, 0.6, 0.04, W, 0, 2.6, 0); b(g, 0.35, 0.25, 0.045, M(col), 0, 2.5, 0.005);
        k.t(g, 0.2, 0.025, M(col), 0, 2.35, 0.25).rotation.x = PI / 2; k.k(g, 0.2, 0.35, M('#ffffff', { transparent: true, opacity: 0.6, wireframe: true }), 0, 2.17, 0.25, 10).rotation.x = PI;
        break;
      }
      case 'ball': {
        s(g, 0.42, M(col, { roughness: 0.5 }), 0, 0.42, 0);
        for (const [x, y, z] of [[0, 0.84, 0], [0.4, 0.42, 0], [-0.4, 0.42, 0], [0, 0.42, 0.4], [0, 0.42, -0.4], [0, 0.0, 0]]) { const q = s(g, 0.12, DK, x * 0.97, y === 0.84 ? 0.82 : y === 0 ? 0.02 : 0.42, z * 0.97); q.scale.set(1, 1, 1); }
        break;
      }
      case 'trampoline': {
        const fr = M('#c9ced8', { metalness: 0.5, roughness: 0.3 });
        k.t(g, 0.92, 0.07, M(col), 0, 0.42, 0).rotation.x = PI / 2; c(g, 0.86, 0.86, 0.03, DK, 0, 0.41, 0, 24);
        for (let n = 0; n < 6; n++) { const a = n / 6 * PI * 2; c(g, 0.03, 0.03, 0.42, fr, Math.cos(a) * 0.88, 0.2, Math.sin(a) * 0.88, 6); }
        break;
      }
      case 'firetruck': {
        const bd = M(col, { roughness: 0.4 }), ch = M('#c9ced8', { metalness: 0.6, roughness: 0.3 });
        b(g, 1.8, 0.9, 1.6, bd, 0, 0.85, 1.55); b(g, 1.82, 0.42, 0.06, GL, 0, 1.05, 2.36); b(g, 1.8, 1.0, 3.1, bd, 0, 0.9, -0.8); b(g, 1.82, 0.08, 3.12, W, 0, 0.8, -0.8);
        for (const z of [1.7, 0.7, -0.6, -1.7]) wheel(z > 1 ? 0.92 : 0.92, 0.38, z, 0.38, 0.28), wheel(-0.92, 0.38, z, 0.38, 0.28);
        const ld = k.group(g, 0, 1.45, -0.6); ld.rotation.x = -0.12; for (const x of [-0.3, 0.3]) b(ld, 0.06, 0.06, 2.8, ch, x, 0, 0); for (let n = 0; n < 9; n++) b(ld, 0.6, 0.04, 0.04, ch, 0, 0, -1.3 + n * 0.32);
        b(g, 0.6, 0.12, 0.3, M('#e63946', { emissive: '#ff2020', emissiveIntensity: 0.8 }), -0.3, 1.36, 1.6); b(g, 0.6, 0.12, 0.3, M('#3b82f6', { emissive: '#3b82f6', emissiveIntensity: 0.8 }), 0.3, 1.36, 1.6);
        for (const x of [-0.6, 0.6]) b(g, 0.3, 0.16, 0.05, LIGHT, x, 0.62, 2.36); c(g, 0.12, 0.12, 0.3, ch, 0.95, 0.9, -1.4, 10).rotation.z = PI / 2;
        break;
      }
      case 'scooter': {
        const bd = M(col, { roughness: 0.4 });
        b(g, 0.2, 0.06, 0.75, bd, 0, 0.14, 0); wheel(0, 0.1, 0.38, 0.1, 0.06); wheel(0, 0.1, -0.38, 0.1, 0.06);
        const st2 = c(g, 0.025, 0.025, 0.85, bd, 0, 0.55, 0.36, 8); st2.rotation.x = -0.12; c(g, 0.02, 0.02, 0.4, DK, 0, 0.96, 0.31, 6).rotation.z = PI / 2;
        break;
      }
      case 'console': {
        const bd = M('#3a3f4b', { metalness: 0.4, roughness: 0.4 }), gl = M(col, { emissive: col, emissiveIntensity: 0.8, roughness: 0.2 });
        b(g, 1.8, 0.75, 0.7, bd, 0, 0.375, -0.05); const top = b(g, 1.8, 0.1, 0.6, bd, 0, 0.8, 0.05); top.rotation.x = 0.35;
        b(g, 1.5, 0.02, 0.4, M('#17153a'), 0, 0.85, 0.08).rotation.x = 0.35;
        for (let n = 0; n < 8; n++) { const c2 = ['#e63946', '#ffd84d', '#2fbf71', '#3fc6d9'][n % 4]; s(g, 0.04, M(c2, { emissive: c2, emissiveIntensity: 0.9 }), -0.6 + n * 0.17, 0.87, 0.18); }
        b(g, 1.2, 0.6, 0.05, bd, 0, 1.0, -0.38).rotation.x = -0.1; b(g, 1.1, 0.5, 0.02, gl, 0, 1.0, -0.35).rotation.x = -0.1;
        break;
      }
      case 'holotable': {
        const bd = M('#3a3f4b', { metalness: 0.4, roughness: 0.4 }), gl = M(col, { emissive: col, emissiveIntensity: 1, transparent: true, opacity: 0.55 });
        c(g, 0.9, 0.7, 0.55, bd, 0, 0.27, 0, 20); c(g, 0.85, 0.85, 0.03, gl, 0, 0.56, 0, 24);
        const hg = k.group(g, 0, 0.9, 0); hg.rotation.x = -PI / 2; const sp = k.group(hg, 0, 0, 0); g.userData.turn = sp;
        s(sp, 0.25, gl, 0, 0, 0); k.t(sp, 0.42, 0.015, gl, 0, 0, 0); s(sp, 0.06, gl, 0.42, 0, 0);
        break;
      }
      case 'core': {
        const bd = M('#3a3f4b', { metalness: 0.5, roughness: 0.35 }), gl = M(col, { emissive: col, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 });
        c(g, 0.4, 0.45, 0.25, bd, 0, 0.12, 0, 12); c(g, 0.4, 0.4, 0.2, bd, 0, 1.88, 0, 12);
        c(g, 0.22, 0.22, 1.5, gl, 0, 1.0, 0, 16); for (const x of [-0.32, 0.32]) b(g, 0.06, 1.5, 0.06, bd, x, 1, 0); for (const y of [0.55, 1.0, 1.45]) k.t(g, 0.26, 0.03, bd, 0, y, 0).rotation.x = PI / 2;
        break;
      }
      case 'coral': {
        const cm = M(col, { roughness: 0.7 }), c2 = M(k.sh(col, 1.25), { roughness: 0.7 });
        s(g, 0.18, M('#9aa3b5', { flatShading: true }), 0, 0.05, 0).scale.y = 0.5;
        for (const [x, z, h2, a, m2] of [[0, 0, 0.7, 0, cm], [0.15, 0.1, 0.5, 0.4, c2], [-0.15, 0.05, 0.55, -0.45, cm], [0.05, -0.15, 0.45, 0.3, c2]]) { const q = c(g, 0.05, 0.07, h2, m2, x, h2 / 2, z, 8); q.rotation.z = a; s(g, 0.07, m2, x - Math.sin(a) * h2 * 0.5, h2 * Math.cos(a) * 0.98, z); }
        break;
      }
      case 'seaweed': {
        const sm = M(col, { side: k.THREE.DoubleSide, roughness: 0.8 }), s2 = M(k.sh(col, 0.75), { side: k.THREE.DoubleSide });
        for (let n = 0; n < 5; n++) { const x = -0.25 + n * 0.12, hh = 1.2 + (n % 3) * 0.3; for (let m2 = 0; m2 < 4; m2++) { const q = b(g, 0.09, hh / 4 + 0.03, 0.02, n % 2 ? sm : s2, x + Math.sin(m2 * 1.3 + n) * 0.05, hh / 8 + m2 * hh / 4, (n % 2) * 0.1 - 0.05); q.rotation.z = Math.sin(m2 + n) * 0.25; } }
        break;
      }
      case 'shell': {
        const sm = M(col, { roughness: 0.5 });
        for (let n = 0; n < 7; n++) { const a = -0.9 + n * 0.3; const q = b(g, 0.06, 0.03, 0.34, sm, Math.sin(a) * 0.12, 0.05, Math.cos(a) * 0.12 - 0.05); q.rotation.y = a; q.rotation.x = 0.15; }
        s(g, 0.16, M(k.sh(col, 0.9)), 0, 0.04, 0.05).scale.set(1.2, 0.35, 1);
        break;
      }
      case 'starfish': {
        const sm = M(col, { roughness: 0.6 });
        for (let n = 0; n < 5; n++) { const a = n / 5 * PI * 2, arm = k.group(g, 0, 0.04, 0); arm.rotation.y = a; const q = k.k(arm, 0.09, 0.34, sm, 0, 0, 0.2, 6); q.rotation.x = PI / 2; q.scale.set(1, 1, 0.45); s(arm, 0.025, M(k.sh(col, 1.3)), 0, 0.03, 0.14); }
        s(g, 0.1, sm, 0, 0.04, 0).scale.y = 0.4;
        break;
      }
      case 'fishes': {
        const sw = k.group(g, 0, 0.5, 0); sw.rotation.x = -PI / 2; const rt = k.group(sw, 0, 0, 0); g.userData.turn = rt;
        for (let n = 0; n < 7; n++) { const a = n / 7 * PI * 2, r = 0.55 + (n % 2) * 0.25, fm = M(n % 3 ? col : '#3fc6d9'), fg = k.group(rt, Math.cos(a) * r, Math.sin(a) * r, (n % 3 - 1) * 0.12); fg.rotation.z = a + PI; s(fg, 0.1, fm, 0, 0, 0).scale.set(0.6, 1.2, 0.6); k.k(fg, 0.07, 0.1, fm, 0, -0.15, 0, 4).rotation.x = PI; s(fg, 0.02, DK, 0.04, 0.07, 0.03); }
        break;
      }
      case 'jelly': {
        const jm = M(col, { emissive: col, emissiveIntensity: 0.6, transparent: true, opacity: 0.7 });
        k.half(g, 0.3, jm, 0, 0.55, 0).scale.y = 0.8; for (let n = 0; n < 6; n++) { const a = n / 6 * PI * 2, q = b(g, 0.03, 0.45, 0.03, jm, Math.cos(a) * 0.16, 0.33, Math.sin(a) * 0.16); q.rotation.z = Math.sin(a * 3) * 0.2; }
        break;
      }
      case 'anchor': {
        const am = M(col, { metalness: 0.6, roughness: 0.4 });
        c(g, 0.06, 0.06, 1.5, am, 0, 0.95, 0, 10); k.t(g, 0.14, 0.04, am, 0, 1.82, 0); b(g, 0.6, 0.08, 0.08, am, 0, 1.45, 0);
        const ar = k.t(g, 0.45, 0.06, am, 0, 0.6, 0); ar.rotation.z = PI; ar.scale.y = 1; (ar.geometry && 0);
        for (const sx of [-1, 1]) { const q = k.k(g, 0.1, 0.22, am, sx * 0.46, 0.7, 0, 4); q.rotation.z = -sx * 0.4; }
        break;
      }
      case 'sub': {
        const bd = M(col, { roughness: 0.35, metalness: 0.2 });
        s(g, 1, bd, 0, 0.95, 0).scale.set(0.8, 0.75, 1.9); b(g, 0.5, 0.6, 0.9, bd, 0, 1.75, 0.1); c(g, 0.04, 0.04, 0.5, DK, 0.1, 2.25, 0.4, 6); b(g, 0.04, 0.04, 0.2, DK, 0.1, 2.48, 0.5);
        for (const z of [0.9, 0.2, -0.5]) { c(g, 0.18, 0.18, 0.06, M('#c9ced8', { metalness: 0.6 }), 0.8, 1.0, z, 16).rotation.z = PI / 2; c(g, 0.13, 0.13, 0.07, GL, 0.8, 1.0, z, 16).rotation.z = PI / 2; c(g, 0.18, 0.18, 0.06, M('#c9ced8', { metalness: 0.6 }), -0.8, 1.0, z, 16).rotation.z = PI / 2; c(g, 0.13, 0.13, 0.07, GL, -0.8, 1.0, z, 16).rotation.z = PI / 2; }
        const pr = k.group(g, 0, 0.95, -1.95); g.userData.turn = pr; for (let n = 0; n < 3; n++) b(pr, 0.12, 0.5, 0.04, DK, 0, 0, 0).rotation.z = n * PI / 3;
        for (const sx of [-1, 1]) b(g, 0.5, 0.05, 0.3, bd, sx * 0.55, 0.95, -1.5);
        break;
      }
      // ---- animals ----
      case 'dog': {
        const fur = M(col), dark = M(k.sh(col, 0.6)), lt = M(k.sh(col, 1.35));
        b(g, 0.3, 0.28, 0.55, fur, 0, 0.42, -0.02); b(g, 0.28, 0.26, 0.26, fur, 0, 0.62, 0.3); b(g, 0.16, 0.12, 0.14, lt, 0, 0.57, 0.48); b(g, 0.07, 0.05, 0.04, DK, 0, 0.61, 0.555);
        for (const sd of [-1, 1]) { s(g, 0.025, DK, sd * 0.07, 0.67, 0.43); b(g, 0.06, 0.16, 0.1, dark, sd * 0.15, 0.62, 0.28).rotation.z = sd * 0.25; }
        for (const [x, z] of [[0.09, 0.17], [-0.09, 0.17], [0.09, -0.2], [-0.09, -0.2]]) b(g, 0.08, 0.28, 0.08, fur, x, 0.14, z);
        b(g, 0.05, 0.05, 0.25, fur, 0, 0.58, -0.36).rotation.x = 0.7; b(g, 0.3, 0.05, 0.1, M('#e63946'), 0, 0.52, 0.2);
        break;
      }
      case 'cat': {
        const fur = M(col), dark = M(k.sh(col, 0.7)), lt = M(k.sh(col, 1.35));
        b(g, 0.24, 0.22, 0.5, fur, 0, 0.36, -0.02); b(g, 0.26, 0.22, 0.22, fur, 0, 0.55, 0.27); b(g, 0.12, 0.07, 0.04, lt, 0, 0.5, 0.38); b(g, 0.04, 0.03, 0.02, M('#ff6fae'), 0, 0.53, 0.395);
        for (const sd of [-1, 1]) { k.k(g, 0.06, 0.12, fur, sd * 0.08, 0.71, 0.27, 4); s(g, 0.028, M('#8ee05a', { emissive: '#2fbf71', emissiveIntensity: 0.3 }), sd * 0.065, 0.58, 0.38); }
        for (const [x, z] of [[0.07, 0.15], [-0.07, 0.15], [0.07, -0.18], [-0.07, -0.18]]) b(g, 0.06, 0.25, 0.06, fur, x, 0.125, z);
        b(g, 0.05, 0.05, 0.22, fur, 0, 0.4, -0.36); b(g, 0.05, 0.3, 0.05, fur, 0, 0.53, -0.46);
        for (const z of [-0.15, 0, 0.15]) b(g, 0.245, 0.03, 0.06, dark, 0, 0.475, z);
        break;
      }
      case 'cow': {
        const wh = M(col), sp = DK, pk = M('#ffb3c7');
        b(g, 0.62, 0.55, 1.25, wh, 0, 0.72, -0.05); b(g, 0.63, 0.25, 0.3, sp, 0, 0.8, 0.2); b(g, 0.63, 0.3, 0.25, sp, 0, 0.65, -0.4); b(g, 0.3, 0.02, 0.3, sp, 0.1, 1, -0.2);
        b(g, 0.42, 0.4, 0.4, wh, 0, 0.95, 0.72); b(g, 0.36, 0.18, 0.12, pk, 0, 0.85, 0.95);
        for (const sd of [-1, 1]) { b(g, 0.04, 0.04, 0.01, sp, sd * 0.08, 0.86, 1.01); s(g, 0.035, sp, sd * 0.15, 1.03, 0.92); k.k(g, 0.04, 0.16, M('#f5e6c8'), sd * 0.2, 1.2, 0.68, 6).rotation.z = -sd * 0.5; b(g, 0.14, 0.06, 0.08, wh, sd * 0.27, 1.08, 0.66); }
        for (const x of [-0.2, 0.2]) for (const z of [-0.45, 0.45]) { b(g, 0.14, 0.45, 0.14, wh, x, 0.225, z); b(g, 0.145, 0.07, 0.145, sp, x, 0.035, z); }
        s(g, 0.1, pk, 0, 0.42, -0.3).scale.set(1, 0.6, 1); b(g, 0.04, 0.45, 0.04, wh, 0, 0.7, -0.69); b(g, 0.07, 0.1, 0.07, sp, 0, 0.47, -0.69); s(g, 0.05, M('#ffd84d', { metalness: 0.6 }), 0, 0.72, 0.88);
        break;
      }
      case 'pig': {
        const pk = M(col), dk = M(k.sh(col, 0.75));
        s(g, 0.3, pk, 0, 0.36, -0.02).scale.set(0.9, 0.85, 1.3); s(g, 0.2, pk, 0, 0.45, 0.34);
        c(g, 0.09, 0.09, 0.08, dk, 0, 0.42, 0.54, 12).rotation.x = PI / 2;
        for (const sd of [-1, 1]) { b(g, 0.025, 0.035, 0.01, DK, sd * 0.03, 0.42, 0.585); s(g, 0.025, DK, sd * 0.08, 0.52, 0.49); k.k(g, 0.06, 0.12, pk, sd * 0.11, 0.62, 0.32, 4).rotation.x = 0.4; for (const z of [-0.2, 0.2]) c(g, 0.05, 0.05, 0.16, pk, sd * 0.13, 0.08, z, 8); }
        k.t(g, 0.05, 0.015, pk, 0, 0.45, -0.42);
        break;
      }
      case 'sheep': {
        const wool = M(col, { roughness: 1, flatShading: true }), face = M('#3a3f4b');
        for (const [x, y, z] of [[0, 0.5, 0], [0.14, 0.52, 0.15], [-0.14, 0.52, 0.15], [0.14, 0.52, -0.15], [-0.14, 0.52, -0.15], [0, 0.62, 0.05], [0, 0.6, -0.18], [0, 0.48, 0.22], [0, 0.48, -0.24]]) i(g, 0.17, wool, x, y, z, 1);
        b(g, 0.18, 0.2, 0.2, face, 0, 0.6, 0.36);
        for (const sd of [-1, 1]) { s(g, 0.025, W, sd * 0.06, 0.65, 0.46); b(g, 0.12, 0.04, 0.06, face, sd * 0.12, 0.64, 0.33); for (const z of [-0.16, 0.16]) b(g, 0.06, 0.3, 0.06, face, sd * 0.1, 0.15, z); }
        break;
      }
      case 'horse': {
        const bd = M(col), mn = M('#2b2f3a'), lt = M(k.sh(col, 1.25));
        b(g, 0.45, 0.55, 1.2, bd, 0, 1.15, -0.05); b(g, 0.3, 0.7, 0.3, bd, 0, 1.55, 0.55).rotation.x = 0.5; b(g, 0.26, 0.26, 0.55, bd, 0, 1.85, 0.82).rotation.x = 0.35; b(g, 0.24, 0.2, 0.15, lt, 0, 1.72, 1.07);
        b(g, 0.08, 0.75, 0.12, mn, 0, 1.65, 0.45).rotation.x = 0.5; b(g, 0.1, 0.6, 0.1, mn, 0, 1, -0.72).rotation.x = -0.3; b(g, 0.47, 0.06, 0.4, M('#8b5a2b'), 0, 1.44, 0);
        for (const sd of [-1, 1]) { s(g, 0.03, DK, sd * 0.13, 1.9, 0.85); k.k(g, 0.04, 0.12, bd, sd * 0.08, 2.03, 0.7, 4); for (const z of [-0.45, 0.45]) { b(g, 0.12, 0.9, 0.12, bd, sd * 0.15, 0.45, z); b(g, 0.13, 0.1, 0.13, DK, sd * 0.15, 0.05, z); } }
        break;
      }
      case 'chicken': {
        const wh = M(col), rd = M('#e63946'), or = M('#ffa15c');
        s(g, 0.17, wh, 0, 0.32, 0).scale.set(0.9, 0.95, 1.15); b(g, 0.14, 0.16, 0.08, wh, 0, 0.42, -0.19).rotation.x = -0.5; s(g, 0.1, wh, 0, 0.52, 0.13);
        b(g, 0.03, 0.08, 0.1, rd, 0, 0.63, 0.13); b(g, 0.03, 0.05, 0.03, rd, 0, 0.45, 0.22); k.k(g, 0.03, 0.07, or, 0, 0.51, 0.25, 4).rotation.x = PI / 2;
        for (const sd of [-1, 1]) { s(g, 0.018, DK, sd * 0.06, 0.55, 0.2); c(g, 0.012, 0.012, 0.16, or, sd * 0.05, 0.08, 0, 4); b(g, 0.06, 0.01, 0.07, or, sd * 0.05, 0.005, 0.02); s(g, 0.09, wh, sd * 0.15, 0.33, -0.02).scale.set(0.35, 0.8, 1.2); }
        break;
      }
      case 'duck': {
        const bd = M(col), or = M('#ffa15c');
        s(g, 0.18, bd, 0, 0.18, 0).scale.set(0.95, 0.75, 1.25); s(g, 0.11, bd, 0, 0.42, 0.15); b(g, 0.1, 0.03, 0.1, or, 0, 0.41, 0.27);
        k.k(g, 0.06, 0.12, bd, 0, 0.28, -0.24, 6).rotation.x = -1.2;
        for (const sd of [-1, 1]) { s(g, 0.018, DK, sd * 0.06, 0.45, 0.22); s(g, 0.09, bd, sd * 0.15, 0.2, -0.02).scale.set(0.35, 0.7, 1.3); b(g, 0.06, 0.01, 0.08, or, sd * 0.06, 0.005, 0.02); }
        break;
      }
      case 'bunny': {
        const wh = M(col), pk = M('#ffb3c7');
        s(g, 0.16, wh, 0, 0.17, -0.03).scale.set(1, 1, 1.2); s(g, 0.12, wh, 0, 0.36, 0.1); s(g, 0.05, W, 0, 0.2, -0.23); s(g, 0.015, pk, 0, 0.35, 0.22);
        for (const sd of [-1, 1]) { s(g, 0.05, wh, sd * 0.05, 0.56, 0.07).scale.set(0.7, 2.2, 0.5); s(g, 0.03, pk, sd * 0.05, 0.56, 0.095).scale.set(0.6, 2, 0.3); s(g, 0.02, DK, sd * 0.06, 0.39, 0.2); b(g, 0.06, 0.04, 0.12, wh, sd * 0.07, 0.02, 0.04); }
        break;
      }
      case 'penguin': {
        const bk = M(col), or = M('#ffa15c');
        s(g, 0.2, bk, 0, 0.32, 0).scale.set(0.9, 1.35, 0.85); s(g, 0.16, W, 0, 0.3, 0.06).scale.set(0.85, 1.3, 0.75); s(g, 0.14, bk, 0, 0.66, 0);
        k.k(g, 0.035, 0.09, or, 0, 0.63, 0.16, 6).rotation.x = PI / 2;
        for (const sd of [-1, 1]) { s(g, 0.05, W, sd * 0.05, 0.68, 0.1); s(g, 0.02, DK, sd * 0.05, 0.69, 0.14); const f = s(g, 0.07, bk, sd * 0.18, 0.35, 0); f.scale.set(0.35, 1.5, 0.7); f.rotation.z = sd * 0.3; b(g, 0.08, 0.03, 0.12, or, sd * 0.06, 0.015, 0.05); }
        break;
      }
      default: return false;
    }
    return true;
  }
  // ground blocks: a small drawn picture repeated once per block on every side (also the Pattern setting, water and lava)
  const SURF = { grass: 1, dirt: 1, sand: 1, snow: 1, stone: 1, brick: 1, planks: 1 };
  function surfTex(THREE, kind, cache) {
    const key = 'tex:' + kind; if (cache[key] !== undefined) return cache[key];
    if (typeof document === 'undefined') return (cache[key] = null);
    const S = kind === 'water' || kind === 'lava' ? 128 : 64, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
    if (!x) return (cache[key] = null);
    let sd = kind.length * 97 + kind.charCodeAt(0) * 13; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const grey = (lo, span) => { const v = lo + Math.floor(r() * span); return `rgb(${v},${v},${v})`; };
    const fill = cl => { x.fillStyle = cl; x.fillRect(0, 0, S, S); };
    if (kind === 'brick') { fill('#9c9c9c'); for (let row = 0; row < 4; row++) for (let n = -1; n < 2; n++) { x.fillStyle = grey(212, 43); x.fillRect((row % 2 ? 16 : 0) + n * 32 + 2, row * 16 + 2, 28, 12); } }
    else if (kind === 'planks' || kind === 'wood') { fill('#e8e8e8'); for (let row = 0; row < 4; row++) { x.fillStyle = grey(205, 45); x.fillRect(0, row * 16, 64, 15); x.fillStyle = '#8a8a8a'; x.fillRect(0, row * 16 + 15, 64, 1); x.fillRect(row % 2 ? 20 : 44, row * 16, 1, 15); x.fillStyle = 'rgba(0,0,0,.08)'; for (let n = 0; n < 3; n++) x.fillRect(0, row * 16 + 3 + Math.floor(r() * 10), 64, 1); } }
    else if (kind === 'stone') { fill('#8f8f8f'); for (let n = 0; n < 16; n++) { x.fillStyle = grey(188, 62); x.beginPath(); x.ellipse(r() * 64, r() * 64, 6 + r() * 7, 5 + r() * 5, r() * 3, 0, 7); x.fill(); } }
    else if (kind === 'tiles') { fill('#a8a8a8'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = grey(222, 28); x.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); } }
    else if (kind === 'checker') { fill('#ffffff'); x.fillStyle = '#9a9a9a'; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) x.fillRect(i * 32, j * 32, 32, 32); }
    else if (kind === 'stripes') { fill('#ffffff'); x.fillStyle = '#a0a0a0'; for (let i = -64; i < 64; i += 16) { x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 8, 64); x.lineTo(i + 72, 0); x.lineTo(i + 64, 0); x.fill(); } }
    else if (kind === 'dots') { fill('#ffffff'); x.fillStyle = '#a4a4a4'; for (const [a, b] of [[16, 16], [48, 48], [48, 16], [16, 48]]) { x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); } }
    else if (kind === 'metal') { fill('#c8c8c8'); for (let n = 0; n < 64; n++) { x.fillStyle = `rgba(255,255,255,${r() * 0.15})`; x.fillRect(0, n, 64, 1); } x.strokeStyle = '#8c8c8c'; x.lineWidth = 2; x.strokeRect(1, 1, 62, 62); x.fillStyle = '#9a9a9a'; for (const [a, b] of [[6, 6], [58, 6], [6, 58], [58, 58]]) { x.beginPath(); x.arc(a, b, 2.5, 0, 7); x.fill(); } }
    else if (kind === 'hex') { fill('#9c9c9c'); x.fillStyle = '#e6e6e6'; const hx = (cx, cy) => { x.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; x.lineTo(cx + Math.cos(a) * 9.5, cy + Math.sin(a) * 9.5); } x.fill(); }; for (let i = -1; i < 5; i++) for (let j = -1; j < 4; j++) hx(i * 16 + (j % 2 ? 8 : 0) - 2, j * 18.5 + 4); }
    else if (kind === 'stars') { fill('#ffffff'); x.fillStyle = '#a8a8a8'; const star = (cx, cy, R) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? R * 0.45 : R; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); }; star(16, 16, 11); star(48, 48, 11); star(48, 14, 6); star(14, 48, 6); }
    else if (kind === 'water') {
      fill('#c8c8c8'); for (let n = 0; n < 70; n++) { x.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`; x.lineWidth = 1 + r() * 2; x.beginPath(); const a = r() * S, b = r() * S, w = 6 + r() * 16; x.ellipse(a, b, w, w * 0.35, r() * 0.4, 0, 7); x.stroke(); }
    }
    else if (kind === 'lava') {
      fill('#7a1a00'); for (let n = 0; n < 50; n++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(255,${180 + Math.floor(r() * 75)},60,0.95)`); g.addColorStop(1, 'rgba(255,80,0,0)'); x.save(); const a = r() * S, b = r() * S, w = 6 + r() * 18; x.translate(a, b); x.scale(w, w * 0.6); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
    }
    else {
      fill('#e4e4e4');
      const cols = kind === 'snow' ? ['#ffffff', '#e8eef5', '#dfe6ee'] : ['#ffffff', '#d2d2d2', '#bdbdbd', '#f0f0f0'];
      for (let n = 0; n < (kind === 'sand' ? 300 : 200); n++) { x.fillStyle = cols[Math.floor(r() * cols.length)]; const w = 1 + Math.floor(r() * (kind === 'grass' ? 2 : 1.6)); x.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), w, w); }
      if (kind === 'grass') { x.fillStyle = 'rgba(0,0,0,.13)'; for (let n = 0; n < 50; n++) x.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 1, 3); }
    }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (cache[key] = t);
  }
  // a 1x1x1 box whose picture repeats once per block on each face of a sx x sy x sz thing
  function tileBox(THREE, geo, sx, sy, sz) {
    const k = 'TB' + sx + ',' + sy + ',' + sz; if (geo[k]) return geo[k];
    const g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv, dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const n = f * 4 + v; uv.setXY(n, uv.getX(n) * dims[f][0], uv.getY(n) * dims[f][1]); }
    uv.needsUpdate = true; return (geo[k] = g);
  }
  // inspector settings on one thing: see-through, finish (shiny/metal/glow/neon/glass/matte), pattern, no shadow; hidden things are faint in the editor
  function applyProps(me, pr, cache, ed) {
    const fade = (pr.op ? pr.op / 100 : 1) * (ed && pr.hide ? 0.35 : 1), tex = pr.tex && THREE_ ? surfTex(THREE_, pr.tex, cache) : null;
    me.traverse(o => {
      if (!o.isMesh || o.userData.noProps) return;
      if (pr.ns || pr.mat === 'glass') o.castShadow = false;
      if (fade < 1 || pr.mat || tex || pr.gl) {
        const m0 = o.material, k = 'pp' + m0.uuid + (pr.mat || '') + fade + (pr.tex || '') + (pr.gl || '');
        o.material = cache[k] || (cache[k] = (() => {
          const m = m0.clone();
          if (pr.mat === 'shiny') { m.roughness = 0.12; m.metalness = 0.1; }
          if (pr.mat === 'metal') { m.roughness = 0.25; m.metalness = 0.55; }
          if (pr.mat === 'matte') { m.roughness = 1; m.metalness = 0; }
          if (pr.mat === 'glow' && m.emissive) { m.emissive.copy(m.color); m.emissiveIntensity = 0.9; }
          if (pr.mat === 'neon' && m.emissive) { m.emissive.copy(m.color); m.emissiveIntensity = 2.4; m.roughness = 0.35; }
          if (pr.mat === 'glass') { m.transparent = true; m.opacity = Math.min(m.opacity == null ? 1 : m.opacity, 0.3); m.roughness = 0.04; m.metalness = 0.2; m.depthWrite = false; }
          if (tex && 'map' in m && !m.map) { m.map = tex; m.needsUpdate = true; }
          if (pr.gl && m.emissive) { if (!m.emissiveIntensity || m.emissive.getHex() === 0) m.emissive.copy(m.color); m.emissiveIntensity = Math.max(m.emissiveIntensity || 0, pr.gl * 0.22); }
          if (fade < 1) { m.transparent = true; m.opacity = (m.opacity == null ? 1 : m.opacity) * fade; m.depthWrite = fade > 0.6 && pr.mat !== 'glass'; }
          return m;
        })());
      }
    });
    if (pr.hide && !ed) me.visible = false;
  }
  // an effect (moving dots) inside a thing; x, y, z in the thing's own -0.5..0.5 box, k makes it bigger
  function addFx(THREE, me, b, kind, x, y, z, k0) {
    if (typeof document === 'undefined') return;
    const E = ext(b), T = TYPES[b[3]], D = T.def || [1, 1, 1], k = (k0 || 1) * (T.fx ? (E.sx + E.sy + E.sz) / 3 : E.sy / D[1]), holder = new THREE.Group();
    holder.position.set(x, y, z); holder.scale.set(1 / E.sx, 1 / E.sy, 1 / E.sz);
    const fx = emitter(THREE, kind, COLORS[b[4]], k); holder.add(fx.obj); me.add(holder);
    for (let i = 0; i < 30; i++) fx.update(0.05);
    (me.userData.fxs || (me.userData.fxs = [])).push(fx);
  }
  // One thing, centered on its space. Shared by the Studio editor (ed: drawn for the editor).
  let SPAWN_PAD = false;
  function makeBlock(THREE, b, cache, geo, ed) {
    THREE_ = THREE;
    const [, , , t, c] = b, col = COLORS[c], green = col === '#ffffff' ? '#2fbf71' : col;
    const G = (k, f) => geo[k] || (geo[k] = f());
    const M = (cl, o) => { const k = 'p' + cl + JSON.stringify(o || {}); return cache[k] || (cache[k] = new THREE.MeshStandardMaterial({ color: cl, roughness: 0.75, ...(o || {}) })); };
    const part = (parent, g, m, px, py, pz) => { const q = new THREE.Mesh(g, m); q.position.set(px, py, pz); q.castShadow = true; q.receiveShadow = true; parent.add(q); return q; };
    const box = (w, h, d) => G('b' + w + h + d, () => new THREE.BoxGeometry(w, h, d));
    const cyl = (a, r, h, n = 12) => G('c' + a + r + h + n, () => new THREE.CylinderGeometry(a, r, h, n));
    const ball = (r, d = 1) => G('i' + r + d, () => new THREE.IcosahedronGeometry(r, d));
    const me = new THREE.Group();
    if (SURF[t]) {
      const E = ext(b), mk = (kind, cl) => { const k = 'sf' + kind + cl; return cache[k] || (cache[k] = new THREE.MeshStandardMaterial({ color: cl, roughness: kind === 'stone' ? 0.9 : 0.85, map: surfTex(THREE, kind, cache) })); };
      if (t === 'grass') {
        const top = Math.min(0.5, 0.2 / E.sy);
        part(me, tileBox(THREE, geo, E.sx, E.sy, E.sz), mk('dirt', '#9a6a3a'), 0, -top / 2, 0).scale.y = 1 - top;
        part(me, tileBox(THREE, geo, E.sx, 1, E.sz), mk('grass', green), 0, 0.5 - top / 2, 0).scale.set(1.002, top, 1.002);
      } else part(me, tileBox(THREE, geo, E.sx, E.sy, E.sz), mk(t, col), 0, 0, 0);
      return finish(me, b, cache, ed);
    }
    if (TYPES[t] && TYPES[t].fx) {
      // a faint marker so you can find and select the effect in the editor; in the game only the dots show
      if (ed) { const mk = part(me, ball(0.16, 1), M(col, { transparent: true, opacity: 0.5, emissive: col, emissiveIntensity: 0.7 }), 0, -0.3, 0); mk.castShadow = false; mk.userData.noProps = true; }
      addFx(THREE, me, b, TYPES[t].fx, 0, t === 'snowfall' ? -0.5 : -0.45, 0, 1);
      return finish(me, b, cache, ed);
    }
    if (t === 'kit') {
      const K = window.ZanyKit, pr = b[8] || {};
      if (K) { const id = K.ok(pr.kid) ? pr.kid : 0, D = K.def(id), g = new THREE.Group(); g.scale.set(1 / D[0], 1 / D[1], 1 / D[2]); g.position.y = -0.5; me.add(g); K.build(THREE, id, g, cache, geo, pr.cu ? col : null, Number.isInteger(pr.c2) ? COLORS[pr.c2] : null, surfTex); }
      else part(me, box(1, 1, 1), M(col), 0, 0, 0);
      return finish(me, b, cache, ed);
    }
    if (TYPES[t] && TYPES[t].tags && !SURF[t]) {
      const D = TYPES[t].def || [1, 1, 1], g = new THREE.Group();
      g.scale.set(1 / D[0], 1 / D[1], 1 / D[2]); g.position.y = -0.5; me.add(g);
      assetModel(t, kit(THREE, cache, geo), g, col);
      if (g.userData.turn) me.userData.turn = g.userData.turn;
      if (t === 'fountain') addFx(THREE, me, b, 'fountain', 0, 0.47, 0, 0.9);
      if (t === 'cauldron') addFx(THREE, me, b, 'sparkle', 0, 0.2, 0, 0.45);
      if (t === 'portal') addFx(THREE, me, b, 'magic', 0, 0.02, 0.1, 0.6);
      if (t === 'campfire') { addFx(THREE, me, b, 'fire', 0, -0.4, 0, 0.75); addFx(THREE, me, b, 'smoke', 0, -0.05, 0, 0.6); }
      return finish(me, b, cache, ed);
    }
    switch (t) {
      case 'coin': { const q = part(me, cyl(0.32, 0.32, 0.08, 20), blockMesh(THREE, 'coin', 0, cache), 0, 0, 0); q.rotation.x = Math.PI / 2; me.userData.spin = q; break; }
      case 'heart': { const m = M('#e63946', { emissive: '#e63946', emissiveIntensity: 0.4 }); const h = new THREE.Group(); part(h, ball(0.17, 1), m, -0.11, 0.08, 0); part(h, ball(0.17, 1), m, 0.11, 0.08, 0); const p = part(h, G('hc', () => new THREE.ConeGeometry(0.25, 0.35, 16)), m, 0, -0.14, 0); p.rotation.z = Math.PI; me.add(h); me.userData.spin = h; break; }
      case 'chest': part(me, box(0.8, 0.45, 0.55), M('#8b5a2b'), 0, -0.27, 0); part(me, box(0.82, 0.18, 0.57), M(col), 0, 0.03, 0); part(me, box(0.12, 0.12, 0.04), M('#ffd84d', { metalness: 0.6 }), 0, -0.12, 0.29); me.userData.lid = me.children[1]; break;
      case 'water': part(me, box(1, 0.9, 1), blockMesh(THREE, 'water', c, cache), 0, -0.05, 0).castShadow = false; break;
      case 'wedge': part(me, G('wedge', () => wedgeGeo(THREE)), blockMesh(THREE, 'block', c, cache), 0, 0, 0); break;
      case 'stairs': for (let i = 0; i < 4; i++) part(me, box(1, 0.25 * (i + 1), 0.25), M(col), 0, -0.5 + 0.125 * (i + 1), -0.375 + 0.25 * i); break;
      case 'wall': part(me, box(1, 1, 1), M(col, { roughness: 0.9 }), 0, 0, 0); break;
      case 'crate': part(me, box(1, 1, 1), M('#c8935a'), 0, 0, 0); for (const [x, z] of [[0, 0.505], [0, -0.505]]) { part(me, box(0.9, 0.12, 0.02), M(col), x, 0.3, z); part(me, box(0.9, 0.12, 0.02), M(col), x, -0.3, z); } break;
      case 'window': part(me, box(1, 1, 0.3), M(col), 0, 0, 0); part(me, box(0.7, 0.7, 0.32), M('#bfefff', { transparent: true, opacity: 0.55, roughness: 0.1 }), 0, 0, 0); break;
      case 'door': part(me, box(0.9, 1, 0.12), M(col), 0, 0, -0.44); part(me, G('knob', () => new THREE.SphereGeometry(0.06, 10, 8)), M('#ffd84d', { metalness: 0.6 }), 0.3, 0, -0.37); break;
      case 'pillar': part(me, cyl(0.25, 0.25, 0.9, 16), M(col === '#8ee05a' ? '#f5e6c8' : col), 0, 0, 0); part(me, box(0.6, 0.06, 0.6), M('#f5e6c8'), 0, 0.47, 0); part(me, box(0.6, 0.06, 0.6), M('#f5e6c8'), 0, -0.47, 0); break;
      case 'table': part(me, box(0.95, 0.08, 0.95), M(col), 0, 0.06, 0); for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) part(me, box(0.07, 0.5, 0.07), M('#8b5a2b'), x, -0.24, z); break;
      case 'chair': part(me, box(0.65, 0.07, 0.65), M(col), 0, -0.02, 0); part(me, box(0.65, 0.55, 0.07), M(col), 0, 0.28, -0.29); for (const [x, z] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) part(me, box(0.06, 0.45, 0.06), M('#8b5a2b'), x, -0.27, z); break;
      case 'bed': part(me, box(0.95, 0.25, 0.95), M('#8b5a2b'), 0, -0.37, 0); part(me, box(0.9, 0.12, 0.9), M('#ffffff'), 0, -0.2, 0); part(me, box(0.9, 0.06, 0.6), M(col), 0, -0.12, 0.15); part(me, box(0.5, 0.1, 0.2), M('#ffffff'), 0, -0.09, -0.32); break;
      case 'barrel': part(me, cyl(0.36, 0.36, 1, 16), M('#a8703f'), 0, 0, 0); for (const y of [-0.3, 0.3]) part(me, cyl(0.375, 0.375, 0.07, 16), M(col), 0, y, 0); break;
      case 'bridge': part(me, box(1, 0.2, 1), M('#a8703f'), 0, -0.4, 0); for (const x of [-0.25, 0.25]) part(me, box(0.02, 0.21, 1), M('#7a4a22'), x, -0.4, 0); break;
      case 'lamp': part(me, cyl(0.07, 0.09, 1, 10), M('#3a3f4b'), 0, 0, 0); part(me, G('bulb', () => new THREE.SphereGeometry(0.2, 14, 10)), M('#ffe9a0', { emissive: '#ffd84d', emissiveIntensity: 1.2 }), 0, 0.6, 0); break;
      case 'torch': part(me, cyl(0.04, 0.05, 0.6, 8), M('#8b5a2b'), 0, -0.2, 0); part(me, G('flame', () => new THREE.ConeGeometry(0.1, 0.25, 10)), M('#ffa15c', { emissive: '#ff6a00', emissiveIntensity: 1.5 }), 0, 0.2, 0); addFx(THREE, me, b, 'fire', 0, 0.12, 0, 0.32); break;
      case 'tree': { part(me, cyl(0.16, 0.22, 1, 10), M('#8b5a2b'), 0, 0, 0); const lv = M(green); part(me, ball(0.85), lv, 0, 1.2, 0); part(me, ball(0.55), lv, 0.35, 1.8, 0.1); break; }
      case 'pine': { part(me, cyl(0.12, 0.16, 1, 8), M('#8b5a2b'), 0, 0, 0); const lv = M(green === '#8ee05a' ? '#1f8a55' : green); for (let i = 0; i < 3; i++) part(me, G('pc' + i, () => new THREE.ConeGeometry(0.8 - i * 0.2, 0.9, 10)), lv, 0, 0.8 + i * 0.55, 0); break; }
      case 'palm': { const tr = part(me, cyl(0.09, 0.13, 2, 8), M('#b07a45'), 0, 0.5, 0); tr.rotation.z = 0.12; for (let i = 0; i < 6; i++) { const l = part(me, box(1.1, 0.04, 0.3), M(green), Math.cos(i) * 0.5 - 0.1, 1.5, Math.sin(i * 1.05) * 0.5); l.rotation.y = i * 1.05; l.rotation.z = -0.35; } part(me, ball(0.12, 0), M('#8b5a2b'), -0.05, 1.45, 0.1); break; }
      case 'flower': for (const [fx, fz, k] of [[-0.2, -0.15, 0], [0.18, 0.1, 1], [-0.05, 0.25, 2], [0.25, -0.22, 3]]) { part(me, cyl(0.02, 0.02, 0.4, 5), M('#2fbf71'), fx, -0.3, fz); part(me, G('petal', () => new THREE.SphereGeometry(0.09, 10, 8)), M(k % 2 ? col : '#ffd84d'), fx, -0.08, fz); } break;
      case 'bush': part(me, ball(0.45), M(green), 0, -0.15, 0); part(me, ball(0.3), M('#2fbf71'), 0.25, -0.2, 0.15); break;
      case 'mushroom': { part(me, cyl(0.15, 0.2, 0.5, 10), M('#f5e6c8'), 0, -0.25, 0); const cap = part(me, G('mcap', () => new THREE.SphereGeometry(0.45, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)), M(col === '#8ee05a' ? '#e63946' : col), 0, 0, 0); cap.scale.y = 0.7; for (const [x, z] of [[0.2, 0.1], [-0.15, 0.2], [0, -0.25]]) part(me, ball(0.06, 0), M('#ffffff'), x, 0.25, z); break; }
      case 'fence': for (const fx of [-0.4, 0, 0.4]) part(me, box(0.12, 0.9, 0.08), M(col), fx, -0.05, 0); for (const fy of [-0.2, 0.2]) part(me, box(1, 0.08, 0.06), M(col), 0, fy, 0.05); break;
      case 'rock': part(me, G('rock', () => new THREE.DodecahedronGeometry(0.55, 0)), M('#9aa3b5', { flatShading: true }), 0, -0.1, 0).scale.set(1, 0.75, 0.9); break;
      case 'crystal': for (const [x, h, r] of [[0, 0.9, 0], [0.18, 0.55, 0.4], [-0.16, 0.6, -0.4]]) { const q = part(me, G('cr' + h, () => new THREE.OctahedronGeometry(0.2)), M(col === '#8ee05a' ? '#b28bff' : col, { emissive: col === '#8ee05a' ? '#7a4fd0' : col, emissiveIntensity: 0.4, roughness: 0.2, flatShading: true }), x, -0.5 + h / 2, 0); q.scale.set(0.8, h * 2.4, 0.8); q.rotation.z = r; } break;
      case 'cloud': for (const [x, y, r] of [[0, 0, 0.38], [0.3, -0.05, 0.28], [-0.3, -0.05, 0.3], [0.1, 0.15, 0.25]]) part(me, ball(r, 1), M('#ffffff', { roughness: 1 }), x, y - 0.1, 0); break;
      case 'spawner': { part(me, cyl(0.45, 0.45, 0.1, 20), M('#3a3f4b'), 0, -0.45, 0); const ring = part(me, G('ring', () => new THREE.TorusGeometry(0.38, 0.07, 10, 28)), M('#7a4fd0', { emissive: '#7a4fd0', emissiveIntensity: 1 }), 0, 0.05, 0); me.userData.spin = ring; part(me, G('disc', () => new THREE.CircleGeometry(0.34, 24)), M('#3b1f4f', { emissive: '#7a4fd0', emissiveIntensity: 0.4, side: THREE.DoubleSide }), 0, 0.05, 0); break; }
      case 'zombie': case 'fighter': case 'bot': { const ch = charModel(THREE, t, c); ch.scale.setScalar(0.74); ch.position.y = -0.5; if (t === 'zombie') for (const a of ['armL', 'armR']) ch.getObjectByName(a).rotation.x = -1.4; me.add(ch); me.userData.char = ch; break; }
      default: {
        const E0 = ext(b), q = part(me, b[8] && b[8].tex && E0.big ? tileBox(THREE, geo, E0.sx, E0.sy, E0.sz) : box(1, 1, 1), blockMesh(THREE, t, c, cache), 0, 0, 0); if (t === 'glass') q.castShadow = false;
        if (t === 'goal') { part(me, cyl(0.05, 0.05, 1.6, 8), blockMesh(THREE, 'block', 14, cache), 0, 1.3, 0); part(me, box(0.6, 0.4, 0.04), blockMesh(THREE, 'block', 7, cache), 0.32, 1.85, 0); }
        if (t === 'check') part(me, box(0.36, 0.24, 0.04), blockMesh(THREE, 'block', 10, cache), 0, 0.75, 0);
        if (t === 'spawn' && !(SPAWN_PAD && !ed)) part(me, G('star', () => new THREE.OctahedronGeometry(0.22)), blockMesh(THREE, 'block', 10, cache), 0, 0.8, 0);
        // in the game the start is a flat glowing pad, so it never hides your avatar
        if (t === 'spawn' && SPAWN_PAD && !ed) { q.geometry = box(0.96, 0.12, 0.96); q.position.y = -0.44; const rg = part(me, G('spring', () => new THREE.TorusGeometry(0.4, 0.035, 8, 32)), M('#7ff3ff', { emissive: '#3fc6d9', emissiveIntensity: 1.2 }), 0, -0.37, 0); rg.rotation.x = Math.PI / 2; rg.castShadow = false; }
        if (t === 'jump') part(me, cyl(0.38, 0.38, 0.1, 20), blockMesh(THREE, 'block', 7, cache), 0, 0.55, 0);
        if (t === 'boost') for (const z of [-0.2, 0.15]) { const a = part(me, G('chev', () => new THREE.ConeGeometry(0.22, 0.25, 3)), M('#ffd84d', { emissive: '#ffd84d', emissiveIntensity: 0.8 }), 0, 0.52, z); a.rotation.x = Math.PI / 2; a.scale.y = 0.4; }
        if (t === 'move') part(me, box(0.7, 0.04, 0.12), blockMesh(THREE, 'block', 13, cache), 0, 0.52, 0);
      }
    }
    return finish(me, b, cache, ed);
  }
  function finish(me, b, cache, ed) { if (b[8] && typeof b[8] === 'object') { applyProps(me, b[8], cache, ed); extras(me, b, cache); } return place(me, b); }
  // a light that shines on what is around it: only the first few in a world (more lights make every screen slow)
  let LIGHTS = 8;
  const lightBudget = n => { LIGHTS = n; };
  const labelTex = {};
  function extras(me, b, cache) {
    const pr = b[8], THREE = THREE_; if (!THREE) return;
    if (pr.pt && XFX[pr.pt]) addFx(THREE, me, b, pr.pt, 0, pr.pt === 'snowfall' ? 0.6 : 0.45, 0, 0.8);
    if (Number.isInteger(pr.lt) && LIGHTS > 0) {
      LIGHTS--; const L = new THREE.PointLight(COLORS[pr.lt], 2.2, pr.lr || 8, 1.4), E = ext(b); L.position.set(0, 0.5 + 0.4 / E.sy, 0); L.castShadow = false; me.add(L); me.userData.light = L;
    }
    if (pr.lb && typeof document !== 'undefined') {
      let T0 = labelTex[pr.lb];
      if (!T0) { const c = document.createElement('canvas'), x = c.getContext('2d'); if (!x) return; x.font = 'bold 40px system-ui, sans-serif'; const w = Math.min(1024, Math.ceil(x.measureText(pr.lb).width) + 40); c.width = w; c.height = 64; x.font = 'bold 40px system-ui, sans-serif'; x.fillStyle = 'rgba(23,21,58,.78)'; x.beginPath(); x.roundRect ? x.roundRect(2, 4, w - 4, 56, 22) : x.rect(2, 4, w - 4, 56); x.fill(); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(pr.lb, w / 2, 34); const t = new THREE.CanvasTexture(c); if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; T0 = labelTex[pr.lb] = { t, a: w / 64 }; }
      const E = ext(b), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T0.t, transparent: true, depthWrite: false })); sp.scale.set(0.55 * T0.a / E.sx, 0.55 / E.sy, 1); sp.position.y = 0.5 + 0.55 / E.sy; sp.userData.noProps = true; sp.userData.label = true; sp.raycast = () => {}; me.add(sp);
    }
  }
  // ---------- sky, fog, weather, particles, animated water, graphics quality (Studio v4) ----------
  // Skies: a gradient dome that follows the camera, with a sun, drifting clouds and twinkling stars drawn in one shader.
  const SKY = {
    day: { top: '#3d9bff', hor: '#d4eeff', bot: '#a8c8a0', sun: '#fff4d6', sunI: 1.9, hemi: 1.45, hemiG: '#88aa77', dir: [0.45, 0.8, 0.35], clouds: 0.75, stars: 0, cloud: '#ffffff', ground: '#cfe3c4' },
    sunset: { top: '#4f5fc8', hor: '#ffad78', bot: '#8a5d6a', sun: '#ffc184', sunI: 1.6, hemi: 1.25, hemiG: '#a07a6a', dir: [0.85, 0.2, 0.35], clouds: 0.55, stars: 0, cloud: '#ffd2b8', ground: '#d8c2a8' },
    night: { top: '#070b26', hor: '#2a2864', bot: '#15132f', sun: '#bcd0ff', sunI: 0.75, hemi: 0.95, hemiG: '#302860', dir: [-0.35, 0.7, 0.4], clouds: 0.12, stars: 1, cloud: '#3a3f6b', ground: '#2b2950', moon: 1 },
    dawn: { top: '#7cb2ff', hor: '#ffd0da', bot: '#b49cb4', sun: '#ffe2cc', sunI: 1.5, hemi: 1.4, hemiG: '#a8a0b8', dir: [-0.85, 0.22, 0.3], clouds: 0.5, stars: 0.12, cloud: '#ffe8f0', ground: '#d9cfe0' },
    cloudy: { top: '#8a99ae', hor: '#dfe5ec', bot: '#9aa59a', sun: '#ffffff', sunI: 1.05, hemi: 1.9, hemiG: '#8a9a88', dir: [0.3, 0.9, 0.3], clouds: 1, stars: 0, cloud: '#f4f6f9', ground: '#c8d0c4', hide: 1 },
    storm: { top: '#263044', hor: '#66718a', bot: '#363c46', sun: '#d0d8e8', sunI: 0.85, hemi: 1.2, hemiG: '#505a60', dir: [0.3, 0.9, 0.2], clouds: 1, stars: 0, cloud: '#4d5868', ground: '#6a7468', hide: 1 },
    space: { top: '#010209', hor: '#150e38', bot: '#04030c', sun: '#ffffff', sunI: 1.6, hemi: 0.75, hemiG: '#2a2050', dir: [0.6, 0.5, -0.4], clouds: 0, stars: 1.5, cloud: '#000000', ground: '#1d1a33', planet: 1 },
    candy: { top: '#ff8ccf', hor: '#c4f2ff', bot: '#ffd0ef', sun: '#fff0f8', sunI: 1.7, hemi: 1.6, hemiG: '#e8a8d8', dir: [0.4, 0.8, 0.4], clouds: 0.9, stars: 0, cloud: '#ffffff', ground: '#ffe0f3' },
  };
  const SKY_NAMES = { day: '☀️ Day', sunset: '🌅 Sunset', night: '🌙 Night', dawn: '🌸 Dawn', cloudy: '☁️ Cloudy', storm: '⛈️ Storm', space: '🪐 Space', candy: '🍭 Candy' };
  const SKIES = Object.fromEntries(Object.keys(SKY).map(k => [k, [SKY[k].top, SKY[k].hor]]));
  const FOGS = [null, [60, 200], [26, 105], [9, 50]], FOG_NAMES = ['None', 'Light', 'Misty', 'Thick'];
  const WEATHER = { none: 'None', rain: '🌧️ Rain', snow: '❄️ Snow', leaves: '🍂 Leaves', sparkles: '✨ Sparkles', ash: '🌋 Embers' };
  // graphics quality, shared by every Studio game on this computer: auto (lowers itself when slow), high, low
  const QKEY = 'zany.quality';
  const quality = () => { try { const v = localStorage.getItem(QKEY); return v === 'high' || v === 'low' ? v : 'auto'; } catch { return 'auto'; } };
  const SKY_VS = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }';
  const SKY_FS = `uniform vec3 top, hor, bot, sunCol, cloudCol; uniform vec3 sunDir; uniform float stars, clouds, sunShow, moon, planet, time; varying vec3 vD;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
void main(){
  vec3 d = normalize(vD); float y = d.y;
  vec3 c = y > 0.0 ? mix(hor, top, pow(clamp(y, 0.0, 1.0), 0.5)) : mix(hor, bot, clamp(-y * 4.0, 0.0, 1.0));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  c += sunCol * sunShow * (smoothstep(0.9993, 0.9996, s) * (moon > 0.5 ? 0.9 : 3.0) + pow(s, 14.0) * (moon > 0.5 ? 0.06 : 0.28));
  if (stars > 0.0 && y > -0.05) { vec2 g = vec2(atan(d.z, d.x) * 120.0, asin(clamp(y, -1.0, 1.0)) * 120.0); vec2 id = floor(g), f = fract(g) - 0.5; float r = h21(id);
    float st = step(0.985, r) * smoothstep(0.32, 0.0, length(f)) * (0.55 + 0.45 * sin(time * 2.2 + r * 80.0)); c += vec3(st) * stars * smoothstep(-0.05, 0.25, y); }
  if (planet > 0.5) { vec3 pd = normalize(vec3(-0.5, 0.35, -0.8)); float pa = dot(d, pd); if (pa > 0.985) { float sh = clamp(dot(d - pd, normalize(vec3(1.0, 0.4, 0.2))) * 40.0 + 0.6, 0.15, 1.0); vec3 pc = mix(vec3(0.95, 0.55, 0.35), vec3(0.6, 0.35, 0.8), n2(d.xy * 60.0)); c = mix(c, pc * sh, smoothstep(0.985, 0.9865, pa)); }
    float ring = abs(dot(d - pd * pa, normalize(vec3(0.2, 1.0, 0.1)))); if (pa > 0.97 && pa < 0.993 && ring < 0.004) c = mix(c, vec3(0.9, 0.8, 0.7), 0.6); }
  if (clouds > 0.0 && y > 0.0) { vec2 uv = d.xz / (y + 0.12) * 0.9 + vec2(time * 0.012, time * 0.004); float n = fbm(uv);
    float a = smoothstep(0.62 - clouds * 0.22, 0.86 - clouds * 0.12, n) * smoothstep(0.0, 0.22, y); c = mix(c, cloudCol * (0.88 + 0.12 * smoothstep(0.5, 0.9, n)), a * 0.92); }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
  function skyDome(THREE, S, low) {
    const C = v => new THREE.Color(v);
    const U = { top: { value: C(S.top) }, hor: { value: C(S.hor) }, bot: { value: C(S.bot) }, sunCol: { value: C(S.sun) }, cloudCol: { value: C(S.cloud) }, sunDir: { value: new THREE.Vector3(...S.dir) },
      stars: { value: S.stars }, clouds: { value: low ? 0 : S.clouds }, sunShow: { value: S.hide ? 0 : 1 }, moon: { value: S.moon ? 1 : 0 }, planet: { value: S.planet ? 1 : 0 }, time: { value: 0 } };
    const me = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }));
    me.frustumCulled = false; me.renderOrder = -1000; me.name = 'sky';
    me.onBeforeRender = (r, s, cam) => { me.position.copy(cam.position); me.updateMatrixWorld(); };
    return [me, U];
  }
  // ---- glow (bloom) for High graphics: our own small passes, so nothing extra has to load ----
  function makeBloom(THREE, ren) {
    const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
    const opt = { type: THREE.HalfFloatType, depthBuffer: false };
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), a1 = new THREE.WebGLRenderTarget(4, 4, opt), b1 = new THREE.WebGLRenderTarget(4, 4, opt), a2 = new THREE.WebGLRenderTarget(4, 4, opt), b2 = new THREE.WebGLRenderTarget(4, 4, opt);
    const bright = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: VS, depthTest: false, depthWrite: false,
      fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); float k = smoothstep(0.85, 1.7, l); gl_FragColor = vec4(c * k, 1.0); }' });
    const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: VS, depthTest: false, depthWrite: false,
      fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * 0.070; gl_FragColor = vec4(c, 1.0); }' });
    const comp = new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture }, g1: { value: a1.texture }, g2: { value: a2.texture } }, vertexShader: VS, depthTest: false, depthWrite: false, toneMapped: true,
      fragmentShader: 'uniform sampler2D t; uniform sampler2D g1; uniform sampler2D g2; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb + texture2D(g1, vUv).rgb * 0.75 + texture2D(g2, vUv).rgb * 0.6; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.08); vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.42; gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const pass = (m, to) => { quad.material = m; ren.setRenderTarget(to); ren.render(qs, oc); };
    let W = 0, H = 0;
    return {
      render(scene, cam) {
        const v = ren.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(4, v.x), h = Math.max(4, v.y);
        if (w !== W || h !== H) { W = w; H = h; rt.setSize(w, h); a1.setSize(w >> 1, h >> 1); b1.setSize(w >> 1, h >> 1); a2.setSize(w >> 2, h >> 2); b2.setSize(w >> 2, h >> 2); }
        const sh = ren.shadowMap.autoUpdate; ren.setRenderTarget(rt); ren.render(scene, cam);
        bright.uniforms.t.value = rt.texture; pass(bright, a1);
        blur.uniforms.t.value = a1.texture; blur.uniforms.d.value.set(2 / W, 0); pass(blur, b1); blur.uniforms.t.value = b1.texture; blur.uniforms.d.value.set(0, 2 / H); pass(blur, a1);
        blur.uniforms.t.value = a1.texture; blur.uniforms.d.value.set(4 / W, 0); pass(blur, b2); blur.uniforms.t.value = b2.texture; blur.uniforms.d.value.set(0, 4 / H); pass(blur, a2);
        pass(comp, null); ren.shadowMap.autoUpdate = sh;
      },
      dispose() { for (const r of [rt, a1, b1, a2, b2]) r.dispose(); for (const m of [bright, blur, comp]) m.dispose(); quad.geometry.dispose(); },
    };
  }
  function lights(THREE, scene, sky, o = {}) {
    const S = SKY[sky] || SKY.day, low = o.low != null ? o.low : quality() === 'low', fg = FOGS[o.fog == null ? 1 : o.fog];
    scene.background = new THREE.Color(S.hor); scene.fog = fg ? new THREE.Fog(S.hor, fg[0], fg[1]) : null;
    scene.add(new THREE.HemisphereLight(0xffffff, S.hemiG, S.hemi));
    const sun = new THREE.DirectionalLight(S.sun, S.sunI), dir = new THREE.Vector3(...S.dir).normalize();
    sun.position.copy(dir).multiplyScalar(50); sun.castShadow = !o.noShadow; { const ms = low ? 1024 : o.hi || (o.hi == null && quality() === 'high') ? 4096 : 2048; sun.shadow.mapSize.set(ms, ms); }
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 140 });
    sun.userData.dir = dir; scene.add(sun); scene.add(sun.target);
    if (o.dome !== false) { const [dome, U] = skyDome(THREE, S, low); scene.add(dome); scene.userData.skyU = U; }
    scene.userData.sky = S;
    return sun;
  }
  // ---- particles: one small points system per effect, drawn as soft round dots ----
  const PT_VS = 'attribute float size; attribute vec4 pc; uniform float scale; varying vec4 vC; void main(){ vC = pc; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }';
  const PT_FS = 'varying vec4 vC; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.5, 0.1, r)); \n#include <colorspace_fragment>\n}';
  function points(THREE, n, additive) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pc', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const U = { scale: { value: 400 } };
    const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: PT_VS, fragmentShader: PT_FS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5;
    const sz = new THREE.Vector2();
    p.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(sz); U.scale.value = sz.y * 0.5 * cam.projectionMatrix.elements[5]; };
    p.raycast = () => {}; // never picked in the editor
    return p;
  }
  // effect kinds: how many dots, how long they live, how fast and where they go, size from -> to, colors (null = the thing's color)
  const FXK = {
    fire: { n: 46, rate: 48, life: [0.45, 1.0], at: [0.22, 0, 0.22], v: [0, 1.7, 0], j: [0.25, 0.5, 0.25], g: 0.4, size: [0.62, 0.08], cols: ['#fff1a0', '#ffb43a', '#ff5a10', '#c81e00'], add: 1 },
    smoke: { n: 34, rate: 11, life: [2.2, 3.6], at: [0.2, 0, 0.2], v: [0.05, 0.75, 0], j: [0.15, 0.2, 0.15], g: -0.05, size: [0.35, 1.5], cols: ['#c9ced8', '#9aa3b5'], alpha: 0.42 },
    sparkle: { n: 40, rate: 18, life: [0.7, 1.6], at: [0.5, 0.5, 0.5], v: [0, 0.25, 0], j: [0.25, 0.25, 0.25], g: 0, size: [0.22, 0], cols: [null, '#ffffff'], add: 1, twinkle: 1 },
    fountain: { n: 110, rate: 75, life: [0.8, 1.15], at: [0.05, 0, 0.05], v: [0, 3.9, 0], j: [0.85, 0.5, 0.85], g: 7.5, size: [0.16, 0.1], cols: [null, '#ffffff'], alpha: 0.8 },
    fireflies: { n: 18, rate: 6, life: [2.5, 4.5], at: [1.2, 0.6, 1.2], v: [0, 0.05, 0], j: [0.35, 0.2, 0.35], g: 0, size: [0.16, 0.16], cols: ['#e6ff7a', '#ffe27a'], add: 1, wander: 1, twinkle: 1 },
    magic: { n: 60, rate: 34, life: [1.2, 2.0], at: [0.45, 0, 0.45], v: [0, 0.9, 0], j: [0.05, 0.2, 0.05], g: -0.1, size: [0.2, 0.04], cols: [null, '#ffffff', '#b28bff'], add: 1, swirl: 2.6 },
    confetti: { n: 90, rate: 40, life: [1.4, 2.2], at: [0.15, 0, 0.15], v: [0, 4.4, 0], j: [1.5, 0.8, 1.5], g: 4.5, size: [0.15, 0.15], cols: ['#ff6fae', '#ffd84d', '#3fc6d9', '#8ee05a', '#b28bff', '#f26b3a'] },
    snowfall: { n: 80, rate: 22, life: [3, 4], at: [1.4, 0, 1.4], top: 2.6, v: [0, -0.6, 0], j: [0.15, 0.1, 0.15], g: 0, size: [0.13, 0.13], cols: ['#ffffff'], wander: 1 },
  };
  function emitter(THREE, kind, colHex, k) {
    const K = FXK[kind], n = Math.max(6, Math.round(K.n * (quality() === 'low' ? 0.5 : 1))), p = points(THREE, n, K.add);
    const pos = p.geometry.attributes.position.array, sz = p.geometry.attributes.size.array, pc = p.geometry.attributes.pc.array;
    const cols = K.cols.map(c => new THREE.Color(c || colHex)), age = new Float32Array(n).fill(1e9), life = new Float32Array(n), vel = new Float32Array(n * 3), seed = new Float32Array(n);
    const R = () => Math.random() * 2 - 1;
    let acc = Math.random(), t = 0, next = 0;
    const fx = { obj: p, on: true, kind, burst: 0 };
    fx.update = dt => {
      t += dt; acc += dt * K.rate * (fx.on ? 1 : 0) + fx.burst; fx.burst = 0;
      while (acc >= 1) {
        acc -= 1; const i = next; next = (next + 1) % n;
        age[i] = 0; life[i] = K.life[0] + Math.random() * (K.life[1] - K.life[0]); seed[i] = Math.random();
        pos[i * 3] = R() * K.at[0] * k; pos[i * 3 + 1] = (K.top || 0) * k + Math.random() * K.at[1] * k; pos[i * 3 + 2] = R() * K.at[2] * k;
        vel[i * 3] = (K.v[0] + R() * K.j[0]) * k; vel[i * 3 + 1] = (K.v[1] + R() * K.j[1]) * k; vel[i * 3 + 2] = (K.v[2] + R() * K.j[2]) * k;
      }
      for (let i = 0; i < n; i++) {
        if (age[i] >= life[i]) { sz[i] = 0; continue; }
        age[i] += dt; const u = Math.min(1, age[i] / life[i]);
        vel[i * 3 + 1] -= K.g * dt * k;
        if (K.wander) { vel[i * 3] += R() * dt * 0.8 * k; vel[i * 3 + 2] += R() * dt * 0.8 * k; vel[i * 3] *= 0.98; vel[i * 3 + 2] *= 0.98; }
        let vx = vel[i * 3], vz = vel[i * 3 + 2];
        if (K.swirl) { const a = K.swirl * dt, x = pos[i * 3], z = pos[i * 3 + 2]; pos[i * 3] = x * Math.cos(a) - z * Math.sin(a); pos[i * 3 + 2] = x * Math.sin(a) + z * Math.cos(a); }
        pos[i * 3] += vx * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vz * dt;
        sz[i] = (K.size[0] + (K.size[1] - K.size[0]) * u) * k * (K.twinkle ? 0.55 + 0.45 * Math.sin(t * 9 + seed[i] * 40) : 1);
        const cf = u * (cols.length - 1), c0 = cols[Math.floor(cf)], c1 = cols[Math.min(cols.length - 1, Math.floor(cf) + 1)], f = K.cols.length > 2 && kind !== 'confetti' ? cf - Math.floor(cf) : 0;
        const cc = kind === 'confetti' ? cols[Math.floor(seed[i] * cols.length)] : c0;
        pc[i * 4] = cc.r + (c1.r - cc.r) * f; pc[i * 4 + 1] = cc.g + (c1.g - cc.g) * f; pc[i * 4 + 2] = cc.b + (c1.b - cc.b) * f;
        pc[i * 4 + 3] = (K.alpha || 1) * Math.min(1, u * 8) * (1 - u * u);
      }
      const A = p.geometry.attributes; A.position.needsUpdate = A.size.needsUpdate = A.pc.needsUpdate = true;
    };
    return fx;
  }
  // a pool of dots for quick bursts (coins, knock-outs, jump pads, winning)
  function bursts(THREE, scene) {
    const n = quality() === 'low' ? 160 : 320, p = points(THREE, n, true); scene.add(p);
    const pos = p.geometry.attributes.position.array, sz = p.geometry.attributes.size.array, pc = p.geometry.attributes.pc.array, vel = new Float32Array(n * 3), age = new Float32Array(n).fill(9), life = new Float32Array(n), base = new Float32Array(n);
    let next = 0; const C = new THREE.Color();
    return {
      fire(x, y, z, col, count = 18, speed = 4, size = 0.22, grav = 9) {
        C.set(col);
        for (let k = 0; k < count; k++) {
          const i = next, a = Math.random() * Math.PI * 2, e = Math.random() * 2 - 1, s = speed * (0.4 + Math.random() * 0.6), r = Math.sqrt(1 - e * e); next = (next + 1) % n;
          pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = Math.cos(a) * r * s; vel[i * 3 + 1] = Math.abs(e) * s + speed * 0.3; vel[i * 3 + 2] = Math.sin(a) * r * s;
          age[i] = 0; life[i] = 0.5 + Math.random() * 0.5; base[i] = size * (0.6 + Math.random() * 0.8); pc[i * 4] = C.r; pc[i * 4 + 1] = C.g; pc[i * 4 + 2] = C.b; pc[i * 4 + 3] = 1;
        }
        this.g = grav;
      },
      g: 9,
      update(dt) {
        for (let i = 0; i < n; i++) {
          if (age[i] >= life[i]) { sz[i] = 0; continue; }
          age[i] += dt; const u = Math.min(1, age[i] / life[i]);
          vel[i * 3 + 1] -= this.g * dt; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          sz[i] = base[i] * (1 - u * 0.6); pc[i * 4 + 3] = 1 - u * u;
        }
        const A = p.geometry.attributes; A.position.needsUpdate = A.size.needsUpdate = A.pc.needsUpdate = true;
      },
    };
  }
  // weather: dots in a box around the camera that fall (rain, snow, leaves, embers) or float up (sparkles)
  function weather(THREE, kind) {
    if (!WEATHER[kind] || kind === 'none') return null;
    const n = Math.round({ rain: 1100, snow: 700, leaves: 160, sparkles: 260, ash: 320 }[kind] * (quality() === 'low' ? 0.4 : 1)), p = points(THREE, n, kind === 'sparkles' || kind === 'ash');
    const pos = p.geometry.attributes.position.array, sz = p.geometry.attributes.size.array, pc = p.geometry.attributes.pc.array, ph = new Float32Array(n);
    const B = 26, H = 22, cols = { rain: ['#a9c8ff', '#d6e6ff'], snow: ['#ffffff', '#eef4ff'], leaves: ['#f26b3a', '#ffa15c', '#e6b422', '#8ee05a'], sparkles: ['#ffffff', '#ffd84d', '#b28bff', '#3fc6d9'], ash: ['#ff8a3a', '#ffcf6a', '#ff4d1a'] }[kind].map(c => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() * 2 - 1) * B; pos[i * 3 + 1] = Math.random() * H; pos[i * 3 + 2] = (Math.random() * 2 - 1) * B; ph[i] = Math.random() * 100;
      const c = cols[i % cols.length]; pc[i * 4] = c.r; pc[i * 4 + 1] = c.g; pc[i * 4 + 2] = c.b; pc[i * 4 + 3] = kind === 'rain' ? 0.55 : 0.9;
      sz[i] = { rain: 0.07, snow: 0.16, leaves: 0.24, sparkles: 0.14, ash: 0.11 }[kind] * (0.7 + Math.random() * 0.6);
    }
    const fall = { rain: 16, snow: 1.3, leaves: 1.1, sparkles: -0.4, ash: -0.7 }[kind];
    let cx = 0, cy = 0, cz = 0, t = 0;
    return {
      obj: p,
      update(dt, cam) {
        t += dt; const ox = cam ? cam.position.x : 0, oy = cam ? cam.position.y - H * 0.45 : 0, oz = cam ? cam.position.z : 0;
        for (let i = 0; i < n; i++) {
          let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
          y -= fall * dt; if (kind !== 'rain') { x += Math.sin(t * 1.3 + ph[i]) * dt * (kind === 'leaves' ? 1.2 : 0.4); z += Math.cos(t * 1.1 + ph[i]) * dt * 0.4; }
          // wrap around the box that follows the camera
          if (y < oy) y += H; else if (y > oy + H) y -= H;
          if (x < ox - B) x += 2 * B; else if (x > ox + B) x -= 2 * B;
          if (z < oz - B) z += 2 * B; else if (z > oz + B) z -= 2 * B;
          pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
          if (kind === 'sparkles') pc[i * 4 + 3] = 0.5 + 0.5 * Math.sin(t * 4 + ph[i]);
        }
        p.geometry.attributes.position.needsUpdate = true; if (kind === 'sparkles') p.geometry.attributes.pc.needsUpdate = true;
        cx = ox; cy = oy; cz = oz;
      },
    };
  }
  // moving pictures on water and lava, sky clouds and stars, effects: called every frame by the editor and the game
  function tick(dt, t, scene, cache, fxs, cam) {
    const U = scene && scene.userData.skyU; if (U) U.time.value = t;
    if (cache) { const w = cache['tex:water'], l = cache['tex:lava']; if (w) { w.offset.set(t * 0.035, t * 0.021); } if (l) l.offset.set(t * 0.02, t * 0.06); }
    if (fxs) for (const f of fxs) f.update(dt);
    const W = scene && scene.userData.weather; if (W) W.update(dt, cam);
  }
  // patterns you can put on any thing (Properties → Pattern); drawn in grey so the thing's color shows through
  const PATTERNS = { wood: 'Wood', stone: 'Stone', brick: 'Brick', tiles: 'Tiles', checker: 'Checker', stripes: 'Stripes', dots: 'Dots', metal: 'Metal plate', hex: 'Hexagons', stars: 'Stars' };

  // ---------- playing ----------
  function start(THREE, host, worldIn, opts = {}) {
    const W = clean(worldIn), Z = window.ZanyAvatar, GM = W.game, combat = COMBAT(GM.type);
    useGame(GM);
    const SPD = 3 + GM.speed * 0.7, JMP = 6 + GM.jump * 0.9, COOL = 1.2 / (0.5 + GM.rate * 0.25), REACH = 1.0 + GM.range * 0.35, SHOT = 6 + GM.range * 3;
    const PDMG = GM.dmg * 5, EHP = GM.ehp * 10, EDMG = GM.edmg, ESPD = 1 + GM.espeed * 0.45;
    host.classList.add('zp-host');
    const cv = document.createElement('canvas'); cv.className = 'zp-canvas'; cv.tabIndex = 0; host.append(cv);
    const hud = document.createElement('div'); hud.className = 'zp-hud'; host.append(hud);
    const css = document.createElement('style');
    css.textContent = `.zp-host{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}.zp-canvas{display:block;width:100%;height:100%;outline:0}
.zp-hud{position:absolute;inset:0;pointer-events:none;font:800 18px system-ui,sans-serif;color:#fff;text-shadow:0 2px 3px #0008}
.zp-top{position:absolute;top:10px;left:12px;right:370px;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}.zp-top span:not(:empty){background:#0005;border-radius:99px;padding:4px 12px}.zp-top span:empty{display:none}
.zp-msg{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);text-align:center;font-size:30px;background:linear-gradient(180deg,#2a2466f2,#17153af2);border:3px solid #fff3;border-radius:24px;padding:18px 28px 20px;display:none;pointer-events:auto;min-width:260px;max-width:min(92%,460px);box-shadow:0 14px 40px #0008;animation:zpPop .35s cubic-bezier(.2,1.6,.4,1)}
@keyframes zpPop{from{transform:translate(-50%,-50%) scale(.6);opacity:0}to{transform:translate(-50%,-50%) scale(1);opacity:1}}
.zp-msg .zp-ico{font-size:64px;line-height:1;filter:drop-shadow(0 4px 6px #0006)}.zp-msg.win .zp-ico{animation:zpBob 1.2s ease-in-out infinite}@keyframes zpBob{50%{transform:translateY(-8px) rotate(-6deg)}}
.zp-msg h2{margin:6px 0 2px;font:900 34px system-ui;letter-spacing:.01em}.zp-msg.win h2{color:#ffd84d}.zp-msg.lose h2{color:#ff9aa5}.zp-msg p{margin:2px 0 0;font:700 16px system-ui;opacity:.9}
.zp-chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:10px}.zp-chips span{font:800 16px system-ui;background:#fff2;border-radius:99px;padding:5px 12px}.zp-chips span.hot{background:#ffd84d;color:#17153a}
.zp-btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:14px}.zp-msg button{font:800 17px system-ui;border:0;border-radius:99px;padding:10px 18px;background:#ffd84d;color:#17153a;cursor:pointer;box-shadow:0 3px 0 #c9a22a}.zp-msg button.ghost{background:#fff2;color:#fff;box-shadow:none}.zp-msg button:hover{filter:brightness(1.08)}
.zp-msg.pause{background:#17153ae6}
.zp-help{position:absolute;bottom:10px;left:12px;font-size:13px;opacity:.85}
.zp-ask{position:absolute;left:50%;bottom:44px;transform:translate(-50%,20px);width:min(460px,calc(100% - 24px));background:#fffdf6;color:#1d2233;border-radius:18px;padding:14px 14px 10px;box-shadow:0 10px 30px #0006;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:6}
.zp-ask.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
.zp-ask p{margin:0 0 10px;font-weight:800;font-size:17px;line-height:1.3}
.zp-ask .zp-ans{display:block;width:100%;text-align:left;margin:0 0 6px;padding:10px 12px;border-radius:12px;border:2px solid #d9dcef;background:#fff;font:inherit;font-weight:700;font-size:15px;color:#1d2233;cursor:pointer}
.zp-ask .zp-n{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:8px;background:#7c5cff;color:#fff;font-size:13px;margin-right:10px;vertical-align:1px}
.zp-ask .zp-ans:hover,.zp-ask .zp-ans:focus-visible{border-color:#7c5cff;background:#f3efff}
.zp-intro{position:absolute;left:50%;top:24%;transform:translateX(-50%);text-align:center;pointer-events:none;opacity:0;white-space:nowrap;width:94%}.zp-intro.on{animation:zpIntro 3s ease-out forwards}.zp-intro b{display:block;font:900 clamp(24px,7.5vw,40px) system-ui;letter-spacing:.01em;white-space:normal;line-height:1.1}.zp-intro span{display:inline-block;margin-top:6px;font:800 17px system-ui;background:#0006;border-radius:99px;padding:5px 14px}
@keyframes zpIntro{0%{opacity:0;transform:translate(-50%,10px) scale(.9)}12%{opacity:1;transform:translate(-50%,0) scale(1)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-10px)}}
.zp-tools{position:absolute;top:10px;right:12px;display:flex;gap:8px;align-items:flex-start;pointer-events:auto}
@media (max-width:760px){.zp-top{top:56px;right:12px}.zp-tools button{padding:7px 10px}}
.zp-tools button{font:800 15px system-ui;border:0;border-radius:99px;padding:7px 13px;background:#0006;color:#fff;cursor:pointer}
.zp-tools button[aria-pressed=true]{background:#ffd84d;color:#17153a}
.zp-set{position:absolute;top:44px;right:0;background:#17153ae6;border-radius:14px;padding:10px 14px;font-size:14px;white-space:nowrap}.zp-set input{display:block;width:180px;margin-top:6px}
.zp-q{margin-top:10px}.zp-qb{display:flex;gap:4px;margin-top:6px}.zp-qb button{font:800 13px system-ui;border:0;border-radius:99px;padding:5px 10px;background:#fff2;color:#fff;cursor:pointer}.zp-qb button[aria-pressed=true]{background:#ffd84d;color:#17153a}
.zp-say{position:absolute;transform:translate(-50%,-100%);background:#fff;color:#17153a;text-shadow:none;font-size:16px;border-radius:14px;padding:7px 12px;max-width:240px;display:none;box-shadow:0 3px 0 #0003}
.zp-nick{position:absolute;transform:translate(-50%,-100%);font-size:13px;background:#0006;border-radius:8px;padding:1px 7px;white-space:nowrap}
.zp-hurt{position:absolute;inset:0;background:radial-gradient(transparent 55%,#e6394688);opacity:0;transition:opacity .25s}
.zp-joy{position:absolute;left:24px;bottom:24px;width:120px;height:120px;border-radius:50%;background:#fff3;border:3px solid #fff6;pointer-events:auto;display:none}.zp-joy i{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:#fffa}
.zp-jump,.zp-atk{position:absolute;right:28px;bottom:34px;width:86px;height:86px;border-radius:50%;background:#ffd84dcc;border:0;font:900 16px system-ui;color:#17153a;pointer-events:auto;display:none}
.zp-drv{position:absolute;right:28px;bottom:140px;width:70px;height:70px;border-radius:50%;border:0;background:#3fc6d9e6;font-size:30px;pointer-events:auto;display:none;box-shadow:0 4px 12px #0005;cursor:pointer}.zp-drv.on{display:block}
.zp-pbar{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);display:none;gap:8px;align-items:center;background:#171a25e0;padding:8px 10px;border-radius:16px;pointer-events:auto;white-space:nowrap;box-shadow:0 6px 18px #0006}
.zp-pbar span{font-size:13px;opacity:.85;margin:0 6px}.zp-pbar button{border:0;border-radius:11px;padding:9px 12px;font:800 14px system-ui;background:#2e3448;color:#fff;cursor:pointer}.zp-pbar .zp-pcover{background:#7c5cff}
.zp-photo .zp-pbar{display:flex}.zp-photo>*:not(.zp-pbar):not(.zp-msg){visibility:hidden}
.zp-atk{right:126px;bottom:60px;width:74px;height:74px;background:#e63946cc;color:#fff;font-size:26px}
@media (pointer:coarse){.zp-joy,.zp-jump{display:block}.zp-atk.on{display:block}.zp-help{display:none}}`;
    host.append(css);
    hud.innerHTML = `<div class="zp-hurt"></div><div class="zp-top"><span class="zp-name"></span><span class="zp-hp"></span><span class="zp-lives"></span><span class="zp-coins"></span><span class="zp-goal"></span><span class="zp-quest"></span><span class="zp-time"></span></div><div class="zp-msg"></div><div class="zp-intro"></div><div class="zp-ask" role="dialog" aria-label="Question"></div><button class="zp-drv" type="button" aria-label="Drive">🚗</button><div class="zp-pbar"><span>📷 Drag to aim · scroll to zoom</span>${opts.onShot ? '<button class="zp-pcover">📌 Use as the cover</button>' : ''}<button class="zp-psave">⬇️ Save picture</button><button class="zp-pdone">✖ Done</button></div>
<div class="zp-help"></div>
<div class="zp-tools"><button class="zp-pause" title="Pause (P)" aria-label="Pause">⏸</button><button class="zp-cam" title="Photo mode" aria-label="Photo mode">📷</button><button class="zp-snd" aria-pressed="true" title="Sound on or off">🔊</button><button class="zp-lock" aria-pressed="false" title="Shift lock (Shift)">🔒 Shift lock</button><button class="zp-gear" aria-expanded="false" title="Camera settings">⚙️</button>
<div class="zp-set" hidden><label>Camera sensitivity <b class="zp-sv"></b><input type="range" class="zp-sens" min="0.2" max="3" step="0.1"></label><div class="zp-q">Graphics <span class="zp-qb"><button data-q="auto">Auto</button><button data-q="high">High</button><button data-q="low">Fast</button></span></div></div></div><div class="zp-joy"><i></i></div><button class="zp-atk" aria-label="Attack">⚔</button><button class="zp-jump">JUMP</button>`;
    const $h = s => hud.querySelector(s);
    $h('.zp-name').textContent = W.name;
    const armed = GM.weapon !== 'none' && combat;
    $h('.zp-help').textContent = 'Move: WASD or arrows · Jump: Space · Camera: drag · Shift: shift lock' + (armed ? ' · Attack: click or F' : '') + (W.blocks.some(b => b[8] && b[8].bh && b[8].bh.some(x => x.k === 'drive')) ? ' · E: drive' : '') + ' · P: pause · R: back to checkpoint';
    if (armed) $h('.zp-atk').classList.add('on');

    const ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    let Q = quality(), lowNow = Q === 'low';
    // phones on Auto start a little lighter (sharp enough on a small screen, and much less to draw)
    const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820, maxPR = () => Q === 'high' ? 2 : phone ? 1.5 : 2;
    ren.setPixelRatio(lowNow ? 1 : Math.min(maxPR(), devicePixelRatio || 1)); ren.shadowMap.enabled = !lowNow; ren.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
    let bloom = null; try { if (ren.capabilities.isWebGL2) bloom = makeBloom(THREE, ren); } catch { bloom = null; }
    let fastOK = false;
    // glow (bloom), a touch more color and soft dark corners: always on High; on Auto for computers once the frame rate proved fast
    const draw = () => { if (bloom && (Q === 'high' || (Q === 'auto' && !phone && fastOK))) { try { bloom.render(scene, cam); return; } catch { bloom = null; ren.setRenderTarget(null); } } ren.render(scene, cam); };
    const sun = lights(THREE, scene, W.sky, { fog: W.fog == null ? 1 : W.fog, low: lowNow }); if (phone && Q !== 'high' && !lowNow) sun.shadow.mapSize.set(1024, 1024);
    const wthr = weather(THREE, W.weather); if (wthr) { scene.add(wthr.obj); scene.userData.weather = wthr; }
    const fxb = bursts(THREE, scene), fxs = [];
    const cache = {}, geo = {};
    // everything you can bump into, in 4x4 buckets so it stays fast with thousands of blocks
    const boxes = [], buckets = new Map(), movers = [], ramps = [], waters = [], pickups = [], vanishers = [], chars = [], portals = [], spinners = [], turners = [];
    const fallers = [], blinkers = [], anims = [], KIT = window.ZanyKit; LIGHTS = 8;
    const bk = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4);
    const addBox = bx => { boxes.push(bx); for (let i = Math.floor(bx.x0 / 4); i <= Math.floor(bx.x1 / 4); i++) for (let j = Math.floor(bx.z0 / 4); j <= Math.floor(bx.z1 / 4); j++) { const k = i + ',' + j; (buckets.get(k) || buckets.set(k, []).get(k)).push(bx); } };
    let spawn = [0, 1, 0], checksTotal = 0;
    // camera: how far back it can sit before a solid block (or the ground) is in the way
    const _cv = new THREE.Vector3();
    const camClear = (tx, ty, tz, ux, uy, uz, d) => {
      let best = d;
      const ex = tx + ux * d, ez = tz + uz * d, seen = new Set();
      for (let i = Math.floor(Math.min(tx, ex) / 4); i <= Math.floor(Math.max(tx, ex) / 4); i++) for (let j = Math.floor(Math.min(tz, ez) / 4); j <= Math.floor(Math.max(tz, ez) / 4); j++) {
        const L = buckets.get(i + ',' + j); if (!L) continue;
        for (const b of L) {
          if (seen.has(b)) continue; seen.add(b);
          if (b.y1 - b.y0 < 0.6 || b.s && (!b.s.on || !b.s.me.visible || b.s.t === 'vanish' || b.s.t === 'glass' || b.s.b[8] && (b.s.b[8].mat === 'glass' || b.s.b[8].op < 1))) continue;
          // the player standing inside or on top of it doesn't count
          if (tx > b.x0 && tx < b.x1 && tz > b.z0 && tz < b.z1 && ty > b.y0 - 0.2 && ty < b.y1 + 1.6) continue;
          let t0 = 0, t1 = best;
          for (const [o, u, lo, hi] of [[tx, ux, b.x0, b.x1], [ty, uy, b.y0, b.y1], [tz, uz, b.z0, b.z1]]) {
            if (Math.abs(u) < 1e-6) { if (o < lo || o > hi) { t0 = 1e9; break; } continue; }
            let a = (lo - o) / u, c = (hi - o) / u; if (a > c) [a, c] = [c, a];
            t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) break;
          }
          if (t0 <= t1 && t0 < best) best = t0;
        }
      }
      if (TR) for (let k = 1; k <= 8; k++) { const f = best * k / 8, h = tAt(tx + ux * f, tz + uz * f); if (h != null && h > ty + uy * f - 0.4) { best = Math.max(0, f - best / 8); break; } }
      return Math.max(1.2, best - 0.35);
    };
    const actors = [], dyn = [], chOn = new Set();
    // hearts are used in fighting games and whenever something can hurt or heal you
    const hpOn = combat || W.blocks.some(b => b[8] && b[8].bh && b[8].bh.some(x => x.k === 'hurt' || x.k === 'chase' || x.k === 'heal'));
    const isBall = b => b[3] === 'ball' && !(b[8] && (b[8].bh || b[8].nc || b[8].g));
    const scoreOn = !!GM.sgoal || W.blocks.some(b => b[8] && b[8].bh && b[8].bh.some(x => x.k === 'collect')) || (W.blocks.some(isBall) && W.blocks.some(b => b[3] === 'soccer' || b[3] === 'hoop'));
    const balls = [], goals = [];
    const GLEAD = new Map();
    { const rank = b => { const l = b[8] && b[8].bh; if (!l) return 0; return l.some(x => BEHAVIORS[x.k] && BEHAVIORS[x.k].move) ? 3 : l.some(x => x.k === 'door') ? 2 : l.some(x => x.k === 'collect') ? 1 : 0; };
      for (const b of W.blocks) { const g = b[8] && b[8].g, r = rank(b); if (g && r && (!GLEAD.has(g) || rank(GLEAD.get(g)) < r)) GLEAD.set(g, b); } }
    const riders = [];
    const TR = terrainData(W.terrain); if (TR) { scene.add(terrainMesh(THREE, TR, cache)); const wm = terrainWater(THREE, TR, cache); if (wm) { scene.add(wm); waters.push({ x0: TR.x0 - 0.5, x1: TR.x0 + TR.n - 1.5, z0: TR.z0 - 0.5, z1: TR.z0 + TR.n - 1.5, y0: -60, y1: TR.wl / 4, terr: true }); } }
    const tAt = (x, z) => TR ? terrainAt(TR, x, z) : null;
    // ice ground is slippery (the nearest corner decides)
    const T_GND = { t: 'terrain' }, T_ICE = { t: 'ice', terr: 1 };
    const tIce = (x, z) => { if (!TR) return false; const i = Math.round(x - TR.x0 + 0.5), j = Math.round(z - TR.z0 + 0.5); return i >= 0 && j >= 0 && i < TR.n && j < TR.n && TR.m[j * TR.n + i] === 8; };
    // the Start becomes a flat pad when it sits on the ground (old worlds that use it as a floor tile keep the block)
    SPAWN_PAD = (() => {
      const sp = W.blocks.find(b => b[3] === 'spawn'); if (!sp || (Array.isArray(sp[7]) && sp[7].some(v => v !== 1))) return false;
      const solidAt = (x, y, z) => W.blocks.some(b => { const T = TYPES[b[3]]; if (b === sp || !T || !T.solid || T.ramp || (b[8] && (b[8].nc || b[8].bh))) return false; const E = ext(b), x0 = E.cx - E.ex / 2, z0 = E.cz - E.ez / 2; return x >= x0 && x <= x0 + E.ex && z >= z0 && z <= z0 + E.ez && y >= b[1] && y <= b[1] + E.ey; });
      const [x, y, z] = sp, th = tAt(x, z), under = solidAt(x, y - 0.5, z) || (th != null && Math.abs(th - y) < 0.35);
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, c]) => solidAt(x + a, y + 0.5, z + c)).length;
      return under && sides < 2;
    })();
    for (const b of W.blocks) {
      const me = makeBlock(THREE, b, cache, geo); scene.add(me);
      const [, y, , t] = b, E = ext(b), T = TYPES[t], s = { b, me, t, y, E, on: true, timer: 0 };
      if (me.userData.spin) spinners.push(me.userData.spin);
      if (me.userData.fxs) fxs.push(...me.userData.fxs);
      if (t === 'spawn') spawn = [E.cx, y + (SPAWN_PAD ? 0.14 : E.ey), E.cz];
      if (t === 'check') checksTotal++;
      const pr = b[8] || {};
      if (me.userData.turn) turners.push(me.userData.turn);
      const kitR = t === 'kit' && KIT && KIT.ramp(pr.kid || 0); if (kitR && KIT.stairs(pr.kid || 0)) s.stairs = true;
      if ((T.ramp || kitR) && !pr.nc) ramps.push(s);
      if (pr.bl) blinkers.push(s);
      if (pr.an && !(pr.bh && (pr.an === 'pulse' || pr.an === 'wobble' || pr.an === 'bob'))) anims.push(newAnim(s, pr.an));
      if (t === 'water') waters.push({ x0: E.cx - E.ex / 2, x1: E.cx + E.ex / 2, y0: y, y1: y + E.ey * 0.9, z0: E.cz - E.ez / 2, z1: E.cz + E.ez / 2 });
      if (t === 'coin' || t === 'heart' || t === 'chest') pickups.push(s);
      if (t === 'spawner') portals.push({ s, x: E.cx, y, z: E.cz, k: E.sy, timer: 2 + Math.random() * 2, alive: 0 });
      if (T.char) chars.push(newChar(t, me, b, E));
      if (pr.bh) actors.push(newActor(s, pr.bh, T.solid && !pr.nc));
      else if (pr.g && GLEAD.has(pr.g) && !T.char && !T.ramp && canMoveBh(t)) { s.dyn = true; s.lead = GLEAD.get(pr.g); s.home = me.position.clone(); s.rot0 = me.rotation.clone(); s.vis0 = me.visible; s.ox = s.oy = s.oz = 0; riders.push(s); }
      if (t === 'soccer' || t === 'hoop') goals.push({ t, E, y, r: b[5] || 0 });
      if (isBall(b)) { balls.push(newBall(s)); continue; }
      if (!T.solid || pr.nc || s.walk || kitR || (t === 'kit' && KIT && !KIT.box(pr.kid || 0))) continue;
      if (t === 'vanish') vanishers.push(s);
      if (pr.sf === 'fall' && !s.dyn && t !== 'move') { s.home = me.position.clone(); s.fallT = 0; fallers.push(s); }
      let [wx, hy, wz] = (t === 'kit' && KIT ? KIT.box(pr.kid || 0) : T.box) || [1, 1, 1]; if (t === 'spawn' && SPAWN_PAD) hy = 0.12; const r = b[5] || 0, ang = r * Math.PI / 2; let bx;
      if (pr.tx || pr.tz) {
        // tilted: bump into the box that holds the whole tilted thing (simple and safe, never fall through)
        const eu = new THREE.Euler((pr.tx || 0) * Math.PI / 180, ang, (pr.tz || 0) * Math.PI / 180), v = new THREE.Vector3(), cy = y + E.sy / 2;
        bx = { s, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
        for (const ix of [-1, 1]) for (const iy of [0, 1]) for (const iz of [-1, 1]) {
          v.set(ix * E.sx * wx / 2, -E.sy / 2 + iy * E.sy * hy, iz * E.sz * wz / 2).applyEuler(eu);
          bx.x0 = Math.min(bx.x0, E.cx + v.x); bx.x1 = Math.max(bx.x1, E.cx + v.x); bx.y0 = Math.min(bx.y0, cy + v.y); bx.y1 = Math.max(bx.y1, cy + v.y); bx.z0 = Math.min(bx.z0, E.cz + v.z); bx.z1 = Math.max(bx.z1, E.cz + v.z);
        }
      } else if (Number.isInteger(r)) {
        if (r % 2) [wx, wz] = [wz, wx];
        bx = { s, x0: E.cx - E.ex * wx / 2, x1: E.cx + E.ex * wx / 2, y0: y, y1: y + E.ey * hy, z0: E.cz - E.ez * wz / 2, z1: E.cz + E.ez * wz / 2 };
      } else {
        // turned to any angle: a turned box (o), plus the square around it for the quick lookup
        const o = { cx: E.cx, cz: E.cz, c: Math.cos(ang), s: Math.sin(ang), hx: E.sx * wx / 2, hz: E.sz * wz / 2 };
        const rx = Math.abs(o.c) * o.hx + Math.abs(o.s) * o.hz, rz = Math.abs(o.s) * o.hx + Math.abs(o.c) * o.hz;
        bx = { s, o, x0: E.cx - rx, x1: E.cx + rx, y0: y, y1: y + E.ey * hy, z0: E.cz - rz, z1: E.cz + rz };
      }
      if (t === 'move') { s.ox = E.cx; s.bx = bx; movers.push(s); }
      else if (s.dyn) { s.bx = bx; s.b0 = { x0: bx.x0, x1: bx.x1, y0: bx.y0, y1: bx.y1, z0: bx.z0, z1: bx.z1, ocx: bx.o && bx.o.cx, ocz: bx.o && bx.o.cz, o0: bx.o ? { ...bx.o } : null, tilt: !!(pr.tx || pr.tz) }; dyn.push(bx); }
      else addBox(bx);
    }
    for (const r of riders) { const a = actors.find(x => x.s.b === r.lead); if (a) (a.fols || (a.fols = [])).push(r); }
    const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();
    // move a moving thing's bump box: slide it, and turn it too when it spins around (so a spinning bar really sweeps)
    function setBox(b, b0, ex, ey, ez, dyaw) {
      b.y0 = b0.y0 + ey; b.y1 = b0.y1 + ey;
      if (!dyaw || b0.tilt) { b.x0 = b0.x0 + ex; b.x1 = b0.x1 + ex; b.z0 = b0.z0 + ez; b.z1 = b0.z1 + ez; if (b.o) { b.o.cx = b0.ocx + ex; b.o.cz = b0.ocz + ez; } return; }
      const o0 = b0.o0, hx = o0 ? o0.hx : (b0.x1 - b0.x0) / 2, hz = o0 ? o0.hz : (b0.z1 - b0.z0) / 2, a0 = o0 ? Math.atan2(o0.s, o0.c) : 0;
      const cx = (o0 ? o0.cx : (b0.x0 + b0.x1) / 2) + ex, cz = (o0 ? o0.cz : (b0.z0 + b0.z1) / 2) + ez, an = a0 + dyaw, c = Math.cos(an), sn = Math.sin(an);
      b.o = b.o || {}; Object.assign(b.o, { cx, cz, c, s: sn, hx, hz });
      const rx = Math.abs(c) * hx + Math.abs(sn) * hz, rz = Math.abs(sn) * hx + Math.abs(c) * hz;
      b.x0 = cx - rx; b.x1 = cx + rx; b.z0 = cz - rz; b.z1 = cz + rz;
    }
    const _tq = new THREE.Quaternion(), _tv = new THREE.Vector3();
    function tiltBox(b, b0, ex, ey, ez, me, q0i) {
      _tq.copy(me.quaternion).multiply(q0i);
      const cx = (b0.x0 + b0.x1) / 2 + ex, cy = (b0.y0 + b0.y1) / 2 + ey, cz = (b0.z0 + b0.z1) / 2 + ez, hx = (b0.x1 - b0.x0) / 2, hy = (b0.y1 - b0.y0) / 2, hz = (b0.z1 - b0.z0) / 2;
      let rx = 0, ry = 0, rz = 0;
      for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { _tv.set(i * hx, j * hy, k * hz).applyQuaternion(_tq); rx = Math.max(rx, Math.abs(_tv.x)); ry = Math.max(ry, Math.abs(_tv.y)); rz = Math.max(rz, Math.abs(_tv.z)); }
      b.o = null; b.x0 = cx - rx; b.x1 = cx + rx; b.y0 = cy - ry; b.y1 = cy + ry; b.z0 = cz - rz; b.z1 = cz + rz;
    }
    // ⚽ balls: walk into one to kick it (attack kicks harder); it rolls, bounces off walls and scores in goals and hoops
    function newBall(s) {
      const k = s.E.sy, r = 0.42 * k, me = s.me, piv = new THREE.Group();
      scene.remove(me); piv.add(me); me.position.set(0, -r, 0); me.rotation.set(0, 0, 0); scene.add(piv);
      const home = [s.E.cx, s.y + r, s.E.cz]; piv.position.set(...home);
      return { s, piv, r, home, x: home[0], y: home[1], z: home[2], vx: 0, vy: 0, vz: 0, cd: 0, wait: 0 };
    }
    const _ax = new THREE.Vector3();
    function ballHit(B, x, y, z) {
      const r = B.r * 0.9;
      for (const b of near(x - r, y - r, z - r, x + r, y + r, z + r)) if (x + r > b.x0 && x - r < b.x1 && y + r > b.y0 && y - r < b.y1 && z + r > b.z0 && z - r < b.z1 && (!b.o || inO(b.o, x, z, r))) return b;
      return null;
    }
    function resetBall(B) { [B.x, B.y, B.z] = B.home; B.vx = B.vy = B.vz = 0; B.wait = 0; B.piv.position.set(B.x, B.y, B.z); B.piv.visible = true; }
    function updBalls(dt) {
      if (P.kick > 0) P.kick -= dt;
      for (const B of balls) {
        if (B.wait > 0) { B.wait -= dt; if (B.wait <= 0) { resetBall(B); fxb.fire(B.x, B.y, B.z, '#ffffff', 14, 3, 0.2, 4); } continue; }
        if (B.cd > 0) B.cd -= dt;
        // kick
        const dx = B.x - P.x, dz = B.z - P.z, dh = Math.hypot(dx, dz);
        if (B.cd <= 0 && dh < B.r + HW + 0.25 && B.y - B.r < P.y + HH && B.y + B.r > P.y) {
          const sp = Math.hypot(P.vx, P.vz), hard = P.kick > 0 || P.swing > 0, f = hard ? 13 : Math.max(5, sp * 1.7), nx = dh > 1e-3 ? dx / dh : Math.sin(P.face), nz = dh > 1e-3 ? dz / dh : Math.cos(P.face);
          B.vx = nx * f + P.vx * 0.3; B.vz = nz * f + P.vz * 0.3; B.vy = hard ? 7 : 3.5; B.cd = 0.25; Sound.play('pop');
        }
        // move one way at a time and bounce off what it hits
        B.vy -= 22 * dt;
        let nx = B.x + B.vx * dt; if (ballHit(B, nx, B.y, B.z)) { B.vx = -B.vx * 0.6; nx = B.x; }
        let nz = B.z + B.vz * dt; if (ballHit(B, nx, B.y, nz)) { B.vz = -B.vz * 0.6; nz = B.z; }
        let ny = B.y + B.vy * dt, grounded = false;
        const hb = ballHit(B, nx, ny, nz);
        if (hb) { if (B.vy < 0) ny = Math.max(ny, hb.y1 + B.r * 0.9 + 1e-3); else ny = B.y; B.vy = Math.abs(B.vy) > 2.5 ? -B.vy * 0.5 : 0; }
        if (B.vy <= 0 && ballHit(B, nx, ny - B.r * 0.15, nz)) grounded = true;
        const th = tAt(nx, nz); if (th != null && ny - B.r < th) { ny = th + B.r; if (B.vy < 0) B.vy = Math.abs(B.vy) > 2.5 ? -B.vy * 0.5 : 0; grounded = true; }
        if (grounded) { const fr = Math.max(0, 1 - 1.6 * dt); B.vx *= fr; B.vz *= fr; if (Math.hypot(B.vx, B.vz) < 0.05) B.vx = B.vz = 0; }
        const mx = nx - B.x, mz = nz - B.z, md = Math.hypot(mx, mz);
        if (md > 1e-4) { _ax.set(mz, 0, -mx).normalize(); B.piv.rotateOnWorldAxis(_ax, md / B.r); }
        B.x = nx; B.y = ny; B.z = nz; B.piv.position.set(B.x, B.y, B.z);
        if (B.y < -25) { resetBall(B); continue; }
        // goals
        for (const G of goals) {
          const E = G.E;
          if (G.t === 'soccer') {
            if (Math.abs(B.x - E.cx) < E.ex / 2 - 0.1 && Math.abs(B.z - E.cz) < E.ez / 2 && B.y < G.y + E.ey * 0.9 && B.y > G.y) { scoreGoal(B, '⚽ GOAL!', 1); break; }
          } else {
            const a = G.r * Math.PI / 2, k = E.sy / 3, rx = E.cx + Math.sin(a) * 0.25 * k, rz = E.cz + Math.cos(a) * 0.25 * k, ry = G.y + 2.35 * k;
            if (B.vy < 0 && Math.hypot(B.x - rx, B.z - rz) < 0.32 * k && B.y < ry && B.y - B.vy * dt >= ry) { scoreGoal(B, '🏀 Swish!', 2); break; }
          }
        }
      }
    }
    function scoreGoal(B, txt, n) {
      flash(txt); Sound.play('win'); fxb.fire(B.x, B.y + 0.5, B.z, '#ffd84d', 40, 6, 0.26, 8); fxb.fire(B.x, B.y + 0.5, B.z, '#3fc6d9', 24, 5, 0.22, 8);
      B.wait = 1.4; B.vx = B.vz = 0; addScore(n);
    }
    function moveRiders(a, ox, oy, oz) {
      const me = a.me, K = a.k;
      if (K.spin) { _e.set(me.rotation.x - a.rot.x, me.rotation.y - a.rot.y, me.rotation.z - a.rot.z); _q.setFromEuler(_e); }
      const dyaw = K.spin && K.spin.ax === 'y' ? _e.y : 0;
      for (const f of a.fols) {
        _v.set(f.home.x - a.home.x, f.home.y - a.home.y, f.home.z - a.home.z);
        if (K.spin) { _v.applyQuaternion(_q); f.me.rotation.set(f.rot0.x + _e.x, f.rot0.y + _e.y, f.rot0.z + _e.z); }
        f.me.position.set(a.home.x + ox + _v.x, a.home.y + oy + _v.y, a.home.z + oz + _v.z);
        const ex = f.me.position.x - f.home.x, ey = f.me.position.y - f.home.y, ez = f.me.position.z - f.home.z;
        f.dx = ex - f.ox; f.dy = ey - f.oy; f.dz = ez - f.oz; f.ox = ex; f.oy = ey; f.oz = ez;
        f.on = a.s.on; f.me.visible = f.vis0 && me.visible;
        if (f.bx) setBox(f.bx, f.b0, ex, ey, ez, dyaw);
        f.dr = dyaw - (f.yaw0 || 0); f.yaw0 = dyaw; f.rcx = a.home.x + ox; f.rcz = a.home.z + oz;
        // riding a turning group: the turn carries you, plus the leader's own slide (not the part made by the turn)
        if (dyaw) { f.dx = a.s.dx || 0; f.dz = a.s.dz || 0; }
      }
    }
    function newChar(t, me, b, E) {
      const k = E.sy, hp = t === 'bot' ? 0 : EHP * k;
      const c = { t, me, b, k, x: E.cx, y: b[1], z: E.cz, hx: E.cx, hz: E.cz, on: true, say: b[6] || '', hp, max: hp, cd: 0, swing: 0, hitT: 0, talks: !!(b[8] && b[8].bh && b[8].bh.length) };
      if (t !== 'bot' && combat) { const bar = new THREE.Mesh(G2('bar', () => new THREE.PlaneGeometry(0.9, 0.1)), new THREE.MeshBasicMaterial({ color: 0x2fbf71, depthTest: false })); bar.position.y = 1.35; bar.renderOrder = 9; me.add(bar); c.bar = bar; }
      return c;
    }
    function G2(k, f) { return geo[k] || (geo[k] = f()); }
    // ---------- behaviors (set in Studio: Properties → Behaviors) ----------
    // Light & effects → Motion: a little life for a thing (looks only; what you bump into stays put)
    function newAnim(s, an) {
      const me = s.me, B = me.userData.base.slice(), r0 = me.rotation.clone(), y0 = me.position.y, ph = s.b[0] * 0.37 + s.b[2] * 0.21, L = me.userData.light;
      let mats = [];
      if (an === 'rainbow' || an === 'flicker') me.traverse(o => { if (o.isMesh && !o.userData.noProps && o.material && o.material.color) { o.material = o.material.clone(); mats.push(o.material); } });
      return { up(t) {
        if (an === 'pulse') { const f = 1 + Math.sin(t * 4 + ph) * 0.07; me.scale.set(B[0] * f, B[1] * f, B[2] * f); }
        else if (an === 'wobble') me.rotation.z = r0.z + Math.sin(t * 3 + ph) * 0.14;
        else if (an === 'bob') { if (!(s.fallT < 0)) me.position.y = y0 + Math.sin(t * 2.4 + ph) * 0.15; }
        else if (an === 'rainbow') for (const m of mats) { m.color.setHSL(((t * 0.15 + ph) % 1 + 1) % 1, 0.75, 0.6); if (m.emissive && m.emissiveIntensity > 0) m.emissive.copy(m.color); }
        else if (an === 'flicker') { const k = 0.5 + 0.5 * Math.abs(Math.sin(t * 13 + ph) * Math.sin(t * 7.3)); if (L) L.intensity = 2.2 * k; for (const m of mats) if (m.emissive) { if (m.userData.e0 == null) { m.userData.e0 = Math.max(0.7, m.emissiveIntensity || 0); if (m.emissive.getHex() === 0) m.emissive.copy(m.color); } m.emissiveIntensity = m.userData.e0 * k; } }
      } };
    }
    function newActor(s, list, solid) {
      const E = s.E, a = { s, me: s.me, E, y: s.y, k: {}, solid, home: s.me.position.clone(), rot: s.me.rotation.clone(), vis0: s.me.visible, ox: 0, oy: 0, oz: 0, tch: false, gone: false, open: false, doorT: 0, pressed: false, cx: E.cx, cz: E.cz, y0: s.y, y1: s.y + E.ey };
      for (const x of list) a.k[x.k] = x;
      const K = a.k;
      if (K.slide || K.float || K.orbit || K.spin && solid) s.dyn = true;
      // spinning around a tilted axis (x or z): the bump box follows the turning shape (the box around it, each frame)
      if (K.spin && K.spin.ax !== 'y' && solid) { a.tspin = true; a.q0i = s.me.quaternion.clone().invert(); }
      if (K.drive) { s.dyn = true; a.dox = a.doy = a.doz = a.dyaw = 0; }
      if (K.chase || K.follow) {
        s.walk = true; const hp = K.chase ? K.chase.hp * 10 : 0;
        a.w = { t: 'thing', bh: a, me: s.me, b: s.b, k: Math.max(1, E.sy), x: E.cx, y: s.y, z: E.cz, hx: E.cx, hz: E.cz, on: true, hp, max: hp, cd: 0, swing: 0, hitT: 0 };
        if (K.chase) chars.push(a.w);
      }
      if (K.door && K.door.how === 'appears') { s.on = false; s.me.visible = false; }
      return a;
    }
    const goo = [];
    function throwGoo(x, y, z, n) {
      const me = new THREE.Mesh(G2('goo', () => new THREE.IcosahedronGeometry(0.2, 1)), cache.gooM || (cache.gooM = new THREE.MeshStandardMaterial({ color: '#b34dff', emissive: '#7a1fd0', emissiveIntensity: 0.7, roughness: 0.4 })));
      const dx = P.x - x, dz = P.z - z, d = Math.hypot(dx, dz) || 1, tf = d / 7; me.position.set(x, y, z); scene.add(me);
      goo.push({ me, vx: dx / d * 7, vz: dz / d * 7, vy: (P.y + 0.9 - y) / tf + 4.5 * tf, life: 3, n }); Sound.play('pop');
    }
    function updGoo(dt) {
      for (let i = goo.length - 1; i >= 0; i--) {
        const g = goo[i], m = g.me.position; g.life -= dt; g.vy -= 9 * dt; m.x += g.vx * dt; m.y += g.vy * dt; m.z += g.vz * dt; g.me.rotation.x += dt * 6;
        const hitP = !P.won && !P.over && Math.abs(m.x - P.x) < 0.55 && Math.abs(m.z - P.z) < 0.55 && m.y > P.y - 0.1 && m.y < P.y + HH;
        if (hitP) hurt(g.n, m.x - g.vx, m.z - g.vz);
        if (hitP || g.life <= 0 || m.y < -5 || near(m.x - 0.1, m.y - 0.1, m.z - 0.1, m.x + 0.1, m.y + 0.1, m.z + 0.1).length) { if (!hitP) fxb.fire(m.x, m.y, m.z, '#b34dff', 8, 2, 0.16, 4); scene.remove(g.me); goo.splice(i, 1); }
      }
    }
    function resetActors() {
      for (const g of goo) scene.remove(g.me); goo.length = 0; P.stars = 0; for (const B of balls) resetBall(B);
      for (const a of actors) {
        a.q = 0; a.qp = 0; a.ds = null; a.th = null; a.ans = 0; a.reply = 0; if (a.k.drive) a.dox = a.doy = a.doz = a.dyaw = 0;
        a.gone = false; a.tch = false; a.pressed = false; a.open = false; a.doorT = 0;
        const ap = a.k.door && a.k.door.how === 'appears'; a.s.on = !ap; a.me.visible = ap ? false : a.vis0;
        if (a.w) { a.w.x = a.w.hx; a.w.z = a.w.hz; a.w.on = true; a.w.hp = a.w.max; }
      }
    }
    function updActor(a, dt, aTalk) {
      const K = a.k, me = a.me, s = a.s, E = a.E; let ox = 0, oy = 0, oz = 0;
      if (K.float) { const w = K.float.s * 0.4; oy += (1 - Math.cos(t * w)) / 2 * K.float.h * 0.5; }
      if (K.slide) { const S = K.slide, w = Math.PI * S.s * 0.6 / S.d, v = (1 - Math.cos(t * w)) / 2 * S.d; if (S.ax === 'x') ox += v; else if (S.ax === 'z') oz += v; else oy += v; }
      if (K.orbit) { const O = K.orbit, w = O.s * 0.6 / O.r; ox += Math.sin(t * w) * O.r; oz += (Math.cos(t * w) - 1) * O.r; }
      if (K.door && a.open && K.door.how === 'slides up') { a.doorT = Math.min(1, a.doorT + dt * 1.5); oy += a.doorT * (E.ey + 0.05); }
      if (K.button && a.pressed) oy -= Math.min(0.15, E.ey * 0.3);
      let face = null;
      if (K.drive) {
        ox += a.dox; oy += a.doy; oz += a.doz; face = a.rot.y + a.dyaw;
        if (!P.drv && !P.won && !P.over) { const d = Math.hypot(P.x - (E.cx + a.dox), P.z - (E.cz + a.doz)); if (d < Math.max(E.ex, E.ez) / 2 + 1.3 && Math.abs(P.y - (a.y + a.doy)) < 2.5 && d < drvNear.d) { drvNear.d = d; drvNear.a = a; } }
      }
      const ended = P.won || P.over;
      if (a.w) {
        const Wk = a.w, B = K.chase || K.follow;
        if (Wk.on) {
          const dx = P.x - Wk.x, dz = P.z - Wk.z, d = Math.hypot(dx, dz), stop = K.chase ? 0.3 : 2;
          let mv = 0;
          // attack styles: walk after you, hop, wind up and dash, or keep away and throw goo balls
          let sp = B.s * 0.8, dir = 1;
          const wy = K.chase && !ended && d < B.r ? K.chase.way : 'walks';
          if (wy === 'hops') { a.pt = (a.pt || 0) + dt; const ph = a.pt % 1.1; if (ph < 0.55) { sp *= 1.9; oy += Math.sin(ph / 0.55 * Math.PI) * 0.9; } else dir = 0; }
          else if (wy === 'dashes') {
            const D = a.ds || (a.ds = { m: 0, t: 0 }); D.t -= dt;
            if (D.m === 0) { sp *= 0.45; if (d < B.r * 0.8 && D.t <= 0) { D.m = 1; D.t = 0.6; Sound.play('pop'); } }
            else if (D.m === 1) { dir = 0; oy += Math.abs(Math.sin(t * 40)) * 0.08; if (D.t <= 0) { D.m = 2; D.t = 0.45; } }
            else { sp *= 4.2; if (D.t <= 0) { D.m = 0; D.t = 1.3; } }
          } else if (wy === 'throws') { dir = d < 4 ? -1 : d > 6.5 ? 1 : 0; a.th = (a.th == null ? 1.2 : a.th) - dt; if (a.th <= 0 && Math.abs(P.y - Wk.y) < 4) { a.th = 2.2; throwGoo(Wk.x, Wk.y + E.ey * 0.8, Wk.z, K.chase.n); } }
          if (!ended && dir && d < B.r && d > stop && Math.abs(P.y - Wk.y) < 4 && Wk.hitT <= 0) {
            const nx = Wk.x + dx / d * sp * dt * dir, nz = Wk.z + dz / d * sp * dt * dir;
            if (floorAt(nx, nz, Wk.y) && !near(nx - 0.2, Wk.y + 0.1, nz - 0.2, nx + 0.2, Wk.y + 1, nz + 0.2).some(b => b.y0 < Wk.y + 0.9)) { Wk.x = nx; Wk.z = nz; mv = 1; const th = tAt(nx, nz); if (th != null && Math.abs(th - Wk.y) < 0.7) Wk.y = th; }
          }
          if (d < B.r) face = Math.atan2(dx, dz);
          if (mv) oy += Math.abs(Math.sin(t * 9)) * 0.08;
          if (Wk.hitT > 0) Wk.hitT -= dt; if (Wk.cd > 0) Wk.cd -= dt;
          if (K.chase && !ended) {
            const hw = Math.max(E.ex, E.ez) / 2;
            if (d < hw + HW + 0.15 && P.y < Wk.y + E.ey + 0.1 && P.y + HH > Wk.y) {
              if (P.vy < 0 && P.y > Wk.y + E.ey * 0.6) { damage(Wk, PDMG * 2, 0, 0); P.vy = 9; }
              else if (Wk.cd <= 0) { Wk.cd = 0.9; hurt(K.chase.n, Wk.x, Wk.z); }
            }
          }
        }
        ox += Wk.x - E.cx; oz += Wk.z - E.cz; oy += Wk.y - a.y;
        if (!Wk.on) a.gone = true;
      }
      s.dx = ox - a.ox; s.dy = oy - a.oy; s.dz = oz - a.oz; a.ox = ox; a.oy = oy; a.oz = oz;
      me.position.set(a.home.x + ox, a.home.y + oy, a.home.z + oz);
      if (a.w && a.w.hitT > 0) { const B0 = me.userData.base, f = 1 + a.w.hitT; me.scale.set(B0[0] * f, B0[1] / f, B0[2] * f); } else if (a.w) { const B0 = me.userData.base; me.scale.set(B0[0], B0[1], B0[2]); }
      if (K.spin) { const S = K.spin, r = t * S.s * 0.6; me.rotation.set(a.rot.x + (S.ax === 'x' ? r : 0), a.rot.y + (S.ax === 'y' ? r : 0), a.rot.z + (S.ax === 'z' ? r : 0)); }
      else if (face != null) me.rotation.y = face;
      if (s.dyn && s.bx && a.tspin) { tiltBox(s.bx, s.b0, ox, oy, oz, me, a.q0i); s.dr = 0; }
      else if (s.dyn && s.bx) { const dy = K.spin && K.spin.ax === 'y' ? me.rotation.y - a.rot.y : K.drive ? a.dyaw : 0; setBox(s.bx, s.b0, ox, oy, oz, dy); s.dr = K.drive ? 0 : dy - (s.yaw0 || 0); s.yaw0 = dy; s.rcx = me.position.x; s.rcz = me.position.z; if (P.drv === a) { s.bx.y0 = s.bx.y1 = -1e4; } }
      a.cx = E.cx + ox; a.cz = E.cz + oz; a.y0 = a.y + oy; a.y1 = a.y0 + E.ey;
      if (a.fols) moveRiders(a, ox, oy, oz);
      if (ended || a.gone || !me.visible) { a.tch = false; return; }
      if (K.quest) {
        const Q = K.quest, d = Math.hypot(P.x - a.cx, P.z - a.cz), nq = d < Math.max(E.ex, E.ez) / 2 + 2.5 && Math.abs(P.y - a.y0) < 3;
        const val = () => Q.want === 'coins' ? P.coins : Q.want === 'enemies' ? P.kos : P.stars;
        if (nq && !a.q) { a.q = 1; a.qb = val(); Sound.play('bell'); flash('📜 New quest!'); }
        a.qp = a.q === 1 ? Math.min(Q.n, val() - a.qb) : a.q === 2 ? Q.n : 0;
        if (a.q === 1 && a.qp >= Q.n && nq) { a.q = 2; Sound.play('magic'); flash('Quest done! 🎉'); fxb.fire(a.cx, a.y1 + 0.5, a.cz, '#ffd84d', 30, 5, 0.24, 7); if (Q.ch) openCh(Q.ch); if (Q.fin === 'win') win(); }
        if (nq && d < aTalk.d) { aTalk.d = d; aTalk.c = { say: a.q === 2 ? 'Thank you! 🎉' : Q.text, x: a.cx, y: a.y1 - 1.9, z: a.cz, k: 1 }; }
      }
      if (K.ask) {
        const d = Math.hypot(P.x - a.cx, P.z - a.cz), nq = d < Math.max(E.ex, E.ez) / 2 + 2.5 && Math.abs(P.y - a.y0) < 3;
        if (!nq) { if (a.ans === -1) a.ans = 0; }
        else if (!a.ans && d < askNear.d) { askNear.d = d; askNear.a = a; }
        else if (a.ans && a.reply && d < aTalk.d) { aTalk.d = d; aTalk.c = { say: K.ask['r' + a.reply], x: a.cx, y: a.y1 - 1.9, z: a.cz, k: 1 }; }
      }
      if (K.say) { const d = Math.hypot(P.x - a.cx, P.z - a.cz); if (d < Math.max(E.ex, E.ez) / 2 + 3 && Math.abs(P.y - a.y0) < 3 && d < aTalk.d) { aTalk.d = d; aTalk.c = { say: K.say.text, x: a.cx, y: a.y1 - 1.9, z: a.cz, k: 1 }; } }
      // touching: your body overlaps the thing (standing on it counts)
      const tch = Math.abs(P.x - a.cx) < E.ex / 2 + HW + 0.1 && Math.abs(P.z - a.cz) < E.ez / 2 + HW + 0.1 && P.y < a.y1 + 0.12 && P.y + HH > a.y0 - 0.05;
      const enter = tch && !a.tch; a.tch = tch;
      if (K.bounce && (P.ground === s || (!a.solid && tch && P.vy <= 0 && P.y > a.y0))) { P.vy = 8 + K.bounce.p * 1.8; P.ground = null; Sound.play('jump'); fxb.fire(P.x, P.y + 0.1, P.z, '#ffd84d', 12, 3, 0.2, 6); const B0 = me.userData.base; me.scale.set(B0[0] * 1.1, B0[1] * 0.8, B0[2] * 1.1); setTimeout(() => { if (!a.w) me.scale.set(B0[0], B0[1], B0[2]); }, 150); }
      if (!tch) return;
      if (K.hurt) hurt(K.hurt.n, a.cx, a.cz);
      if (!enter) return;
      const mid = a.y0 + E.ey / 2;
      if (K.collect) { P.stars++; a.gone = true; me.visible = false; s.on = false; addScore(K.collect.pts); Sound.play('coin'); fxb.fire(a.cx, mid, a.cz, '#ffd84d', 18, 3.2, 0.22, 6); flash(`+${K.collect.pts} ⭐`); if (K.collect.ch) openCh(K.collect.ch); }
      if (K.heal && hpOn && P.hp < GM.hp) { a.gone = true; me.visible = false; s.on = false; P.hp = Math.min(GM.hp, P.hp + K.heal.n); Sound.play('power'); flash(`+${K.heal.n} ❤️`); fxb.fire(a.cx, mid, a.cz, '#ff6fae', 18, 3, 0.24, 4); }
      if (K.speed) { P.boost = 0.6 + K.speed.p * 0.3; Sound.play('power'); flash('Speed boost! ⚡'); fxb.fire(P.x, P.y + 0.5, P.z, '#3fc6d9', 14, 3, 0.2, 2); }
      if (K.checkpoint) { const c = [a.cx, a.solid ? a.y1 : a.y0, a.cz]; if (P.check.join() !== c.join()) { P.check = c; flash('Checkpoint! 🚩'); Sound.play('bell'); fxb.fire(c[0], c[1] + 0.5, c[2], '#2fbf71', 22, 4, 0.22, 7); } }
      if (K.button) { if (!a.pressed) { a.pressed = true; Sound.play('click'); } openCh(K.button.ch); }
      if (K.sound) Sound.play(K.sound.snd);
      if (K.teleport && P.tp <= 0) {
        const all = actors.filter(o => o.k.teleport && o.k.teleport.ch === K.teleport.ch && !o.gone);
        if (all.length < 2) flash('This teleporter needs a partner of the same color');
        else { const dst = all[(all.indexOf(a) + 1) % all.length]; fxb.fire(P.x, P.y + 1, P.z, CH_COLORS[K.teleport.ch], 20, 4, 0.22, 2); P.x = dst.cx; P.z = dst.cz; P.y = (dst.solid ? dst.y1 : dst.y0) + 0.02; P.vx = P.vy = P.vz = 0; dst.tch = true; P.tp = 1; Sound.play('teleport'); fxb.fire(P.x, P.y + 1, P.z, CH_COLORS[K.teleport.ch], 20, 4, 0.22, 2); }
      }
      if (K.lose) die('Oh no! ☠️');
      if (K.win) win();
    }

    const enemiesAtStart = chars.filter(c => c.t !== 'bot').length;
    // player
    const look = Z.normalize(opts.look || Z.local()), av = Z.build(THREE, look); av.scale.setScalar(0.74); scene.add(av);
    let weapon = null; if (armed) { weapon = weaponModel(THREE, GM.weapon, COLORS[GM.wcolor], GM); av.getObjectByName('armR').add(weapon); }
    if (Array.isArray(opts.from) && opts.from.every(Number.isFinite)) spawn = opts.from.slice(0, 3);
    const P = { x: spawn[0], y: spawn[1], z: spawn[2], vx: 0, vy: 0, vz: 0, ground: null, face: 0, check: spawn.slice(), coins: 0, t0: performance.now(), won: false, stars: 0, dead: 0, hp: GM.hp, hurt: 0, cd: 0, swing: 0, boost: 0, swim: false, passed: new Set(), kos: 0, score: 0, lives: GM.lives || 0, over: false, tp: 0, wasSwim: false };
    const HW = 0.3, HH = 1.7;
    let yaw = Math.PI, pitch = 0.35, dist = 7, sens = getSens(), lock = false;
    const keys = {}, joy = { x: 0, y: 0 }; let jumpQ = false, atkQ = false;
    const kd = e => {
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) setLock(!lock);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (photo) { if (e.code === 'Escape' || e.code === 'KeyC' || e.code === 'KeyP') setPhoto(false); return; }
      if (e.code === 'KeyC' && !e.repeat && !paused) { setPhoto(true); return; }
      if (e.code === 'KeyP' && !e.repeat) { togglePause(); return; }
      if (e.code === 'KeyR' && !e.repeat && !paused) { toCheck(); return; }
      if (paused) return;
      if ((e.code === 'KeyE' || e.code === 'Enter') && !e.repeat && (P.drv || drvNear.a)) { toggleDrive(); return; }
      if (askOn && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Numpad1' || e.code === 'Numpad2')) { answer(+e.code.slice(-1)); return; }
      gesture(); keys[e.code] = true; if (e.code === 'Space') jumpQ = true; if (e.code === 'KeyF' || e.code === 'KeyE') { atkQ = true; P.kick = 0.35; }
    };
    const ku = e => { keys[e.code] = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    let drag = null;
    cv.addEventListener('pointerdown', e => { cv.focus(); gesture(); if (lock) { atkQ = true; return; } drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 }; cv.setPointerCapture(e.pointerId); });
    const turn = (mx, my) => { yaw -= mx * 0.008 * sens; pitch = Math.max(-0.2, Math.min(1.2, pitch + my * 0.006 * sens)); };
    cv.addEventListener('pointermove', e => { if (lock || !drag || drag.id !== e.pointerId) return; drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); turn(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; });
    cv.addEventListener('pointerup', () => { if (drag && drag.moved < 6) atkQ = true; drag = null; }); cv.addEventListener('pointercancel', () => { drag = null; });
    // Shift lock: Shift (or the 🔒 button) locks the mouse; moving it turns the camera and you face where you look
    const mm = e => { if (lock && document.pointerLockElement === cv) turn(e.movementX, e.movementY); };
    document.addEventListener('mousemove', mm);
    const lb = $h('.zp-lock'), gb = $h('.zp-gear'), sb = $h('.zp-sens'), sv = $h('.zp-sv');
    const setLock = on => {
      lock = on; lb.setAttribute('aria-pressed', String(on));
      if (on && cv.requestPointerLock && !matchMedia('(pointer:coarse)').matches) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch {} }
      if (!on && document.pointerLockElement === cv) document.exitPointerLock();
    };
    const plc = () => { if (lock && document.pointerLockElement !== cv && !matchMedia('(pointer:coarse)').matches) { lock = false; lb.setAttribute('aria-pressed', 'false'); } };
    document.addEventListener('pointerlockchange', plc);
    cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(3, Math.min(20, dist + e.deltaY * 0.01)); }, { passive: false });
    sb.value = String(sens); sv.textContent = sens.toFixed(1) + '×';
    const qbs = [...hud.querySelectorAll('.zp-qb button')];
    const applyQ = q => {
      Q = q; for (const b of qbs) b.setAttribute('aria-pressed', String(b.dataset.q === q));
      lowNow = q === 'low'; ren.setPixelRatio(lowNow ? 1 : Math.min(maxPR(), devicePixelRatio || 1)); ren.shadowMap.enabled = !lowNow; sun.castShadow = !lowNow;
      { const ms = q === 'high' ? 4096 : phone ? 1024 : 2048; if (sun.shadow.mapSize.x !== ms && !lowNow) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }
      const U = scene.userData.skyU; if (U) U.clouds.value = lowNow ? 0 : scene.userData.sky.clouds;
      scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
      perf.n = 0; perf.sum = 0; perf.stage = 0;
    };
    for (const b of qbs) b.addEventListener('click', () => { try { localStorage.setItem(QKEY, b.dataset.q); } catch {} applyQ(b.dataset.q); });
    // Auto: watch the frame rate for a few seconds; if it's slow, draw fewer pixels, then turn off shadows and clouds
    const perf = { n: 0, sum: 0, stage: 0, wait: 1.5 };
    const autoQ = dt => {
      if (Q !== 'auto' || perf.stage > 1) return;
      if (perf.wait > 0) { perf.wait -= dt; return; }
      perf.n++; perf.sum += dt; if (perf.n < 120) return;
      const fps = perf.n / perf.sum; perf.n = 0; perf.sum = 0; perf.wait = 0.5;
      if (fps > 48) { perf.stage = 9; fastOK = true; return; }
      if (perf.stage === 0) { ren.setPixelRatio(1); perf.stage = 1; }
      else { ren.shadowMap.enabled = false; sun.castShadow = false; const U = scene.userData.skyU; if (U) U.clouds.value = 0; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); perf.stage = 2; }
    };
    for (const b of qbs) b.setAttribute('aria-pressed', String(b.dataset.q === Q));
    lb.addEventListener('click', () => setLock(!lock));
    gb.addEventListener('click', () => { const p = $h('.zp-set'); p.hidden = !p.hidden; gb.setAttribute('aria-expanded', String(!p.hidden)); });
    sb.addEventListener('input', () => { sens = +sb.value; sv.textContent = sens.toFixed(1) + '×'; try { localStorage.setItem(SENS_KEY, String(sens)); } catch {} });
    $h('.zp-jump').addEventListener('pointerdown', e => { e.preventDefault(); gesture(); jumpQ = true; });
    // sound: on unless the player turned it off (saved for every game); music starts after the first key or tap
    $h('.zp-pause').onclick = () => togglePause();
    const snb = $h('.zp-snd'); let musicOn = false;
    const showSnd = () => { snb.textContent = Sound.muted ? '🔇' : '🔊'; snb.setAttribute('aria-pressed', String(!Sound.muted)); };
    function gesture() { Sound.unlock(); if (!musicOn && GM.music && !P.won && !P.over) { musicOn = true; Sound.music(GM.music); } }
    snb.addEventListener('click', () => { Sound.setMuted(!Sound.muted); showSnd(); gesture(); }); showSnd();
    $h('.zp-atk').addEventListener('pointerdown', e => { e.preventDefault(); atkQ = true; });
    $h('.zp-cam').addEventListener('click', e => { e.stopPropagation(); setPhoto(true); });
    $h('.zp-pdone').addEventListener('click', e => { e.stopPropagation(); setPhoto(false); });
    $h('.zp-psave').addEventListener('click', e => { e.stopPropagation(); photoCam(); draw(); const a = document.createElement('a'); a.download = (W.name || 'zany').replace(/[^\p{L}\p{N}]+/gu, '-') + '.png'; a.href = cv.toDataURL('image/png'); a.click(); flash('Saved! 📷'); });
    if (opts.onShot) $h('.zp-pcover').addEventListener('click', e => { e.stopPropagation(); opts.onShot(camAt()); const b = e.currentTarget; b.textContent = '✅ Cover set!'; setTimeout(() => { b.textContent = '📌 Use as the cover'; }, 1500); });
    $h('.zp-drv').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toggleDrive(); });
    const jy = $h('.zp-joy'), knob = jy.querySelector('i'); let jid = null; const jr = 60;
    const jmove = e => { const r = jy.getBoundingClientRect(); let dx = e.clientX - r.left - jr, dy = e.clientY - r.top - jr; const l = Math.hypot(dx, dy); if (l > jr) { dx *= jr / l; dy *= jr / l; } joy.x = dx / jr; joy.y = dy / jr; knob.style.transform = `translate(${dx}px,${dy}px)`; };
    jy.addEventListener('pointerdown', e => { gesture(); jid = e.pointerId; jy.setPointerCapture(jid); jmove(e); });
    jy.addEventListener('pointermove', e => { if (e.pointerId === jid) jmove(e); });
    const jend = () => { jid = null; joy.x = joy.y = 0; knob.style.transform = ''; };
    jy.addEventListener('pointerup', jend); jy.addEventListener('pointercancel', jend);
    const bubble = document.createElement('div'); bubble.className = 'zp-say'; hud.append(bubble);

    const msg = (html, buttons, cls) => { const m = $h('.zp-msg'); m.className = 'zp-msg' + (cls ? ' ' + cls : ''); m.innerHTML = html; if (buttons && buttons.length) { const row = document.createElement('div'); row.className = 'zp-btns'; for (const [t, f, ghost] of buttons) { const b = document.createElement('button'); b.textContent = t; b.onclick = f; if (ghost) b.className = 'ghost'; row.append(b); } m.append(row); } m.style.display = html ? 'block' : 'none'; };
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    // a big friendly end card: icon, title, why, little stat chips, then buttons
    const endCard = (ico, title, why, chips, buttons, cls) => msg(`<div class="zp-ico">${ico}</div><h2>${esc(title)}</h2>${why ? `<p>${esc(why)}</p>` : ''}${chips.length ? `<div class="zp-chips">${chips.map(c => `<span${c[1] ? ' class="hot"' : ''}>${esc(c[0])}</span>`).join('')}</div>` : ''}`, buttons, cls);
    const BKEY = 'zany.studio.best.' + String(W.id || W.name || 'w').slice(0, 40);
    const getBest = () => { try { return +localStorage.getItem(BKEY) || 0; } catch { return 0; } };
    const setBest = v => { try { localStorage.setItem(BKEY, String(v)); } catch {} };
    let paused = false, pausedAt = 0;
    function togglePause(on) {
      on = on === undefined ? !paused : on; if (on === paused) return;
      if (on && (P.won || P.over)) return;
      paused = on; for (const k in keys) keys[k] = false; joy.x = joy.y = 0;
      const pb = $h('.zp-pause'); if (pb) pb.setAttribute('aria-pressed', String(on));
      if (on) { pausedAt = performance.now(); if (lock) setLock(false); endCard('⏸', 'Paused', '', [], [['▶ Keep playing', () => togglePause(false)], ['🚩 Back to checkpoint', () => { togglePause(false); toCheck(); }, 1], ['🔄 Start over', () => { togglePause(false); restart(); }, 1]].concat(opts.onExit ? [['🛠 Back to building', () => opts.onExit(), 1]] : []), 'pause'); }
      else { P.t0 += performance.now() - pausedAt; msg(''); setTimeout(() => cv.focus(), 0); }
    }
    // 📷 photo mode: everything stops, the buttons hide, drag to aim; use the view as the game's cover or save a picture
    let photo = false;
    function setPhoto(on) {
      if (on === photo || (on && (P.won || P.over))) return;
      if (on && paused) return;
      photo = on; paused = on; for (const k in keys) keys[k] = false; joy.x = joy.y = 0;
      if (on) { pausedAt = performance.now(); if (lock) setLock(false); } else { P.t0 += performance.now() - pausedAt; setTimeout(() => cv.focus(), 0); }
      hud.classList.toggle('zp-photo', on);
    }
    function camAt() { const tx = P.x, ty = P.y + 1.4, tz = P.z; return { p: [cam.position.x, cam.position.y, cam.position.z], t: [tx, ty, tz] }; }
    function photoCam() {
      const tx = P.x, ty = P.y + 1.4, tz = P.z, ux = Math.sin(yaw) * Math.cos(pitch), uy = Math.sin(pitch), uz = Math.cos(yaw) * Math.cos(pitch), cd = camClear(tx, ty, tz, ux, uy, uz, dist);
      cam.position.set(tx + ux * cd, ty + uy * cd, tz + uz * cd); cam.lookAt(tx, ty, tz);
    }
    function toCheck() { if (P.won || P.over || P.dead > 0) return; respawn(); flash('Back to the checkpoint 🚩'); }
    let flashT = 0, flashTxt = ''; const flash = t => { flashTxt = t; flashT = 1.4; };
    const respawn = () => { const dv = P.drv; leaveCar(true); if (dv && dv.doy < -10) dv.dox = dv.doy = dv.doz = dv.dyaw = 0; [P.x, P.y, P.z] = P.check; P.vx = P.vy = P.vz = 0; P.dead = 0.6; P.hp = GM.hp; };
    function hurt(n, fromX, fromZ) {
      if (P.dead > 0 || P.hurt > 0 || P.won || P.over) return;
      if (!hpOn) return die();
      P.hp -= n; Sound.play('hurt'); P.hurt = 0.7; $h('.zp-hurt').style.opacity = '1'; setTimeout(() => { $h('.zp-hurt').style.opacity = '0'; }, 250);
      const dx = P.x - fromX, dz = P.z - fromZ, d = Math.hypot(dx, dz) || 1; P.vx = dx / d * 9; P.vz = dz / d * 9; P.vy = 6;
      if (P.hp <= 0) die('Knocked out! Back to the checkpoint');
    }
    // falling, lava, danger zones and running out of hearts: lose a life (if the game counts lives) and go back
    function die(txt) {
      if (P.dead > 0 || P.won || P.over) return;
      Sound.play('hurt');
      if (GM.lives) { P.lives--; if (P.lives <= 0) { respawn(); return gameOver('No lives left'); } txt = (txt ? txt + ' · ' : '') + `${P.lives} ${P.lives === 1 ? 'life' : 'lives'} left`; }
      if (txt) flash(txt); respawn();
    }
    function gameOver(why) {
      P.over = true; Sound.stopMusic(); musicOn = false; Sound.play('lose');
      const secs = (performance.now() - P.t0) / 1000, ch = [[`⏱ ${secs.toFixed(1)} s`]]; if (scoreOn) ch.push([`⭐ ${P.score}${GM.sgoal ? ' / ' + GM.sgoal : ''}`]); if (P.kos) ch.push([`💥 ${P.kos}`]);
      endCard('😵', 'Game over', why, ch, [['🔄 Try again', restart]].concat(opts.onExit ? [['🛠 Back to building', () => opts.onExit(), 1]] : []), 'lose');
    }
    // 🚗 driving: get in with E, steer like a car (boats stay on water), get out with E
    const drvNear = { a: null, d: 9 }, touchUI = matchMedia('(pointer: coarse)').matches;
    function toggleDrive() {
      if (P.won || P.over || paused || P.dead > 0) return;
      if (P.drv) return leaveCar();
      const a = drvNear.a; if (!a) return;
      P.drv = a; P.drvSpd = 0; P.face = a.rot.y + a.dyaw; P.x = a.E.cx + a.dox; P.z = a.E.cz + a.doz; P.y = a.y + a.doy; P.vx = P.vy = P.vz = 0;
      Sound.play('horn'); flash(touchUI ? 'Drive! Tap 🚶 to get out' : 'Drive! E to get out');
    }
    function leaveCar(stay) {
      const a = P.drv; if (!a) return; P.drv = null; P.drvSpd = 0;
      if (stay) return;
      const h = P.face, rx = -Math.cos(h), rz = Math.sin(h), off = a.E.sx / 2 + 0.7;
      for (const sgn of [1, -1]) { const x = P.x + rx * off * sgn, z = P.z + rz * off * sgn; if (!near(x - HW, P.y + 0.1, z - HW, x + HW, P.y + HH, z + HW).some(b => hit(b, x, P.y + 0.1, z))) { P.x = x; P.z = z; break; } }
      P.y += 0.1; P.vx = P.vz = 0;
    }
    function driveInput(dt, ix, iz) {
      const a = P.drv, MAX = (4 + a.k.drive.s * 1.6) * (P.boost > 0 ? 1.5 : 1), th = -iz;
      let v = P.drvSpd;
      if (Math.abs(th) > 0.1) v += th * MAX * (Math.sign(th) !== Math.sign(v) && Math.abs(v) > 0.3 ? 2.2 : 0.9) * dt;
      else v *= Math.max(0, 1 - 1.8 * dt);
      if (keys.Space) v *= Math.max(0, 1 - 6 * dt);
      v = Math.max(-MAX * 0.45, Math.min(MAX, v)); if (Math.abs(v) < 0.02) v = 0;
      P.face -= ix * 2.3 * dt * Math.min(1, Math.abs(v) / 4) * Math.sign(v || 1) * (Math.abs(v) > 0.05 ? 1 : 0);
      P.drvSpd = v; P.vx = Math.sin(P.face) * v; P.vz = Math.cos(P.face) * v;
    }
    // after moving: the car's nose, tail and sides must not poke into walls; boats must stay on water
    function driveFix(px0, pz0, py0) {
      const a = P.drv, E = a.E, h = P.face, fx = Math.sin(h), fz = Math.cos(h), L = E.sz / 2 * 0.9, Wd = E.sx / 2 * 0.8, y = P.y + Math.min(0.6, E.ey * 0.4);
      const pts = [[fx * L, fz * L], [-fx * L, -fz * L], [fz * Wd, -fx * Wd], [-fz * Wd, fx * Wd], [fx * L + fz * Wd, fz * L - fx * Wd], [fx * L - fz * Wd, fz * L + fx * Wd]];
      let bad = false;
      for (const [dx, dz] of pts) { const x = P.x + dx, z = P.z + dz; if (near(x - 0.05, y - 0.05, z - 0.05, x + 0.05, y + 0.05, z + 0.05).some(b => b.y1 > y && b.y0 < y && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && (!b.o || inO(b.o, x, z, 0)))) { bad = true; break; } }
      if (a.s.t === 'boat') {
        const onW = v => P.x > v.x0 - 0.3 && P.x < v.x1 + 0.3 && P.z > v.z0 - 0.3 && P.z < v.z1 + 0.3 && (!v.terr || !(tAt(P.x, P.z) > v.y1 - 0.25));
        if (!waters.some(onW)) bad = true; P.y = py0; P.vy = 0; P.ground = { t: 'boat' }; P.swim = false;
      }
      if (bad) { P.x = px0; P.z = pz0; if (Math.abs(P.drvSpd) > 4) Sound.play('boom'); P.drvSpd *= -0.25; }
      a.dox = P.x - E.cx; a.doz = P.z - E.cz; a.doy = P.y - a.y; a.dyaw = P.face - a.rot.y;
      a.me.position.set(a.home.x + a.dox, a.home.y + a.doy, a.home.z + a.doz); a.me.rotation.y = a.rot.y + a.dyaw;
    }
    // 🗨️ questions with two answers
    const askNear = { a: null, d: 9 }; let askOn = null;
    function showAsk(a) {
      if (a === askOn) return; askOn = a; const el = $h('.zp-ask');
      if (!a) { el.classList.remove('on'); return; }
      const K = a.k.ask; el.replaceChildren();
      const q = document.createElement('p'); q.textContent = K.text; el.append(q);
      for (const i of [1, 2]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'zp-ans'; b.dataset.n = i; const n = document.createElement('span'); n.className = 'zp-n'; n.textContent = i; b.append(n, K['a' + i]); b.onclick = e => { e.stopPropagation(); answer(i); }; b.onpointerdown = e => e.stopPropagation(); el.append(b); }
      el.classList.add('on'); Sound.play('pop');
    }
    function answer(i) {
      const a = askOn; if (!a || paused || P.won || P.over) return; const K = a.k.ask, d = K['d' + i];
      a.ans = d === 'asks again' ? -1 : i; a.reply = i; showAsk(null); Sound.play(d === 'lose' ? 'hurt' : 'bell');
      if (d === 'opens') openCh(K.ch);
      if (d === 'points') { addScore(10); fxb.fire(a.cx, a.y1 + 0.5, a.cz, '#ffd84d', 24, 4, 0.22, 6); }
      if (d === 'win') win();
      if (d === 'lose') die('Oh no! ☠️');
    }
    function addScore(n) { P.score += n; if (GM.sgoal && P.score >= GM.sgoal && !P.won && !P.over) win(); }
    function openCh(ch) {
      if (!ch || chOn.has(ch)) return; chOn.add(ch); let any = false;
      for (const a of actors) if (a.k.door && a.k.door.ch === ch) { any = true; a.open = true; if (a.k.door.how === 'appears') { a.s.on = true; a.me.visible = true; } else { a.s.on = false; if (a.k.door.how === 'disappears') a.me.visible = false; } fxb.fire(a.cx, a.y0 + a.E.ey / 2, a.cz, CH_COLORS[ch], 18, 3, 0.22, 3); }
      if (any) { Sound.play('door'); flash(`${CH_NAMES[ch].split(' ')[0]} door opened!`); }
    }
    // waves of enemies from portals (Action)
    const W8 = { n: 0, left: 0, wait: 2, on: GM.type === 'action' && portals.length > 0 };
    function spawnFrom(p, t) {
      const b = [Math.round(p.x), p.y, Math.round(p.z), t, 7, 0, null], E = ext(b);
      const me = makeBlock(THREE, b, cache, geo); scene.add(me); const c = newChar(t, me, b, E); c.portal = p; p.alive++; chars.push(c); return c;
    }
    // a title card when the game starts: its name and what to do
    function intro() {
      const el = $h('.zp-intro'), q = actors.find(a => a.k.quest), gT = GAME_TYPES[GM.type] || GAME_TYPES.hangout;
      const goal = GM.sgoal ? `Get ⭐ ${GM.sgoal} to win` : GM.tlimit && GM.tmode === 'win' ? `Survive ${GM.tlimit} seconds` : actors.some(a => a.k.win) ? 'Find the 🏆 to win' : q ? 'Talk to the 📜 quest giver' : gT.blurb;
      el.innerHTML = `<b>${esc(W.name || 'My world')}</b><span>${esc(goal)}</span>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    }
    const restart = () => {
      msg(''); intro(); P.check = spawn.slice(); respawn(); P.coins = 0; P.won = false; P.over = false; P.score = 0; P.lives = GM.lives || 0; P.tp = 0; chOn.clear(); resetActors(); musicOn = false; gesture(); P.t0 = performance.now(); P.passed.clear(); P.kos = 0;
      for (const s of pickups) { s.on = true; s.me.visible = true; if (s.me.userData.lid) s.me.userData.lid.rotation.x = 0; }
      for (const s of vanishers) { s.on = true; s.me.visible = true; s.timer = 0; }
      for (const s of fallers) { s.fallT = 0; s.on = true; s.me.visible = !(s.b[8] && s.b[8].hide); s.me.position.copy(s.home); }
      for (let i = chars.length - 1; i >= 0; i--) { const c = chars[i]; if (c.portal) { scene.remove(c.me); chars.splice(i, 1); continue; } c.on = true; c.me.visible = true; c.x = c.hx; c.z = c.hz; c.hp = c.max; }
      for (const p of portals) p.alive = 0; W8.n = 0; W8.left = 0; W8.wait = 2;
    };

    function near(x0, y0, z0, x1, y1, z1) {
      const out = [], seen = new Set();
      for (const b of dyn) if (b.s.on && b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1 && b.z1 > z0 && b.z0 < z1) out.push(b);
      for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) for (let j = Math.floor(z0 / 4); j <= Math.floor(z1 / 4); j++) for (const b of buckets.get(i + ',' + j) || []) {
        if (seen.has(b) || !b.s.on) continue; seen.add(b);
        if (b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1 && b.z1 > z0 && b.z0 < z1) out.push(b);
      }
      for (const s of movers) { const b = s.bx; if (b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1 && b.z1 > z0 && b.z0 < z1) out.push(b); }
      return out;
    }
    // a turned box: where (x, z) is in the box's own frame
    const loc = (o, x, z) => { const dx = x - o.cx, dz = z - o.cz; return [dx * o.c - dz * o.s, dx * o.s + dz * o.c]; };
    const inO = (o, x, z, pad) => { const [lx, lz] = loc(o, x, z); return Math.abs(lx) < o.hx + pad && Math.abs(lz) < o.hz + pad; };
    const floorAt = (x, z, y) => { const th = tAt(x, z); return (th != null && Math.abs(th - y) < 0.7) || floorAtB(x, z, y); };
    const floorAtB = (x, z, y) => near(x - 0.05, y - 0.2, z - 0.05, x + 0.05, y + 0.05, z + 0.05).some(b => Math.abs(b.y1 - y) < 0.15 && (!b.o || inO(b.o, x, z, 0.05)));
    const hit = (b, x, y, z) => x + HW > b.x0 && x - HW < b.x1 && y + HH > b.y0 && y < b.y1 && z + HW > b.z0 && z - HW < b.z1 && (!b.o || inO(b.o, x, z, HW));
    // sideways: a block whose top is at (or just under) your feet is floor, not a wall
    const side = (b, x, y, z) => y + 0.05 < b.y1 && hit(b, x, y, z);
    // tiny ledges (the top of a ramp, a bridge) are stepped onto, not walls
    const stepUp = (b, list) => { if (!P.ground || b.y1 - P.y > 0.35 || b.s.t === 'lava') return false; if (list.some(o => o !== b && o.y0 < b.y1 + HH && o.y1 > b.y1 + 0.01 && hit(o, P.x, b.y1 + 0.01, P.z))) return false; P.y = b.y1; return true; };
    function rampFloor(x, z, py) {
      let best = null;
      for (const s of ramps) {
        const E = s.E, a = (s.b[5] || 0) * Math.PI / 2, dx = Math.round(Math.sin(a) * 1e9) / 1e9, dz = Math.round(Math.cos(a) * 1e9) / 1e9;
        const ax = x - E.cx, az = z - E.cz, along = ax * dx + az * dz, across = ax * dz - az * dx;
        if (Math.abs(along) > E.sz / 2 || Math.abs(across) > E.sx / 2 + 0.2) continue;
        let u = Math.max(0, Math.min(1, along / E.sz + 0.5)); if (s.t === 'stairs' || s.stairs) u = Math.min(1, Math.ceil(u * 4 - 1e-6) / 4);
        const h = s.y + u * E.sy;
        if (py <= h + 0.05 && py >= h - 0.7 && (best == null || h > best)) best = h;
      }
      return best;
    }
    function touch(s, fromTop) {
      const t = s.t;
      if (t === 'lava') return combat ? (hurt(1, P.x - P.vx, P.z - P.vz), P.vy = 9) : die();
      if ((t === 'jump' || t === 'mushroom') && fromTop) { if (P.vy < 5) { fxb.fire(P.x, P.y + 0.1, P.z, t === 'jump' ? '#ffd84d' : '#ff6fae', 12, 3, 0.2, 6); Sound.play('jump'); } P.vy = t === 'jump' ? 17 : 14; if (t === 'mushroom') { const B = s.me.userData.base; s.me.scale.set(B[0] * 1.1, B[1] * 0.8, B[2] * 1.1); s.squash = 0.2; } }
      if (t === 'boost' && fromTop) P.boost = 1.2;
      if (t === 'check') { const k = s.b.slice(0, 3).join(','); if (!P.passed.has(k)) { P.passed.add(k); } const c = [s.E.cx, s.y + s.E.ey, s.E.cz]; if (P.check.join() !== c.join()) { P.check = c; flash('Checkpoint! 🚩'); Sound.play('bell'); fxb.fire(c[0], c[1] + 0.5, c[2], '#2fbf71', 22, 4, 0.22, 7); } }
      if (t === 'vanish' && s.timer <= 0) s.timer = 0.8;
      if (fromTop && s.fallT === 0) { s.fallT = 0.6; Sound.play('pop'); }
      if (t === 'goal' && !P.won) tryFinish();
    }
    function tryFinish() {
      if (GM.type === 'hangout') return;
      if (GM.type === 'race' && P.passed.size < checksTotal) { flash(`Go through every 🚩 first (${P.passed.size}/${checksTotal})`); return; }
      if (GM.type === 'fight' && enemiesLeft() > 0) { flash('Knock out every fighter first!'); return; }
      win();
    }
    const enemiesLeft = () => chars.filter(c => c.t !== 'bot' && c.on).length;
    function win() {
      if (P.won || P.over) return;
      P.won = true; const secs = (performance.now() - P.t0) / 1000; Sound.stopMusic(); musicOn = false; Sound.play('win');
      for (const cl of ['#ff6fae', '#ffd84d', '#3fc6d9', '#8ee05a', '#b28bff']) fxb.fire(P.x, P.y + 2, P.z, cl, 16, 7, 0.24, 6);
      const coinsTotal = pickups.filter(s => s.t === 'coin').length;
      const best = getBest(), nb = !best || secs < best; if (nb) setBest(+secs.toFixed(1));
      const ch = [[`⏱ ${secs.toFixed(1)} s`, nb && best], ...(scoreOn ? [[`⭐ ${P.score}`]] : coinsTotal ? [[`🪙 ${P.coins} / ${coinsTotal}`]] : []), ...(P.kos ? [[`💥 ${P.kos}`]] : []), ...(GM.lives ? [[`🧡 ${Math.max(0, P.lives)} left`]] : [])];
      endCard('🏆', 'You won!', nb && best ? 'New best time! 🎉' : best ? `Best time: ${best.toFixed(1)} s` : '', ch, [['🔄 Play again', restart]].concat(opts.onExit ? [['🛠 Back to building', () => opts.onExit(), 1]] : []), 'win');
      if (opts.onWin) opts.onWin({ secs, coins: P.coins });
    }
    // attacking
    const shots = [];
    function attack() {
      if (!armed || P.cd > 0 || P.won || P.over) return;
      P.cd = COOL; P.swing = 0.3;
      const fx = Math.sin(P.face), fz = Math.cos(P.face);
      if (GM.weapon === 'blaster' || GM.weapon === 'staff') {
        let dx = fx, dz = fz, dy = 0; // aim at the closest enemy in front
        let best = null, bd = SHOT; for (const c of chars) { if (c.t === 'bot' || !c.on) continue; const ex = c.x - P.x, ez = c.z - P.z, d = Math.hypot(ex, ez); if (d < bd && (ex * fx + ez * fz) / (d || 1) > 0.85) { bd = d; best = c; } }
        if (best) { const ex = best.x - P.x, ey = best.y + 0.8 * best.k - (P.y + 1.1), ez = best.z - P.z, d = Math.hypot(ex, ey, ez) || 1; dx = ex / d; dy = ey / d; dz = ez / d; }
        const me = new THREE.Mesh(G2('shot', () => new THREE.SphereGeometry(0.13, 10, 8)), new THREE.MeshBasicMaterial({ color: GM.weapon === 'staff' ? COLORS[GM.wcolor] : '#3fc6d9' }));
        me.position.set(P.x + fx * 0.6, P.y + 1.1, P.z + fz * 0.6); scene.add(me); Sound.play('laser'); shots.push({ me, vx: dx * 20, vy: dy * 20, vz: dz * 20, life: SHOT / 20 });
      } else {
        for (const c of chars) {
          if (c.t === 'bot' || !c.on) continue;
          const ex = c.x - P.x, ez = c.z - P.z, d = Math.hypot(ex, ez);
          if (d < REACH + 0.35 * c.k && Math.abs(c.y - P.y) < 1.8 * c.k && (d < 0.6 || (ex * fx + ez * fz) / d > 0.35)) damage(c, PDMG * (GM.weapon === 'hammer' ? 1.4 : 1), ex / (d || 1), ez / (d || 1));
        }
      }
    }
    function damage(c, n, kx, kz) {
      c.hp -= n; c.hitT = 0.15; c.x += kx * 0.6 / c.k; c.z += kz * 0.6 / c.k;
      if (c.hp > 0) Sound.play('pop');
      if (c.hp <= 0) { c.on = false; c.me.visible = false; P.kos++; Sound.play('boom'); if (c.bh) addScore(c.bh.k.chase ? 5 : 0); fxb.fire(c.x, c.y + 0.8 * c.k, c.z, c.t === 'zombie' ? '#8ee05a' : '#ffffff', 26, 5, 0.26, 7); fxb.fire(c.x, c.y + 0.8 * c.k, c.z, '#ffd84d', 12, 3, 0.2, 4); flash(c.k > 1.5 ? 'Boss down! 🏆' : c.t === 'zombie' ? 'Zombie down! 💥' : 'Knocked out! 💥'); if (c.portal) c.portal.alive--; if (c.portal && W8.on) W8.left--; }
    }
    // friends playing with you (Studio "Play with friends")
    const peers = new Map();
    function peer(id, nick, lk, st) {
      let p = peers.get(id);
      if (!p) { const g = Z.build(THREE, Z.normalize(lk)); g.scale.setScalar(0.74); scene.add(g); const tag = document.createElement('div'); tag.className = 'zp-nick'; tag.textContent = String(nick || 'Friend').slice(0, 24); hud.append(tag); p = { g, tag, x: st.x, y: st.y, z: st.z, face: st.face, spd: 0 }; peers.set(id, p); }
      p.tx = st.x; p.ty = st.y; p.tz = st.z; p.face = st.face; p.spd = st.spd || 0; p.seen = performance.now();
    }
    function peerGone(id) { const p = peers.get(id); if (p) { scene.remove(p.g); p.tag.remove(); peers.delete(id); } }

    let last = performance.now(), raf = 0, alive = true, t = 0;
    const proj = new THREE.Vector3();
    function onScreen(x, y, z, el) { proj.set(x, y, z).project(cam); const r = cv.getBoundingClientRect(); if (proj.z > 1) { el.style.display = 'none'; return; } el.style.display = 'block'; const hw = Math.min(r.width / 2, el.offsetWidth / 2 + 6), hh = el.offsetHeight + 6; el.style.left = Math.max(hw, Math.min(r.width - hw, (proj.x + 1) / 2 * r.width)) + 'px'; el.style.top = Math.max(hh, Math.min(r.height, (1 - proj.y) / 2 * r.height)) + 'px'; }  // kept inside the screen
    function step(now) {
      if (!alive) return;
      const rdt = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, rdt); last = now; t += dt; autoQ(Math.min(0.25, rdt));
      tick(dt, t, scene, cache, fxs, cam); fxb.update(dt);
      const w = host.clientWidth, h = host.clientHeight;
      if (cv.width !== Math.round(w * ren.getPixelRatio()) || cv.height !== Math.round(h * ren.getPixelRatio())) { ren.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.fov = cam.aspect < 1 ? Math.min(78, 60 * (1 + (1 - cam.aspect) * 0.6)) : 60; cam.updateProjectionMatrix(); }  // tall phone screens see wider, so the world isn't squeezed
      if (paused) { if (photo) photoCam(); draw(); raf = requestAnimationFrame(step); return; }
      for (const sp of spinners) sp.rotation.y += dt * 2.5;
      for (const tw of turners) tw.rotation.z += dt * 1.2;
      for (const s of movers) { const nx = s.ox + Math.sin(t * 1.2) * 2; s.dx = nx - s.me.position.x; s.me.position.x = nx; const hw = (s.bx.x1 - s.bx.x0) / 2; s.bx.x0 = nx - hw; s.bx.x1 = nx + hw; if (s.bx.o) s.bx.o.cx = nx; }
      const aTalk = { c: null, d: 9 }; askNear.a = null; askNear.d = 9; drvNear.a = null; drvNear.d = 9;
      for (const a of actors) updActor(a, dt, aTalk);
      if (drvNear.a && !askNear.a) { const a = drvNear.a; aTalk.d = 0; aTalk.c = { say: touchUI ? 'Tap 🚗 to drive' : 'Press E to drive 🚗', x: a.cx, y: a.y1 - 1.9 + 0.4, z: a.cz, k: 1 }; }
      { const db = $h('.zp-drv'); const on = !!(P.drv || drvNear.a); if (db.classList.contains('on') !== on) db.classList.toggle('on', on); db.textContent = P.drv ? '🚶' : '🚗'; db.setAttribute('aria-label', P.drv ? 'Get out' : 'Drive'); }
      showAsk(askNear.a);
      updGoo(dt);
      for (const s of vanishers) {
        const B = s.me.userData.base;
        if (s.timer > 0) { s.timer -= dt; const f = 0.85 + 0.15 * Math.max(0, s.timer / 0.8); s.me.scale.set(B[0] * f, B[1] * f, B[2] * f); if (s.timer <= 0) { s.on = false; s.me.visible = false; s.timer = -3; } }
        else if (!s.on) { s.timer += dt; if (s.timer >= 0) { s.on = true; s.me.visible = true; s.me.scale.set(B[0], B[1], B[2]); s.timer = 0; } }
      }
      // Surface: falls a moment after you stand on it, then comes back
      for (const s of fallers) {
        if (s.fallT > 0) { s.fallT -= dt; s.me.position.x = s.home.x + Math.sin(t * 70) * 0.05; if (s.fallT <= 0) { s.on = false; s.fallV = 0; s.fallT = -3; s.me.position.x = s.home.x; } }
        else if (s.fallT < 0) { s.fallV += 22 * dt; s.me.position.y -= s.fallV * dt; s.fallT += dt; if (s.me.position.y < s.home.y - 25) s.me.visible = false; if (s.fallT >= 0) { s.fallT = 0; s.on = true; s.me.visible = !(s.b[8] && s.b[8].hide); s.me.position.copy(s.home); fxb.fire(s.home.x, s.home.y, s.home.z, '#ffffff', 10, 2, 0.18, 2); } }
      }
      // Blinks: shows for N seconds, then is gone for N seconds (flickers just before it goes)
      for (const s of blinkers) {
        const N = s.b[8].bl, ph = (t % (N * 2)), on = ph < N, warn = on && ph > N - 0.5 && Math.floor(t * 12) % 2 === 0;
        if (s.on !== on && !(s.fallT < 0)) { s.on = on; if (!on && P.ground === s) P.ground = null; }
        s.me.visible = on && !warn && !(s.b[8].hide) && !(s.fallT < 0 && s.me.position.y < s.home.y - 25);
      }
      for (const a of anims) a.up(t);
      if (!P.won && !P.over) {
        // input relative to the camera
        let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
        let iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y;
        const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
        const sy = Math.sin(yaw), cy = Math.cos(yaw);
        const wx = ix * cy + iz * sy, wz = -ix * sy + iz * cy;
        P.swim = waters.some(v => P.x > v.x0 && P.x < v.x1 && P.z > v.z0 && P.z < v.z1 && P.y + 0.6 > v.y0 && P.y < v.y1);
        const gpr = (P.ground && P.ground.b && P.ground.b[8]) || {}, sticky = gpr.sf === 'sticky';
        const ice = P.ground && (P.ground.t === 'ice' || gpr.sf === 'ice'), acc = ice ? 4 : P.ground ? 40 : 12;
        const spd = SPD * (P.boost > 0 ? 1.9 : 1) * (P.swim ? 0.6 : 1) * (sticky ? 0.45 : 1);
        if (P.drv) { driveInput(dt, ix, iz); jumpQ = false; atkQ = false; }
        else {
        if (P.hurt <= 0.45) { P.vx += (wx * spd - P.vx) * Math.min(1, acc * dt / spd * 2.5); P.vz += (wz * spd - P.vz) * Math.min(1, acc * dt / spd * 2.5); }
        if (lock) P.face = yaw + Math.PI; else if (il > 0.1) P.face = Math.atan2(wx, wz);
        if (jumpQ && (P.ground || P.swim)) { P.vy = P.swim ? 6 : sticky ? JMP * 0.65 : JMP; P.ground = null; }
        jumpQ = false;
        if (atkQ) attack(); atkQ = false;
        }
        P.vy -= (P.swim ? 9 : 30) * dt; if (P.vy < (P.swim ? -3 : -40)) P.vy = P.swim ? -3 : -40;
        // ride moving things
        if (P.ground && P.ground.dr && Math.abs(P.ground.dr) < 1) { const G = P.ground, dx = P.x - G.rcx, dz = P.z - G.rcz, c = Math.cos(G.dr), sn = Math.sin(G.dr); P.x = G.rcx + dx * c + dz * sn; P.z = G.rcz - dx * sn + dz * c; P.face += G.dr; }
        if (P.ground && P.ground.dx) P.x += P.ground.dx; if (P.ground && P.ground.dz) P.z += P.ground.dz; if (P.ground && P.ground.dy) P.y += P.ground.dy;
        // conveyor: carries you the way it faces
        if (gpr.sf === 'conv' && P.ground && P.ground.on !== false) { const a = (P.ground.b[5] || 0) * Math.PI / 2, v = (gpr.cs || 4) * 0.9 * dt; P.x += Math.sin(a) * v; P.z += Math.cos(a) * v; }
        // move one axis at a time and stop at things
        const list = near(P.x - 2, P.y - 2, P.z - 2, P.x + 2, P.y + 3, P.z + 2), px0 = P.x, pz0 = P.z, py0 = P.y, onT = P.ground && (P.ground.t === 'terrain' || P.ground.terr);
        P.x += P.vx * dt; for (const b of list) if (P.vx && !b.o && side(b, P.x, P.y, P.z) && !stepUp(b, list)) { P.x = P.vx > 0 ? b.x0 - HW - 1e-4 : b.x1 + HW + 1e-4; P.vx = 0; touch(b.s, false); }
        P.z += P.vz * dt; for (const b of list) if (P.vz && !b.o && side(b, P.x, P.y, P.z) && !stepUp(b, list)) { P.z = P.vz > 0 ? b.z0 - HW - 1e-4 : b.z1 + HW + 1e-4; P.vz = 0; touch(b.s, false); }
        // things turned to any angle: push out the short way, along that thing's own sides
        for (const b of list) if (b.o && side(b, P.x, P.y, P.z) && !stepUp(b, list)) {
          const o = b.o; let [lx, lz] = loc(o, P.x, P.z); const px = o.hx + HW - Math.abs(lx), pz = o.hz + HW - Math.abs(lz);
          let nx, nz; if (px < pz) { const g = Math.sign(lx) || 1; lx = g * (o.hx + HW + 1e-4); nx = g * o.c; nz = -g * o.s; } else { const g = Math.sign(lz) || 1; lz = g * (o.hz + HW + 1e-4); nx = g * o.s; nz = g * o.c; }
          P.x = o.cx + o.c * lx + o.s * lz; P.z = o.cz - o.s * lx + o.c * lz;
          const vn = P.vx * nx + P.vz * nz; if (vn < 0) { P.vx -= vn * nx; P.vz -= vn * nz; }
          touch(b.s, false);
        }
        // smooth ground: walk up gentle slopes, stop at cliffs
        if (TR) { const th = tAt(P.x, P.z); if (th != null && th > P.y + 0.75) { const tx = tAt(P.x, pz0); if (tx == null || tx <= P.y + 0.75) P.z = pz0; else { const tz = tAt(px0, P.z); if (tz == null || tz <= P.y + 0.75) P.x = px0; else { P.x = px0; P.z = pz0; } } } }
        P.y += P.vy * dt; P.ground = null;
        if (TR) { const th = tAt(P.x, P.z); if (th != null && P.vy <= 0 && (P.y < th || (onT && P.y - th < 0.45))) { P.y = th; P.vy = 0; P.ground = tIce(P.x, P.z) ? T_ICE : T_GND; } }
        for (const b of list) if (hit(b, P.x, P.y, P.z)) {
          if (P.vy <= 0) { P.y = b.y1; P.vy = 0; P.ground = b.s; touch(b.s, true); } else { P.y = b.y0 - HH - 1e-4; P.vy = 0; touch(b.s, false); }
        }
        // standing on two things whose tops are level (a checkpoint set into a road): both count
        if (P.ground && P.ground.b) for (const b of list) if (b.s && b.s !== P.ground && b.s.on !== false && Math.abs(b.y1 - P.y) < 0.02 && P.x > b.x0 - HW * 0.5 && P.x < b.x1 + HW * 0.5 && P.z > b.z0 - HW * 0.5 && P.z < b.z1 + HW * 0.5) touch(b.s, true);
        if (P.vy <= 0 && ramps.length) { const rh = rampFloor(P.x, P.z, P.y); if (rh != null) { P.y = rh; P.vy = 0; P.ground = { t: 'wedge' }; } }
        if (P.drv) driveFix(px0, pz0, py0);
        if (P.y < -25) die(combat ? 'Ouch! Back to the checkpoint' : '');
        if (P.swim && !P.wasSwim && P.vy < -2) Sound.play('splash'); P.wasSwim = P.swim; if (P.tp > 0) P.tp -= dt;
        if (P.boost > 0) P.boost -= dt; if (P.hurt > 0) P.hurt -= dt; if (P.cd > 0) P.cd -= dt;
        // pick-ups
        for (const s of pickups) {
          if (!s.on) continue; const E = s.E;
          if (Math.abs(P.x - E.cx) < E.ex / 2 + 0.25 && Math.abs(P.z - E.cz) < E.ez / 2 + 0.25 && P.y < s.y + E.ey && P.y + HH > s.y) {
            if (s.t === 'coin') { s.on = false; s.me.visible = false; P.coins++; addScore(1); Sound.play('coin'); fxb.fire(E.cx, s.y + E.ey / 2, E.cz, '#ffd84d', 16, 3.2, 0.2, 6); }
            if (s.t === 'heart' && (P.hp < GM.hp || !hpOn)) { s.on = false; s.me.visible = false; Sound.play('power'); P.hp = Math.min(GM.hp, P.hp + 2); flash('+2 ❤️'); fxb.fire(E.cx, s.y + E.ey / 2, E.cz, '#ff6fae', 18, 3, 0.24, 4); }
            if (s.t === 'chest') { s.on = false; s.me.userData.lid.rotation.x = -1.1; P.coins += 5; addScore(5); Sound.play('magic'); flash('Treasure! +5 🪙'); fxb.fire(E.cx, s.y + E.ey, E.cz, '#ffd84d', 34, 5, 0.24, 8); }
          }
        }
        if (balls.length) updBalls(dt);
        // shots
        for (let i = shots.length - 1; i >= 0; i--) {
          const s = shots[i]; s.life -= dt; s.me.position.x += s.vx * dt; s.me.position.y += s.vy * dt; s.me.position.z += s.vz * dt;
          let gone = s.life <= 0;
          for (const c of chars) { if (gone || c.t === 'bot' || !c.on) continue; const p = s.me.position; if (Math.hypot(p.x - c.x, p.z - c.z) < 0.45 * c.k + 0.2 && p.y > c.y && p.y < c.y + 1.8 * c.k) { damage(c, PDMG * 0.8, s.vx / 20, s.vz / 20); gone = true; } }
          if (!gone && near(s.me.position.x - 0.1, s.me.position.y - 0.1, s.me.position.z - 0.1, s.me.position.x + 0.1, s.me.position.y + 0.1, s.me.position.z + 0.1).length) gone = true;
          if (gone) { fxb.fire(s.me.position.x, s.me.position.y, s.me.position.z, GM.weapon === 'staff' ? COLORS[GM.wcolor] : '#3fc6d9', 6, 2, 0.16, 2); scene.remove(s.me); shots.splice(i, 1); }
        }
        // portals and waves
        if (W8.on) {
          if (W8.left <= 0) {
            if (W8.n >= GM.waves) { if (!P.won) win(); }
            else if ((W8.wait -= dt) <= 0) { W8.n++; const n = 1 + W8.n * 2; W8.left = n; for (let i = 0; i < n; i++) spawnFrom(portals[i % portals.length], W8.n >= 3 && i % 3 === 2 ? 'fighter' : 'zombie'); flash(`Wave ${W8.n}!`); W8.wait = 3; }
          }
        } else for (const p of portals) { if ((p.timer -= dt) <= 0) { p.timer = 6; if (p.alive < 3 && Math.hypot(P.x - p.x, P.z - p.z) < 25) spawnFrom(p, 'zombie'); } }
        // characters: zombies chase you, fighters swing, bots turn to you and talk
        let talk = null, nd = 3.5;
        for (const c of chars) {
          if (!c.on || c.bh) continue;
          const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz), dy = P.y - c.y, g = c.me.userData.char;
          if (c.t === 'bot') {
            if (d < 6) { let a = Math.atan2(dx, dz) - c.me.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); c.me.rotation.y += a * Math.min(1, dt * 6); }
            Z.animate(g, t + c.hx, 0); if (!c.talks && d < nd && Math.abs(dy) < 2.5) { nd = d; talk = c; }
            continue;
          }
          let moving = 0; const reach = 0.45 + 0.3 * c.k, sp = ESPD * (c.t === 'fighter' ? 1.1 : 0.85);
          if (d < 14 + 2 * c.k && d > reach * 0.8 && Math.abs(dy) < 3 * c.k && c.hitT <= 0 && c.swing <= 0) {
            const nx = c.x + dx / d * sp * dt, nz = c.z + dz / d * sp * dt;
            if (floorAt(nx, nz, c.y) && !near(nx - 0.2, c.y + 0.1, nz - 0.2, nx + 0.2, c.y + 1, nz + 0.2).some(b => b.y0 < c.y + 0.9)) { c.x = nx; c.z = nz; { const th = tAt(nx, nz); if (th != null && Math.abs(th - c.y) < 0.7) c.y = th; }; moving = 1; }
          }
          if (d < 16) c.me.rotation.y = Math.atan2(dx, dz);
          c.me.position.set(c.x, c.y + c.k / 2, c.z); Z.animate(g, t + c.hx, moving * 0.6);
          if (c.hitT > 0) c.hitT -= dt; if (c.cd > 0) c.cd -= dt;
          if (c.t === 'zombie') {
            for (const a of ['armL', 'armR']) g.getObjectByName(a).rotation.x = -1.4;
            if (d < reach + 0.3 && P.y < c.y + 1.75 * c.k && P.y + HH > c.y) {
              if (P.vy < 0 && P.y > c.y + 1.1 * c.k) { if (combat) damage(c, PDMG * 2, 0, 0); else { c.on = false; c.me.visible = false; flash('Zombie down! 💥'); } P.vy = 9; }
              else if (c.cd <= 0) { c.cd = 0.9; hurt(EDMG, c.x, c.z); }
            }
          } else {
            // fighter: wind up, then swing
            const arm = g.getObjectByName('armR');
            if (c.swing > 0) { c.swing -= dt; arm.rotation.x = c.swing > 0.25 ? -2.6 : 0.4; if (c.swing <= 0.25 && !c.struck) { c.struck = true; if (d < reach + 1.1 * c.k && Math.abs(dy) < 1.8 * c.k) hurt(EDMG * (c.k > 1.5 ? 2 : 1), c.x, c.z); } }
            else if (d < reach + 0.9 * c.k && c.cd <= 0 && Math.abs(dy) < 1.8 * c.k) { c.swing = 0.6; c.struck = false; c.cd = 1.4; }
          }
          if (c.bar) { c.bar.scale.x = Math.max(0.02, c.hp / c.max); c.bar.position.x = -(1 - c.bar.scale.x) * 0.45; c.bar.quaternion.copy(cam.quaternion); c.bar.material.color.set(c.hitT > 0 ? '#ffffff' : c.hp / c.max > 0.4 ? '#2fbf71' : '#e63946'); }
        }
        if (aTalk.c && aTalk.d < nd) talk = aTalk.c;
        if (talk) { bubble.textContent = talk.say; onScreen(talk.x, talk.y + 2.4 * talk.k, talk.z, bubble); } else bubble.style.display = 'none';
        if (combat && GM.type === 'fight' && enemiesAtStart && !enemiesLeft() && !P.won) win();
        if (GM.type === 'action' && !W8.on && enemiesAtStart && !enemiesLeft() && !P.won) win();
        // time limit: run out of time (or survive it, if the maker chose that)
        if (GM.tlimit && !P.won && (performance.now() - P.t0) / 1000 >= GM.tlimit) { if (GM.tmode === 'win') win(); else gameOver('Time is up! ⏰'); }
      }
      // you
      av.position.set(P.x, P.y, P.z);
      let d = P.face - av.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); av.rotation.y += d * Math.min(1, dt * 12);
      Z.animate(av, t, Math.min(1, Math.hypot(P.vx, P.vz) / SPD));
      const armR = av.getObjectByName('armR');
      if (P.swing > 0) { P.swing -= dt; armR.rotation.x = GM.weapon === 'blaster' || GM.weapon === 'staff' ? -1.5 : P.swing > 0.15 ? -2.7 : 0.5; }
      else if (armed && (GM.weapon === 'blaster' || GM.weapon === 'staff')) armR.rotation.x = -0.5;
      if (P.drv) av.visible = false; else if (P.dead > 0) { P.dead -= dt; av.visible = Math.floor(P.dead * 20) % 2 === 0; } else av.visible = P.hurt > 0 ? Math.floor(P.hurt * 16) % 2 === 0 : true;
      // friends
      for (const [id, p] of peers) {
        if (performance.now() - p.seen > 6000) { peerGone(id); continue; }
        const k = Math.min(1, dt * 10); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.z += (p.tz - p.z) * k;
        p.g.position.set(p.x, p.y, p.z); p.g.rotation.y = p.face; Z.animate(p.g, t, p.spd); onScreen(p.x, p.y + 2.1, p.z, p.tag);
      }
      // camera follows behind (a little over the shoulder in shift lock)
      const shl = lock ? 0.9 : 0, tx = P.x - Math.cos(yaw) * shl, ty = P.y + 1.4, tz = P.z + Math.sin(yaw) * shl;
      const ux = Math.sin(yaw) * Math.cos(pitch), uy = Math.sin(pitch), uz = Math.cos(yaw) * Math.cos(pitch);
      if (P.drv) { const want = P.face + Math.PI; let dyw = want - yaw; dyw = Math.atan2(Math.sin(dyw), Math.cos(dyw)); if (!lock && !drag) yaw += dyw * Math.min(1, dt * 2.5); }
      const cd = camClear(tx, ty, tz, ux, uy, uz, dist * (P.drv ? 1.45 : 1));
      const cx = tx + ux * cd, cyy = ty + uy * cd, cz = tz + uz * cd;
      // a wall between you and the camera pulls the camera in front of it at once (no seeing through walls)
      if (cd < dist - 0.05 && cd < cam.position.distanceTo(_cv.set(tx, ty, tz))) cam.position.set(cx, cyy, cz);
      else cam.position.lerp(_cv.set(cx, cyy, cz), Math.min(1, dt * 10));
      cam.lookAt(tx, ty, tz);
      const sd = sun.userData.dir; sun.position.set(P.x + sd.x * 50, P.y + sd.y * 50, P.z + sd.z * 50); sun.target.position.set(P.x, P.y, P.z);
      // hud
      const coinsTotal = pickups.filter(s => s.t === 'coin').length + pickups.filter(s => s.t === 'chest').length * 5;
      $h('.zp-hp').textContent = hpOn ? '❤️'.repeat(Math.max(0, Math.min(P.hp, 10))) + (P.hp > 10 ? ` ${P.hp}` : '') : '';
      $h('.zp-coins').textContent = scoreOn ? `⭐ ${P.score}${GM.sgoal ? ' / ' + GM.sgoal : ''}` : coinsTotal ? `🪙 ${P.coins}` : '';
      { const qa = actors.find(a => a.q === 1) || null; const Q = qa && qa.k.quest; $h('.zp-quest').textContent = Q ? `📜 ${{ stars: '⭐', coins: '🪙', enemies: '💥' }[Q.want]} ${qa.qp}/${Q.n}${qa.qp >= Q.n ? ' · go back!' : ''}` : ''; }
      $h('.zp-lives').textContent = GM.lives ? `🧡 ×${Math.max(0, P.lives)}` : '';
      $h('.zp-goal').textContent = GM.type === 'race' && checksTotal ? `🚩 ${P.passed.size}/${checksTotal}` : W8.on ? `🌀 Wave ${W8.n}/${GM.waves}${W8.left > 0 ? ` · ${W8.left} left` : ''}` : combat && enemiesAtStart ? `💥 ${enemiesLeft()} left` : '';
      $h('.zp-time').textContent = flashT > 0 ? flashTxt : P.won || P.over ? '' : GM.tlimit ? `⏳ ${Math.max(0, Math.ceil(GM.tlimit - (performance.now() - P.t0) / 1000))} s` : GM.type === 'hangout' ? '' : `⏱ ${((performance.now() - P.t0) / 1000).toFixed(0)} s`;
      if (flashT > 0) flashT -= dt;
      draw(); raf = requestAnimationFrame(step);
    }
    cam.position.set(P.x, P.y + 4, P.z - 8);
    raf = requestAnimationFrame(step); setTimeout(() => cv.focus(), 50); setTimeout(intro, 250);
    return {
      stop() { alive = false; Sound.stopMusic(); cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); document.removeEventListener('mousemove', mm); document.removeEventListener('pointerlockchange', plc); if (document.pointerLockElement === cv) document.exitPointerLock(); if (bloom) bloom.dispose(); ren.dispose(); host.replaceChildren(); host.classList.remove('zp-host'); },
      drive: () => ({ near: !!drvNear.a, on: !!P.drv, spd: +(P.drvSpd || 0).toFixed(2), face: +P.face.toFixed(3) }),
      glow: () => !!(bloom && Q === 'high'),
      extras: () => { let lights = 0, labels = 0, fx = 0; scene.traverse(o => { if (o.isPointLight) lights++; if (o.userData && o.userData.label) labels++; }); for (const o of scene.children) if (o.userData.block && o.userData.fxs) fx++; return { lights, labels, fx, anims: anims.length, fall: fallers.map(s => ({ on: s.on, t: +s.fallT.toFixed(2), y: +s.me.position.y.toFixed(2) })), blink: blinkers.map(s => s.on), kit: scene.children.filter(o => o.userData.block && o.userData.block[3] === 'kit').length }; },
      state: () => ({ paused, x: P.x, y: P.y, z: P.z, coins: P.coins, won: P.won, over: P.over, score: P.score, lives: P.lives, open: [...chOn], ground: !!P.ground, hp: P.hp, kos: P.kos, wave: W8.n, swim: P.swim }),
      lock: on => { if (on !== undefined) setLock(on); return { lock, sens, face: P.face, yaw }; },
      chars: () => chars.map(c => ({ t: c.t, on: c.on, x: +c.x.toFixed(2), z: +c.z.toFixed(2), hp: c.hp })),
      press: (code, on) => { keys[code] = on; if (code === 'Space' && on) jumpQ = true; if (code === 'KeyF' && on) { atkQ = true; P.kick = 0.35; } },
      balls: () => balls.map(B => ({ x: +B.x.toFixed(2), y: +B.y.toFixed(2), z: +B.z.toFixed(2), v: +Math.hypot(B.vx, B.vz).toFixed(2), wait: B.wait > 0 })),
      face: a => { P.face = a; },
      angles: () => scene.children.filter(o => o.userData.block).map(o => [o.userData.block.slice(0, 4).join(), +o.rotation.x.toFixed(4), +o.rotation.y.toFixed(4), +o.rotation.z.toFixed(4)]),
      net: () => ({ x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), face: +av.rotation.y.toFixed(2), spd: +Math.min(1, Math.hypot(P.vx, P.vz) / SPD).toFixed(2) }),
      peer, peerGone,
      actors: () => actors.map(a => ({ k: Object.keys(a.k), x: +a.cx.toFixed(2), y: +a.y0.toFixed(2), z: +a.cz.toFixed(2), gone: a.gone, on: a.s.on, vis: a.me.visible, ry: +a.me.rotation.y.toFixed(3), bx: a.s.bx ? [a.s.bx.x0, a.s.bx.x1, a.s.bx.y0, a.s.bx.y1, a.s.bx.z0, a.s.bx.z1].map(v => +v.toFixed(2)) : null })),
      pause: on => togglePause(on),
      photo: on => { if (on !== undefined) setPhoto(on); return photo; },
      warp: (x, y, z) => { P.x = x; P.y = y; P.z = z; P.vx = P.vy = P.vz = 0; },
    };
  }
  window.ZanyPlay = { KIT_N, XFX, XAN, XSF, XBL, canSurf, canXtra, lightBudget, TN, TNS, THMAX, TMATS, TMAT_NAMES, terrainData, packTerrain, terrainAt, terrainMesh, terrainWater, BEHAVIORS, BH_MAX, CH_NAMES, CH_COLORS, cleanBh, bhDefault, canBh, bhFor, canMoveBh, canDrive, SOUNDS, MUSIC, Sound, SKY, SKY_NAMES, FOGS, FOG_NAMES, WEATHER, PATTERNS, QKEY, quality, tick, weather, emitter, ext, MAXS, canTilt, cleanTurn, cleanTilt, GROUPS, canHide, canPass, cleanProps, GAME_TYPES, WEAPONS, WSHAPES, FWEAPONS, KNOBS, COMBAT, cleanGame, useGame, weaponModel, charModel, sayText, TYPES, COLORS, SKIES, MAX, clean, makeBlock, lights, start };
})();
