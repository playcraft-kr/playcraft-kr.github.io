// VOIDBOUND — 휴대폰·태블릿 조작: 왼쪽 조이스틱으로 걷고, 화면을 끌어 둘러보고, 톡 누르면 클릭.
// 버튼은 키보드의 같은 키를 대신 눌러 준다 (게임의 나머지 부분은 키보드와 똑같이 움직인다).
export const IS_TOUCH = (() => {
  try { return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches); } catch (e) { return false; }
})();

export function setupTouch(G, canvas) {
  if (!IS_TOUCH) return;
  document.body.classList.add('touch');
  const I = G.input; I.dragLook = true; I.touch = true;
  const $ = id => document.getElementById(id);
  const root = document.createElement('div'); root.id = 'touchui';
  root.innerHTML = `
    <div id="tjoy"><div id="tknob"></div></div>
    <div id="tbtns">
      <button data-k="Space" class="big">Jump</button>
      <button data-k="KeyE" class="big"><b>E</b>Pick up · Use</button>
      <button data-k="KeyQ"><b>Q</b>Other action</button>
      <button data-k="KeyX"><b>X</b>Demolish</button>
      <button data-k="KeyF"><b>F</b>Attack</button>
      <button data-tap="arch"><b>▣</b>Archive</button>
      <button data-tap="pause"><b>Ⅱ</b>Pause</button>
    </div>
    <div id="tbuild" class="hide">
      <button data-tap="place" class="big">Place here</button>
      <button data-tap="rotL">↺ Rotate</button><button data-tap="rotR">↻ Rotate</button>
      <button data-tap="cancel">Cancel</button>
    </div>`;
  $('hud').appendChild(root);

  // ---- 버튼: 누르는 동안 그 키를 누르고 있는 것과 같다 ----
  const keyDown = code => { if (!I.keys.has(code)) I.down.add(code); I.keys.add(code); };
  const keyUp = code => I.keys.delete(code);
  const fakeKey = code => G.onKey && G.onKey({ code, shiftKey: false, preventDefault() {} });
  root.querySelectorAll('[data-k]').forEach(b => {
    const code = b.dataset.k;
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (_) {} b.classList.add('on'); keyDown(code); if (code === 'KeyX' && G.build.active) G.build.input({ type: 'key', code: 'Delete' }); });
    const up = e => { b.classList.remove('on'); keyUp(code); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  });
  root.querySelectorAll('[data-tap]').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    const a = b.dataset.tap;
    if (a === 'arch') fakeKey('Tab');
    else if (a === 'pause') G.pause(!G.paused);
    else if (a === 'place') I.clicks.add(0);
    else if (a === 'cancel') G.build.cancel();
    else if (a === 'rotL' || a === 'rotR') G.build.input({ type: 'wheel', delta: a === 'rotL' ? -1 : 1, shift: false });
  }));

  // ---- 조이스틱 ----
  const joy = $('tjoy'), knob = $('tknob'); let jid = null, jc = null;
  const setMove = (x, y) => { // x, y: -1..1 (y 아래가 +)
    const m = Math.hypot(x, y);
    for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) keyUp(c);
    if (m < 0.25) return;
    const a = Math.atan2(y, x), s = 0.38; // 8방향
    if (Math.sin(a) < -s) keyDown('KeyW'); if (Math.sin(a) > s) keyDown('KeyS');
    if (Math.cos(a) < -s) keyDown('KeyA'); if (Math.cos(a) > s) keyDown('KeyD');
    if (m > 0.92) keyDown('ShiftLeft');
  };
  joy.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); jid = e.pointerId; try { joy.setPointerCapture(jid); } catch (_) {} const r = joy.getBoundingClientRect(); jc = [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; move(e); });
  const move = e => {
    if (e.pointerId !== jid) return;
    let x = (e.clientX - jc[0]) / jc[2], y = (e.clientY - jc[1]) / jc[2]; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    knob.style.transform = `translate(${x * 42}px,${y * 42}px)`; setMove(x, y);
  };
  joy.addEventListener('pointermove', move);
  const jend = e => { if (e.pointerId !== jid) return; jid = null; knob.style.transform = ''; setMove(0, 0); };
  joy.addEventListener('pointerup', jend); joy.addEventListener('pointercancel', jend);

  // ---- 화면 끌기 = 둘러보기, 톡 = 클릭 ----
  const looks = new Map();
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault(); looks.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
  });
  canvas.addEventListener('pointermove', e => {
    const L = looks.get(e.pointerId); if (!L || !G.started || G.ui.modal || G.paused) return;
    I.mdx += (e.clientX - L.x) * 2.2; I.mdy += (e.clientY - L.y) * 2.2; L.x = e.clientX; L.y = e.clientY;
  });
  const lend = e => {
    const L = looks.get(e.pointerId); if (!L) return; looks.delete(e.pointerId);
    if (e.type === 'pointerup' && Math.hypot(e.clientX - L.sx, e.clientY - L.sy) < 12 && performance.now() - L.t < 350 && G.started && !G.ui.modal && !G.paused) I.clicks.add(0);
  };
  canvas.addEventListener('pointerup', lend); canvas.addEventListener('pointercancel', lend);

  // ---- 아래 칸: 손가락으로 골라 들기 ----
  $('hotbar').addEventListener('pointerdown', e => {
    const s = e.target.closest('.slot'); if (!s) return; e.preventDefault();
    G.player.slot = [...s.parentNode.children].indexOf(s); G.audio.ui('tick'); G.ui.drawHotbar();
  });
  $('abtn').addEventListener('pointerdown', e => { e.preventDefault(); fakeKey('Tab'); });

  // 건축 중에는 건축 버튼으로 바꾼다
  let wasBuild = null;
  setInterval(() => {
    const b = !!(G.build && G.build.active);
    if (b !== wasBuild) { wasBuild = b; $('tbuild').classList.toggle('hide', !b); }
  }, 200);
  // 화면이 가려지거나 손가락이 떨어지면 모든 키를 뗀다
  addEventListener('blur', () => { setMove(0, 0); ['Space', 'KeyE', 'KeyQ', 'KeyX'].forEach(keyUp); });
}

// 키보드 안내 글을 터치 안내로 바꾼다 (키 이름이 들어간 안내문은 버튼 글자와 같다)
export const TOUCH_KEYS_HTML = `<b>Left circle</b> walk (push to the end to run) · <b>drag the screen</b> look around · <b>tap the screen</b> use/place<br>
  <b>E</b> pick up/use (also hold) · <b>Q</b> other action · <b>X</b> demolish · <b>bottom slots</b> hold an item · <b>Archive</b> craft`;
