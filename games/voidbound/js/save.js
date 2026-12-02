// VOIDBOUND — save / load (browser storage on this device)
const KEY = 'voidbound_save_v1';
export class Save {
  constructor(G) { this.G = G; this.t = 0; }
  exists() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } }
  save() {
    const G = this.G; if (!G.started) return;
    const data = {
      v: 1, time: G.time.toJSON(), flags: G.flags, inv: G.inv.toJSON(), player: G.player.toJSON(), water: G.water.toJSON(),
      build: G.build.toJSON(), farm: G.farm.toJSON(), pop: G.pop.toJSON(), story: G.story.toJSON(), research: G.research.toJSON(),
      storm: G.storm.toJSON(), meeting: G.meeting.toJSON(), prio: G.prio, ration: G.ration, stability: G.island.stability, flight: G.flight.toJSON(),
    };
    try { localStorage.setItem(KEY, JSON.stringify(data)); this.t = 0; return true; } catch (e) { return false; }
  }
  read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  // 한국어판에서 만든 저장: 이름·직업·섬 이름 등을 영어로 바꾼다 (한 번만)
  async migrateLang() {
    let raw; try { raw = localStorage.getItem(KEY); } catch (e) { return; }
    if (!raw || !/[가-힣]/.test(raw)) return;
    try {
      const { KO2EN } = await import('./ko2en.js'), KO = /[가-힣]/;
      const tr = s => {
        if (!KO.test(s)) return s; if (KO2EN[s] !== undefined) return KO2EN[s];
        let m = s.match(/^(.+) 출신 (.+)$/); if (m) return `${tr(m[1])}-born ${tr(m[2])}`;
        m = s.match(/^(.+) (\d+)$/); if (m && KO2EN[m[1]]) return `${KO2EN[m[1]]} ${m[2]}`;
        const w = s.split(' '); if (w.length > 1 && w.every(x => KO2EN[x] !== undefined)) return w.map(x => KO2EN[x]).join(' ');
        for (let i = 1; i < s.length; i++) if (KO2EN[s.slice(0, i)] !== undefined && KO2EN[s.slice(i)] !== undefined) return `${KO2EN[s.slice(0, i)]} ${KO2EN[s.slice(i)]}`.replace(/\s+/g, ' ');
        return s;
      };
      const walk = v => typeof v === 'string' ? tr(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v;
      localStorage.setItem(KEY, JSON.stringify(walk(JSON.parse(raw))));
    } catch (e) { console.warn('save language migration skipped', e); }
  }
  clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
  apply(d) {
    const G = this.G;
    G.time.load(d.time); Object.assign(G.flags, d.flags); G.inv.load(d.inv);
    G.build.load(d.build); G.water.load(d.water); G.farm.load(d.farm); G.pop.load(d.pop);
    G.story.load(d.story); G.research.load(d.research); G.storm.load(d.storm); G.meeting.load(d.meeting); G.flight.load(d.flight); G.flight.applyMerges();
    Object.assign(G.prio, d.prio || {}); Object.assign(G.ration, d.ration || {}); G.island.stability = d.stability ?? 100;
    G.player.load(d.player);
  }
  update(dt) { this.t += dt; if (this.t > 45) this.save(); }
}
