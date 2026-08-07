/**
 * Plants - Procedural flora generation with phenotypes
 */

"use strict";

// Plant archetypes with weights based on environment
const ARCHETYPES = [
    { id: 'flow_streamliner', weight: e => .12 + e.flow * 1.3 + (1 - e.depth) * .12, bodyPlan: 'rooted',
      genes: { height: [75, 26], thickness: [4, 1.8], flex: [.86, .08], branchProb: [.18, .1], maxDepth: [1.8, .7],
               branchAngle: [.32, .14], curl: [.12, .08], leafDensity: [.22, .12], leafSize: [6.5, 2.2],
               buoyancy: [.14, .1], glow: [.04, .04], hue: [170, 45] } },
    { id: 'phototropic_canopy', weight: e => .1 + e.light * 1.05 + (1 - e.flow) * .45 + e.nutrients * .25, bodyPlan: 'rooted',
      genes: { height: [150, 55], thickness: [5.5, 2.5], flex: [.52, .16], branchProb: [.42, .16], maxDepth: [3.1, .9],
               branchAngle: [.7, .24], curl: [.18, .12], leafDensity: [.62, .18], leafSize: [9, 3.2],
               buoyancy: [.3, .16], glow: [.06, .06], hue: [130, 50] } },
    { id: 'deep_sparse', weight: e => .08 + e.depth * 1.15 + (1 - e.light) * .65 + e.toxicity * .12, bodyPlan: 'rooted',
      genes: { height: [120, 60], thickness: [2.8, 1.2], flex: [.65, .18], branchProb: [.2, .12], maxDepth: [2.5, .9],
               branchAngle: [.45, .18], curl: [.35, .2], leafDensity: [.16, .1], leafSize: [4.5, 1.8],
               buoyancy: [.2, .14], glow: [.22, .16], translucency: [.65, .2], hue: [205, 55] } },
    { id: 'floating_mat', weight: e => .07 + (1 - e.flow) * .7 + e.nutrients * .8 + e.light * .3, bodyPlan: 'floating',
      genes: { height: [70, 30], thickness: [3.2, 1.5], flex: [.75, .14], branchProb: [.55, .18], maxDepth: [2.8, .9],
               branchAngle: [1.05, .25], curl: [.32, .18], leafDensity: [.72, .18], leafSize: [7.5, 2.8],
               buoyancy: [.75, .15], glow: [.1, .08], hue: [150, 55] } },
    { id: 'crevice_clinger', weight: e => .1 + e.alienness * .75 + e.flow * .35 + (1 - e.light) * .3, bodyPlan: 'rooted',
      genes: { height: [70, 32], thickness: [3.4, 1.6], flex: [.7, .16], branchProb: [.35, .16], maxDepth: [2.8, .9],
               branchAngle: [.78, .26], curl: [.42, .2], leafDensity: [.36, .16], leafSize: [5.8, 2.4],
               buoyancy: [.22, .14], glow: [.2, .16], hue: [190, 60] } },
    { id: 'toxic_alien', weight: e => .05 + e.toxicity * .9 + e.alienness * 1.1 + e.depth * .15, bodyPlan: 'rooted',
      genes: { height: [95, 50], thickness: [4.6, 2.4], flex: [.6, .2], branchProb: [.38, .18], maxDepth: [3.2, 1],
               branchAngle: [.85, .3], curl: [.65, .22], leafDensity: [.36, .18], leafSize: [6.5, 2.8],
               buoyancy: [.45, .2], glow: [.5, .22], translucency: [.65, .2], hue: [285, 75] } }
];

// Default gene ranges
const DEFAULT_GENES = {
    height: [90, 35], thickness: [4.5, 2], flex: [.5, .2], branchProb: [.35, .18],
    maxDepth: [2.4, .9], branchAngle: [.55, .25], curl: [.2, .15], symmetry: [0, .5],
    leafDensity: [.4, .2], leafSize: [6.5, 2.5], leafAspect: [1, .4],
    buoyancy: [.25, .2], glow: [.08, .08], translucency: [.4, .25], hue: [160, 70], sat: [55, 25]
};

// Biome definitions
const BIOME_DEFS = {
    surface: { name: 'Sunlit Shallows', yMin: 0, yMax: .32 },
    reef: { name: 'Twilight Reef', yMin: .32, yMax: .72 },
    abyss: { name: 'Abyssal Vents', yMin: .72, yMax: 1 }
};

// Richness presets
const RICHNESS_PRESETS = { restricted: .05, lean: .28, balanced: .52, rich: .76, lush: .94 };
const RICHNESS_LABELS = { restricted: 'Restricted', lean: 'Lean', balanced: 'Balanced', rich: 'Rich', lush: 'Lush' };

// Get biome at Y position
function getBiomeAt(y) {
    const r = y / safeH();
    return r < .32 ? 'surface' : r < .72 ? 'reef' : 'abyss';
}

// Calculate richness from seed
function seedRichness(seed) {
    const r = new Rand((seed >>> 0) ^ 0x9e3779b9), cat = r.next(), jit = r.next();
    if (cat < .22) return { value: clamp(.04 + jit * .14, 0, 1), label: 'Restricted' };
    if (cat < .44) return { value: clamp(.24 + jit * .14, 0, 1), label: 'Lean' };
    if (cat < .72) return { value: clamp(.45 + jit * .14, 0, 1), label: 'Balanced' };
    if (cat < .9) return { value: clamp(.65 + jit * .16, 0, 1), label: 'Rich' };
    return { value: clamp(.86 + jit * .12, 0, 1), label: 'Lush' };
}

// Get richness value
function getRichness(seed, mode) {
    if (mode === 'auto') return seedRichness(seed);
    return { value: RICHNESS_PRESETS[mode] || .5, label: RICHNESS_LABELS[mode] || 'Custom' };
}

// Choose nutrition type
function chooseNutrition(arch, env, rng) {
    return rng.pickWeighted([
        { item: 'photo', w: .55 + env.light * .85 + (arch.id === 'phototropic_canopy' ? 1.15 : 0) },
        { item: 'mixotroph', w: .22 + env.alienness * .35 + env.nutrients * .25 },
        { item: 'chemo', w: .08 + env.toxicity * .7 + env.nutrients * .38 + env.depth * .3 + env.alienness * .55 + (arch.id === 'toxic_alien' ? .9 : 0) },
        { item: 'detritus', w: .08 + env.nutrients * .55 + env.flow * .3 + (1 - env.light) * .45 + (arch.id === 'floating_mat' ? .35 : 0) },
        { item: 'filter', w: .06 + env.flow * .75 + env.nutrients * .35 + (1 - env.light) * .18 + (arch.id === 'flow_streamliner' ? .55 : 0) }
    ]);
}

// Choose size strategy
function chooseSizeStrategy(nut, arch, env, rng) {
    if (rng.chance(.12 + env.light * .18 + (arch.id === 'phototropic_canopy' ? .16 : 0))) return 'compact';
    if (rng.chance(.1 + (nut === 'chemo' ? .18 : 0) + (nut === 'filter' ? .14 : 0) + (arch.id === 'deep_sparse' ? .24 : 0))) return 'reach';
    if (rng.chance(.1 + (nut === 'detritus' ? .18 : 0) + (nut === 'mixotroph' ? .14 : 0) + (arch.id === 'floating_mat' ? .18 : 0))) return 'bulk';
    return 'balanced';
}

// Nutrition hue offset
function nutritionHueOffset(n) {
    return n === 'chemo' ? 42 : n === 'detritus' ? 18 : n === 'filter' ? 10 : n === 'mixotroph' ? 14 : 0;
}

// Make anchor weights
function makeAnchorWeights(archId, bodyPlan, env, rng) {
    if (bodyPlan === 'floating') return { floating: 1 };
    let g = 1, l = .22, r = .22, c = .05;
    if (archId === 'crevice_clinger') { g = .45; l = 1.15; r = 1.15; c = .35; }
    else if (archId === 'toxic_alien') { g = .8; l = .7; r = .7; c = .22; }
    else if (archId === 'deep_sparse') { g = 1.2; l = .35; r = .35; c = .1; }
    else if (archId === 'flow_streamliner') { g = 1.35; l = .14; r = .14; c = .02; }
    const wb = .35 + env.alienness * .55 + env.richness * .3 + rng.next() * .12;
    l *= wb; r *= wb; c *= .3 + env.alienness * .65 + rng.next() * .1;
    return { ground: g, leftWall: l, rightWall: r, ceiling: c };
}

// Pick anchor point
function pickAnchor(w, rng) {
    const items = [];
    for (const k in w) items.push({ item: k, w: Math.max(0, w[k]) });
    return rng.pickWeighted(items);
}

// Generate species pool
function generateSpeciesPool(env) {
    const count = clamp(Math.floor(lerp(5, 30, env.richness)), 3, 30);
    const pool = [];
    for (let i = 0; i < count; i++) {
        const br = new Rand((env.seed ^ (0x9e3779b9 + i * 104729)) >>> 0);
        const arch = br.pickWeighted(ARCHETYPES.map(a => ({ item: a, w: Math.max(0, a.weight(env)) + br.next() * .18 })));
        const genome = { bodyPlan: arch.bodyPlan || 'rooted' };
        for (const key in CONFIG.PLANT_LIMITS) {
            const [min, max] = CONFIG.PLANT_LIMITS[key];
            const dist = (arch.genes && arch.genes[key]) || DEFAULT_GENES[key];
            genome[key] = br.gauss(dist[0], dist[1], min, max);
        }
        const blueprint = { maxDepth: genome.maxDepth, branchAngle: genome.branchAngle, curl: genome.curl,
                           branchProb: genome.branchProb, symmetry: genome.symmetry };
        const aw = makeAnchorWeights(arch.id, genome.bodyPlan, env, br);
        const pa = pickAnchor(aw, br);
        const vc = clamp(.06 + env.alienness * .18 + (arch.id === 'crevice_clinger' ? .28 : 0) + (pa === 'ground' ? .04 : .2), 0, .8);
        const nut = chooseNutrition(arch, env, br);
        const ss = chooseSizeStrategy(nut, arch, env, br);
        const comp = ss === 'compact' ? br.range(.55, .95) : br.range(0, .22);
        pool.push({
            id: i, archetypeId: arch.id, genome, blueprint, anchorWeights: aw, preferredAnchor: pa,
            vineChance: vc, abundance: br.range(.6, 1.7) * lerp(.7, 1.35, env.richness),
            patchRadius: br.range(.05, .2), preferredFloatT: br.range(.2, .7),
            nutrition: nut, sizeStrategy: ss, compactness: comp, homeBiome: biomeForArch(arch.id)
        });
    }
    return pool;
}

// Get biome for archetype
function biomeForArch(id) {
    if (['floating_mat', 'flow_streamliner'].includes(id)) return 'surface';
    if (['deep_sparse', 'toxic_alien'].includes(id)) return 'abyss';
    return 'reef';
}

// Generate patches
function generatePatches(env, pool) {
    const pr = new Rand((env.seed ^ 0x7a7c4e5) >>> 0);
    const bp = Math.min(pool.length, Math.max(4, env.plants)), ep = Math.floor(env.plants / 8);
    const pc = clamp(bp + ep, 1, 70);
    const patches = [], si = pool.map(s => ({ item: s, w: s.abundance }));
    if (pc >= pool.length) {
        for (const sp of pool) patches.push(makePatch(env, sp, pr));
    } else {
        for (let i = 0; i < pc; i++) patches.push(makePatch(env, pr.pickWeighted(si), pr));
    }
    let extra = pc - patches.length;
    while (extra > 0) { patches.push(makePatch(env, pr.pickWeighted(si), pr)); extra--; }
    return patches;
}

// Make a patch
function makePatch(env, species, rng) {
    const W = safeW(), H = safeH();
    const radius = Math.max(18, species.patchRadius * Math.min(W, H) * rng.range(.7, 1.3));
    const biome = BIOME_DEFS[species.homeBiome || 'reef'];
    let yMin = H * biome.yMin + 30, yMax = H * biome.yMax - 30;
    if (yMax <= yMin) { yMin = H * .3; yMax = H * .7; }
    let anchor = species.preferredAnchor;
    if (species.genome.bodyPlan !== 'floating' && rng.chance(.25))
        anchor = pickAnchor(species.anchorWeights, rng);
    let cx = W * .5, cy = H * .5;
    if (anchor === 'floating') {
        cx = rng.range(W * .1, W * .9);
        cy = lerp(yMin, Math.min(yMax, H * .4), species.preferredFloatT) + rng.range(-H * .04, H * .04);
    } else if (anchor === 'ground') {
        cx = rng.range(W * .08, W * .92);
        cy = clamp(groundYAt(cx), yMin, yMax);
    } else if (anchor === 'leftWall') {
        cy = rng.range(yMin, yMax);
        cx = leftWallXAt(cy) + radius * .08;
    } else if (anchor === 'rightWall') {
        cy = rng.range(yMin, yMax);
        cx = rightWallXAt(cy) - radius * .08;
    } else if (anchor === 'ceiling') {
        cx = rng.range(W * .1, W * .9);
        cy = clamp(ceilingYAt(cx), yMin, yMax);
    }
    return { species, anchor, cx, cy, radius, weight: species.abundance * rng.range(.75, 1.35) };
}

// Place at anchor
function placeAtAnchor(anchor, cx, cy, radius, rng, bodyPlan, pheno) {
    const W = safeW(), H = safeH();
    const out = { anchor, baseAngle: -Math.PI / 2, targetAngle: -Math.PI / 2, surfaceScale: 1 };
    if (bodyPlan === 'floating' || anchor === 'floating') {
        out.anchor = 'floating';
        let x = cx + rng.gauss(0, radius * .3), y = cy + rng.gauss(0, radius * .22);
        y = clamp(y, Math.max(18, ceilingYAt(x) + 18), Math.max(19, groundYAt(x) - 22));
        const lx = leftWallXAt(y) + 14, rx = rightWallXAt(y) - 14;
        if (rx > lx) x = clamp(x, lx, rx); else x = W * .5;
        out.x = x; out.y = y;
        out.baseAngle = rng.range(0, CONFIG.TAU);
        out.targetAngle = out.baseAngle;
        out.surfaceScale = 1;
        return out;
    }
    if (anchor === 'ground') {
        let lX = leftWallXAt(H * .97) + 14, rX = rightWallXAt(H * .97) - 14;
        if (rX <= lX) { lX = W * .25; rX = W * .75; }
        out.x = clamp(cx + rng.gauss(0, radius * .35), lX, rX);
        out.y = groundYAt(out.x) + rng.range(-1, 4);
        out.baseAngle = -Math.PI / 2;
        out.targetAngle = -Math.PI / 2 + (pheno ? pheno.currentLean : 0);
        out.surfaceScale = 1;
    } else if (anchor === 'leftWall') {
        out.y = clamp(cy + rng.gauss(0, radius * .35), H * .14, H * .96);
        out.x = leftWallXAt(out.y) + rng.range(-2, 4);
        out.baseAngle = 0;
        out.targetAngle = rng.range(-.55, .35);
        out.surfaceScale = .6;
    } else if (anchor === 'rightWall') {
        out.y = clamp(cy + rng.gauss(0, radius * .35), H * .14, H * .96);
        out.x = rightWallXAt(out.y) + rng.range(-4, 2);
        out.baseAngle = Math.PI;
        out.targetAngle = Math.PI + rng.range(-.55, .35);
        out.surfaceScale = .6;
    } else {
        let lX = leftWallXAt(H * .06) + 18, rX = rightWallXAt(H * .06) - 18;
        if (rX <= lX) { lX = W * .3; rX = W * .7; }
        out.x = clamp(cx + rng.gauss(0, radius * .35), lX, rX);
        out.y = ceilingYAt(out.x) + rng.range(-1, 3);
        out.baseAngle = Math.PI / 2;
        out.targetAngle = Math.PI / 2 + rng.range(-.35, .35);
        out.surfaceScale = .52;
    }
    return out;
}

// Plant class
class Plant {
    constructor(env, worldSeed, index, species, patch) {
        this.env = env;
        this.species = species;
        this.patch = patch;
        this.rng = new Rand((worldSeed + index * 7919 + env.plants * 13 + ((species && species.id) || 0) * 101) >>> 0);
        this.anchor = 'ground';
        this.baseAngle = -Math.PI / 2;
        this.targetAngle = -Math.PI / 2;
        this.surfaceScale = 1;
        this.isVine = false;
        if (species) {
            this.archetype = { id: species.archetypeId, bodyPlan: species.genome.bodyPlan };
            this.genome = { ...species.genome };
            Object.assign(this.genome, species.blueprint);
            this.nutrition = species.nutrition || 'photo';
            this.sizeStrategy = species.sizeStrategy || 'balanced';
            this.compactness = species.compactness || 0;
        } else {
            this.selectArchetype();
            this.sampleGenome();
            this.nutrition = chooseNutrition(this.archetype, this.env, this.rng);
            this.sizeStrategy = chooseSizeStrategy(this.nutrition, this.archetype, this.env, this.rng);
            this.compactness = this.sizeStrategy === 'compact' ? this.rng.range(.55, .95) : this.rng.range(0, .22);
        }
        this.mutateGenome();
        this.solvePhenotype();
        this.place();
        this.build();
    }

    selectArchetype() {
        this.archetype = this.rng.pickWeighted(ARCHETYPES.map(a => ({
            item: a, w: Math.max(0, a.weight(this.env)) + this.rng.next() * .18
        })));
    }

    sampleGenome() {
        this.genome = { bodyPlan: this.archetype.bodyPlan || 'rooted' };
        for (const k in CONFIG.PLANT_LIMITS) {
            const [min, max] = CONFIG.PLANT_LIMITS[k];
            const dist = (this.archetype.genes && this.archetype.genes[k]) || DEFAULT_GENES[k];
            this.genome[k] = this.rng.gauss(dist[0], dist[1], min, max);
        }
    }

    mutateGenome() {
        const m = this.env.mutation;
        if (m <= 0) return;
        const bk = ['maxDepth', 'branchAngle', 'curl', 'branchProb', 'symmetry'];
        for (const k in CONFIG.PLANT_LIMITS) {
            if (this.species && bk.includes(k)) continue;
            if (this.rng.chance(m * .55)) {
                const [min, max] = CONFIG.PLANT_LIMITS[k];
                this.genome[k] = clamp(this.genome[k] + this.rng.gauss(0, (max - min) * .06 * m), min, max);
            }
        }
    }

    solvePhenotype() {
        const g = this.genome, e = this.env, rich = typeof e.richness === 'number' ? e.richness : .5;
        const nut = this.nutrition || 'photo', strat = this.sizeStrategy || 'balanced', comp = clamp(this.compactness || 0, 0, 1);
        const photo = nut === 'photo' || nut === 'mixotroph';
        const le = clamp(e.light, 0, 1), ce = clamp(e.nutrients * .35 + e.toxicity * .3 + e.depth * .2 + e.flow * .15, 0, 1),
              de = clamp(e.nutrients * .38 + e.flow * .34 + (1 - e.light) * .28, 0, 1),
              fe = clamp(e.flow * .55 + e.nutrients * .35 + (1 - e.depth) * .1, 0, 1);
        let energy = .5;
        if (nut === 'photo') energy = le;
        else if (nut === 'mixotroph') energy = clamp(le * .6 + Math.max(ce, de) * .55, 0, 1);
        else if (nut === 'chemo') energy = ce;
        else if (nut === 'detritus') energy = de;
        else if (nut === 'filter') energy = fe;
        const eq = clamp(energy * .78 + rich * .22, 0, 1), stress = clamp(1 - eq, 0, 1);
        let ll = photo ? lerp(.28, 1.3, e.light) : lerp(.9, 1.08, 1 - e.light);
        let dl = photo ? lerp(1.18, .42, e.depth) : (nut === 'chemo' ? lerp(.88, 1.22, e.depth) : lerp(1.05, .82, e.depth));
        let nl = photo ? lerp(.55, 1.35, e.nutrients) : lerp(.75, 1.35, e.nutrients);
        let rf = 1, bf = 1;
        if (strat === 'reach') { rf = lerp(1, 2.6, stress); bf = lerp(1, .55, stress); }
        else if (strat === 'bulk') { rf = lerp(1, .68, stress); bf = lerp(1, 2.4, stress); }
        else if (strat === 'compact') { rf = lerp(.82, .42, comp); bf = lerp(1, 1.18, comp); }
        else { rf = lerp(.95, 1.35, stress * .45); bf = lerp(.95, 1.25, stress * .35); }
        const chp = lerp(1, .28, comp);
        const p = {};
        const maxH = Math.max(90, safeH() * (strat === 'reach' ? .95 : .68));
        p.height = clamp(g.height * ll * dl * nl * lerp(.7, 1.22, rich) * rf * chp, 14, maxH);
        p.radius = g.bodyPlan === 'floating' ? p.height * clamp(.34 * bf, .22, .8) : p.height;
        p.thickness = clamp(g.thickness * lerp(.62, 1.22, e.nutrients) * lerp(.85, 1.12, rich) * bf, .4, 16);
        p.flex = clamp(g.flex * .62 + e.flow * .44, 0, 1);
        p.branchProb = clamp(g.branchProb * lerp(.45, 1.3, e.nutrients) * lerp(1.05, .55, e.flow) * lerp(.55, 1.45, rich) *
                            (strat === 'bulk' ? 1.18 : 1) * (strat === 'reach' ? .82 : 1), 0, 1);
        p.maxDepth = clamp(Math.round(g.maxDepth + (rich - .5) + (strat === 'bulk' ? .5 : 0) - comp * .7), 1, 4);
        p.branchAngle = g.branchAngle;
        p.curl = clamp(g.curl * .55 + e.alienness * .45, 0, 1);
        p.leafDensity = clamp(g.leafDensity * lerp(.35, 1.25, photo ? e.light : eq) * lerp(1.12, .5, e.flow) *
                             lerp(.42, 1.62, rich) * (strat === 'compact' ? lerp(1, 1.45, comp) : 1), 0, 1);
        p.leafSize = g.leafSize * lerp(.55, 1.25, photo ? e.light : eq) * lerp(1.15, .65, e.flow) * lerp(.68, 1.22, rich) *
                    (strat === 'bulk' ? lerp(1, 1.75, stress) : 1) * (strat === 'reach' ? lerp(1, .72, stress) : 1);
        const lb = g.bodyPlan === 'floating' ? p.radius : p.height;
        const mlb = clamp(lb * .085 + rich * 2, 1.8, 12.5);
        const ml = clamp(mlb * (strat === 'bulk' ? lerp(1, 1.55, stress) : 1), 1.8, 22);
        p.leafSize = clamp(p.leafSize, 1.1, ml);
        p.leafAspect = clamp(g.leafAspect, .2, 2.4);
        p.buoyancy = clamp(g.buoyancy * lerp(1.1, .7, e.depth) * lerp(.85, 1.15, rich), 0, 1);
        p.glow = clamp(g.glow * .36 + e.alienness * .42 + (1 - e.light) * .22 + e.toxicity * .1 + rich * .06 +
                      (nut === 'chemo' ? .1 : 0), 0, 1);
        p.translucency = g.translucency;
        p.currentLean = e.flow * lerp(.12, .9, p.flex) * (g.bodyPlan === 'rooted' ? 1 : .25);
        let h = g.hue + e.depth * 65 + e.toxicity * e.alienness * 125 + nutritionHueOffset(nut);
        h %= 360; if (h < 0) h += 360;
        p.hue = h;
        p.baseSat = clamp(g.sat * .55 + e.alienness * 22 + rich * 8, 5, 100);
        p.baseLight = clamp(9 + rich * 4 - e.depth * 15 + p.glow * 16 + (photo ? e.light * 6 : 0), 4, 82);
        p.baseAlpha = clamp(.42 + (1 - p.translucency) * .42, .22, .94);
        p.phase = this.rng.range(0, CONFIG.TAU);
        p.swaySpeed = lerp(.45, 1.5, e.flow) + p.glow * .2;
        this.phenotype = p;
    }

    chooseAnchor() {
        const e = this.env;
        const w = .16 + e.alienness * .18 + e.richness * .1 + e.flow * .05;
        const c = .02 + e.alienness * .06 + (1 - e.light) * .02;
        this.anchor = this.rng.pickWeighted([
            { item: 'ground', w: 1 }, { item: 'leftWall', w },
            { item: 'rightWall', w }, { item: 'ceiling', w: c }
        ]);
    }

    place() {
        if (this.patch) this.placeFromPatch(); else this.placeWild();
        this.applyVineLogic();
        this.applyZScaleAndCaps();
    }

    placeFromPatch() {
        const p = this.patch;
        const pl = placeAtAnchor(p.anchor, p.cx, p.cy, p.radius, this.rng, this.genome.bodyPlan, this.phenotype);
        this.anchor = pl.anchor; this.x = pl.x; this.y = pl.y;
        this.baseAngle = pl.baseAngle; this.targetAngle = pl.targetAngle; this.surfaceScale = pl.surfaceScale;
    }

    placeWild() {
        const W = safeW(), H = safeH();
        if (this.genome.bodyPlan === 'floating') {
            const pl = placeAtAnchor('floating', this.rng.range(W * .1, W * .9), this.rng.range(H * .16, H * .58),
                                    40, this.rng, this.genome.bodyPlan, this.phenotype);
            this.anchor = pl.anchor; this.x = pl.x; this.y = pl.y;
            this.baseAngle = pl.baseAngle; this.targetAngle = pl.targetAngle; this.surfaceScale = pl.surfaceScale;
            return;
        }
        this.chooseAnchor();
        const pl = placeAtAnchor(this.anchor, W * .5, H * .5, Math.min(W, H) * .42,
                                this.rng, this.genome.bodyPlan, this.phenotype);
        this.x = pl.x; this.y = pl.y;
        this.baseAngle = pl.baseAngle; this.targetAngle = pl.targetAngle; this.surfaceScale = pl.surfaceScale;
    }

    applyVineLogic() {
        if (this.genome.bodyPlan === 'floating') { this.isVine = false; return; }
        const e = this.env, rich = typeof e.richness === 'number' ? e.richness : .5;
        let vc;
        if (this.species) {
            vc = this.species.vineChance;
        } else {
            const ab = this.archetype && (this.archetype.id === 'crevice_clinger' || this.archetype.id === 'toxic_alien') ? .18 : .05;
            const avb = this.anchor === 'ground' ? .08 : this.anchor === 'ceiling' ? .2 : .26;
            vc = clamp(.08 + e.alienness * .2 + rich * .1 + ab + avb, 0, .75);
        }
        this.isVine = this.rng.chance(vc);
        if (!this.isVine) return;
        const p = this.phenotype;
        if (this.anchor === 'leftWall' || this.anchor === 'rightWall') {
            const v = this.rng.chance(.62) ? -Math.PI / 2 : Math.PI / 2;
            this.baseAngle = v + this.rng.range(-.55, .55);
            this.targetAngle = v + this.rng.range(-.28, .28);
        } else if (this.anchor === 'ceiling') {
            const h = this.rng.chance(.5) ? 0 : Math.PI;
            this.baseAngle = h + this.rng.range(-.45, .45);
            this.targetAngle = h + this.rng.range(-.25, .25);
        } else {
            const h = this.rng.chance(.5) ? 0 : Math.PI;
            const up = this.rng.chance(.65);
            this.baseAngle = h + this.rng.range(-.35, .35);
            this.targetAngle = h + (up ? this.rng.range(-.85, -.15) : this.rng.range(.1, .65));
        }
        p.height *= lerp(1.05, 1.3, rich);
        p.thickness *= .72;
        p.flex = clamp(p.flex * 1.15, 0, 1);
        p.curl = clamp(p.curl * .55 + .45, 0, 1);
        p.branchProb = clamp(p.branchProb * 1.18, 0, 1);
        p.leafDensity = clamp(p.leafDensity * 1.12, 0, 1);
        p.leafSize *= .85;
        p.maxDepth = clamp(p.maxDepth + 1, 1, 5);
    }

    applyZScaleAndCaps() {
        const W = safeW(), H = safeH();
        this.z = this.rng.range(.65, 1.35);
        this.phenotype.height *= this.z;
        this.phenotype.radius *= this.z;
        this.phenotype.thickness *= this.z;
        if (this.species) {
            const hj = this.rng.range(.94, 1.06);
            this.phenotype.height *= hj;
            this.phenotype.thickness *= this.rng.range(.95, 1.05);
            this.phenotype.leafSize *= this.rng.range(.94, 1.06);
            if (this.genome.bodyPlan === 'floating') this.phenotype.radius *= hj;
        }
        if (this.genome.bodyPlan !== 'floating') {
            this.phenotype.height *= this.surfaceScale;
            this.phenotype.thickness *= Math.sqrt(this.surfaceScale);
            let ml = Infinity;
            if (this.anchor === 'ground') ml = Math.max(24, this.y - ceilingYAt(this.x) - 16);
            else if (this.anchor === 'leftWall') { ml = Math.max(18, rightWallXAt(this.y) - this.x - W * .04); ml = Math.min(ml, W * .36); }
            else if (this.anchor === 'rightWall') { ml = Math.max(18, this.x - leftWallXAt(this.y) - W * .04); ml = Math.min(ml, W * .36); }
            else if (this.anchor === 'ceiling') { ml = Math.max(18, groundYAt(this.x) - this.y - 18); ml = Math.min(ml, H * .34); }
            if (this.isVine) ml *= 1.15;
            if (this.sizeStrategy === 'reach') ml *= 1.25; else if (this.sizeStrategy === 'compact') ml *= .78;
            if (this.phenotype.height > ml) {
                const s = ml / this.phenotype.height;
                this.phenotype.height *= s;
                this.phenotype.thickness *= Math.sqrt(s);
            }
        }
    }

    build() {
        this.segments = []; this.leaves = []; this.buds = [];
        const p = this.phenotype, g = this.genome, rich = typeof this.env.richness === 'number' ? this.env.richness : .5;
        if (g.bodyPlan === 'floating') {
            const arms = Math.max(3, Math.floor(2 + this.rng.range(0, 3) + p.buoyancy * 3 + rich * 3));
            for (let i = 0; i < arms; i++) {
                const a = (i / arms) * CONFIG.TAU + this.rng.range(-.25, .25);
                this.branch(0, 0, a, p.radius * this.rng.range(.35, .72),
                           p.thickness * this.rng.range(.65, 1.05), 0, a);
            }
        } else {
            this.branch(0, 0, this.baseAngle + this.rng.range(-.14, .14),
                       p.height, p.thickness, 0, this.targetAngle + this.rng.range(-.05, .05));
        }
    }

    addLeaf(x, y, angle, rFac) {
        const p = this.phenotype, rng = this.rng;
        const len = clamp(p.leafSize * rng.range(.35, .95), 1, 22);
        const bw = Math.max(.35, (p.leafSize / Math.max(.25, p.leafAspect)) * rng.range(.28, .75));
        this.leaves.push({ x, y, angle, len, width: clamp(Math.min(bw, len * .64), .35, 15), r: rFac });
    }

    addBud(x, y, width, rFac) {
        const p = this.phenotype, e = this.env, rich = typeof e.richness === 'number' ? e.richness : .5;
        this.buds.push({ x, y, r: clamp(width * .34 + p.buoyancy * 1.4 + rich * .4, .45, 4.6), rFac });
    }

    branch(x, y, angle, length, width, depth, targetAngle) {
        if (this.segments.length > 600) return;
        const p = this.phenotype, g = this.genome, e = this.env, rng = this.rng,
              rich = typeof e.richness === 'number' ? e.richness : .5, rs = Math.max(1, p.radius);
        if (length < 3 || width < .3 || depth > p.maxDepth) {
            if (rng.chance(.28 + p.buoyancy * .28 + rich * .12))
                this.addBud(x, y, width, Math.min(1, Math.hypot(x, y) / rs));
            return;
        }
        const segs = Math.max(2, Math.floor(length / Math.max(7, 16 - e.nutrients * 6 - rich * 2)));
        let px = x, py = y, a = angle;
        for (let i = 0; i < segs; i++) {
            const t = i / (segs - 1);
            a -= angleDiff(a, targetAngle) * (.14 - p.curl * .06);
            a += rng.range(-1, 1) * p.curl * (this.isVine ? .3 : .22);
            if (g.bodyPlan === 'rooted') a += e.flow * .004;
            if (this.isVine) {
                if (this.anchor === 'ceiling') a = lerp(a, Math.PI / 2, .04);
                else if (this.anchor === 'leftWall' || this.anchor === 'rightWall') a = lerp(a, Math.PI / 2, .04);
            }
            const step = length / segs, nx = px + Math.cos(a) * step, ny = py + Math.sin(a) * step;
            this.segments.push({
                x1: px, y1: py, x2: nx, y2: ny,
                w: Math.max(.35, width * (1 - t * .42)),
                r1: Math.min(1, Math.hypot(px, py) / rs),
                r2: Math.min(1, Math.hypot(nx, ny) / rs)
            });
            if (rng.chance(p.leafDensity * (this.isVine ? .17 : .14))) {
                const side = rng.chance(.5) ? 1 : -1;
                this.addLeaf(nx, ny, a + side * rng.range(.45, 1.45), Math.min(1, Math.hypot(nx, ny) / rs));
            }
            px = nx; py = ny;
        }
        if (depth < p.maxDepth && rng.chance(p.branchProb)) {
            const count = rng.chance(this.isVine ? .4 : .34) ? 2 : 1;
            for (let b = 0; b < count; b++) {
                const side = g.symmetry > .25 ? (rng.chance(.72) ? 1 : -1) : (b === 0 ? 1 : -1);
                const spread = p.branchAngle * rng.range(.45, this.isVine ? 1.7 : 1.35) * side;
                let cl = length * rng.range(.4, this.isVine ? .74 : .68) * lerp(1.05, .72, e.flow) * lerp(.9, 1.15, rich);
                if (this.isVine) cl *= rng.range(.8, 1.12);
                this.branch(px, py, a + spread, cl, width * rng.range(.48, .74), depth + 1, targetAngle + spread * .25);
            }
        } else {
            if (rng.chance(.2 + p.buoyancy * .35 + rich * .15))
                this.addBud(px, py, width * .85, Math.min(1, Math.hypot(px, py) / rs));
            if (rng.chance(p.leafDensity * (this.isVine ? .38 : .32))) {
                const n = Math.floor(rng.range(1, 3 + rich * 2));
                for (let i = 0; i < n; i++)
                    this.addLeaf(px, py, a + rng.range(-1.25, 1.25), Math.min(1, Math.hypot(px, py) / rs));
            }
        }
    }
}
