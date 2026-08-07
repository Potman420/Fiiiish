/**
 * Floaters - Mini floating propagules
 */

"use strict";

// Generate mini geometry for floaters
function makeMiniGeometry(species, rng) {
    let arms = Math.floor(rng.range(2, 6)), lenBase = rng.range(4.5, 10.5), widthBase = rng.range(.18, .34);
    if (species.sizeStrategy === 'reach') { arms = Math.floor(rng.range(2, 4)); lenBase *= 1.45; widthBase *= .62; }
    else if (species.sizeStrategy === 'bulk') { arms = Math.floor(rng.range(3, 7)); lenBase *= .78; widthBase *= 1.55; }
    else if (species.sizeStrategy === 'compact') { arms = Math.floor(rng.range(4, 8)); lenBase *= .62; widthBase *= 1.05; }
    arms = Math.max(2, arms);
    const leaves = [];
    for (let i = 0; i < arms; i++) {
        const angle = (i / arms) * CONFIG.TAU + rng.range(-.45, .45);
        const len = lenBase * rng.range(.55, 1.35);
        leaves.push({ angle, dist: len * .22, len, width: Math.max(.55, len * rng.range(widthBase, widthBase + .14)) });
    }
    return { leaves, coreR: rng.range(.7, 2.1) };
}

// Generate floaters
function generateFloaters(env, speciesPool, rng) {
    const W = safeW(), H = safeH();
    const count = clamp(Math.floor(typeof env.mini === 'number' ? env.mini : 120), 0, 250);
    const arr = [];
    if (!speciesPool || speciesPool.length === 0 || count === 0) return arr;
    const items = speciesPool.map(s => ({ item: s, w: s.abundance }));
    for (let i = 0; i < count; i++) {
        const species = rng.pickWeighted(items);
        const r = new Rand((env.seed ^ (0xF10A7 + i * 7919)) >>> 0);
        const z = r.range(.35, 1.25);
        const pos = findWaterPos(r);
        const scale = r.range(.18, .55) * lerp(.75, 1.25, clamp((z - .35) / .9, 0, 1));
        arr.push({
            species, x: pos.x, y: pos.y, z, scale,
            phase: r.range(0, CONFIG.TAU), rot: r.range(0, CONFIG.TAU),
            spin: r.range(-.35, .35), drift: r.range(.35, 1.35), bob: r.range(.4, 2.2),
            geometry: makeMiniGeometry(species, r), alive: true, energy: 20 + r.range(0, 15)
        });
    }
    return arr;
}

// Update floaters
function updateFloaters(time) {
    if (!currentEnv || !floaters.length) return;
    const W = safeW(), speed = .1 + currentEnv.flow * .85;
    for (const f of floaters) {
        if (!f.alive) continue;
        f.x += speed * f.drift * f.z;
        f.y += Math.sin(time * .6 + f.phase) * .06 * f.z;
        f.rot += f.spin * .008 * (.5 + currentEnv.flow);
        if (f.x > W + 40) f.x = -40;
        if (f.x < -40) f.x = W + 40;
        const top = ceilingYAt(f.x) + 8, bot = groundYAt(f.x) - 8;
        if (bot > top) {
            if (f.y < top) f.y = top + Math.random() * 5;
            if (f.y > bot) f.y = bot - Math.random() * 5;
        }
    }
    for (let i = floaters.length - 1; i >= 0; i--)
        if (!floaters[i].alive) floaters.splice(i, 1);
}

// Draw floater
function drawFloater(f, time) {
    if (!f.alive) return;
    const e = currentEnv, g = f.species.genome;
    const df = clamp((f.z - .35) / .9, 0, 1);
    let h = (g.hue || 160) + e.depth * 65 + e.toxicity * e.alienness * 125 + nutritionHueOffset(f.species.nutrition);
    h %= 360; if (h < 0) h += 360;
    const sat = clamp((g.sat || 50) * .55 + e.alienness * 22 + e.richness * 8, 5, 100) * lerp(.45, 1, df);
    const lit = clamp(10 + e.light * 30 + (g.glow || 0) * 16, 4, 86) * lerp(.55, 1, df);
    const alpha = clamp(.1 + df * .28, .05, .48);
    const bobY = Math.sin(time * .8 + f.phase) * f.bob, sway = Math.sin(time * .35 + f.phase) * .22;
    ctx.save();
    ctx.translate(f.x, f.y + bobY);
    ctx.rotate(f.rot + sway);
    ctx.scale(f.scale, f.scale);
    ctx.fillStyle = `hsla(${h},${sat}%,${lit}%,${alpha})`;
    ctx.beginPath();
    for (const leaf of f.geometry.leaves) {
        const cx = Math.cos(leaf.angle) * leaf.dist, cy = Math.sin(leaf.angle) * leaf.dist;
        const sx = cx + Math.cos(leaf.angle) * leaf.len, sy = cy + Math.sin(leaf.angle) * leaf.len;
        ctx.moveTo(sx, sy);
        ctx.ellipse(cx, cy, leaf.len, leaf.width, leaf.angle, 0, CONFIG.TAU);
    }
    ctx.fill();
    ctx.fillStyle = `hsla(${(h + 25) % 360},${clamp(sat + 10, 0, 100)}%,${clamp(lit + 14, 0, 92)}%,${clamp(alpha + .08, 0, .65)})`;
    ctx.beginPath();
    ctx.arc(0, 0, f.geometry.coreR, 0, CONFIG.TAU);
    ctx.fill();
    ctx.restore();
}
