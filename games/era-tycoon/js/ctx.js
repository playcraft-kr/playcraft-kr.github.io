// ERA TYCOON — shared engine context
export const E = { S: null, keys: {}, mode: 'title', panel: null };

/* pacing: later floors cost more so the climb takes a while (×1 on floor 1) */
export const PACE = [1, 2, 2.6, 3, 3.2, 3.4, 3.6];
export const paced = (f, v) => { if (!v) return v; const x = v * PACE[Math.max(0, Math.min(PACE.length - 1, f))], m = Math.pow(10, Math.max(0, Math.floor(Math.log10(x)) - 1)); return Math.round(x / m) * m; };
