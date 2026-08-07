/**
 * Creatures - Micro fauna with flocking behavior
 */

"use strict";

// Diet colors and labels
const DIET_COL = { grazer: '#7df08c', filter: '#5ad1ff', predator: '#ffb454', omnivore: '#e08cff', detritivore: '#c9b458' };
const PLAN_LABEL = { ciliate: 'Ciliate', flagellate: 'Flagellate', worm: 'Worm', radiolarian: 'Radiolarian', medusa: 'Medusa', crawler: 'Crawler', larva: 'Larva' };

// Creature plan weights
const PLAN_W = [['ciliate', 13], ['flagellate', 11], ['larva', 10], ['worm', 12], ['radiolarian', 9], ['medusa', 9], ['crawler', 11]];
const PLAN_TOTAL = PLAN_W.reduce((a, p) => a + p[1], 0);

// Roll creature plan
function rollCreaturePlan(rng) {
    let r = rng.next() * PLAN_TOTAL;
    for (let i = 0; i < PLAN_W.length; i++) {
        if (r < PLAN_W[i][1]) return PLAN_W[i][0];
        r -= PLAN_W[i][1];
    }
    return 'ciliate';
}

// Make creature genome
function makeCreatureGenome(plan, rng) {
    const g = {
        plan, id: Math.floor(rng.next() * 16777215).toString(16).padStart(6, '0'),
        hue: Math.floor(rng.range(0, 360)), sat: Math.floor(rng.range(55, 95)),
        eyes: 0, spikes: 0, cilia: 0, flag: 0, segments: 0, tentacles: 0, legs: 0,
        mouth: 'graze', aggression: rng.range(.05, .4), metab: rng.range(.75, 1.2)
    };
    switch (plan) {
        case 'ciliate':
            Object.assign(g, { size: rng.range(5.5, 9), speed: rng.range(12, 24), agil: rng.range(2, 3.4),
                sense: rng.range(60, 110), cilia: Math.floor(rng.range(12, 18)), eyes: rng.next() < .45 ? 1 : 0 });
            break;
        case 'flagellate':
            Object.assign(g, { size: rng.range(4, 7), speed: rng.range(26, 46), agil: rng.range(3, 4.6),
                sense: rng.range(70, 120), flag: Math.floor(rng.range(1, 2)), eyes: 1, mouth: rng.next() < .4 ? 'filter' : 'graze' });
            break;
        case 'worm':
            Object.assign(g, { size: rng.range(5.5, 9), speed: rng.range(14, 28), agil: rng.range(2, 3),
                sense: rng.range(70, 130), segments: Math.floor(rng.range(5, 9)) });
            if (rng.next() < .5) { g.mouth = 'jaws'; g.aggression = rng.range(.35, .65); }
            break;
        case 'radiolarian':
            Object.assign(g, { size: rng.range(6, 11), speed: rng.range(3, 8), agil: .5,
                sense: rng.range(40, 80), mouth: 'filter', spikes: Math.floor(rng.range(8, 16)), aggression: rng.range(0, .15) });
            break;
        case 'medusa':
            Object.assign(g, { size: rng.range(7, 13), speed: rng.range(16, 30), agil: rng.range(1, 1.8),
                sense: rng.range(60, 110), tentacles: Math.floor(rng.range(4, 8)), mouth: rng.next() < .5 ? 'filter' : 'graze' });
            break;
        case 'crawler':
            Object.assign(g, { size: rng.range(6, 10), speed: rng.range(8, 15), agil: rng.range(1.6, 2.6),
                sense: rng.range(50, 90), legs: Math.floor(rng.range(6, 8)), aggression: rng.range(0, .5) });
            break;
        case 'larva':
            Object.assign(g, { size: rng.range(4, 6.5), speed: rng.range(30, 46), agil: rng.range(3, 4.4),
                sense: rng.range(90, 150), cilia: Math.floor(rng.range(10, 14)), eyes: rng.next() < .7 ? 1 : 0, aggression: rng.range(.25, .55) });
            break;
    }
    g.aggression = clamp(g.aggression, 0, 1);
    g.size = clamp(g.size * .4, 1.2, 12);
    g.speed *= .9;
    return g;
}

// Make mixed genome
function makeMixedGenome(planA, planB, rng, env) {
    const g1 = makeCreatureGenome(planA, rng), g2 = makeCreatureGenome(planB, rng);
    const primary = rng.chance(.65) ? g1 : g2;
    const g = Object.assign({}, primary);
    const mix = rng.range(.25, .75);
    g.size = clamp(lerp(g1.size, g2.size, mix), 1.2, 12);
    g.speed = clamp(lerp(g1.speed, g2.speed, mix), 3, 80);
    g.agil = clamp(lerp(g1.agil, g2.agil, mix), .4, 5);
    g.sense = clamp(lerp(g1.sense, g2.sense, mix), 26, 260);
    g.aggression = clamp(lerp(g1.aggression, g2.aggression, mix), 0, 1);
    g.metab = clamp(lerp(g1.metab, g2.metab, mix), .55, 1.5);
    let hue = lerp(g1.hue, g2.hue, mix);
    hue += env.toxicity * 18 + env.alienness * 26;
    g.hue = Math.floor(((hue % 360) + 360) % 360);
    g.sat = Math.floor(clamp(lerp(g1.sat, g2.sat, mix), 45, 100));
    return g;
}

// Derive diet from genome
function deriveDiet(g) {
    if (g.plan === 'radiolarian' || g.mouth === 'filter') return 'filter';
    if (g.mouth === 'jaws' && g.aggression > .55) return 'predator';
    if (g.plan === 'crawler' && g.aggression < .3) return 'detritivore';
    if (g.mouth === 'jaws' || g.aggression > .45) return 'omnivore';
    return 'grazer';
}

// Generate creature species
function generateCreatureSpecies(env) {
    const rng = new Rand((env.seed ^ 0xB10B) >>> 0);
    const count = clamp(Math.floor(lerp(6, 20, env.richness || .5)), 4, 20);
    const arr = [];
    for (let i = 0; i < count; i++) {
        const planA = rollCreaturePlan(rng);
        const planB = rng.chance(.55) ? rollCreaturePlan(rng) : planA;
        const g = makeMixedGenome(planA, planB, rng, env);
        const diet = deriveDiet(g);
        const sizeNorm = clamp((g.size - 1.2) / (12 - 1.2), 0, 1);
        const flockMax = Math.round(lerp(26, 3, sizeNorm)), flockRadius = lerp(78, 30, sizeNorm);
        let flockStrength = lerp(.95, .16, sizeNorm);
        if (diet === 'predator') flockStrength *= .22;
        else if (diet === 'omnivore') flockStrength *= .55;
        else if (diet === 'filter') flockStrength *= .92;
        else if (diet === 'detritivore') flockStrength *= .75;
        const abundance = lerp(1.55, .65, sizeNorm) * rng.range(.7, 1.3);
        let homeBiome = 'reef';
        if (diet === 'detritivore') homeBiome = 'abyss';
        else if (diet === 'filter' || g.plan === 'larva') homeBiome = 'surface';
        arr.push({ id: 'CS' + i, plan: g.plan, genome: g, diet, hue: g.hue, sat: g.sat, size: g.size,
            abundance, flockMax, flockRadius, flockStrength, homeBiome });
    }
    return arr;
}

// Make individual genome
function makeIndividualGenome(sp, rng) {
    const g = Object.assign({}, sp.genome);
    g.size = clamp(g.size * rng.range(.88, 1.12), 1.2, 12);
    g.speed = clamp(g.speed * rng.range(.88, 1.12), 3, 80);
    g.sense = clamp(g.sense * rng.range(.88, 1.12), 26, 260);
    g.aggression = clamp(g.aggression + rng.range(-.06, .06), 0, 1);
    g.metab = clamp(g.metab + rng.range(-.05, .05), .55, 1.5);
    g.hue = (g.hue + Math.floor(rng.range(-9, 9)) + 360) % 360;
    return g;
}

// Make creature instance
function makeCreature(genome, x, y, energy, species) {
    const diet = species ? species.diet : deriveDiet(genome);
    const maxE = 100 + genome.size * 2.6;
    const mendel = (currentEnv && currentEnv.mendelHue != null) ? hueDist(genome.hue, currentEnv.mendelHue) < 30 : false;
    return {
        id: ++creatureIdCounter, g: genome, species: species || null, diet, x, y, hue: genome.hue, mendel,
        heading: Math.random() * CONFIG.TAU, energy: energy !== undefined ? energy : maxE * .55, maxE, age: 0,
        maturity: 9 + genome.size * .5, reproCd: Math.random() * 5 + 3, phase: Math.random() * CONFIG.TAU,
        state: 'wander', target: null, fedFlash: 0, t: Math.random() * 10,
        sense: genome.sense * (1 + .3 * genome.eyes) * (genome.eyes ? 1 : .55), hist: [], st: 1, dead: false,
        z: .5 + Math.random() * .5, lastX: x, lastY: y, stuckT: 0, detourT: 0,
        flockRadius: species ? species.flockRadius : 45, flockStrength: species ? species.flockStrength : .35,
        flockMax: species ? species.flockMax : 6, digestion: 0, perlinOffset: Math.random() * 1000,
        alarmLevel: 0, isJuvenile: Math.random() < .3
    };
}

// Spawn creature
function spawnCreature(rng) {
    if (!creatureSpecies.length) return null;
    const sp = rng.pickWeighted(creatureSpecies.map(s => ({ item: s, w: s.abundance })));
    const g = makeIndividualGenome(sp, rng);
    const H = safeH(), W = safeW();
    const biome = BIOME_DEFS[sp.homeBiome || 'reef'];
    let yMin = H * biome.yMin + 20, yMax = H * biome.yMax - 20;
    if (yMax <= yMin) { yMin = H * .3; yMax = H * .7; }
    let pos = null;
    for (let i = 0; i < 20; i++) {
        const x = rng.range(W * .1, W * .9), y = rng.range(yMin, yMax);
        if (isInWater(x, y)) { pos = { x, y }; break; }
    }
    if (!pos) pos = findWaterPos(rng);
    const c = makeCreature(g, pos.x, pos.y, undefined, sp);
    creatures.push(c);
    return c;
}

// Check if creature can eat floater
function creatureCanEatFloater(c, f) {
    if (c.diet === 'predator') return false;
    if (c.diet === 'filter') return f.scale < .4;
    return true;
}

// Check if blocked ahead
function isBlockedAhead(x, y, heading, dist) {
    return !isInWater(x + Math.cos(heading) * dist, y + Math.sin(heading) * dist);
}

// Seek and move
function seekMove(c, tx, ty, speed, dt) {
    const desired = Math.atan2(ty - c.y, tx - c.x);
    c.heading = angLerp(c.heading, desired, c.g.agil * dt * 1.4);
    if (isBlockedAhead(c.x, c.y, c.heading, 10 + c.g.size)) {
        c.detourT = .65 + Math.random() * .9;
        c.heading += (Math.random() < .5 ? -1 : 1) * (Math.PI * .4 + Math.random() * .65);
        c.target = null; c.state = 'detour';
        return;
    }
    moveCreature(c, speed, dt);
}

// Apply flocking behavior
function applyFlocking(c, dt) {
    if (!c.species || c.state === 'flee' || c.detourT > 0) return;
    const r = c.flockRadius || 45, maxN = c.flockMax || 6;
    const nb = grid.query(c.x, c.y, r * 1.5);
    let sepX = 0, sepY = 0, sepCount = 0;
    let aliX = 0, aliY = 0, aliCount = 0;
    let cohX = 0, cohY = 0, cohCount = 0;
    for (const e of nb) {
        if (e.kind !== 'creature') continue;
        const o = e.obj;
        if (o === c || o.dead || o.species !== c.species) continue;
        const dx = o.x - c.x, dy = o.y - c.y;
        const d = Math.hypot(dx, dy);
        if (d > r || d < 0.01) continue;
        if (d < r * .4) {
            const strength = 1 - (d / (r * .4));
            sepX -= (dx / d) * strength;
            sepY -= (dy / d) * strength;
            sepCount++;
        }
        aliX += Math.cos(o.heading);
        aliY += Math.sin(o.heading);
        aliCount++;
        cohX += o.x;
        cohY += o.y;
        cohCount++;
        if (o.state === 'flee' && o.alarmLevel > .5) {
            c.alarmLevel = Math.max(c.alarmLevel, o.alarmLevel * .8);
            if (c.state !== 'flee' && Math.random() < .3) {
                c.state = 'flee';
                c.target = o.target;
            }
        }
        if (sepCount + aliCount + cohCount >= maxN * 2) break;
    }
    const str = c.flockStrength || .4;
    if (sepCount > 0) {
        const sepAngle = Math.atan2(sepY, sepX);
        c.heading = angLerp(c.heading, sepAngle, 3.5 * str * dt);
    }
    if (aliCount > 0) {
        const aliAngle = Math.atan2(aliY / aliCount, aliX / aliCount);
        c.heading = angLerp(c.heading, aliAngle, 2.0 * str * dt);
    }
    if (cohCount > 0) {
        const centerX = cohX / cohCount, centerY = cohY / cohCount;
        const cohAngle = Math.atan2(centerY - c.y, centerX - c.x);
        c.heading = angLerp(c.heading, cohAngle, 1.2 * str * dt);
    }
    // Territorial spacing
    const territorialR = r * 2;
    const tnb = grid.query(c.x, c.y, territorialR);
    let terrX = 0, terrY = 0, terrCount = 0;
    for (const e of tnb) {
        if (e.kind !== 'creature') continue;
        const o = e.obj;
        if (o === c || o.dead || o.species !== c.species) continue;
        const dx = o.x - c.x, dy = o.y - c.y;
        const d = Math.hypot(dx, dy);
        if (d > territorialR || d < r || d < 0.01) continue;
        const strength = (1 - (d - r) / (territorialR - r)) * .3;
        terrX -= (dx / d) * strength;
        terrY -= (dy / d) * strength;
        terrCount++;
    }
    if (terrCount > 0) {
        const terrAngle = Math.atan2(terrY, terrX);
        c.heading = angLerp(c.heading, terrAngle, 1.5 * dt);
    }
    c.alarmLevel = Math.max(0, c.alarmLevel - dt * .5);
}

// Wander behavior
function wanderCreature(c, g, dt) {
    c.state = 'wander';
    const time = c.t * .3 + c.perlinOffset;
    const noiseX = perlin.noise(time * .5, c.id * .1);
    const noiseY = perlin.noise(c.id * .1, time * .5);
    const wanderAngle = Math.atan2(noiseY, noiseX);
    const wanderStrength = c.isJuvenile ? 1.8 : 1.0;
    const randomWander = (Math.random() - .5) * wanderStrength * .5;
    c.heading += wanderAngle * .15 + randomWander;
    let sp = g.speed * .55;
    if (g.plan === 'medusa') sp = g.speed * (.15 + Math.max(0, Math.sin(c.t * 2 + c.phase)) * .9);
    else if (g.plan === 'radiolarian') sp = g.speed * .5;
    const circadianPhase = (performance.now() * .0001) % 1;
    const circadianMult = .7 + .3 * Math.sin(circadianPhase * CONFIG.TAU);
    if (c.isJuvenile) sp *= circadianMult * 1.2;
    else sp *= circadianMult;
    moveCreature(c, sp, dt);
}

// Move creature
function moveCreature(c, sp, dt) {
    if (!currentEnv) return;
    const oldX = c.x, oldY = c.y;
    const flow = currentEnv.flow;
    c.x += Math.cos(c.heading) * sp * dt + (Math.random() - .5) * flow * 1.1;
    c.y += Math.sin(c.heading) * sp * dt + (Math.random() - .5) * flow * 1.1;
    const W = safeW(), H = safeH();
    c.x = clamp(c.x, 2, W - 2);
    c.y = clamp(c.y, 2, H - 2);
    const margin = c.g.size + 4;
    const gy = groundYAt(c.x), cy = ceilingYAt(c.x), lx = leftWallXAt(c.y), rx = rightWallXAt(c.y);
    if (c.y > gy - margin) { c.y = Math.max(2, gy - margin); c.heading = angLerp(c.heading, -Math.PI / 2, .65); }
    if (c.y < cy + margin) { c.y = Math.min(H - 2, cy + margin); c.heading = angLerp(c.heading, Math.PI / 2, .65); }
    if (c.x < lx + margin) { c.x = Math.max(2, lx + margin); c.heading = angLerp(c.heading, 0, .65); }
    if (c.x > rx - margin) { c.x = Math.min(W - 2, rx - margin); c.heading = angLerp(c.heading, Math.PI, .65); }
    if (!isInWater(c.x, c.y)) {
        if (isInWater(oldX, oldY)) { c.x = oldX; c.y = oldY; c.heading += Math.PI * .5; }
        else {
            const rng = new Rand((Date.now() & 0xffffffff) >>> 0);
            const pos = findWaterPos(rng);
            c.x = pos.x; c.y = pos.y;
            c.hist.length = 0;
        }
    }
    const moved = Math.hypot(c.x - oldX, c.y - oldY), expected = Math.max(.2, sp * dt);
    if (moved < expected * .25) {
        c.stuckT += dt;
        if (c.stuckT > .28) {
            c.stuckT = 0;
            c.detourT = Math.max(c.detourT, .75 + Math.random() * .85);
            c.heading += (Math.random() < .5 ? -1 : 1) * (Math.PI * .45 + Math.random() * .7);
            c.target = null; c.state = 'detour';
        }
    } else c.stuckT = 0;
    // Worm trail
    if (c.g.plan === 'worm') {
        const h = c.hist, lp = h[h.length - 1];
        if (!lp || Math.hypot(c.x - lp.x, c.y - lp.y) > 1.6) {
            h.push({ x: c.x, y: c.y });
            while (h.length > 60) h.shift();
        }
    }
}

// Mutate creature genome
function mutateCreatureGenome(g) {
    g.size = clamp(g.size * (.92 + Math.random() * .16), 1.2, 12);
    g.speed = clamp(g.speed * (.92 + Math.random() * .16), 3, 80);
    g.sense = clamp(g.sense * (.92 + Math.random() * .16), 26, 260);
    g.metab = clamp(g.metab * (.94 + Math.random() * .12), .55, 1.5);
    g.aggression = clamp(g.aggression + (Math.random() - .5) * .14, 0, 1);
    g.hue = (g.hue + Math.floor((Math.random() - .5) * 28) + 360) % 360;
    if (Math.random() < .05) g.size *= 2.5;
    g.size = clamp(g.size, 1.2, 22);
}
