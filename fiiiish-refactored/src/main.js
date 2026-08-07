/**
 * Main entry point - Game loop and initialization
 */

"use strict";

// Canvas setup
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });

// Offscreen canvases
const terrainCanvas = document.createElement('canvas');
const terrainCtx = terrainCanvas.getContext('2d');
const renderCanvas = document.createElement('canvas');
const renderCtx = renderCanvas.getContext('2d');
const causticCanvas = document.createElement('canvas');
const causticCtx = causticCanvas.getContext('2d');

// DOM elements
const DOM = {};
['seed', 'plants', 'mini', 'grass', 'fauna', 'fish', 'depth', 'flow', 'light', 
 'nutrients', 'toxicity', 'alienness', 'mutation', 'richnessMode', 'richnessInfo',
 'fishMinLen', 'fishMaxLen', 'fishMinWidth', 'fishMaxWidth'].forEach(id => {
    DOM[id] = document.getElementById(id);
});

// Global state
let terrain = null;
let plants = [];
let floaters = [];
let grasses = [];
let creatures = [];
let fishes = [];
let detritus = [];
let creatureSpecies = [];
let fishSpecies = [];
let currentEnv = null;
let perlin = null;
let paused = false;
let lastTime = 0;
let worldKills = 0;

// Spatial grid for collision detection
const grid = {
    cellSize: 80,
    cells: new Map(),
    clear() { this.cells.clear(); },
    add(obj, x, y, kind) {
        const cx = Math.floor(x / this.cellSize), cy = Math.floor(y / this.cellSize);
        const key = `${cx},${cy}`;
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push({ obj, x, y, kind });
    },
    query(x, y, radius) {
        const results = [];
        const minCx = Math.floor((x - radius) / this.cellSize);
        const maxCx = Math.floor((x + radius) / this.cellSize);
        const minCy = Math.floor((y - radius) / this.cellSize);
        const maxCy = Math.floor((y + radius) / this.cellSize);
        for (let cx = minCx; cx <= maxCx; cx++) {
            for (let cy = minCy; cy <= maxCy; cy++) {
                const key = `${cx},${cy}`;
                const cell = this.cells.get(key);
                if (cell) {
                    for (const e of cell) {
                        if (Math.hypot(e.x - x, e.y - y) <= radius) results.push(e);
                    }
                }
            }
        }
        return results;
    }
};

// Safe dimensions
function safeW() { return canvas.width || window.innerWidth || 800; }
function safeH() { return canvas.height || window.innerHeight || 600; }

// Resize handler
function resizeCanvas() {
    canvas.width = Math.max(1, window.innerWidth || 800);
    canvas.height = Math.max(1, window.innerHeight || 600);
    const pf = pixelFactor();
    renderCanvas.width = Math.max(1, Math.floor(canvas.width / pf));
    renderCanvas.height = Math.max(1, Math.floor(canvas.height / pf));
}

function pixelFactor() {
    return parseFloat(document.getElementById('pixel')?.value || '1');
}

// Initialize
function init() {
    resizeCanvas();
    syncLabels();
    window.addEventListener('resize', resizeCanvas);
    
    // Button handlers
    document.getElementById('regenBtn').addEventListener('click', regenerate);
    document.getElementById('pauseBtn').addEventListener('click', () => {
        paused = !paused;
        document.getElementById('pauseBtn').textContent = paused ? 'Resume (P)' : 'Pause (P)';
    });
    document.getElementById('screenshotBtn').addEventListener('click', takeScreenshot);
    
    // Keyboard shortcuts
    window.addEventListener('keydown', e => {
        if (e.key === 'r' || e.key === 'R') regenerate();
        else if (e.key === 'p' || e.key === 'P') {
            paused = !paused;
            document.getElementById('pauseBtn').textContent = paused ? 'Resume (P)' : 'Pause (P)';
        }
        else if (e.key === 's' || e.key === 'S') takeScreenshot();
    });
    
    // Slider handlers
    ['plants', 'mini', 'grass', 'fauna', 'fish', 'depth', 'flow', 'light', 
     'nutrients', 'toxicity', 'alienness', 'mutation'].forEach(id => {
        const el = DOM[id];
        if (el) {
            el.addEventListener('input', () => {
                syncLabels();
                updateRenderEnv();
            });
        }
    });
    
    DOM.seed?.addEventListener('change', () => { syncLabels(); buildCurrentEnv(); });
    DOM.richnessMode?.addEventListener('change', () => { buildCurrentEnv(); });
    
    // Initial generation
    regenerate();
    
    // Start loop
    requestAnimationFrame(loop);
}

// Main game loop
function loop(time) {
    const dt = Math.min(0.05, (time - lastTime) / 1000);
    lastTime = time;
    
    if (!paused && currentEnv) {
        update(dt, time / 1000);
    }
    
    render(time / 1000);
    requestAnimationFrame(loop);
}

// Update all entities
function update(dt, time) {
    grid.clear();
    
    // Add plants to grid
    for (const p of plants) {
        grid.add(p, p.x, p.y, 'plant');
    }
    
    // Update and add creatures to grid
    for (const c of creatures) {
        if (!c.dead) {
            updateCreature(c, dt, time);
            grid.add(c, c.x, c.y, 'creature');
        }
    }
    
    // Update and add fish to grid
    for (const f of fishes) {
        if (!f.dead) {
            updateFish(f, dt, time, fishes);
            grid.add(f, f.head.x, f.head.y, 'fish');
        }
    }
    
    // Update floaters
    updateFloaters(time);
    for (const f of floaters) {
        if (f.alive) grid.add(f, f.x, f.y, 'floater');
    }
    
    // Update detritus
    updateDetritus(dt);
    
    // Cleanup dead entities
    creatures = creatures.filter(c => !c.dead);
    fishes = fishes.filter(f => !f.dead);
}

// Render everything
function render(time) {
    const W = safeW(), H = safeH();
    
    // Clear and draw background
    ctx.clearRect(0, 0, W, H);
    drawBackground(time);
    
    // Draw terrain
    ctx.drawImage(terrainCanvas, 0, 0, W, H);
    
    // Draw caustics
    updateCaustics(time);
    ctx.drawImage(causticCanvas, 0, 0, W, H);
    
    // Draw plants
    for (const plant of plants) {
        drawPlant(plant, time);
    }
    
    // Draw grasses
    drawGrasses(time);
    
    // Draw floaters
    for (const f of floaters) {
        if (f.alive) drawFloater(f, time);
    }
    
    // Draw detritus
    drawDetritus();
    
    // Draw creatures
    for (const c of creatures) {
        if (!c.dead) drawCreature(c, time);
    }
    
    // Draw fish
    for (const f of fishes) {
        if (!f.dead) drawFish(f, time);
    }
}

// Take screenshot
function takeScreenshot() {
    const link = document.createElement('a');
    link.download = `fiiiish_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

// Start when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
