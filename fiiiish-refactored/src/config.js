/**
 * Configuration and Constants
 * Biome definitions, archetypes, richness presets, and DOM references
 */

"use strict";

// Biome definitions
const BIOME_DEFS = {
    surface: { name: 'Sunlit Shallows', yMin: 0, yMax: .32 },
    reef: { name: 'Twilight Reef', yMin: .32, yMax: .72 },
    abyss: { name: 'Abyssal Vents', yMin: .72, yMax: 1 }
};

// Get biome at Y position
function getBiomeAt(y) {
    const r = y / safeH();
    return r < .32 ? 'surface' : r < .72 ? 'reef' : 'abyss';
}

// Richness presets
const RICHNESS_PRESETS = { restricted: .05, lean: .28, balanced: .52, rich: .76, lush: .94 };
const RICHNESS_LABELS = { restricted: 'Restricted', lean: 'Lean', balanced: 'Balanced', rich: 'Rich', lush: 'Lush' };

// Default plant genes
const DEFAULT_GENES = {
    height: [90, 35], thickness: [4.5, 2], flex: [.5, .2], branchProb: [.35, .18],
    maxDepth: [2.4, .9], branchAngle: [.55, .25], curl: [.2, .15], symmetry: [0, .5],
    leafDensity: [.4, .2], leafSize: [6.5, 2.5], leafAspect: [1, .4], buoyancy: [.25, .2],
    glow: [.08, .08], translucency: [.4, .25], hue: [160, 70], sat: [55, 25]
};

// Plant archetypes with environment-based weights
const ARCHETYPES = [
    { id: 'flow_streamliner', weight: e => .12 + e.flow * 1.3 + (1 - e.depth) * .12, bodyPlan: 'rooted', genes: { height: [75, 26], thickness: [4, 1.8], flex: [.86, .08], branchProb: [.18, .1], maxDepth: [1.8, .7], branchAngle: [.32, .14], curl: [.12, .08], leafDensity: [.22, .12], leafSize: [6.5, 2.2], buoyancy: [.14, .1], glow: [.04, .04], hue: [170, 45] } },
    { id: 'phototropic_canopy', weight: e => .1 + e.light * 1.05 + (1 - e.flow) * .45 + e.nutrients * .25, bodyPlan: 'rooted', genes: { height: [150, 55], thickness: [5.5, 2.5], flex: [.52, .16], branchProb: [.42, .16], maxDepth: [3.1, .9], branchAngle: [.7, .24], curl: [.18, .12], leafDensity: [.62, .18], leafSize: [9, 3.2], buoyancy: [.3, .16], glow: [.06, .06], hue: [130, 50] } },
    { id: 'deep_sparse', weight: e => .08 + e.depth * 1.15 + (1 - e.light) * .65 + e.toxicity * .12, bodyPlan: 'rooted', genes: { height: [120, 60], thickness: [2.8, 1.2], flex: [.65, .18], branchProb: [.2, .12], maxDepth: [2.5, .9], branchAngle: [.45, .18], curl: [.35, .2], leafDensity: [.16, .1], leafSize: [4.5, 1.8], buoyancy: [.2, .14], glow: [.22, .16], translucency: [.65, .2], hue: [205, 55] } },
    { id: 'floating_mat', weight: e => .07 + (1 - e.flow) * .7 + e.nutrients * .8 + e.light * .3, bodyPlan: 'floating', genes: { height: [70, 30], thickness: [3.2, 1.5], flex: [.75, .14], branchProb: [.55, .18], maxDepth: [2.8, .9], branchAngle: [1.05, .25], curl: [.32, .18], leafDensity: [.72, .18], leafSize: [7.5, 2.8], buoyancy: [.75, .15], glow: [.1, .08], hue: [150, 55] } },
    { id: 'crevice_clinger', weight: e => .1 + e.alienness * .75 + e.flow * .35 + (1 - e.light) * .3, bodyPlan: 'rooted', genes: { height: [70, 32], thickness: [3.4, 1.6], flex: [.7, .16], branchProb: [.35, .16], maxDepth: [2.8, .9], branchAngle: [.78, .26], curl: [.42, .2], leafDensity: [.36, .16], leafSize: [5.8, 2.4], buoyancy: [.22, .14], glow: [.2, .16], hue: [190, 60] } },
    { id: 'toxic_alien', weight: e => .05 + e.toxicity * .9 + e.alienness * 1.1 + e.depth * .15, bodyPlan: 'rooted', genes: { height: [95, 50], thickness: [4.6, 2.4], flex: [.6, .2], branchProb: [.38, .18], maxDepth: [3.2, 1], branchAngle: [.85, .3], curl: [.65, .22], leafDensity: [.36, .18], leafSize: [6.5, 2.8], buoyancy: [.45, .2], glow: [.5, .22], translucency: [.65, .2], hue: [285, 75] } }
];

// Map archetype to home biome
function biomeForArch(id) {
    if (['floating_mat', 'flow_streamliner'].includes(id)) return 'surface';
    if (['deep_sparse', 'toxic_alien'].includes(id)) return 'abyss';
    return 'reef';
}

// Nutrition hue offset
function nutritionHueOffset(n) {
    return n === 'chemo' ? 42 : n === 'detritus' ? 18 : n === 'filter' ? 10 : n === 'mixotroph' ? 14 : 0;
}

// DOM element references
const DOM = {};
[
    ['canvas', 'ecosystem'], ['toggleUi', 'toggleUi'], ['ui', 'ui'],
    ['seed', 'seed'], ['randomSeed', 'randomSeed'], ['richnessMode', 'richnessMode'], ['richnessInfo', 'richnessInfo'],
    ['plants', 'plants'], ['plantsVal', 'plantsVal'], ['mini', 'mini'], ['miniVal', 'miniVal'],
    ['grass', 'grass'], ['grassVal', 'grassVal'], ['fauna', 'fauna'], ['faunaVal', 'faunaVal'],
    ['fish', 'fish'], ['fishVal', 'fishVal'],
    ['depth', 'depth'], ['depthVal', 'depthVal'], ['flow', 'flow'], ['flowVal', 'flowVal'],
    ['light', 'light'], ['lightVal', 'lightVal'], ['nutrients', 'nutrients'], ['nutrientsVal', 'nutrientsVal'],
    ['toxicity', 'toxicity'], ['toxicityVal', 'toxicityVal'], ['alienness', 'alienness'], ['aliennessVal', 'aliennessVal'],
    ['mutation', 'mutation'], ['mutationVal', 'mutationVal'],
    ['fishMinLen', 'fishMinLen'], ['fishMinLenVal', 'fishMinLenVal'],
    ['fishMaxLen', 'fishMaxLen'], ['fishMaxLenVal', 'fishMaxLenVal'],
    ['fishMinWidth', 'fishMinWidth'], ['fishMinWidthVal', 'fishMinWidthVal'],
    ['fishMaxWidth', 'fishMaxWidth'], ['fishMaxWidthVal', 'fishMaxWidthVal'],
    ['pixel', 'pixel'], ['pixelVal', 'pixelVal'], ['autoRegen', 'autoRegen'], ['regen', 'regen'],
    ['statPlants', 'statPlants'], ['statFloat', 'statFloat'], ['statCreat', 'statCreat'],
    ['statFish', 'statFish'], ['statKills', 'statKills'], ['hover', 'hover']
].forEach(p => { DOM[p[0]] = document.getElementById(p[1]); });

// Canvas contexts
const displayCtx = DOM.canvas.getContext('2d');
const renderCanvas = document.createElement('canvas');
let ctx = renderCanvas.getContext('2d');
const terrainCanvas = document.createElement('canvas');
const terrainCtx = terrainCanvas.getContext('2d');
const causticCanvas = document.createElement('canvas');
const causticCtx = causticCanvas.getContext('2d');

// Global state arrays
let plants = [], floaters = [], grasses = [], creatures = [], creatureSpecies = [], fishes = [], fishSpecies = [], detritus = [];
let currentEnv = null, terrain = null, worldKills = 0;
const SWAY_OUT = [0, 0, 0];

// Camera and interaction state
const camera = { x: 0, y: 0, zoom: 1 };
let isDragging = false, lastMouse = { x: 0, y: 0 }, hoveredCreature = null;
