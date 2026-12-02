// VOIDBOUND — shared settlement stockpile (the player carries the settlement's stores early on)
import { ITEMS, STORABLE_CAP } from './items.js';

export class Inventory {
  constructor(G) { this.G = G; this.items = {}; this.cap = STORABLE_CAP; }
  get(id) { return this.items[id] || 0; }
  capacity(id) { return ITEMS[id] && ITEMS[id].tool ? 1 : this.cap + (this.G.build ? this.G.build.count('crate') * 40 : 0); }
  add(id, n = 1, quiet) {
    const before = this.get(id), cap = this.capacity(id);
    const got = Math.max(0, Math.min(n, cap - before));
    this.items[id] = before + got;
    const f = this.G.flags;
    if (!f.seen[id]) { f.seen[id] = true; this.G.emit('discover', id); }
    this.G.emit('inv');
    if (got < n && !quiet) this.G.ui.toast(`${ITEMS[id].name} storage is full`, 'Storage', 'red');
    return got;
  }
  has(cost) { for (const k in cost) if (k !== 'water' && this.get(k) < cost[k]) return false; return !cost.water || this.G.water.total() >= cost.water; }
  take(cost) {
    if (!this.has(cost)) return false;
    for (const k in cost) { if (k === 'water') this.G.water.draw(cost.water); else this.items[k] -= cost[k]; }
    this.G.emit('inv'); return true;
  }
  food() { return this.get('fruit') + this.get('tuber') + this.get('mushroom') + this.get('algae') + this.get('soup'); }
  // eat best available food; returns nutrition
  eat() {
    for (const id of ['soup', 'tuber', 'mushroom', 'fruit', 'algae']) if (this.get(id) > 0) { this.items[id]--; this.G.emit('inv'); return ITEMS[id]; }
    return null;
  }
  toJSON() { return this.items; }
  load(o) { this.items = Object.assign({}, o); }
}
