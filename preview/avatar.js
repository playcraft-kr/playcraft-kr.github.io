// Zanycade avatar: the player's person (or the site's robot), built from simple blocks so every game can reuse it.
//   ZanyAvatar.DEFAULT        the person everyone starts with (kind 'robot' builds the old robot)
//   ZanyAvatar.normalize(x)   only allowed choices survive (no free text, no uploads)
//   ZanyAvatar.build(THREE, look) -> THREE.Group, about 2.3 units tall, feet at y = 0, facing +z
//   ZanyAvatar.local() / saveLocal(look)   this browser's copy (the account copy lives in game_saves 'zany-avatar')
(function () {
  const PALETTE = ['#f26b3a', '#ffa15c', '#ffd84d', '#8ee05a', '#2fbf71', '#3fc6d9', '#3b82f6', '#7a4fd0', '#b28bff', '#ff6fae',
    '#e63946', '#8b5a2b', '#f5e6c8', '#ffffff', '#9aa3b5', '#3a3f4b', '#1d1b26', '#3b1f4f',
    '#ffe0c2', '#f1c27d', '#e0a46e', '#c68642', '#8d5524', '#5c3a21'];
  const SKINS = ['#ffe0c2', '#f1c27d', '#e0a46e', '#c68642', '#8d5524', '#5c3a21', '#8ee05a', '#3fc6d9', '#b28bff', '#9aa3b5'];
  const OPT = {
    kind: ['human', 'robot'],
    face: ['round', 'happy', 'wink', 'visor', 'square'],
    hair: ['none', 'spiky', 'swoop', 'bob', 'puffs', 'mohawk'],
    hat: ['none', 'cap', 'beanie', 'crown', 'party', 'headphones', 'antenna', 'tophat'],
    shirt: ['none', 'tee', 'hoodie', 'jacket', 'stripes'],
    pants: ['none', 'long', 'shorts', 'overalls'],
    shoes: ['sneakers', 'boots', 'rockets', 'slippers'],
  };
  const NAMES = {
    kind: { human: 'Person', robot: 'Robot' },
    face: { round: 'Calm', happy: 'Smile', wink: 'Wink', visor: 'Neon shades', square: 'Determined' },
    hair: { none: 'No hair', spiky: 'Spiky', swoop: 'Swoop', bob: 'Bob', puffs: 'Puffs', mohawk: 'Mohawk' },
    hat: { none: 'No hat', cap: 'Cap', beanie: 'Beanie', crown: 'Crown', party: 'Party hat', headphones: 'Headphones', antenna: 'Antennae', tophat: 'Top hat' },
    shirt: { none: 'Robot chest', tee: 'T-shirt', hoodie: 'Hoodie', jacket: 'Neon jacket', stripes: 'Stripes' },
    pants: { none: 'Robot legs', long: 'Long pants', shorts: 'Shorts', overalls: 'Overalls' },
    shoes: { sneakers: 'Sneakers', boots: 'Boots', rockets: 'Rocket boots', slippers: 'Slippers' },
  };
  // Colors each part can have (key in the look -> what it is called)
  const COLORS = { skin: 'Skin', body: 'Body', accent: 'Hands and ears', trim: 'Trim', eyes: 'Eyes', hairColor: 'Hair', hatColor: 'Hat', shirtColor: 'Shirt', pantsColor: 'Pants', shoeColor: 'Shoes' };
  // Everyone starts as a person (request #236): spiky hair, dark jacket with glowing lines, chunky white sneakers.
  // kind 'robot' is the old robot, still used for robot characters in Zany Studio games.
  const DEFAULT = Object.freeze({ v: 2, kind: 'human', skin: '#f1c27d', body: '#f26b3a', accent: '#ffa15c', trim: '#3fc6d9', eyes: '#3a3f4b', face: 'round',
    hair: 'spiky', hairColor: '#1d1b26', hat: 'none', hatColor: '#3b82f6', shirt: 'jacket', shirtColor: '#1d1b26',
    pants: 'long', pantsColor: '#3a3f4b', shoes: 'sneakers', shoeColor: '#ffffff' });
  const ROBOT = Object.freeze({ v: 2, kind: 'robot', skin: '#f1c27d', body: '#f26b3a', accent: '#ffa15c', trim: '#7a4fd0', eyes: '#ffd84d', face: 'round',
    hair: 'none', hairColor: '#8b5a2b', hat: 'none', hatColor: '#3b82f6', shirt: 'none', shirtColor: '#3fc6d9',
    pants: 'none', pantsColor: '#3b82f6', shoes: 'sneakers', shoeColor: '#b28bff' });
  // which choices a person has (the robot keeps all of OPT)
  const HUMAN = { shirt: ['jacket', 'tee', 'hoodie', 'stripes'], pants: ['long', 'shorts', 'overalls'] };
  const SCREEN = '#3b1f4f';

  function normalize(x) {
    const o = { ...(x && x.kind === 'robot' ? ROBOT : DEFAULT) };
    if (!x || typeof x !== 'object') return o;
    for (const k of Object.keys(OPT)) if (OPT[k].includes(x[k])) o[k] = x[k];
    for (const k of Object.keys(COLORS)) if (typeof x[k] === 'string' && (PALETTE.includes(x[k].toLowerCase()) || (k === 'skin' && SKINS.includes(x[k].toLowerCase())))) o[k] = x[k].toLowerCase();
    if (x.kind !== 'robot') {
      o.kind = 'human';
      // a robot saved before people came (v1): keep the hair, hat, face and shoes, dress the robot body in the new jacket and pants
      if (x.v !== 2) { o.trim = DEFAULT.trim; o.eyes = DEFAULT.eyes; if (x.hair === undefined || x.hair === 'none') { o.hair = DEFAULT.hair; o.hairColor = DEFAULT.hairColor; } }
      if (!HUMAN.shirt.includes(o.shirt)) { o.shirt = DEFAULT.shirt; o.shirtColor = DEFAULT.shirtColor; }
      if (!HUMAN.pants.includes(o.pants)) { o.pants = DEFAULT.pants; o.pantsColor = DEFAULT.pantsColor; }
    }
    o.v = 2;
    return o;
  }
  function random() {
    const pick = a => a[Math.floor(Math.random() * a.length)], o = { v: 1 };
    for (const k of Object.keys(OPT)) o[k] = pick(HUMAN[k] || OPT[k]);
    for (const k of Object.keys(COLORS)) o[k] = pick(PALETTE);
    o.kind = 'human'; o.v = 2; o.skin = pick(SKINS.slice(0, 6)); o.eyes = pick(['#3a3f4b', '#8b5a2b', '#3b82f6', '#2fbf71', '#1d1b26']);
    return normalize(o);
  }
  const KEY = 'zany.avatar';
  function local() { try { return normalize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return normalize(null); } }
  function saveLocal(look) { try { localStorage.setItem(KEY, JSON.stringify(normalize(look))); } catch {} }

  function build(THREE, lookIn) {
    const L = normalize(lookIn);
    return L.kind === 'robot' ? buildRobot(THREE, L) : buildHuman(THREE, L);
  }
  function buildRobot(THREE, L) {
    const root = new THREE.Group();
    const mats = {};
    const mat = (c, extra) => {
      const k = c + (extra ? JSON.stringify(extra) : '');
      return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.05, ...(extra || {}) }));
    };
    const glow = c => mat(c, { emissive: c, emissiveIntensity: 0.9, roughness: 0.3 });
    const add = (parent, geo, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
      const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.scale.set(sx, sy, sz);
      me.castShadow = true; parent.add(me); return me;
    };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const ball = r => new THREE.SphereGeometry(r, 24, 16);
    const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
    const cyl = (rt, rb, h, n = 24) => new THREE.CylinderGeometry(rt, rb, h, n);

    // ---- legs and shoes (feet on y = 0) ----
    const legC = L.pants === 'none' ? L.body : L.pantsColor;
    for (const s of [-1, 1]) {
      const leg = new THREE.Group(); leg.name = s < 0 ? 'legL' : 'legR'; leg.position.set(0.22 * s, 0.62, 0); root.add(leg);
      add(leg, cap(0.13, 0.34), mat(L.body), 0, -0.3, 0);
      if (L.pants === 'long' || L.pants === 'overalls') add(leg, cap(0.145, 0.32), mat(legC), 0, -0.27, 0);
      if (L.pants === 'shorts') add(leg, cyl(0.155, 0.15, 0.2), mat(legC), 0, -0.08, 0);
      const sc = mat(L.shoeColor), sy = -0.5;
      if (L.shoes === 'sneakers') { add(leg, ball(0.2), sc, 0, sy, 0.06, 1, 0.62, 1.35); add(leg, box(0.3, 0.05, 0.12), mat('#ffffff'), 0, sy - 0.08, 0.2); }
      if (L.shoes === 'boots') { add(leg, box(0.3, 0.3, 0.42), sc, 0, sy + 0.02, 0.05); add(leg, box(0.32, 0.06, 0.44), mat('#3a3f4b'), 0, sy - 0.12, 0.05); }
      if (L.shoes === 'rockets') { add(leg, ball(0.2), sc, 0, sy, 0.04, 1, 0.65, 1.3); add(leg, cyl(0.07, 0.11, 0.12), mat('#9aa3b5'), 0, sy - 0.02, -0.24).rotation.x = Math.PI / 2; add(leg, new THREE.ConeGeometry(0.07, 0.2, 12), glow('#ffa15c'), 0, sy - 0.02, -0.38).rotation.x = -Math.PI / 2; }
      if (L.shoes === 'slippers') { add(leg, ball(0.19), sc, 0, sy - 0.04, 0.06, 1, 0.42, 1.4); add(leg, ball(0.06), mat('#ffffff'), 0, sy + 0.03, 0.3); }
    }

    // ---- body ----
    const torso = new THREE.Group(); torso.name = 'torso'; root.add(torso);
    const bodyC = L.shirt === 'none' ? L.body : L.shirtColor;
    add(torso, ball(0.5), mat(L.body), 0, 1.0, 0, 1, 1.1, 0.88);
    // clothes hug the body: shirt = top part, pants = bottom part of a slightly bigger egg
    const seg = (a, b) => new THREE.SphereGeometry(0.515, 28, 18, 0, Math.PI * 2, Math.PI * a, Math.PI * (b - a));
    if (L.shirt !== 'none') add(torso, seg(0, L.pants === 'none' ? 0.8 : 0.66), mat(bodyC), 0, 1.0, 0, 1, 1.1, 0.9);
    if (L.pants !== 'none') add(torso, seg(0.6, 1), mat(L.pantsColor), 0, 1.0, 0, 1.01, 1.11, 0.91);
    if (L.pants === 'overalls') { add(torso, box(0.5, 0.42, 0.06), mat(L.pantsColor), 0, 0.88, 0.43); for (const s of [-1, 1]) add(torso, box(0.08, 0.5, 0.05), mat(L.pantsColor), 0.18 * s, 1.18, 0.4).rotation.x = -0.25; }
    if (L.shirt === 'none') {
      // chest panel sits ON the body (was floating in the first model)
      add(torso, box(0.4, 0.36, 0.14), mat(L.accent), 0, 1.04, 0.38);
      add(torso, box(0.04, 0.26, 0.02), mat(L.trim), -0.04, 1.04, 0.455);
      add(torso, cyl(0.045, 0.045, 0.03), mat(L.trim), 0.09, 1.08, 0.455).rotation.x = Math.PI / 2;
    }
    if (L.shirt === 'hoodie') { add(torso, new THREE.TorusGeometry(0.3, 0.09, 10, 24), mat(bodyC), 0, 1.5, -0.12).rotation.x = Math.PI / 2.4; add(torso, box(0.42, 0.18, 0.06), mat(bodyC, { roughness: 0.8 }), 0, 0.86, 0.44); }
    if (L.shirt === 'jacket') { add(torso, box(0.03, 0.62, 0.03), mat('#9aa3b5'), 0, 1.06, 0.47); for (const s of [-1, 1]) add(torso, box(0.12, 0.3, 0.04), mat(L.trim), 0.13 * s, 1.3, 0.4).rotation.z = 0.35 * s; }
    if (L.shirt === 'stripes') for (const y of [0.88, 1.1, 1.32]) add(torso, new THREE.TorusGeometry(0.515 * Math.sqrt(Math.max(0, 1 - ((y - 1.0) / 0.5665) ** 2)), 0.035, 8, 32), mat(L.trim), 0, y, 0, 1, 1, 0.9).rotation.x = Math.PI / 2;

    // ---- arms ----
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(); arm.name = s < 0 ? 'armL' : 'armR'; arm.position.set(0.55 * s, 1.28, 0); arm.rotation.z = 0.12 * s; root.add(arm);
      add(arm, cap(0.12, 0.3), mat(L.shirt === 'none' ? L.body : bodyC), 0, -0.2, 0);
      add(arm, cyl(0.135, 0.135, 0.14), mat(L.trim), 0, -0.4, 0);
      add(arm, ball(0.14), mat(L.accent), 0, -0.55, 0.02);
    }

    // ---- head ----
    const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.86, 0); root.add(head);
    add(head, box(0.92, 0.72, 0.72), mat(L.body), 0, 0, 0);
    for (const s of [-1, 1]) add(head, ball(0.13), mat(L.accent), 0.48 * s, 0.12, 0);
    // face screen: frame + screen sit flush on the front of the head
    add(head, box(0.74, 0.52, 0.03), mat(L.trim), 0, 0.02, 0.37);
    add(head, box(0.66, 0.44, 0.02), mat(SCREEN, { roughness: 0.25 }), 0, 0.02, 0.385);
    const eye = glow(L.eyes), fz = 0.4;
    if (L.face === 'round') { for (const s of [-1, 1]) add(head, ball(0.075), eye, 0.15 * s, 0.06, fz, 0.8, 1.15, 0.3); add(head, box(0.1, 0.02, 0.01), eye, 0, -0.12, fz); }
    if (L.face === 'happy') { for (const s of [-1, 1]) add(head, new THREE.TorusGeometry(0.06, 0.017, 8, 16, Math.PI), eye, 0.15 * s, 0.04, fz); add(head, new THREE.TorusGeometry(0.08, 0.017, 8, 16, Math.PI), eye, 0, -0.08, fz).rotation.z = Math.PI; }
    if (L.face === 'wink') { add(head, ball(0.075), eye, -0.15, 0.06, fz, 0.8, 1.15, 0.3); add(head, box(0.13, 0.03, 0.01), eye, 0.15, 0.05, fz); add(head, new THREE.TorusGeometry(0.08, 0.017, 8, 16, Math.PI), eye, 0, -0.08, fz).rotation.z = Math.PI; }
    if (L.face === 'visor') { add(head, box(0.56, 0.12, 0.01), eye, 0, 0.05, fz); add(head, box(0.12, 0.02, 0.01), eye, 0, -0.12, fz); }
    if (L.face === 'square') { for (const s of [-1, 1]) add(head, box(0.1, 0.1, 0.01), eye, 0.15 * s, 0.06, fz); for (const x of [-0.06, 0, 0.06]) add(head, box(0.05, 0.03, 0.01), eye, x, -0.11 + (x ? 0.02 : 0), fz); }

    // ---- hair (on top of the head) ----
    const hc = mat(L.hairColor), top = 0.36;
    if (L.hair === 'spiky') for (const [x, z, r] of [[-0.28, 0.1, 0.3], [0, 0.14, 0], [0.28, 0.1, -0.3], [-0.16, -0.18, 0.2], [0.16, -0.18, -0.2]]) add(head, new THREE.ConeGeometry(0.13, 0.3, 8), hc, x, top + 0.12, z).rotation.z = r;
    if (L.hair === 'swoop') { add(head, box(0.96, 0.12, 0.76), hc, 0, top + 0.05, 0); add(head, ball(0.2), hc, 0.2, top + 0.12, 0.25, 1.6, 0.6, 0.8); }
    if (L.hair === 'bob') { add(head, box(0.98, 0.14, 0.78), hc, 0, top + 0.06, 0); for (const s of [-1, 1]) add(head, box(0.1, 0.5, 0.7), hc, 0.5 * s, 0.1, -0.02); add(head, box(0.98, 0.5, 0.1), hc, 0, 0.1, -0.4); }
    if (L.hair === 'puffs') { add(head, box(0.94, 0.08, 0.74), hc, 0, top + 0.03, 0); for (const s of [-1, 1]) add(head, ball(0.2), hc, 0.34 * s, top + 0.2, -0.05); }
    if (L.hair === 'mohawk') for (let i = 0; i < 5; i++) add(head, box(0.12, 0.26 - Math.abs(i - 2) * 0.03, 0.12), hc, 0, top + 0.12, 0.26 - i * 0.13);

    // ---- hats ----
    const tc = mat(L.hatColor), hy = top + (L.hair === 'none' || L.hair === 'swoop' || L.hair === 'puffs' || L.hair === 'bob' ? 0 : 0.06);
    if (L.hat === 'cap') { add(head, box(0.96, 0.2, 0.76), tc, 0, hy + 0.1, -0.01); add(head, box(0.7, 0.04, 0.32), tc, 0, hy + 0.02, 0.5); add(head, ball(0.04), mat(L.trim), 0, hy + 0.21, 0); }
    if (L.hat === 'beanie') { add(head, box(0.98, 0.26, 0.78), tc, 0, hy + 0.1, 0); add(head, box(1.0, 0.08, 0.8), mat(L.trim), 0, hy - 0.02, 0); add(head, ball(0.1), mat('#ffffff'), 0, hy + 0.3, 0); }
    if (L.hat === 'crown') { add(head, cyl(0.32, 0.32, 0.16, 8), mat('#ffd84d', { metalness: 0.5, roughness: 0.3 }), 0, hy + 0.08, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(head, new THREE.ConeGeometry(0.06, 0.16, 6), mat('#ffd84d', { metalness: 0.5, roughness: 0.3 }), Math.sin(a) * 0.28, hy + 0.24, Math.cos(a) * 0.28); } add(head, ball(0.05), tc, 0, hy + 0.1, 0.33); }
    if (L.hat === 'party') { add(head, new THREE.ConeGeometry(0.22, 0.5, 20), tc, 0.05, hy + 0.25, 0).rotation.z = -0.12; add(head, ball(0.07), mat('#ffffff'), 0.08, hy + 0.52, 0); }
    if (L.hat === 'headphones') { add(head, new THREE.TorusGeometry(0.5, 0.045, 8, 32, Math.PI), tc, 0, 0.12, 0); for (const s of [-1, 1]) add(head, cyl(0.16, 0.16, 0.1), tc, 0.5 * s, 0.1, 0).rotation.z = Math.PI / 2; }
    if (L.hat === 'antenna') { add(head, cyl(0.025, 0.025, 0.3, 8), mat('#9aa3b5'), 0, hy + 0.15, 0); add(head, ball(0.08), glow(L.hatColor), 0, hy + 0.33, 0); }
    if (L.hat === 'tophat') { add(head, cyl(0.42, 0.42, 0.04), tc, 0, hy + 0.02, 0); add(head, cyl(0.28, 0.28, 0.42), tc, 0, hy + 0.24, 0); add(head, cyl(0.285, 0.285, 0.07), mat(L.trim), 0, hy + 0.08, 0); }

    head.userData.y0 = 1.86;
    root.userData.look = L;
    return root;
  }


  // ---- the person (request #236): an athletic, stylised figure with smooth limbs. Same part names as the robot so
  // animate() and games that hold things in 'armR' work the same. Built in a body group scaled to about 2.3 units tall.
  function buildHuman(THREE, L) {
    const root = new THREE.Group(), fig = new THREE.Group(); fig.scale.setScalar(0.9); root.add(fig);
    const mats = {};
    const mat = (c, extra) => { const k = c + (extra ? JSON.stringify(extra) : ''); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.05, ...(extra || {}) })); };
    const glow = c => mat(c, { emissive: c, emissiveIntensity: 1.1, roughness: 0.3 });
    const add = (parent, geo, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.scale.set(sx, sy, sz); me.castShadow = true; parent.add(me); return me; };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), ball = r => new THREE.SphereGeometry(r, 14, 10);
    const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 12), cyl = (rt, rb, h, n = 12) => new THREE.CylinderGeometry(rt, rb, h, n);
    const rbox = (w, h, d, r) => { const sh = new THREE.Shape(), x = -w / 2, y = -h / 2; sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h); sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y); const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, d - r * 2), bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2, curveSegments: 3 }); g.translate(0, 0, -(d - r * 2) / 2); return g; };
    // a tapered limb hanging down from its joint
    const limb = (p, len, r0, r1, m) => { const g = cyl(r1, r0, len); g.translate(0, -len / 2, 0); add(p, g, m); add(p, ball(r1), m, 0, -len, 0); };
    const sk = mat(L.skin, { roughness: 0.6 }), top = mat(L.shirtColor, { roughness: 0.5 }), pn = mat(L.pantsColor, { roughness: 0.75 }), neon = glow(L.trim);
    const short = L.shirt === 'tee' || L.shirt === 'stripes';

    // ---- legs and shoes ----
    for (const s of [-1, 1]) {
      const leg = new THREE.Group(); leg.name = s < 0 ? 'legL' : 'legR'; leg.position.set(0.17 * s, 1.05, 0); fig.add(leg);
      limb(leg, 0.5, 0.14, 0.12, pn);
      const knee = new THREE.Group(); knee.position.y = -0.5; leg.add(knee);
      limb(knee, 0.45, 0.12, 0.095, L.pants === 'shorts' ? sk : pn);
      if (L.pants === 'shorts') add(knee, cyl(0.135, 0.135, 0.08), pn, 0, 0.02, 0);
      const sc = mat(L.shoeColor), fy = -0.5;
      if (L.shoes === 'sneakers') { add(knee, rbox(0.26, 0.17, 0.46, 0.07), sc, 0, fy, 0.07); add(knee, rbox(0.27, 0.06, 0.48, 0.02), mat(L.trim === L.shoeColor ? '#3a3f4b' : L.trim), 0, fy - 0.08, 0.07); add(knee, box(0.2, 0.03, 0.02), neon, 0, fy + 0.03, 0.3); }
      if (L.shoes === 'boots') { add(knee, cyl(0.13, 0.14, 0.26), sc, 0, fy + 0.1, 0); add(knee, rbox(0.27, 0.16, 0.44, 0.05), sc, 0, fy - 0.02, 0.06); add(knee, box(0.29, 0.05, 0.46), mat('#3a3f4b'), 0, fy - 0.09, 0.06); }
      if (L.shoes === 'rockets') { add(knee, rbox(0.26, 0.18, 0.44, 0.07), sc, 0, fy, 0.06); add(knee, cyl(0.06, 0.09, 0.12), mat('#9aa3b5'), 0, fy, -0.22).rotation.x = Math.PI / 2; add(knee, new THREE.ConeGeometry(0.06, 0.2, 12), glow('#ffa15c'), 0, fy, -0.36).rotation.x = -Math.PI / 2; }
      if (L.shoes === 'slippers') { add(knee, ball(0.17), sc, 0, fy - 0.04, 0.08, 1, 0.45, 1.45); add(knee, ball(0.05), mat('#ffffff'), 0, fy + 0.03, 0.3); }
    }

    // ---- body ----
    const torso = new THREE.Group(); torso.name = 'torso'; fig.add(torso);
    add(torso, cyl(0.27, 0.29, 0.16), pn, 0, 1.12, 0, 1.08, 1, 0.72);
    add(torso, cap(0.3, 0.38), top, 0, 1.44, 0, 1.05, 1, 0.7);
    add(torso, cyl(0.09, 0.1, 0.14), sk, 0, 1.88, 0);
    if (L.shirt === 'jacket') { add(torso, box(0.03, 0.5, 0.02), neon, 0.09, 1.45, 0.215); add(torso, new THREE.TorusGeometry(0.17, 0.07, 10, 24), top, 0, 1.8, -0.02).rotation.x = Math.PI / 2; }
    if (L.shirt === 'hoodie') { add(torso, new THREE.TorusGeometry(0.2, 0.09, 10, 24), top, 0, 1.78, -0.1).rotation.x = Math.PI / 2.6; add(torso, ball(0.22), top, 0, 1.78, -0.22, 1, 0.9, 0.6); add(torso, rbox(0.34, 0.14, 0.05, 0.03), mat(L.shirtColor, { roughness: 0.85 }), 0, 1.28, 0.2); for (const s of [-1, 1]) add(torso, cyl(0.012, 0.012, 0.2, 6), neon, 0.06 * s, 1.68, 0.21); }
    if (short) { add(torso, new THREE.TorusGeometry(0.11, 0.025, 8, 20), top, 0, 1.82, 0.02).rotation.x = Math.PI / 2; }
    if (L.shirt === 'stripes') for (const y of [1.3, 1.45, 1.6]) add(torso, cyl(0.318, 0.318, 0.045, 28), neon, 0, y, 0, 1.05, 1, 0.7);
    if (L.shirt === 'tee') add(torso, cyl(0.055, 0.055, 0.015, 20), neon, 0.1, 1.56, 0.21).rotation.x = Math.PI / 2;
    if (L.pants === 'overalls') { add(torso, rbox(0.36, 0.34, 0.04, 0.05), pn, 0, 1.3, 0.2); for (const s of [-1, 1]) { add(torso, box(0.06, 0.42, 0.03), pn, 0.13 * s, 1.55, 0.18).rotation.x = -0.15; add(torso, ball(0.03), neon, 0.13 * s, 1.42, 0.23); } }

    // ---- arms (hand at the end of the forearm; things held in a hand go on 'armR') ----
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(); arm.name = s < 0 ? 'armL' : 'armR'; arm.position.set(0.4 * s, 1.68, 0); arm.rotation.z = 0.12 * s; fig.add(arm);
      limb(arm, 0.38, 0.11, 0.095, top);
      if (L.shirt === 'jacket') add(arm, cyl(0.1, 0.1, 0.04), neon, 0, -0.32, 0);
      const el = new THREE.Group(); el.position.y = -0.38; el.rotation.x = -0.15; arm.add(el);
      limb(el, 0.34, 0.09, 0.075, short ? sk : top);
      if (!short) add(el, cyl(0.085, 0.085, 0.05), L.shirt === 'jacket' ? neon : top, 0, -0.3, 0);
      add(el, ball(0.1), sk, 0, -0.4, 0.02, 1, 1.1, 0.85);
    }

    // ---- head ----
    const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 2.17, 0); head.userData.y0 = 2.17; fig.add(head);
    add(head, ball(0.27), sk, 0, 0, 0, 0.92, 1.08, 1);
    add(head, ball(0.035), sk, 0, -0.05, 0.25, 1, 0.9, 0.8);
    for (const s of [-1, 1]) add(head, ball(0.06), sk, 0.25 * s, 0, 0, 0.6, 1, 1);
    const ink = mat('#1d1b26', { roughness: 0.3 }), iris = mat(L.eyes, { roughness: 0.15 }), shine = glow('#ffffff'), fz = 0.245;
    const eyeAt = (x, sy) => { add(head, ball(0.045), iris, x, 0.03, fz, 0.9, sy, 0.5); add(head, ball(0.013), shine, x - 0.012, 0.05, fz + 0.02); };
    const brow = (x, rz, y = 0.11) => { add(head, box(0.09, 0.022, 0.02), mat(L.hairColor), x, y, fz - 0.005).rotation.z = rz; };
    if (L.face === 'round') { for (const s of [-1, 1]) { eyeAt(0.095 * s, 1.15); brow(0.095 * s, -0.05 * s); } add(head, box(0.07, 0.015, 0.015), mat('#7a3e2b'), 0, -0.13, fz); }
    if (L.face === 'happy') { for (const s of [-1, 1]) { add(head, new THREE.TorusGeometry(0.035, 0.012, 8, 14, Math.PI), ink, 0.095 * s, 0.02, fz + 0.005); brow(0.095 * s, -0.1 * s, 0.12); } add(head, new THREE.TorusGeometry(0.055, 0.014, 8, 16, Math.PI), mat('#7a3e2b'), 0, -0.1, fz + 0.005).rotation.z = Math.PI; }
    if (L.face === 'wink') { eyeAt(-0.095, 1.15); brow(-0.095, 0.05); add(head, box(0.07, 0.015, 0.015), ink, 0.095, 0.03, fz).rotation.z = 0.1; brow(0.095, -0.2); add(head, new THREE.TorusGeometry(0.05, 0.014, 8, 16, Math.PI), mat('#7a3e2b'), 0.02, -0.11, fz + 0.005).rotation.z = Math.PI + 0.25; }
    if (L.face === 'visor') { add(head, rbox(0.46, 0.1, 0.1, 0.04), mat('#11131c', { roughness: 0.1, metalness: 0.6 }), 0, 0.02, 0.24); add(head, box(0.4, 0.015, 0.02), neon, 0, 0.04, 0.3); add(head, box(0.08, 0.015, 0.015), mat('#7a3e2b'), 0, -0.13, fz); }
    if (L.face === 'square') { for (const s of [-1, 1]) { eyeAt(0.095 * s, 0.8); brow(0.095 * s, 0.25 * s, 0.09); } add(head, box(0.09, 0.015, 0.015), mat('#7a3e2b'), 0, -0.13, fz); }

    // ---- hair ----
    const hc = mat(L.hairColor, { roughness: 0.7, flatShading: true }), lid = ['cap', 'beanie', 'tophat'].includes(L.hat); // a hat that covers the top flattens tall hair
    const scalp = () => add(head, ball(0.29), hc, 0, 0.08, -0.03, 0.95, 0.8, 1);
    if (L.hair === 'spiky') { scalp(); if (!lid) for (const [x, y, z, rz, rx] of [[-0.12, 0.26, 0.12, 0.5, -0.6], [0.02, 0.3, 0.14, 0, -0.7], [0.15, 0.26, 0.1, -0.5, -0.6], [-0.2, 0.2, -0.05, 0.9, 0], [0.2, 0.2, -0.05, -0.9, 0], [0, 0.28, -0.12, 0, 0.5]]) add(head, new THREE.ConeGeometry(0.1, 0.3, 5), hc, x, y, z).rotation.set(rx, 0, rz); }
    if (L.hair === 'swoop') { scalp(); add(head, ball(0.16), hc, 0.08, 0.2, 0.18, 1.5, 0.55, 0.9).rotation.z = -0.3; }
    if (L.hair === 'bob') { scalp(); add(head, ball(0.3), hc, 0, -0.02, -0.06, 1.02, 0.9, 0.95); add(head, box(0.42, 0.08, 0.1), hc, 0, 0.17, 0.2); }
    if (L.hair === 'puffs') { scalp(); for (const s of [-1, 1]) add(head, ball(0.12), hc, 0.24 * s, lid ? 0.1 : 0.24, -0.05); }
    if (L.hair === 'mohawk') { add(head, ball(0.275), hc, 0, 0.04, -0.02, 0.93, 0.72, 0.99); if (!lid) for (let i = 0; i < 5; i++) add(head, box(0.07, 0.2 - Math.abs(i - 2) * 0.03, 0.09), hc, 0, 0.3, 0.17 - i * 0.09); }

    // ---- hats ----
    const tc = mat(L.hatColor), hy = 0.26 + (L.hair === 'spiky' || L.hair === 'mohawk' ? 0.08 : 0);
    if (L.hat === 'cap') { add(head, new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), tc, 0, 0.12, -0.02, 1, 0.9, 1.02); add(head, cyl(0.19, 0.2, 0.025), tc, 0, 0.14, 0.26, 1, 1, 0.75).rotation.x = -0.12; add(head, ball(0.03), mat(L.trim), 0, 0.39, -0.02); }
    if (L.hat === 'beanie') { add(head, new THREE.SphereGeometry(0.31, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), tc, 0, 0.1, -0.02, 1, 1.0, 1); add(head, cyl(0.31, 0.31, 0.07), mat(L.trim), 0, 0.12, -0.02); add(head, ball(0.07), mat('#ffffff'), 0, 0.42, -0.02); }
    if (L.hat === 'crown') { const g = mat('#ffd84d', { metalness: 0.5, roughness: 0.3 }); add(head, cyl(0.2, 0.2, 0.1, 8), g, 0, hy + 0.04, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(head, new THREE.ConeGeometry(0.04, 0.11, 6), g, Math.sin(a) * 0.18, hy + 0.14, Math.cos(a) * 0.18); } add(head, ball(0.035), tc, 0, hy + 0.05, 0.2); }
    if (L.hat === 'party') { add(head, new THREE.ConeGeometry(0.14, 0.34, 20), tc, 0.03, hy + 0.17, 0).rotation.z = -0.15; add(head, ball(0.05), mat('#ffffff'), 0.06, hy + 0.35, 0); }
    if (L.hat === 'headphones') { add(head, new THREE.TorusGeometry(0.29, 0.03, 8, 28, Math.PI), tc, 0, 0.04, 0); for (const s of [-1, 1]) { add(head, cyl(0.1, 0.1, 0.08), tc, 0.29 * s, 0.02, 0).rotation.z = Math.PI / 2; add(head, cyl(0.06, 0.06, 0.01), neon, 0.335 * s, 0.02, 0).rotation.z = Math.PI / 2; } }
    if (L.hat === 'antenna') { add(head, new THREE.TorusGeometry(0.28, 0.025, 8, 28, Math.PI), tc, 0, 0.08, 0); for (const s of [-1, 1]) { add(head, cyl(0.012, 0.012, 0.22, 6), mat('#9aa3b5'), 0.13 * s, 0.4, 0).rotation.z = -0.3 * s; add(head, ball(0.045), glow(L.hatColor), 0.17 * s, 0.52, 0); } }
    if (L.hat === 'tophat') { add(head, cyl(0.32, 0.32, 0.03), tc, 0, 0.2, 0); add(head, cyl(0.22, 0.22, 0.32), tc, 0, 0.36, 0); add(head, cyl(0.225, 0.225, 0.05), mat(L.trim), 0, 0.25, 0); }

    root.userData.look = L;
    return root;
  }

  // Simple idle and walk motion for games: call every frame with time in seconds and speed 0..1
  function animate(g, t, speed = 0) {
    const get = n => g.getObjectByName(n), sw = Math.sin(t * 9) * 0.6 * speed;
    const lL = get('legL'), lR = get('legR'), aL = get('armL'), aR = get('armR'), hd = get('head');
    if (lL) lL.rotation.x = sw; if (lR) lR.rotation.x = -sw;
    if (aL) aL.rotation.x = -sw; if (aR) aR.rotation.x = sw;
    if (hd) hd.position.y = (hd.userData.y0 || 1.86) + Math.sin(t * 2.2) * 0.02 * (1 - speed);
  }

  window.ZanyAvatar = { DEFAULT, PALETTE, SKINS, HUMAN, OPT, NAMES, COLORS, normalize, random, build, animate, local, saveLocal, SAVE_SLUG: 'zany-avatar' };
})();
