/**
 * Utility Functions
 * Core math, clamping, and helper utilities for the ecosystem
 */

"use strict";

const CONFIG = {
    TAU: Math.PI * 2,
    SWAY_AMP: 24,
    PLANT_LIMITS: {
        height: [18, 280],
        thickness: [.8, 12],
        flex: [0, 1],
        branchProb: [0, 1],
        maxDepth: [1, 4],
        branchAngle: [.06, 1.45],
        curl: [0, 1],
        symmetry: [-1, 1],
        leafDensity: [0, 1],
        leafSize: [1.5, 16],
        leafAspect: [.2, 2.4],
        buoyancy: [0, 1],
        glow: [0, 1],
        translucency: [0, 1],
        hue: [0, 360],
        sat: [0, 100]
    }
};

// Canvas and DOM helpers
function safeW() { return Math.max(1, DOM.canvas.width); }
function safeH() { return Math.max(1, DOM.canvas.height); }
function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(e0, e1, x) { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
function angleDiff(c, t) { let d = c - t; while (d > Math.PI) d -= CONFIG.TAU; while (d < -Math.PI) d += CONFIG.TAU; return d; }
function angLerp(a, b, t) { return a + angleDiff(a, b) * Math.min(1, t); }
function hueDist(a, b) { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }
function debounce(fn, ms) { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); }; }

// Pixel factor for rendering
function pixelFactor() {
    const v = parseFloat(DOM.pixel ? DOM.pixel.value : 1);
    return clamp(isFinite(v) ? v : 1, 1, 8);
}

// Mulberry32 PRNG
function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Random number generator class
class Rand {
    constructor(seed) {
        this.f = mulberry32(seed >>> 0);
    }
    next() { return this.f(); }
    range(min, max) { return min + (max - min) * this.next(); }
    chance(p) { return this.next() < p; }
    gauss(mean = 0, std = 1, min = -Infinity, max = Infinity) {
        if (std === 0) return clamp(mean, min, max);
        let u = 0, v = 0;
        while (u === 0) u = this.next();
        while (v === 0) v = this.next();
        const n = Math.sqrt(-2 * Math.log(u)) * Math.cos(CONFIG.TAU * v);
        return clamp(mean + n * std, min, max);
    }
    pickWeighted(items) {
        let total = 0;
        for (const item of items) total += Math.max(0, item.w);
        if (total <= 0) return items[0].item;
        let r = this.next() * total;
        for (const item of items) {
            r -= Math.max(0, item.w);
            if (r <= 0) return item.item;
        }
        return items[items.length - 1].item;
    }
}

// Performance tracking
const Perf = {
    fps: 60, avg: 60, min: 60, worstLogic: 0,
    _acc: 0, _n: 0,
    frame(dt, logic) {
        const fps = 1 / Math.max(dt, 1e-4);
        this.fps = fps;
        this._acc += fps;
        this._n++;
        this.avg = this._acc / this._n;
        if (fps < this.min) this.min = fps;
        if (logic > this.worstLogic) this.worstLogic = logic;
    }
};

// Spatial grid for collision detection
class SpatialGrid {
    constructor(cell) {
        this.cell = cell;
        this.map = new Map();
    }
    clear() { this.map.clear(); }
    insert(x, y, obj, kind) {
        const cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell), k = cx + ',' + cy;
        let a = this.map.get(k);
        if (!a) { a = []; this.map.set(k, a); }
        a.push({ x, y, obj, kind });
    }
    query(x, y, r) {
        const out = [], c = this.cell,
            x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c),
            y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
        for (let cx = x0; cx <= x1; cx++)
            for (let cy = y0; cy <= y1; cy++) {
                const a = this.map.get(cx + ',' + cy);
                if (a) for (const e of a) out.push(e);
            }
        return out;
    }
}

// Global grid instance
const grid = new SpatialGrid(72);

// Rebuild spatial grid with all entities
function rebuildGrid() {
    grid.clear();
    for (const c of creatures) if (!c.dead) grid.insert(c.x, c.y, c, 'creature');
    for (const f of fishes) if (!f.dead) grid.insert(f.head.x, f.head.y, f, 'fish');
    for (const fl of floaters) if (fl.alive) grid.insert(fl.x, fl.y, fl, 'floater');
    for (const d of detritus) grid.insert(d.x, d.y, d, 'detritus');
    for (const p of plants) if (p.segments.length > 0) grid.insert(p.x, p.y, p, 'plant');
}
