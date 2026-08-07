/**
 * Noise Generation
 * Perlin noise and 1D noise functions for procedural generation
 */

"use strict";

// Perlin Noise class for smooth wandering
class PerlinNoise {
    constructor(seed) {
        this.perm = new Uint8Array(512);
        const p = new Uint8Array(256);
        for (let i = 0; i < 256; i++) p[i] = i;
        const rng = new Rand(seed);
        for (let i = 255; i > 0; i--) {
            const j = Math.floor(rng.next() * (i + 1));
            [p[i], p[j]] = [p[j], p[i]];
        }
        for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
    }

    fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
    lerp(a, b, t) { return a + t * (b - a); }

    grad(hash, x, y) {
        const h = hash & 3;
        const u = h < 2 ? x : y;
        const v = h < 2 ? y : x;
        return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
    }

    noise(x, y) {
        const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
        x -= Math.floor(x); y -= Math.floor(y);
        const u = this.fade(x), v = this.fade(y);
        const A = this.perm[X] + Y, B = this.perm[X + 1] + Y;
        return this.lerp(
            this.lerp(this.grad(this.perm[A], x, y), this.grad(this.perm[B], x - 1, y), u),
            this.lerp(this.grad(this.perm[A + 1], x, y - 1), this.grad(this.perm[B + 1], x - 1, y - 1), u),
            v
        );
    }
}

// Global perlin instance
let perlin = new PerlinNoise(12345);

// Create 1D noise function from seed
function makeNoise1D(seed) {
    const r = new Rand(seed);
    const size = 512;
    const values = new Float32Array(size);
    for (let i = 0; i < size; i++) values[i] = r.range(-1, 1);
    return function (x) {
        const xi = Math.floor(x), xf = x - xi;
        const i0 = ((xi % size) + size) % size, i1 = (i0 + 1) % size;
        const t = xf * xf * (3 - 2 * xf);
        return lerp(values[i0], values[i1], t);
    };
}

// Fractal Brownian Motion
function fbm1D(noise, x, octaves = 4, lac = 2, gain = .5) {
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < octaves; i++) {
        sum += noise(x * freq) * amp;
        norm += amp;
        amp *= gain;
        freq *= lac;
    }
    return norm > 0 ? sum / norm : 0;
}

// Sample height values with interpolation
function sampleH(values, step, coord) {
    if (!values || values.length < 2) return 0;
    const idx = clamp(Math.floor(coord / step), 0, values.length - 2);
    const t = clamp(coord / step - idx, 0, 1);
    return lerp(values[idx], values[idx + 1], t);
}
