/**
 * Grasses - Ground vegetation
 */

"use strict";

// Generate grasses
function generateGrasses(env, speciesPool, rng) {
    const W = safeW();
    const count = clamp(Math.floor(env.grass || 0), 0, 800);
    const arr = [];
    if (!terrain || count === 0) return arr;
    const items = speciesPool && speciesPool.length ? speciesPool.map(s => ({ item: s, w: s.abundance })) : [];
    for (let i = 0; i < count; i++) {
        let x = rng.range(W * .04, W * .96);
        let gy = groundYAt(x);
        let lx = leftWallXAt(gy) + 6, rx = rightWallXAt(gy) - 6;
        if (rx <= lx) continue;
        x = clamp(x, lx, rx);
        gy = groundYAt(x);
        const species = items.length ? rng.pickWeighted(items) : null;
        let hue = species ? species.genome.hue + nutritionHueOffset(species.nutrition) : terrain.hue + rng.range(-20, 20);
        hue = ((hue % 360) + 360) % 360;
        const h = rng.range(7, 26), bladeCount = Math.floor(rng.range(3, 7)), blades = [];
        for (let b = 0; b < bladeCount; b++)
            blades.push({ ox: rng.range(-4, 4), h: h * rng.range(.5, 1.15), lean: rng.range(-.4, .4), phase: rng.range(0, CONFIG.TAU) });
        arr.push({ x, y: gy, h, blades, hue, phase: rng.range(0, CONFIG.TAU), z: rng.range(.6, 1.15), width: rng.range(.55, 1.5), species });
    }
    arr.sort((a, b) => a.z - b.z);
    return arr;
}

// Draw grasses
function drawGrasses(time) {
    if (!currentEnv || !grasses.length) return;
    const e = currentEnv;
    ctx.lineCap = 'round';
    for (const g of grasses) {
        const df = clamp((g.z - .6) / .55, 0, 1);
        const alpha = clamp(.2 + df * .42, .08, .8);
        const light = clamp(12 + e.light * 26, 5, 62) * lerp(.5, 1, df);
        const sat = clamp((g.species ? g.species.genome.sat : 55) * .62 + e.richness * 22, 8, 95) * lerp(.5, 1, df);
        ctx.strokeStyle = `hsla(${g.hue},${sat}%,${light}%,${alpha})`;
        ctx.lineWidth = g.width * lerp(.7, 1.15, df);
        ctx.beginPath();
        for (const b of g.blades) {
            const sway = Math.sin(time * (.9 + e.flow * 1.8) + g.phase + b.phase) * (1.5 + e.flow * 4) * (b.h / Math.max(1, g.h));
            const baseX = g.x + b.ox, baseY = g.y;
            const midX = baseX + b.lean * b.h * .4 + sway * .4, midY = baseY - b.h * .55;
            const tipX = baseX + b.lean * b.h + sway, tipY = baseY - b.h;
            ctx.moveTo(baseX, baseY);
            ctx.quadraticCurveTo(midX, midY, tipX, tipY);
        }
        ctx.stroke();
    }
}
