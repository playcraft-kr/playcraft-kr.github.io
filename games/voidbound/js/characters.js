// VOIDBOUND — character models, retargeting and animation controller
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const strip = n => n.replace(/^mixamorig[:_]?/, '');

const MODELS = {
  male:    { mod: './models/rpm.js',      height: 1.80 },
  female:  { mod: './models/michelle.js', height: 1.68 },
  soldier: { mod: './models/soldier.js',  height: 1.84 },
};
// Models ship as base64 GLB inside JS modules (the host serves scripts, not .glb), and are parsed
// without any fetch: textures decode through <img> + blob: URLs rather than fetch().
async function loadModel(spec) {
  const b64 = (await import(spec.mod)).default;
  const bin = atob(b64), buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const saved = self.createImageBitmap;
  try { self.createImageBitmap = undefined; } catch (e) {}
  return new Promise((res, rej) => {
    try { loader.parse(buf.buffer, '', res, rej); } catch (e) { rej(e); }
    finally { try { self.createImageBitmap = saved; } catch (e) {} }
  });
}

export const Characters = {
  base: {},      // key -> { scene, clips:{idle,walk,run,dance}, bones }
  async load(onProgress) {
    const keys = Object.keys(MODELS);
    const gltfs = {};
    let done = 0;
    await Promise.all(keys.map(async k => { gltfs[k] = await loadModel(MODELS[k]); done++; onProgress && onProgress(done / keys.length); }));
    // Source animation library = Soldier (mixamo idle / walk / run)
    const src = gltfs.soldier;
    const srcClips = {};
    for (const c of src.animations) srcClips[c.name] = c;
    const srcRest = capturePose(src.scene, srcClips.TPose);
    for (const k of keys) {
      const g = gltfs[k];
      normalise(g.scene, MODELS[k].height);
      const tPose = g.animations.find(a => a.name === 'TPose');
      // models without a T-pose clip (bind pose may be A-pose / bent elbows) are posed to match the source T-pose
      const tgtRest = tPose ? capturePose(g.scene, tPose) : capturePoseAligned(g.scene, srcRest);
      const clips = {};
      for (const name of ['Idle', 'Walk', 'Run']) {
        clips[name.toLowerCase()] = retarget(src.scene, srcClips[name], srcRest, g.scene, tgtRest, name);
      }
      const samba = gltfs.female.animations.find(a => a.name === 'SambaDance');
      if (samba) {
        const fRest = k === 'female' ? tgtRest : null;
        clips.dance = k === 'female' ? samba : retarget(gltfs.female.scene, samba, capturePose(gltfs.female.scene, gltfs.female.animations.find(a => a.name === 'TPose')), g.scene, tgtRest, 'Dance');
      }
      g.scene.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(m => { if (m.map) m.map.anisotropy = 4; m.envMapIntensity = 0.9; });
        }
      });
      // face +Z: a +Z facing character has its left arm towards +X
      const lt = tgtRest.LeftArm.p.clone().sub(tgtRest.RightArm.p);
      const fix = Math.atan2(1, 0) - Math.atan2(lt.x, lt.z);
      this.base[k] = { scene: g.scene, clips, yawFix: fix };
    }
  },
  // Create an animated instance. tint: {top, bottom, hair, skin} colour multipliers
  create(kind, opts = {}) {
    const b = this.base[kind];
    const root = SkeletonUtils.clone(b.scene);
    const bones = {};
    root.traverse(o => {
      if (o.isBone) bones[strip(o.name)] = o;
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => applyTint(m, o.name, opts.tint || {}));
        const L = opts.look;
        if (L) { // 사람마다 다른 모습: 모자·수염·피부·옷 색
          const mn = mats[0].name;
          if (mn === 'Wolf3D_Headwear') o.visible = L.hat === 'own';
          if (o.name === 'Wolf3D_Beard' || mn === 'Wolf3D_Beard') { o.visible = !!L.beard; if (L.hair) mats[0].color = new THREE.Color(L.hair); }
          if ((mn === 'Wolf3D_Skin' || mn === 'Wolf3D_Body') && L.skin) mats.forEach(m => m.color = new THREE.Color(L.skin));
          if (mn === 'Ch03_Body') mats.forEach(m => recolour(m, L));
        }
      }
    });
    const holder = new THREE.Group();
    const facing = new THREE.Group(); facing.rotation.y = b.yawFix || 0;
    facing.add(root); holder.add(facing);
    if (opts.scale) root.scale.multiplyScalar(opts.scale);
    const L = opts.look;
    if (L && L.build) { root.scale.x *= L.build; root.scale.z *= L.build; }
    const an = new Animator(holder, root, bones, b.clips);
    if (L) an.acc = accessories(kind, L, (opts.scale || 1) * MODELS[kind].height / 1.75);
    return an;
  }
};

// 한 장짜리 옷 그림을 쓰는 모델: 노란 바지와 회색 윗옷의 색만 골라 바꾼다
function recolour(m, L) {
  const pants = new THREE.Color(L.pants || 0xe8c030), top = new THREE.Color(L.top || 0x808080);
  m.onBeforeCompile = s => {
    s.uniforms.uPants = { value: pants }; s.uniforms.uTop = { value: top }; s.uniforms.uTopK = { value: L.top ? 1 : 0 }; s.uniforms.uPantsK = { value: L.pants ? 1 : 0 };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPants, uTop; uniform float uTopK, uPantsK;').replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), sat = (mx - mn) / max(mx, 1e-3);
        float yel = smoothstep(.45, .7, sat) * step(c.b, c.g) * smoothstep(.68, .8, c.g / max(c.r, 1e-3)) * uPantsK;
        float gry = (1. - smoothstep(.1, .22, sat)) * smoothstep(.06, .14, mx) * (1. - smoothstep(.45, .6, mx)) * uTopK;
        diffuseColor.rgb = mix(mix(c, uPants * mx * 1.15, yel), uTop * (.35 + mx * 1.6), gry); }`);
  };
  m.customProgramCacheKey = () => 'recolour';
}
// 뼈를 따라다니는 장신구 (모자, 두건, 목도리, 망토, 등짐)
function accessories(kind, L, s) {
  const out = [], mat = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.9 }, o));
  const add = (obj, bone, up, back = 0) => { obj.scale.setScalar(s); obj.traverse(m => { if (m.isMesh) { m.castShadow = true; m.raycast = () => {}; } }); out.push({ obj, bone, up: up * s, back: back * s }); };
  const cap = (r, c, th = 0.52) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI * th), mat(c)); m.scale.set(1, 1.05, 1.12); return m; };
  if (kind === 'male' && L.hat !== 'own') {
    const g = new THREE.Group(), hair = L.hair || 0x2a2018;
    if (L.hat === 'none' || L.hat === 'band') { g.add(cap(0.107, hair, 0.56)); if (L.hat === 'band') { const t = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.014, 6, 24), mat(L.accent || 0xc04a3a)); t.rotation.x = Math.PI / 2; t.position.y = 0.035; t.scale.z = 1; g.add(t); } }
    else if (L.hat === 'cap') { g.add(cap(0.112, L.hatColor || 0x5a4030)); const v = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.014, 0.11), mat(L.hatColor || 0x5a4030)); v.position.set(0, 0.03, 0.15); v.rotation.x = 0.15; g.add(v); }
    else if (L.hat === 'brim') { const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.112, 0.1, 16), mat(L.hatColor || 0xc8a860)); c2.position.y = 0.09; g.add(c2); const br = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.014, 24), mat(L.hatColor || 0xc8a860)); br.position.y = 0.045; g.add(br); g.add(cap(0.104, hair, 0.5)); }
    else if (L.hat === 'hood') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.68), mat(L.cloak || 0x4a5a6a, { side: THREE.DoubleSide })); h.scale.set(1, 1.05, 1.1); h.position.set(0, -0.01, -0.02); g.add(h); }
    add(g, 'Head', 0.105);
  }
  if (L.scarf) { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.034, 8, 18), mat(L.scarf)); t.rotation.x = Math.PI / 2; t.scale.set(1, 1.15, 1); g.add(t); const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.025), mat(L.scarf)); tail.position.set(0.05, -0.12, 0.09); tail.rotation.z = 0.12; g.add(tail); add(g, 'Neck', 0.03); }
  if (L.cloak) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.11, kind === 'soldier' ? 0.42 : 0.33, 0.52, 16, 1, true), mat(L.cloak, { side: THREE.DoubleSide })); c.scale.z = 0.8; add(c, 'Neck', -0.24); }
  if (L.pack) { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.32, 0.14), mat(L.packColor || 0x6a5038)); g.add(b); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 10), mat(L.accent || 0x8a7a5a)); r.rotation.z = Math.PI / 2; r.position.y = 0.21; g.add(r); add(g, 'Spine1', 0.06, kind === 'soldier' ? 0.26 : 0.17); }
  return out;
}
// 저장된 주민에게 모습 정보가 없을 때: 번호로 정해지는 모습
export function lookFromSeed(seed, kind) {
  const r = i => { const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
  const pick = (a, i) => a[Math.floor(r(i) * a.length)];
  const cols = [0x8a3a3a, 0x3a6a8a, 0x4a7a4a, 0x8a6a2a, 0x6a3a7a, 0x2a6a6a, 0xa05a2a, 0x4a4a7a, 0x9a8a6a];
  const L = { build: 0.92 + r(1) * 0.22, scarf: r(2) < 0.45 ? pick(cols, 3) : null, cloak: r(4) < 0.3 ? pick(cols, 5) : null, pack: r(6) < 0.4, accent: pick(cols, 7), packColor: pick([0x6a5038, 0x4a4a3a, 0x7a6a4a], 8) };
  if (kind === 'male') Object.assign(L, { hat: pick(['none', 'cap', 'brim', 'hood', 'band', 'none'], 9), beard: r(10) < 0.5, skin: pick([0xffffff, 0xe8c8a8, 0xc89870, 0x9a6a48, 0x7a5236], 11), hair: pick([0x1a1410, 0x3a2a1a, 0x6a5040, 0x8a8a8a, 0xa06a30], 12), hatColor: pick(cols, 13) });
  if (kind === 'female') Object.assign(L, { pants: pick(cols, 14), top: pick([0x8a3a3a, 0x3a6a8a, 0x4a7a4a, 0xd8d0c0, 0x6a3a7a, 0x303038], 15) });
  if (L.hat === 'hood' && !L.cloak) L.cloak = pick(cols, 5);
  return L;
}
function applyTint(m, meshName, t) {
  const n = (m.name + ' ' + meshName).toLowerCase();
  let c = null;
  if (/hair|headwear|beard/.test(n)) c = t.hair;
  else if (/top|outfit_top|body_mat|vanguardbody/.test(n)) c = t.top;
  else if (/bottom|footwear/.test(n)) c = t.bottom;
  else if (/skin|ch03_body/.test(n)) c = t.body;
  if (c) m.color = new THREE.Color(c);
}

function normalise(scene, height) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  scene.traverse(o => { if (o.isSkinnedMesh) { o.geometry.computeBoundingBox(); } });
  box.setFromObject(scene, true);
  const h = box.max.y - box.min.y;
  if (h > 0.01) scene.scale.multiplyScalar(height / h);
  scene.updateMatrixWorld(true);
  box.setFromObject(scene, true);
  scene.position.y -= box.min.y;
  scene.updateMatrixWorld(true);
}

const CHAINS = [['LeftShoulder', 'LeftArm'], ['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand'], ['LeftHand', 'LeftHandMiddle1'],
  ['RightShoulder', 'RightArm'], ['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand'], ['RightHand', 'RightHandMiddle1'],
  ['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot'], ['RightUpLeg', 'RightLeg'], ['RightLeg', 'RightFoot']];
function capturePoseAligned(scene, srcRest) {
  const bones = boneList(scene), by = {}; bones.forEach(b => by[strip(b.name)] = b);
  const saved = bones.map(b => [b.position.clone(), b.quaternion.clone()]);
  scene.updateMatrixWorld(true);
  const wp = n => by[n].getWorldPosition(new THREE.Vector3());
  const lt = wp('LeftArm').sub(wp('RightArm')), ls = srcRest.LeftArm.p.clone().sub(srcRest.RightArm.p);
  const yaw = Math.atan2(lt.x, lt.z) - Math.atan2(ls.x, ls.z);
  const R = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  for (const [a, c] of CHAINS) {
    const b = by[a], ch = by[c]; if (!b || !ch || !srcRest[a] || !srcRest[c]) continue;
    scene.updateMatrixWorld(true);
    const dt = wp(c).sub(wp(a)).normalize();
    const ds = srcRest[c].p.clone().sub(srcRest[a].p).applyQuaternion(R).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(dt, ds);
    const bw = b.getWorldQuaternion(new THREE.Quaternion()), pw = b.parent.getWorldQuaternion(new THREE.Quaternion());
    b.quaternion.copy(pw.invert().multiply(q.multiply(bw)));
  }
  scene.updateMatrixWorld(true);
  const pose = capturePose(scene, null);
  bones.forEach((b, i) => { b.position.copy(saved[i][0]); b.quaternion.copy(saved[i][1]); });
  scene.updateMatrixWorld(true);
  return pose;
}
function boneList(scene) { const l = []; scene.traverse(o => { if (o.isBone) l.push(o); }); return l; }

// Capture a world-space pose (quaternions relative to scene root) using frame 0 of a clip, or the bind pose.
function capturePose(scene, clip) {
  const bones = boneList(scene);
  const saved = bones.map(b => [b.position.clone(), b.quaternion.clone()]);
  if (clip) {
    const mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(clip).play(); mixer.update(0);
    mixer.stopAllAction(); mixer.uncacheRoot(scene);
  }
  scene.updateMatrixWorld(true);
  const rootInv = new THREE.Quaternion();
  scene.parent ? scene.parent.getWorldQuaternion(rootInv).invert() : rootInv.identity();
  const pose = {};
  for (const b of bones) {
    const q = new THREE.Quaternion(); b.getWorldQuaternion(q);
    const p = new THREE.Vector3(); b.getWorldPosition(p);
    pose[strip(b.name)] = { q: rootInv.clone().multiply(q), p };
  }
  bones.forEach((b, i) => { b.position.copy(saved[i][0]); b.quaternion.copy(saved[i][1]); });
  scene.updateMatrixWorld(true);
  return pose;
}

// World-space delta retargeting: target_world(t) = src_world(t) * src_rest^-1 * tgt_rest
function retarget(srcScene, clip, srcRest, tgtScene, tgtRest, name) {
  const fps = 30, frames = Math.max(2, Math.round(clip.duration * fps) + 1);
  const srcBones = boneList(srcScene), tgtBones = boneList(tgtScene);
  const srcByName = {}; srcBones.forEach(b => srcByName[strip(b.name)] = b);
  const savedSrc = srcBones.map(b => [b.position.clone(), b.quaternion.clone()]);
  const mixer = new THREE.AnimationMixer(srcScene);
  const act = mixer.clipAction(clip); act.play();
  const times = new Float32Array(frames);
  const qData = tgtBones.map(() => new Float32Array(frames * 4));
  const hips = tgtBones.find(b => strip(b.name) === 'Hips');
  const hipsData = new Float32Array(frames * 3);
  const srcHipsRest = srcRest.Hips.p, tgtHipsRest = tgtRest.Hips.p;
  const ratio = tgtHipsRest.y / srcHipsRest.y;
  // align facing: source and target may face opposite directions
  const ls = srcRest.LeftArm.p.clone().sub(srcRest.RightArm.p), lt = tgtRest.LeftArm.p.clone().sub(tgtRest.RightArm.p);
  const yaw = Math.atan2(lt.x, lt.z) - Math.atan2(ls.x, ls.z);
  const R = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw), Ri = R.clone().invert();
  const tgtWorld = new Map();
  for (let f = 0; f < frames; f++) {
    const t = Math.min(clip.duration, f / fps); times[f] = t;
    mixer.setTime(t);
    srcScene.updateMatrixWorld(true);
    tgtWorld.clear();
    // walk target hierarchy in order (parents first — boneList traversal guarantees this)
    tgtBones.forEach((b, i) => {
      const n = strip(b.name);
      const sb = srcByName[n];
      let W;
      if (sb && srcRest[n] && tgtRest[n]) {
        const sw = new THREE.Quaternion(); sb.getWorldQuaternion(sw);
        const D = sw.multiply(srcRest[n].q.clone().invert());
        W = Ri.clone().multiply(D).multiply(R).multiply(tgtRest[n].q);
      } else {
        const pw = b.parent && tgtWorld.get(b.parent) ? tgtWorld.get(b.parent) : new THREE.Quaternion();
        W = pw.clone().multiply(tgtRestLocal(b, tgtRest));
      }
      tgtWorld.set(b, W);
      const pw = b.parent && tgtWorld.get(b.parent) ? tgtWorld.get(b.parent) : parentWorldRoot(b);
      const local = pw.clone().invert().multiply(W);
      local.toArray(qData[i], f * 4);
    });
    if (hips) {
      const sp = new THREE.Vector3(); srcByName.Hips.getWorldPosition(sp);
      const d = sp.sub(srcHipsRest).multiplyScalar(ratio).applyQuaternion(Ri);
      const wp = tgtHipsRest.clone().add(new THREE.Vector3(0, d.y, 0)).add(new THREE.Vector3(d.x * 0.3, 0, 0));
      // to hips-parent local space
      hips.parent.updateMatrixWorld(true);
      const lp = hips.parent.worldToLocal(wp.clone());
      lp.toArray(hipsData, f * 3);
    }
  }
  mixer.stopAllAction(); mixer.uncacheRoot(srcScene);
  srcBones.forEach((b, i) => { b.position.copy(savedSrc[i][0]); b.quaternion.copy(savedSrc[i][1]); });
  srcScene.updateMatrixWorld(true);
  const tracks = [];
  tgtBones.forEach((b, i) => tracks.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', times, qData[i])));
  if (hips) tracks.push(new THREE.VectorKeyframeTrack(hips.name + '.position', times, hipsData));
  return new THREE.AnimationClip(name, clip.duration, tracks);
}
function parentWorldRoot(b) { const q = new THREE.Quaternion(); if (b.parent) b.parent.getWorldQuaternion(q); return q; }
function tgtRestLocal(b, rest) {
  const n = strip(b.name), pn = b.parent && b.parent.isBone ? strip(b.parent.name) : null;
  if (rest[n] && pn && rest[pn]) return rest[pn].q.clone().invert().multiply(rest[n].q);
  return b.quaternion.clone();
}

// ---------------------------------------------------------------------------
// Animator: blends idle / walk / run clips and layers procedural poses
// (jump tuck, work swing, sitting, carrying, waving, fear crouch).
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v3 = new THREE.Vector3();
export class Animator {
  constructor(holder, root, bones, clips) {
    this.object = holder; this.root = root; this.bones = bones;
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = {};
    for (const k in clips) { const a = this.mixer.clipAction(clips[k]); a.play(); a.setEffectiveWeight(0); this.actions[k] = a; }
    this.actions.idle.setEffectiveWeight(1);
    this.w = { idle: 1, walk: 0, run: 0, dance: 0 };
    this.speed = 0; this.air = 0; this.work = 0; this.sit = 0; this.carry = 0; this.wave = 0; this.fear = 0; this.dance = 0; this.hold = 0;
    this.t = Math.random() * 10;
    this.baseY = root.position.y;
    this.targets = { work: 0, sit: 0, carry: 0, wave: 0, fear: 0, air: 0, dance: 0, lie: 0 }; this.lie = 0; this.baseQ = root.quaternion.clone(); this.baseZ = root.position.z;
  }
  // speed in m/s
  update(dt, speed, opts = {}) {
    this.t += dt;
    const T = this.targets;
    T.air = opts.air ? 1 : 0; T.work = opts.work ? 1 : 0; T.sit = opts.sit ? 1 : 0; T.carry = opts.carry ? 1 : 0;
    T.wave = opts.wave ? 1 : 0; T.fear = opts.fear ? 1 : 0; T.dance = opts.dance ? 1 : 0; T.hold = opts.hold ? 1 : 0; T.lie = opts.lie ? 1 : 0;
    const k = 1 - Math.exp(-dt * 10);
    for (const n of ['air', 'work', 'sit', 'carry', 'wave', 'fear', 'dance', 'hold', 'lie']) this[n] += (T[n] - this[n]) * k;
    this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 8));
    const s = this.speed;
    let wi = 0, ww = 0, wr = 0;
    if (s < 0.15) wi = 1;
    else if (s < 1.6) { const f = s / 1.6; wi = 1 - Math.min(1, f * 1.4); ww = 1 - wi; }
    else if (s < 3.8) { const f = (s - 1.6) / 2.2; ww = 1 - f; wr = f; }
    else wr = 1;
    const sitDamp = 1 - this.sit, dn = this.actions.dance ? this.dance : 0;
    const set = (n, v) => { if (this.actions[n]) this.actions[n].setEffectiveWeight(v); };
    set('idle', (wi * sitDamp + this.sit) * (1 - dn) + 0.0001);
    set('walk', ww * sitDamp * (1 - dn)); set('run', wr * sitDamp * (1 - dn));
    if (this.actions.dance) set('dance', dn);
    // foot-sync playback rate: walk clip ≈ 1.45 m/s, run ≈ 3.9 m/s
    if (this.actions.walk) this.actions.walk.timeScale = s > 0.1 ? THREE.MathUtils.clamp(s / 1.45, 0.6, 1.6) : 1;
    if (this.actions.run) this.actions.run.timeScale = s > 1.6 ? THREE.MathUtils.clamp(s / 3.9, 0.7, 1.3) : 1;
    this.mixer.update(dt);
    this.procedural();
  }
  rot(name, x, y, z) {
    const b = this.bones[name]; if (!b) return;
    _e.set(x, y, z); _q.setFromEuler(_e); b.quaternion.multiply(_q);
  }
  procedural() {
    const t = this.t, B = this.bones;
    this.root.position.y = this.baseY - 0.47 * this.sit;
    // lying down: the whole body tips onto its back, head away from the feet
    if (this.lie > 0.01 || this._lay) {
      const a = this.lie; this._lay = a > 0.01;
      _e.set(-Math.PI / 2 * a, 0, 0); _q.setFromEuler(_e); this.root.quaternion.copy(_q).multiply(this.baseQ);
      this.root.position.y = this.baseY + 0.14 * a; this.root.position.z = this.baseZ + 0.85 * a;
    }
    // legs are posed in character space (rotC), so every rig bends the same way: thighs forward, shins back down
    const legs = (ul, ur, kl, kr) => {
      this.object.updateMatrixWorld(true); this.object.getWorldQuaternion(this._H || (this._H = new THREE.Quaternion()));
      this.rotC('LeftUpLeg', -ul, 0, 0); this.rotC('RightUpLeg', -ur, 0, 0);
      if (B.LeftUpLeg) B.LeftUpLeg.updateMatrixWorld(true); if (B.RightUpLeg) B.RightUpLeg.updateMatrixWorld(true);
      this.rotC('LeftLeg', kl, 0, 0); this.rotC('RightLeg', kr, 0, 0);
    };
    if (this.air > 0.01) {
      const a = this.air;
      legs(0.7 * a, 0.35 * a, 1.0 * a, 0.6 * a);
      this.rot('LeftArm', 0, 0, 0.5 * a); this.rot('RightArm', 0, 0, -0.5 * a);
    }
    if (this.sit > 0.01) {
      const a = this.sit;
      legs(1.45 * a, 1.45 * a, 1.5 * a, 1.5 * a);
      this.rot('Spine', 0.08 * a, 0, 0);
    }
    const needC = this.work > 0.01 || this.carry > 0.01 || this.wave > 0.01 || this.fear > 0.01 || this.hold > 0.01;
    if (needC) { this.object.updateMatrixWorld(true); this.object.getWorldQuaternion(this._H || (this._H = new THREE.Quaternion())); }
    if (this.hold > 0.01) { // 왼손으로 아카이브를 들어 올려 들여다본다
      const a = this.hold;
      this.rotC('LeftArm', -0.3 * a, 0, -0.12 * a); this.rotC('LeftForeArm', -1.3 * a, 0, 0);
      this.rotC('Neck', 0.2 * a, 0, 0); this.rotC('Head', 0.25 * a, 0, 0);
    }
    if (this.work > 0.01) {
      const a = this.work, sw = Math.sin(t * 7);
      this.rotC('Spine1', 0.22 * a, 0, 0);
      this.rotC('RightArm', (-1.1 + sw * 0.55) * a, 0, 0);
      this.rotC('RightForeArm', (-0.5 - Math.max(0, sw) * 0.4) * a, 0, 0);
      this.rotC('LeftArm', -0.7 * a, 0, -0.2 * a);
      this.rotC('LeftForeArm', -0.6 * a, 0, 0);
    }
    if (this.carry > 0.01) {
      const a = this.carry;
      this.rotC('LeftArm', -1.0 * a, 0, -0.15 * a); this.rotC('RightArm', -1.0 * a, 0, 0.15 * a);
      this.rotC('LeftForeArm', -0.6 * a, 0, 0); this.rotC('RightForeArm', -0.6 * a, 0, 0);
    }
    if (this.wave > 0.01) {
      const a = this.wave;
      this.rotC('RightArm', 0, 0, -2.5 * a);
      this.rotC('RightForeArm', 0, 0, (Math.sin(t * 9) * 0.4) * a);
    }
    if (this.fear > 0.01) {
      const a = this.fear;
      this.rotC('Spine', 0.2 * a, 0, 0); this.rotC('Head', 0, Math.sin(t * 1.3) * 0.5 * a, 0);
      this.rotC('LeftArm', -0.9 * a, 0, -0.3 * a); this.rotC('RightArm', -0.9 * a, 0, 0.3 * a);
      this.rotC('LeftForeArm', -0.9 * a, 0, 0); this.rotC('RightForeArm', -0.9 * a, 0, 0);
    }
    // breathing
    this.rot('Spine2', Math.sin(t * 1.7) * 0.015, 0, 0);
  }
  // rotate a bone about character-space axes (rig independent)
  rotC(name, x, y, z) {
    const b = this.bones[name]; if (!b || !b.parent) return;
    const H = this._H;
    _e.set(x, y, z); _q.setFromEuler(_e);
    const Qw = H.clone().multiply(_q).multiply(H.clone().invert());
    const bw = new THREE.Quaternion(); b.getWorldQuaternion(bw);
    const pw = new THREE.Quaternion(); b.parent.getWorldQuaternion(pw);
    b.quaternion.copy(pw.invert().multiply(Qw.multiply(bw)));
  }
  // 장신구를 뼈 위치에 맞춘다 (몸통 방향을 따라 똑바로 선다)
  syncAcc() {
    const par = this.object.parent; if (!this.acc || !par) return;
    this.object.updateMatrixWorld(true);
    for (const a of this.acc) {
      if (a.obj.parent !== par) par.add(a.obj);
      const b = this.bones[a.bone]; if (!b) continue;
      b.getWorldPosition(a.obj.position); a.obj.quaternion.copy(this.object.quaternion); a.obj.position.y += a.up;
      if (a.back) a.obj.position.addScaledVector(_v3.set(0, 0, 1).applyQuaternion(this.object.quaternion), -a.back);
      a.obj.visible = this.object.visible;
    }
  }
  lookYaw(yaw) { this.rot('Neck', 0, yaw * 0.5, 0); this.rot('Head', 0, yaw * 0.5, 0); }
}
