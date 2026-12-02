// VOIDBOUND — 플레이어: 3인칭 조작, 카메라, 생존 수치, 세계와의 상호작용
import * as THREE from 'three';
import { itemModel as itemModelFn } from './archive3d.js';
import { Characters } from './characters.js';
import { PIECES, angDiff } from './building.js';

const UP = new THREE.Vector3(0, 1, 0);
export class Player {
  constructor(G) {
    this.G = G;
    this.anim = Characters.create('male', { tint: { top: 0xd8ccb4, bottom: 0x9a9080, hair: 0x6a5040 } });
    this.model = this.anim.object; G.scene.add(this.model);
    this.pos = new THREE.Vector3(0.4, 0.2, -0.3); this.vel = new THREE.Vector3();
    this.yaw = Math.PI; this.camYaw = Math.PI * 0.85; this.camPitch = 0.3; this.camDist = 4.6;
    this.grounded = false; this.facing = Math.PI;
    this.health = 100; this.thirst = 75; this.hunger = 85; this.energy = 90;
    this.slot = 0; this.target = null; this.hold = 0; this.catching = false;
    this.camTarget = new THREE.Vector3(); this.camPos = new THREE.Vector3(3, 3, 3); this.viewK = 0;
    this.inspYaw = -0.55; this.inspPitch = 0.14; this.inspDist = 2.1;
    this.sleeping = false; this.workPose = 0;
    this.ray = new THREE.Raycaster();
    // 씨앗을 심을 자리를 보여 주는 고리
    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.17, 28), new THREE.MeshBasicMaterial({ color: 0x4be39a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    this.aimRing.rotation.x = -Math.PI / 2; this.aimRing.visible = false; G.scene.add(this.aimRing);
  }
  get hotbar() {
    const G = this.G, s = [{ id: 'hands', label: 'Bare hands' }];
    if (!G.water.stonePlaced) s.push({ id: 'stone', label: 'Weeping Stone' });
    s.push({ id: 'seed', label: 'Pear Seed', n: G.inv.get('seed') });
    if (G.flags.seen.rootseed) s.push({ id: 'rootseed', label: 'Glowroot Seed', n: G.inv.get('rootseed') });
    s.push({ id: 'food', label: 'Eat', n: G.inv.food() });
    return s;
  }
  get selected() { const h = this.hotbar; return h[Math.min(this.slot, h.length - 1)].id; }
  handPos() { const b = this.anim.bones.RightHand; const v = new THREE.Vector3(); if (b) b.getWorldPosition(v); else v.copy(this.pos).add(new THREE.Vector3(0, 1.1, 0)); return v; }
  forward() { return new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)).negate(); }

  update(dt, sdt) {
    const G = this.G, I = G.input, W = G.world;
    const archive = G.ui.modal === 'archive';
    const locked = G.ui.modal || this.sleeping || G.meeting.active || G.cinematic;
    this.aimRing.visible = false; G.water.ghost.visible = false;
    if (G.flight && G.flight.ship) { // 비행선 조종 중: 키 잡고 서 있다
      this.vel.set(0, 0, 0); this.grounded = true;
      this.anim.update(dt, 0, { work: Math.abs(G.flight.turn) > 0.2 });
      const day = sdt / 180; this.thirst = Math.max(0, this.thirst - day * 30); this.hunger = Math.max(0, this.hunger - day * 22); this.energy = Math.max(0, this.energy - day * 20);
      return;
    }
    if (G.meeting.active || this.sleeping) { // 회의 자리에 앉아 있거나 자는 중
      this.vel.set(0, 0, 0); this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
      this.anim.update(dt, 0, { sit: this.sitting && !this.sleeping, lie: this.sleeping });
      const day = sdt / 180; if (this.sleeping) this.energy = Math.min(100, this.energy + day * 260);
      this.thirst = Math.max(0, this.thirst - day * 15); this.hunger = Math.max(0, this.hunger - day * 10);
      G.ui.prompt(null); return;
    }
    // --- 이동 ------------------------------------------------------------
    let wx = 0, wz = 0;
    if (!locked) { if (I.key('KeyW')) wz -= 1; if (I.key('KeyS')) wz += 1; if (I.key('KeyA')) wx -= 1; if (I.key('KeyD')) wx += 1; }
    const run = I.key('ShiftLeft') || I.key('ShiftRight');
    let speed = run ? 4.8 : 2.5;
    if (this.energy < 12) speed *= 0.7; if (this.health < 25) speed *= 0.85;
    const cy = Math.cos(this.camYaw), sy = Math.sin(this.camYaw);
    const wish = new THREE.Vector3(wx * cy + wz * sy, 0, -wx * sy + wz * cy);
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(speed);
    const acc = this.grounded ? (wish.lengthSq() > 0 ? 18 : 24) : 3;
    this.vel.x += (wish.x - this.vel.x) * Math.min(1, acc * dt);
    this.vel.z += (wish.z - this.vel.z) * Math.min(1, acc * dt);
    this.vel.y -= 20 * dt;
    if (!locked && I.pressed('Space') && this.grounded) { this.vel.y = 6.4; this.grounded = false; G.audio.step(this.pos, 1.4); }
    // 활강 날개: 공중에서 Space를 누르고 있으면 천천히 미끄러져 내려간다
    this.gliding = !locked && !this.grounded && this.vel.y < 0 && I.key('Space') && G.inv.get('glider') > 0;
    if (this.gliding) {
      this.vel.y = Math.max(this.vel.y, -1.7);
      const f = wish.lengthSq() > 0 ? wish.clone().normalize() : new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      this.vel.x += (f.x * 7 - this.vel.x) * Math.min(1, dt * 1.5); this.vel.z += (f.z * 7 - this.vel.z) * Math.min(1, dt * 1.5);
      if (!this.wing) { this.wing = itemModelFn('glider'); this.wing.children[0].scale.set(1, 2.4, 1); this.wing.scale.setScalar(1.6); this.G.scene.add(this.wing); }
      if (!G.flags.glided) { G.flags.glided = true; G.ui.toast('Gliding! Steer with W/A/S/D; let go of Space to fall again.', 'Glider', 'gold'); }
    }
    if (this.wing) { this.wing.visible = this.gliding; if (this.gliding) { this.wing.position.copy(this.pos).add(new THREE.Vector3(0, 1.05, 0)); this.wing.rotation.set(0, this.yaw, 0, 'YXZ'); this.wing.rotateX(-0.25); } }
    const next = this.pos.clone().addScaledVector(this.vel, dt);
    W.resolve(next, 0.28, 1.7);
    // 걸어서는 가장자리 밖으로 떨어지지 않는다 (뛰어내리려면 점프)
    if (this.grounded && this.vel.y <= 0) {
      const hs0 = Math.hypot(this.vel.x, this.vel.z) || 1, px = this.vel.x / hs0 * 0.2, pz = this.vel.z / hs0 * 0.2;
      const ok = (x, z) => !!W.ground(x, this.pos.y + 1.3, z, 2.7);
      if (!ok(next.x + px, next.z + pz)) {
        if (ok(next.x + px, this.pos.z)) { next.z = this.pos.z; this.vel.z = 0; }
        else if (ok(this.pos.x, next.z + pz)) { next.x = this.pos.x; this.vel.x = 0; }
        else { next.x = this.pos.x; next.z = this.pos.z; this.vel.x = this.vel.z = 0; }
      }
    }
    const drop = Math.max(0, -this.vel.y * dt) + (this.grounded ? 0.4 : 0.12); // 계단·사다리를 내려갈 때 발이 뜨지 않게
    const h = W.ground(next.x, next.y + 0.55, next.z, 0.55 + drop);
    if (h && this.vel.y <= 0 && next.y <= h.point.y + 0.06) { next.y = h.point.y; if (!this.grounded && this.vel.y < -6) G.audio.step(next, 1.6); this.vel.y = 0; this.grounded = true; }
    else this.grounded = false;
    this.pos.copy(next);
    if (this.pos.y < -28 && (this.pos.y < -260 || !W.ground(this.pos.x, this.pos.y + 1, this.pos.z, 260))) this.fellIntoVoid();
    // 바라보는 방향
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (hs > 0.3) this.facing = Math.atan2(this.vel.x, this.vel.z);
    else if (this.target && (this.hold > 0 || this.catching || this.workPose > 0.5)) { const t = this.target.pos; this.facing = Math.atan2(t.x - this.pos.x, t.z - this.pos.z); }
    this.yaw += angDiff(this.facing, this.yaw) * Math.min(1, dt * 14);
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
    if (this.grounded && hs > 0.5) { this.stepT = (this.stepT || 0) - dt * hs * 0.9; if (this.stepT < 0) { this.stepT = 0.62; G.audio.step(this.pos, 1); } }
    this.anim.update(dt, this.grounded ? hs : 0, { air: !this.grounded && this.vel.y > -12 && !this.gliding, work: this.workPose > 0.5, carry: this.catching || this.gliding, sit: this.sitting, hold: archive });
    this.workPose = Math.max(0, this.workPose - dt * 2);
    // --- 생존 ------------------------------------------------------------
    const day = sdt / 180;
    this.thirst = Math.max(0, this.thirst - day * 30 * (run && hs > 3 ? 1.3 : 1));
    this.hunger = Math.max(0, this.hunger - day * 22);
    this.energy = Math.max(0, this.energy - day * 30 * (run && hs > 3 ? 1.4 : 1));
    if (this.thirst <= 0 || this.hunger <= 0) this.health = Math.max(0, this.health - day * (this.thirst <= 0 ? 40 : 25));
    else if (this.thirst > 30 && this.hunger > 30) this.health = Math.min(100, this.health + day * 40);
    if (this.thirst < 22 && !this._warnT) { this._warnT = true; G.ui.toast('You are thirsty. Hold E beside the Weeping Stone to catch drops and drink.', 'Dehydrated', 'red'); } else if (this.thirst > 40) this._warnT = false;
    if (this.hunger < 22 && !this._warnF) { this._warnF = true; G.ui.toast('You are hungry. Find a glowpear or glowroot, select \'Eat\' and click.', 'Hungry', 'red'); } else if (this.hunger > 40) this._warnF = false;
    if (this.health <= 0 && !this.collapsed) this.collapse();
    // --- 상호작용 ----------------------------------------------------------
    if (!locked) this.interact(dt, sdt); else { this.target = null; this.catching = false; G.ui.prompt(null); }
    if (!locked && !G.build.active) {
      if (this.selected === 'stone' && !G.water.stonePlaced) { const a = this.aimSurface(4.5); if (a) { G.water.ghost.position.copy(a.p); G.water.ghost.visible = true; } }
      else if (this.selected === 'seed' && G.inv.get('seed') > 0) { const a = this.aimGround(3); if (a) { this.aimRing.position.copy(a).y += 0.03; this.aimRing.visible = true; this.aimRing.material.color.set(G.farm.canPlantTree(a) ? 0xff6b5b : 0x4be39a); } }
    }
  }
  aimGround(maxD) {
    const G = this.G; this.ray.setFromCamera(new THREE.Vector2(0, 0), G.camera); this.ray.far = 14;
    const h = this.ray.intersectObjects(G.world.walkables, false)[0];
    if (h && h.point.distanceTo(this.pos) < maxD) return h.point.clone();
    const f = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(0.9).add(this.pos);
    const y = G.world.groundY(f.x, f.z, this.pos.y + 1); if (y === null) return null; f.y = y; return f;
  }
  // 돌을 놓을 자리: 땅뿐 아니라 기둥·벽·상자 같은 구조물 위도 된다
  aimSurface(maxD) {
    const G = this.G; this.ray.setFromCamera(new THREE.Vector2(0, 0), G.camera); this.ray.far = 14;
    const h = this.ray.intersectObjects(G.world.walkables.concat(G.build.solidMeshes()), false)[0];
    if (!h || h.point.distanceTo(this.pos) > maxD) { const a = this.aimGround(maxD); return a ? { p: a, piece: null } : null; }
    const piece = h.object.userData.piece || null, p = h.point.clone();
    const ny = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld).y : 1;
    if (piece && ny < 0.4) { // 옆면을 봤다면 그 구조물의 꼭대기에 올린다
      const c = piece.box.getCenter(new THREE.Vector3());
      p.x += (c.x - p.x) * 0.5; p.z += (c.z - p.z) * 0.5; p.y = piece.box.max.y + 2;
      const top = this.ray.constructor && new THREE.Raycaster(p, new THREE.Vector3(0, -1, 0), 0, 6).intersectObjects(G.build.solidMeshes(), false)[0];
      p.y = top ? top.point.y : piece.box.max.y;
    }
    return { p, piece };
  }
  candidates() {
    const G = this.G, P = this.pos, out = [];
    const add = (kind, ref, pos, r, label, alt) => { const d = pos.distanceTo(P); if (d < r) out.push({ kind, ref, pos, d, label, alt }); };
    for (const d of G.debris.list) if (d.phase !== 'approach' || d.obj.position.length() < 10) add('debris', d, d.obj.position, 3.6, `Pick up: ${G.debris.label(d)}`);
    if (G.flight) for (const v of G.flight.islanders()) add('islander', v, v.pos.clone().setY(v.pos.y + 1), 2.6, v.leader ? `Chief ${v.name} — trade` : `${v.name} — talk`);
    for (const n of G.pop.list) if (n.state !== 'falling') add('npc', n, n.pos.clone().setY(n.pos.y + 1), 2.6, n.state === 'dazed' ? `Help ${n.name} up` : `${n.name} — talk`);
    if (G.water.stonePlaced) add('stone', null, G.water.stone.position.clone().setY(Math.min(Math.max(G.water.stone.position.y, P.y), P.y + 1)), G.water.stone.position.y - P.y > 3.6 ? 0 : 1.9, 'Hold: catch drops and drink', 'Hold: pick up and move the stone');
    for (const t of G.farm.trees) {
      const lbl = t.mature && t.fruit ? `Pick glowpears (${t.fruit})` : t.stage >= 3 && !t.chopped ? 'Strip twigs and fiber' : `${t.name} ${t.chopped ? '' : t.pct + '%'}${t.thirst > 0.3 ? ' · Thirsty! Let drops reach it' : t.moisture > 0 ? ' · growing on water' : ' · needs water'}`;
      add('tree', t, t.pos.clone().setY(t.pos.y + 0.5), 1.9, lbl, t.stage >= 2 && !t.chopped ? (G.inv.get('shaper') ? 'Hold: cut with the shaper' : 'Hold: break by hand (slow)') : null);
    }
    for (const p of G.build.pieces) {
      const c = p.pos.clone(); c.y += 0.5;
      if (!p.complete) { add('site', p, c, 2.8, `Hold: build ${PIECES[p.type].name} · ${Math.round(p.built * 100)}%`, 'Hold: cancel construction'); continue; }
      switch (p.type) {
        case 'basin': case 'cistern': case 'tank': add('basin', p, c, 1.7, p.data.water >= 3 ? `Drink stored water (${Math.floor(p.data.water)}/${p.def.cap})` : `${p.def.name} · water ${Math.floor(p.data.water)}/${p.def.cap} (drinkable at 3 or more)`); break;
        case 'planter': {
          const ripe = G.farm.ripeIn(p), s = G.farm.slots(p), free = s.some(x => !x);
          add('planter', p, c, 1.8, ripe ? 'Harvest glowroot' : free && G.inv.get('rootseed') ? 'Plant glowroot seed' : (p.data.moisture || 0) < 8 && G.water.total() >= 2 ? 'Water with stored water' : `Planter · ${s.filter(Boolean).length}/2 growing · moisture ${Math.round(p.data.moisture || 0)}`); break;
        }
        case 'ladder': add('ladder', p, c, 2.3, 'Ladder — just walk into it to climb', 'Hold: pick up and move the ladder'); break;
        case 'workbench': add('bench', p, c, 1.9, 'Craft at the workbench'); break;
        case 'desk': add('desk', p, c, 1.9, G.research.current ? `Hold: research ${G.research.current.name}` : 'Choose research'); break;
        case 'bedroll': case 'bed': add('bed', p, c, 1.8, 'Sleep until morning'); break;
        case 'table': add('table', p, c, 2.2, 'Meeting Table'); break;
        case 'crate': add('crate', p, c, 1.6, 'Open storage crate'); break;
        case 'field': add('field', p, c, 2.2, (p.data.charge >= 100 ? `Field generator · radius ${p.range}m · charge 100%` : `Charge with 1 crystal shard · now ${Math.round(p.data.charge)}% · radius ${p.range}m`) + ((p.data.lvl || 1) < 4 ? ' · widen the range in Tab → Crystal Research' : ''), `Hold: attune crystal · island stability ${Math.round(G.island.stability)}%`); break;
        case 'mushbox': case 'algae': case 'greenhouse': add('grower', p, c, 2, `${p.def.name} · next harvest ${Math.round((p.data.p || 0) * 100)}%${p.type === 'greenhouse' ? '' : p.wet ? ' · growing on water' : p.type === 'algae' ? ' · needs a water bowl within 4m to grow' : ' · a water bowl within 4m doubles the speed'}`); break;
        case 'grower': add('grower', p, c, 2, `Crystal generator · next shard ${Math.round((p.data.p || 0) * 100)}%${p.wet ? ' · drinking water, growing twice as fast' : ' · a water bowl within 4m doubles the speed'}`); break;
        case 'skiff': { const hp = p.worldPoint(p.o.helm); const f = p.data.fuel ?? 100; add('skiff', p, hp.setY(hp.y + 0.6), p.pos.distanceTo(P) < 4 ? 4 : 2.4, f > 0 || G.inv.get('crystal') ? `Board the airship and fly · fuel ${Math.round(f)}%` : 'Airship · no fuel', f < 100 ? `Add a crystal shard (+25%) · you have ${G.inv.get('crystal')}` : null); break; }
        case 'pylon': case 'ward': add('pylon', p, c, 2, `Hold: attune crystal · stability ${Math.round(G.island.stability)}%`); break;
      }
    }
    const f = this.forward();
    for (const c of out) { const to = c.pos.clone().sub(P); to.y = 0; const dot = to.lengthSq() > 0.01 ? to.normalize().dot(f) : 1; c.score = c.d - dot * 1.2 + (c.kind === 'npc' ? -0.3 : 0) + (c.kind === 'site' ? 0.2 : 0) + (c.kind === 'stone' ? -0.6 : 0); }
    out.sort((a, b) => a.score - b.score);
    return out;
  }
  interact(dt, sdt) {
    const G = this.G, I = G.input;
    const cands = G.build.active ? [] : this.candidates();
    const t = cands[0] || null;
    if (!this.target || !t || this.target.ref !== t.ref || this.target.kind !== t.kind) this.hold = 0;
    this.target = t; this.catching = false;
    if (I.clicked(0) && !G.build.active) this.useItem();
    // 바라보는 건축물은 X를 꾹 눌러 부술 수 있다 (재료 절반 회수)
    let aimed = null;
    if (!G.build.active) {
      this.ray.setFromCamera(new THREE.Vector2(0, 0), G.camera); this.ray.far = 10;
      const h = this.ray.intersectObjects(G.build.solidMeshes(), false)[0];
      if (h && h.point.distanceTo(this.pos) < 5) aimed = h.object.userData.piece || null;
    }
    let breakP = null;
    if (aimed && I.key('KeyX')) {
      const blocked = aimed.type === 'soil' && G.build.pieces.some(p => p !== aimed && p.pos.distanceTo(aimed.pos) < aimed.dims.r);
      if (blocked) { if (I.pressed('KeyX')) G.ui.toast('Something else stands on this foundation. Demolish what\'s on top first.', 'Building', 'red'); }
      else {
        this.breakT = (this.breakPiece === aimed ? this.breakT : 0) + dt; this.breakPiece = aimed; this.workPose = 1; breakP = this.breakT / 1.1;
        this.buildSfx = (this.buildSfx || 0) - dt; if (this.buildSfx < 0) { this.buildSfx = 0.3; G.audio.hammer(aimed.pos); }
        if (this.breakT > 1.1) { G.fx.dust(aimed.pos, 18); G.audio.ui('fell'); G.build.remove(aimed, true); this.breakT = 0; aimed = null; breakP = null; }
      }
    } else this.breakT = 0;
    const breakHint = aimed ? `Hold <kbd>X</kbd>: demolish ${aimed.def.name} (half the materials back)` : '';
    if (!t) { G.ui.prompt(breakHint || null, breakP); return; }
    const eHeld = I.key('KeyE'), qHeld = I.key('KeyQ'), ePressed = I.pressed('KeyE');
    let progress = null;
    // 돌 곁이라면 나무가 더 가까워도 E를 꾹 눌러 물방울을 받을 수 있다
    if (eHeld && t.kind === 'tree' && G.water.stonePlaced && Math.hypot(G.water.stone.position.x - this.pos.x, G.water.stone.position.z - this.pos.z) < 1.9) { this.catching = true; progress = 1 - Math.max(0, G.water.timer) / 5; }
    switch (t.kind) {
      case 'debris': if (ePressed) G.debris.collect(t.ref, this.handPos(), 'player'); break;
      case 'npc': if (ePressed) G.pop.interact(t.ref); break;
      case 'islander': if (ePressed) G.flight.talk(t.ref); break;
      case 'stone':
        if (eHeld) { this.catching = true; progress = 1 - Math.max(0, G.water.timer) / G.water.interval; }
        if (qHeld) { this.hold += dt; progress = this.hold / 1.0; if (this.hold > 1.0) { G.water.pickupStone(); this.hold = 0; G.ui.toast('You picked up the Weeping Stone. Select slot 2 and click a new spot.', 'Water'); this.slot = 1; } }
        break;
      case 'tree':
        if (ePressed) { const m = G.farm.interact(t, false); if (m) G.ui.toast(m, 'Harvest'); }
        if (qHeld && t.alt) {
          this.workPose = 1; this.hold += dt; progress = 1 - t.ref.hp;
          if (this.hold > 0.45) { this.hold = 0; G.audio.chop(t.pos); G.farm.chop(t.ref, G.inv.get('shaper') ? 0.5 : 0.22); }
        }
        break;
      case 'site':
        if (eHeld) { this.workPose = 1; t.ref.work(dt * (G.inv.get('shaper') ? 1.6 : 1)); progress = t.ref.built; this.buildSfx = (this.buildSfx || 0) - dt; if (this.buildSfx < 0) { this.buildSfx = 0.4; G.audio.hammer(t.pos); } }
        if (qHeld) { this.hold += dt; progress = this.hold / 1; if (this.hold > 1) { G.build.remove(t.ref, true); this.hold = 0; } }
        break;
      case 'basin':
        if (ePressed) {
          if (t.ref.data.water >= 3 && this.thirst < 98) { t.ref.data.water -= 3; this.thirst = Math.min(100, this.thirst + 32); G.audio.drink(); G.ui.toast('Cold water. A faint taste of iron and lightning.', 'Drank water'); G.emit('drank'); }
          else if (this.thirst >= 98) G.ui.toast('You aren\'t thirsty right now.', 'Water');
          else G.ui.toast('Not enough water yet. You can drink once 3 or more drops have collected.', 'Water', 'red');
        }
        break;
      case 'planter': if (ePressed) { const m = G.farm.interact(t, false); if (m) G.ui.toast(m, 'Farming'); } break;
      case 'bench': case 'crate': if (ePressed) G.ui.openArchive('recipes'); break;
      case 'desk':
        if (!G.research.current) { if (ePressed) G.ui.openArchive('research'); }
        else if (eHeld) { this.workPose = 1; G.research.work(dt * 1.0); progress = G.research.progress(); }
        break;
      case 'ladder': if (qHeld) { this.hold += dt; progress = this.hold / 0.8; if (this.hold > 0.8) { this.hold = 0; G.build.carry(t.ref); } } break;
      case 'bed': if (ePressed) G.time.trySleep(t.ref); break;
      case 'table': if (ePressed) G.ui.toast(G.meeting.nextText(), 'Meeting'); break;
      case 'field': if (qHeld) { this.workPose = 1; G.island.stability = Math.min(100, G.island.stability + dt * 2.5); progress = G.island.stability / 100; }
        if (ePressed) { if (t.ref.data.charge >= 100) G.ui.toast('Already fully charged.', 'Field'); else if (G.inv.take({ crystal: 1 })) { t.ref.data.charge = Math.min(100, t.ref.data.charge + 50); G.fx.sparks(t.pos, 30); G.audio.ui('scan'); G.ui.toast(`Charge ${Math.round(t.ref.data.charge)}%`, 'Field'); } else G.ui.toast('No crystal shards. If you wait, it recharges by itself at 60% a day.', 'Field', 'red'); } break;
      case 'skiff': if (ePressed) G.flight.board(t.ref); if (I.pressed('KeyQ')) G.flight.refuel(t.ref); break;
      case 'pylon': if (eHeld) { this.workPose = 1; G.island.stability = Math.min(100, G.island.stability + dt * 1.2); progress = G.island.stability / 100; } break;
    }
    G.ui.prompt((t.alt ? `<kbd>E</kbd> ${t.label} &nbsp;·&nbsp; <kbd>Q</kbd> ${t.alt}` : `<kbd>E</kbd> ${t.label}`) + (breakHint ? `<br>${breakHint}` : ''), breakP != null ? breakP : progress);
  }
  useItem() {
    const G = this.G, s = this.selected;
    if (s === 'stone') {
      const a = this.aimSurface(4.5);
      if (!a) return G.ui.toast('Look at nearby ground or a structure and click.', 'Water', 'red');
      G.water.placeStone(a.p, a.piece); this.slot = 0; G.audio.ui('place', a.p);
      if (a.piece) G.ui.toast(`Placed the Weeping Stone on the ${a.piece.def.name}. Drops fall on the blue ring below it.`, 'Water', 'gold');
    } else if (s === 'seed') {
      if (G.inv.get('seed') < 1) return G.ui.toast('No pear seeds.', 'Farming', 'red');
      const a = this.aimGround(3); if (!a) return;
      const why = G.farm.canPlantTree(a); if (why) return G.ui.toast(why, 'Farming', 'red');
      G.inv.take({ seed: 1 }); const tr = G.farm.plantTree(a); G.audio.ui('plant', a); this.workPose = 1;
      const near = G.water.stonePlaced && G.water.dripPoint && G.water.dripPoint.distanceTo(tr.pos) < 0.55;
      G.ui.toast(near ? 'Planted. The drops fall right on it, so it will grow by itself.' : 'Planted. But the drops don\'t reach this spot — pick up the stone (hold Q) and move it right next to the seed.', 'Farming', near ? 'gold' : 'red'); G.emit('planted');
    } else if (s === 'rootseed') {
      const b = this.target && this.target.kind === 'planter' ? this.target.ref : null;
      if (!b) return G.ui.toast('Glowroot grows in planters. Stand at a planter.', 'Farming', 'red');
      if (G.inv.get('rootseed') < 1) return;
      if (G.farm.plantCrop(b)) { G.inv.take({ rootseed: 1 }); G.ui.toast('Planted a glowroot.', 'Farming'); }
    } else if (s === 'food') this.eat();
  }
  eat() {
    const G = this.G;
    if (this.hunger > 95) return G.ui.toast('You are full.', 'Meal');
    const f = G.inv.eat(); if (!f) return G.ui.toast('Nothing to eat. Grow a glowpear tree or pick up drifting fruit.', 'Meal', 'red');
    this.hunger = Math.min(100, this.hunger + f.food); if (f.water) this.thirst = Math.min(100, this.thirst + f.water);
    G.audio.ui('eat'); G.ui.toast(`Ate: ${f.name}.`, 'Meal');
    if (f.id === 'fruit' && Math.random() < 0.35) { G.inv.add('seed', 1); G.ui.toast('A seed came out of it.', 'Meal'); }
    G.emit('ate');
  }
  drinkDrop() { this.thirst = Math.min(100, this.thirst + 9); this.G.audio.drink(0.4); this.G.emit('drankDrop'); }
  fellIntoVoid() {
    const G = this.G; if (this.respawning) return; this.respawning = true;
    G.ui.fade(1);
    setTimeout(() => {
      this.pos.copy(G.island.arrival).add(new THREE.Vector3(0, 0.2, 0)); this.vel.set(0, 0, 0);
      this.health = Math.max(5, this.health - 10); G.ui.fade(0); this.respawning = false;
      G.ui.toast('The crystal\'s power caught you and pulled you back up.', 'The Void', 'red');
      // 비행선이 먼 곳에 남아 있으면 함께 끌려 돌아온다
      const sk = G.build.ofType('skiff').find(p => p.complete && Math.hypot(p.pos.x - G.island.arrival.x, p.pos.z - G.island.arrival.z) > 40);
      if (sk) { sk.moveTo(G.island.arrival.clone().add(new THREE.Vector3(7, 4, 7)), sk.yaw); setTimeout(() => G.ui.toast('The airship was also drawn back beside the island by its power.', 'Airship'), 1500); }
    }, 900);
  }
  collapse() {
    const G = this.G; this.collapsed = true; G.ui.fade(1);
    setTimeout(() => { this.health = 40; this.thirst = Math.max(this.thirst, 40); this.hunger = Math.max(this.hunger, 40); this.collapsed = false; G.ui.fade(0); G.ui.toast('You collapsed… and woke again on the sigil. See to water and food first.', 'Survival', 'red'); this.pos.copy(G.island.arrival); }, 1400);
  }
  // --- 카메라 -------------------------------------------------------------------
  updateCamera(dt) {
    const G = this.G, I = G.input, cam = G.camera;
    const archive = G.ui.modal === 'archive';
    this.viewK += ((archive ? 1 : 0) - this.viewK) * Math.min(1, dt * 5);
    if (this.viewK > 0.004) cam.setViewOffset(innerWidth, innerHeight, innerWidth * 0.3 * this.viewK, 0, innerWidth, innerHeight);
    else if (cam.view && cam.view.enabled) cam.clearViewOffset();
    if (archive) { // 장치를 든 모습을 가까이서 본다
      const a = this.yaw + this.inspYaw, p = this.inspPitch;
      const dir = new THREE.Vector3(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p));
      const look = G.device.group.position.clone().lerp(this.pos.clone().add(new THREE.Vector3(0, 1.45, 0)), 0.45);
      this.camPos.lerp(look.clone().addScaledVector(dir, this.inspDist), 1 - Math.exp(-dt * 6));
      this.camTarget.lerp(look, 1 - Math.exp(-dt * 8));
      cam.position.copy(this.camPos); cam.lookAt(this.camTarget); return;
    }
    if (!G.ui.modal && !G.cinematic) {
      this.camYaw -= I.mdx * 0.0026; this.camPitch = THREE.MathUtils.clamp(this.camPitch + I.mdy * 0.0022, -0.5, 1.25);
      if (I.key('ArrowLeft')) this.camYaw += dt * 2.2; if (I.key('ArrowRight')) this.camYaw -= dt * 2.2;
      if (I.key('ArrowUp')) this.camPitch = Math.max(-0.5, this.camPitch - dt * 1.2); if (I.key('ArrowDown')) this.camPitch = Math.min(1.25, this.camPitch + dt * 1.2);
      if (!G.build.active && I.wheel) this.camDist = THREE.MathUtils.clamp(this.camDist + Math.sign(I.wheel) * 0.4, 2, 9);
    }
    const tgt = G.flight && G.flight.ship ? G.flight.ship.pos.clone().add(new THREE.Vector3(0, 2.4, 0)) : this.pos.clone().add(new THREE.Vector3(0, 1.55 - (this.sitting ? 0.45 : 0), 0));
    this.camTarget.lerp(tgt, 1 - Math.exp(-dt * 16));
    const dir = new THREE.Vector3(Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch));
    const right = new THREE.Vector3().crossVectors(UP, dir).normalize().multiplyScalar(-0.3);
    const origin = this.camTarget.clone().add(right);
    let dist = this.camDist;
    const ship = G.flight && G.flight.ship;
    if (ship) dist = Math.max(dist, 9);
    const hit = G.world.castFirst(origin, dir, dist + 0.3, G.world.walkables.concat(G.build.solidMeshes()).filter(m => !ship || (m.userData.piece !== ship && m.userData.owner !== ship)));
    if (hit) dist = Math.max(0.5, hit.distance - 0.3);
    this.camPos.lerp(origin.clone().addScaledVector(dir, dist), 1 - Math.exp(-dt * (hit ? 30 : 22)));
    cam.position.copy(this.camPos); cam.lookAt(origin);
  }
  toJSON() { return { pos: this.pos.toArray(), yaw: this.yaw, h: this.health, t: this.thirst, f: this.hunger, e: this.energy, camYaw: this.camYaw }; }
  load(o) { this.pos.fromArray(o.pos); this.yaw = this.facing = o.yaw; this.health = o.h; this.thirst = o.t; this.hunger = o.f; this.energy = o.e; this.camYaw = o.camYaw ?? this.camYaw; }
}
