// Zanycade avatar: the site's robot, built from simple blocks so every game can reuse it.
//   ZanyAvatar.DEFAULT        the robot everyone starts with
//   ZanyAvatar.normalize(x)   only allowed choices survive (no free text, no uploads)
//   ZanyAvatar.build(THREE, look) -> THREE.Group, about 2.3 units tall, feet at y = 0, facing +z
//   ZanyAvatar.local() / saveLocal(look)   this browser's copy (the account copy lives in game_saves 'zany-avatar')
(function () {
  const PALETTE = ['#f26b3a', '#ffa15c', '#ffd84d', '#8ee05a', '#2fbf71', '#3fc6d9', '#3b82f6', '#7a4fd0', '#b28bff', '#ff6fae',
    '#e63946', '#8b5a2b', '#f5e6c8', '#ffffff', '#9aa3b5', '#3a3f4b', '#1d1b26', '#3b1f4f'];
  const OPT = {
    face: ['round', 'happy', 'wink', 'visor', 'square'],
    hair: ['none', 'spiky', 'swoop', 'bob', 'puffs', 'mohawk'],
    hat: ['none', 'cap', 'beanie', 'crown', 'party', 'headphones', 'antenna', 'tophat'],
    shirt: ['none', 'tee', 'hoodie', 'jacket', 'stripes'],
    pants: ['none', 'long', 'shorts', 'overalls'],
    shoes: ['sneakers', 'boots', 'rockets', 'slippers'],
  };
  const NAMES = {
    face: { round: 'Round eyes', happy: 'Happy', wink: 'Wink', visor: 'Visor', square: 'Pixel eyes' },
    hair: { none: 'No hair', spiky: 'Spiky', swoop: 'Swoop', bob: 'Bob', puffs: 'Puffs', mohawk: 'Mohawk' },
    hat: { none: 'No hat', cap: 'Cap', beanie: 'Beanie', crown: 'Crown', party: 'Party hat', headphones: 'Headphones', antenna: 'Antenna', tophat: 'Top hat' },
    shirt: { none: 'Robot chest', tee: 'T-shirt', hoodie: 'Hoodie', jacket: 'Jacket', stripes: 'Stripes' },
    pants: { none: 'Robot legs', long: 'Long pants', shorts: 'Shorts', overalls: 'Overalls' },
    shoes: { sneakers: 'Sneakers', boots: 'Boots', rockets: 'Rocket boots', slippers: 'Slippers' },
  };
  // Colors each part can have (key in the look -> what it is called)
  const COLORS = { body: 'Body', accent: 'Hands and ears', trim: 'Trim', eyes: 'Eyes', hairColor: 'Hair', hatColor: 'Hat', shirtColor: 'Shirt', pantsColor: 'Pants', shoeColor: 'Shoes' };
  const DEFAULT = Object.freeze({ v: 1, body: '#f26b3a', accent: '#ffa15c', trim: '#7a4fd0', eyes: '#ffd84d', face: 'round',
    hair: 'none', hairColor: '#8b5a2b', hat: 'none', hatColor: '#3b82f6', shirt: 'none', shirtColor: '#3fc6d9',
    pants: 'none', pantsColor: '#3b82f6', shoes: 'sneakers', shoeColor: '#b28bff' });
  const SCREEN = '#3b1f4f';

  function normalize(x) {
    const o = { ...DEFAULT };
    if (!x || typeof x !== 'object') return o;
    for (const k of Object.keys(OPT)) if (OPT[k].includes(x[k])) o[k] = x[k];
    for (const k of Object.keys(COLORS)) if (typeof x[k] === 'string' && PALETTE.includes(x[k].toLowerCase())) o[k] = x[k].toLowerCase();
    return o;
  }
  function random() {
    const pick = a => a[Math.floor(Math.random() * a.length)], o = { v: 1 };
    for (const k of Object.keys(OPT)) o[k] = pick(OPT[k]);
    for (const k of Object.keys(COLORS)) o[k] = pick(PALETTE);
    if (o.eyes === SCREEN || o.eyes === '#1d1b26') o.eyes = '#ffd84d';
    return normalize(o);
  }
  const KEY = 'zany.avatar';
  function local() { try { return normalize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return normalize(null); } }
  function saveLocal(look) { try { localStorage.setItem(KEY, JSON.stringify(normalize(look))); } catch {} }

  function build(THREE, lookIn) {
    const L = normalize(lookIn), root = new THREE.Group();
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

    root.userData.look = L;
    return root;
  }

  // Simple idle and walk motion for games: call every frame with time in seconds and speed 0..1
  function animate(g, t, speed = 0) {
    const get = n => g.getObjectByName(n), sw = Math.sin(t * 9) * 0.6 * speed;
    const lL = get('legL'), lR = get('legR'), aL = get('armL'), aR = get('armR'), hd = get('head');
    if (lL) lL.rotation.x = sw; if (lR) lR.rotation.x = -sw;
    if (aL) aL.rotation.x = -sw; if (aR) aR.rotation.x = sw;
    if (hd) hd.position.y = 1.86 + Math.sin(t * 2.2) * 0.02 * (1 - speed);
  }

  window.ZanyAvatar = { DEFAULT, PALETTE, OPT, NAMES, COLORS, normalize, random, build, animate, local, saveLocal, SAVE_SLUG: 'zany-avatar' };
})();
