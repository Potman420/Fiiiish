/**
 * Terrain Generation and Rendering
 * Procedural terrain with walls, ceiling, ground, and rocks
 */

"use strict";

// Sample height at X position on ground
function groundYAt(x) {
    return !terrain ? safeH() * .98 : sampleH(terrain.heights, terrain.step, x);
}

// Sample height at X position on ceiling
function ceilingYAt(x) {
    return !terrain ? 0 : sampleH(terrain.ceilingHeights, terrain.step, x);
}

// Sample width at Y position on left wall
function leftWallXAt(y) {
    return !terrain ? 0 : sampleH(terrain.leftWidths, terrain.wallStep, y);
}

// Sample width at Y position on right wall
function rightWallXAt(y) {
    return !terrain ? safeW() : safeW() - sampleH(terrain.rightWidths, terrain.wallStep, y);
}

// Check if position is in water (not inside terrain)
function isInWater(x, y) {
    if (!terrain) return true;
    return y < groundYAt(x) - 4 && y > ceilingYAt(x) + 4 &&
           x > leftWallXAt(y) + 4 && x < rightWallXAt(y) - 4;
}

// Find valid water position for spawning
function findWaterPos(rng) {
    const W = safeW(), H = safeH();
    for (let i = 0; i < 30; i++) {
        const x = rng.range(W * .08, W * .92);
        const top = ceilingYAt(x) + 16, bot = groundYAt(x) - 16;
        if (bot > top) {
            const y = rng.range(top, bot);
            if (x > leftWallXAt(y) + 16 && x < rightWallXAt(y) - 16)
                return { x, y };
        }
    }
    return { x: W * .5, y: H * .4 };
}

// Generate terrain data from environment
function generateTerrainData(env) {
    const W = safeW(), H = safeH();
    const step = Math.max(2, Math.round(W / 360)), count = Math.ceil(W / step) + 2;
    const wallStep = Math.max(2, Math.round(H / 260)), wallCount = Math.ceil(H / wallStep) + 2;
    const heights = new Float32Array(count), ceilingHeights = new Float32Array(count),
          leftWidths = new Float32Array(wallCount), rightWidths = new Float32Array(wallCount);
    const seed = env.seed >>> 0;

    // Noise functions for different terrain features
    const baseNoise = makeNoise1D(seed ^ 0x1a2b3c), ridgeNoise = makeNoise1D(seed ^ 0x89abcd),
          shelfNoise = makeNoise1D(seed ^ 0x445566), ceilingNoise = makeNoise1D(seed ^ 0x66aa77),
          leftNoise = makeNoise1D(seed ^ 0x112233), rightNoise = makeNoise1D(seed ^ 0x4455aa);

    const roughness = clamp(.22 + env.flow * .26 + env.alienness * .34 + env.toxicity * .14, 0, 1);
    const groundRand = new Rand((seed ^ 0x5eedc0de) >>> 0), groundRoll = groundRand.next();

    // Determine ground style
    let groundStyle = groundRoll < .24 ? 'edge' : groundRoll < .5 ? 'bumps' :
                      groundRoll < .7 ? 'smallPeak' : groundRoll < .88 ? 'bigPeak' : 'mixed';

    // Generate peaks
    const peaks = [];
    const addPeak = (minH, maxH, minW, maxW) => peaks.push({
        center: groundRand.range(.18, .82) * W,
        width: Math.max(12, groundRand.range(minW, maxW) * W),
        height: groundRand.range(minH, maxH) * H
    });

    if (groundStyle === 'smallPeak') addPeak(.07, .16, .07, .16);
    else if (groundStyle === 'bigPeak') addPeak(.2, .44, .1, .22);
    else if (groundStyle === 'mixed') {
        const pc = 1 + Math.floor(groundRand.next() * 3);
        for (let i = 0; i < pc; i++) {
            if (groundRand.chance(.35)) addPeak(.18, .38, .09, .2);
            else addPeak(.05, .16, .06, .15);
        }
    }

    // Generate ground heights
    const groundBase = H * clamp(.016 + env.depth * .01, .008, .035),
          groundRelief = H * clamp(.03 + roughness * .14 + env.richness * .02, .02, .2);
    let reliefMult = groundStyle === 'edge' ? .14 : groundStyle === 'bumps' ? .95 : .5,
        minGroundY = H;

    for (let i = 0; i < count; i++) {
        const x = i * step, nx = x / Math.max(1, W);
        const h = fbm1D(baseNoise, nx * 4 + seed * 1e-5, 5, 2.1, .52);
        const ridgeRaw = fbm1D(ridgeNoise, nx * 7 + 20, 4, 2.2, .55),
              ridge = Math.pow(clamp(1 - Math.abs(ridgeRaw), 0, 1), 2.35) * .55;
        const shelfRaw = fbm1D(shelfNoise, nx * 1.6 + 80, 3, 2, .5),
              shelf = smoothstep(.08, .55, shelfRaw) * .22;
        const shape = clamp(.18 + h * .38 + ridge * .75 + shelf * .45, 0, 1);

        let pt = 0;
        for (const peak of peaks) {
            const dx = x - peak.center, w = Math.max(1, peak.width);
            pt += peak.height * Math.exp(-(dx * dx) / (2 * w * w));
        }

        const thickness = groundBase + groundRelief * shape * reliefMult + pt;
        const y = clamp(H - thickness, H * .36, H - 2);
        heights[i] = y;
        if (y < minGroundY) minGroundY = y;
    }

    // Smooth ground heights
    const smoothed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
        let s = 0, n = 0;
        for (let j = -2; j <= 2; j++) {
            const idx = i + j;
            if (idx >= 0 && idx < count) { s += heights[idx]; n++; }
        }
        smoothed[i] = s / Math.max(1, n);
    }

    minGroundY = H;
    for (let i = 0; i < count; i++) if (smoothed[i] < minGroundY) minGroundY = smoothed[i];

    // Generate ceiling heights
    const ceilingBase = H * clamp(.0015 + env.alienness * .001, 0, .006),
          ceilingRelief = H * clamp(.002 + env.alienness * .01 + roughness * .004, 0, .03);
    let maxCeil = 0;

    for (let i = 0; i < count; i++) {
        const x = i * step, nx = x / Math.max(1, W);
        const maskRaw = fbm1D(ceilingNoise, nx * 3.1 + 140, 4, 2, .5),
              mask = smoothstep(.38, .86, maskRaw);
        const detail = fbm1D(baseNoise, nx * 9 + 200, 3, 2.2, .5) * .25;
        let ch = ceilingBase + ceilingRelief * clamp(mask + detail * mask, 0, 1);
        ch = clamp(ch, 0, H * .055);
        ceilingHeights[i] = ch;
        if (ch > maxCeil) maxCeil = ch;
    }

    // Generate wall widths
    const wallBase = W * clamp(.004 + roughness * .004, .002, .012),
          wallRelief = W * clamp(.012 + roughness * .035 + env.alienness * .02, 0, .055);
    let maxLeft = 0, maxRight = 0;

    for (let j = 0; j < wallCount; j++) {
        const y = j * wallStep, ny = y / Math.max(1, H);
        const lh = fbm1D(leftNoise, ny * 3.6 + 300, 4, 2, .52),
              lr = fbm1D(ridgeNoise, ny * 8 + 340, 3, 2.2, .55);
        const lshape = clamp(.18 + lh * .45 + Math.pow(clamp(1 - Math.abs(lr), 0, 1), 2.2) * .4, 0, 1);
        let lw = wallBase + wallRelief * lshape;
        if (env.alienness < .25) lw *= .7;
        lw = clamp(lw, 0, W * .095);
        leftWidths[j] = lw;
        if (lw > maxLeft) maxLeft = lw;

        const rh = fbm1D(rightNoise, ny * 3.8 + 380, 4, 2, .52),
              rr = fbm1D(ridgeNoise, ny * 8.4 + 420, 3, 2.2, .55);
        const rshape = clamp(.18 + rh * .45 + Math.pow(clamp(1 - Math.abs(rr), 0, 1), 2.2) * .4, 0, 1);
        let rw = wallBase + wallRelief * rshape;
        if (env.alienness < .25) rw *= .7;
        rw = clamp(rw, 0, W * .095);
        rightWidths[j] = rw;
        if (rw > maxRight) maxRight = rw;
    }

    // Generate rocks
    const rockRand = new Rand((seed ^ 0x9e3779b9) >>> 0);
    const rockDensity = clamp(roughness * .65 + env.richness * .25 + env.flow * .12, 0, 1);
    const rockCount = Math.floor(clamp(W / lerp(160, 60, rockDensity), 3, 34));
    const rocks = [];

    for (let i = 0; i < rockCount; i++) {
        let x = rockRand.range(0, W);
        const gy = sampleH(smoothed, step, x);
        const lx = sampleH(leftWidths, wallStep, gy) + 4,
              rx = W - sampleH(rightWidths, wallStep, gy) - 4;
        if (rx > lx) x = clamp(x, lx, rx); else x = W * .5;

        const radius = clamp(Math.pow(rockRand.next(), 2.3) * lerp(6, 24, roughness) + 2, 1.5, 28),
              y = gy + radius * .22;
        const vCount = Math.floor(rockRand.range(6, 11)), vertices = [];
        for (let v = 0; v < vCount; v++) {
            const a = (v / vCount) * CONFIG.TAU, rad = radius * rockRand.range(.62, 1.25);
            vertices.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad * .62 });
        }
        rocks.push({
            x, y, radius, vertices,
            hueShift: rockRand.range(-20, 20),
            glow: clamp(env.alienness * rockRand.next() * .35, 0, .35)
        });
    }

    const hue = (204 + env.toxicity * 55 + env.alienness * 48) % 360;

    return {
        step, wallStep, heights: smoothed, ceilingHeights,
        leftWidths, rightWidths, rocks, roughness, hue,
        minGroundY, maxCeil, maxLeft, maxRight
    };
}

// Render terrain to offscreen canvas
function renderTerrain(env) {
    const W = safeW(), H = safeH();
    terrainCanvas.width = W;
    terrainCanvas.height = H;
    terrainCtx.clearRect(0, 0, W, H);

    if (!terrain) return;
    const t = terrain;
    const topL = clamp(7 + env.light * 16 + env.richness * 5, 4, 34);

    // Ceiling
    if (t.maxCeil > .5) {
        terrainCtx.beginPath();
        terrainCtx.moveTo(0, 0);
        for (let i = 0; i < t.ceilingHeights.length; i++)
            terrainCtx.lineTo(Math.min(W, i * t.step), t.ceilingHeights[i]);
        terrainCtx.lineTo(W, 0);
        terrainCtx.closePath();
        const cg = terrainCtx.createLinearGradient(0, 0, 0, Math.max(8, t.maxCeil + 18));
        cg.addColorStop(0, `hsla(${t.hue},50%,${topL * .75}%,.58)`);
        cg.addColorStop(1, `hsla(${(t.hue + 18) % 360},55%,${topL * .45}%,.24)`);
        terrainCtx.fillStyle = cg;
        terrainCtx.fill();
    }

    // Left wall
    if (t.maxLeft > .5) {
        terrainCtx.beginPath();
        terrainCtx.moveTo(0, 0);
        terrainCtx.lineTo(t.leftWidths[0], 0);
        for (let j = 1; j < t.leftWidths.length; j++)
            terrainCtx.lineTo(t.leftWidths[j], Math.min(H, j * t.wallStep));
        terrainCtx.lineTo(t.leftWidths[t.leftWidths.length - 1], H);
        terrainCtx.lineTo(0, H);
        terrainCtx.closePath();
        const lg = terrainCtx.createLinearGradient(0, 0, Math.max(20, t.maxLeft + 25), 0);
        lg.addColorStop(0, `hsla(${t.hue},45%,${topL * .72}%,.88)`);
        lg.addColorStop(1, `hsla(${(t.hue + 16) % 360},48%,${topL * .45}%,.42)`);
        terrainCtx.fillStyle = lg;
        terrainCtx.fill();
    }

    // Right wall
    if (t.maxRight > .5) {
        terrainCtx.beginPath();
        terrainCtx.moveTo(W, 0);
        terrainCtx.lineTo(W - t.rightWidths[0], 0);
        for (let j = 1; j < t.rightWidths.length; j++)
            terrainCtx.lineTo(W - t.rightWidths[j], Math.min(H, j * t.wallStep));
        terrainCtx.lineTo(W - t.rightWidths[t.rightWidths.length - 1], H);
        terrainCtx.lineTo(W, H);
        terrainCtx.closePath();
        const rg = terrainCtx.createLinearGradient(W, 0, W - Math.max(20, t.maxRight + 25), 0);
        rg.addColorStop(0, `hsla(${t.hue},45%,${topL * .72}%,.88)`);
        rg.addColorStop(1, `hsla(${(t.hue + 16) % 360},48%,${topL * .45}%,.42)`);
        terrainCtx.fillStyle = rg;
        terrainCtx.fill();
    }

    // Ground
    terrainCtx.beginPath();
    terrainCtx.moveTo(0, t.heights[0]);
    for (let i = 1; i < t.heights.length; i++)
        terrainCtx.lineTo(Math.min(W, i * t.step), t.heights[i]);
    terrainCtx.lineTo(W, H);
    terrainCtx.lineTo(0, H);
    terrainCtx.closePath();
    const gg = terrainCtx.createLinearGradient(0, Math.max(0, t.minGroundY - 6), 0, H);
    gg.addColorStop(0, `hsla(${t.hue},42%,${topL}%,.98)`);
    gg.addColorStop(.35, `hsla(${(t.hue + 14) % 360},48%,${topL * .62}%,.98)`);
    gg.addColorStop(1, `hsla(${(t.hue + 28) % 360},60%,3%,1)`);
    terrainCtx.fillStyle = gg;
    terrainCtx.fill();

    // Ground layers
    for (let layer = 1; layer <= 2; layer++) {
        terrainCtx.beginPath();
        for (let i = 0; i < t.heights.length; i++) {
            const x = Math.min(W, i * t.step),
                  y = t.heights[i] + layer * lerp(5, 12, t.roughness) + Math.sin(i * .32 + layer * 2.1) * 2;
            if (i === 0) terrainCtx.moveTo(x, y); else terrainCtx.lineTo(x, y);
        }
        terrainCtx.lineTo(W, H);
        terrainCtx.lineTo(0, H);
        terrainCtx.closePath();
        terrainCtx.fillStyle = `hsla(${(t.hue + layer * 14) % 360},48%,${Math.max(3, topL - layer * 4)}%,.12)`;
        terrainCtx.fill();
    }

    // Ground highlight
    terrainCtx.beginPath();
    for (let i = 0; i < t.heights.length; i++) {
        const x = Math.min(W, i * t.step);
        if (i === 0) terrainCtx.moveTo(x, t.heights[i]); else terrainCtx.lineTo(x, t.heights[i]);
    }
    terrainCtx.strokeStyle = `hsla(${(t.hue - 15 + 360) % 360},70%,${topL + 18}%,${.12 + env.light * .16})`;
    terrainCtx.lineWidth = 1.5;
    terrainCtx.stroke();

    // Rocks
    for (const rock of t.rocks) {
        terrainCtx.save();
        terrainCtx.translate(rock.x, rock.y);
        terrainCtx.beginPath();
        terrainCtx.moveTo(rock.vertices[0].x, rock.vertices[0].y);
        for (let i = 1; i < rock.vertices.length; i++)
            terrainCtx.lineTo(rock.vertices[i].x, rock.vertices[i].y);
        terrainCtx.closePath();
        const rockL = clamp(7 + env.light * 10, 4, 22);
        terrainCtx.fillStyle = `hsla(${(t.hue + rock.hueShift + 360) % 360},26%,${rockL}%,.92)`;
        terrainCtx.fill();

        if (rock.glow > .02) {
            terrainCtx.globalCompositeOperation = 'lighter';
            const glowR = rock.radius * 2.1;
            const grad = terrainCtx.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, glowR));
            grad.addColorStop(0, `hsla(${(t.hue + 60) % 360},100%,70%,${rock.glow * .12})`);
            grad.addColorStop(1, `hsla(${(t.hue + 60) % 360},100%,70%,0)`);
            terrainCtx.fillStyle = grad;
            terrainCtx.beginPath();
            terrainCtx.arc(0, 0, glowR, 0, CONFIG.TAU);
            terrainCtx.fill();
            terrainCtx.globalCompositeOperation = 'source-over';
        }
        terrainCtx.restore();
    }

    // Ambient particles
    const sr = new Rand((env.seed ^ 0xd1ce) >>> 0);
    const sc = Math.floor(clamp(W * lerp(.06, .24, env.richness), 30, 380));
    for (let i = 0; i < sc; i++) {
        let x = sr.range(0, W);
        const yBase = groundYAt(x);
        const lx = leftWallXAt(yBase) + 3, rx = rightWallXAt(yBase) - 3;
        if (rx > lx) x = clamp(x, lx, rx);
        const y = yBase + sr.range(-3, 12), r = sr.range(.35, 1.3);
        terrainCtx.fillStyle = `hsla(${(t.hue + sr.range(-20, 30) + 360) % 360},60%,${topL + 18}%,${sr.range(.03, .09)})`;
        terrainCtx.beginPath();
        terrainCtx.arc(x, y, r, 0, CONFIG.TAU);
        terrainCtx.fill();
    }
}

// Build complete terrain
function buildTerrain(env) {
    terrain = generateTerrainData(env);
    renderTerrain(env);
}
