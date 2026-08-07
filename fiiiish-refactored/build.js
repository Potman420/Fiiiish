#!/usr/bin/env node
/**
 * Build script to bundle all modules into a single HTML file
 */

const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');
const libDir = path.join(__dirname, 'lib');
const cssDir = path.join(__dirname, 'css');
const outputPath = path.join(__dirname, 'fiiiish.html');

// Read all JS files from src directory
function readSrcFiles() {
    const files = ['config.js', 'terrain.js', 'plants.js', 'floaters.js', 'grasses.js', 'creatures.js'];
    let content = '';
    for (const file of files) {
        const filePath = path.join(srcDir, file);
        if (fs.existsSync(filePath)) {
            content += fs.readFileSync(filePath, 'utf8') + '\n\n';
        }
    }
    return content;
}

// Read all JS files from lib directory
function readLibFiles() {
    const files = fs.readdirSync(libDir).filter(f => f.endsWith('.js'));
    let content = '';
    for (const file of files) {
        const filePath = path.join(libDir, file);
        content += fs.readFileSync(filePath, 'utf8') + '\n\n';
    }
    return content;
}

// Read CSS files
function readCssFiles() {
    const files = fs.readdirSync(cssDir).filter(f => f.endsWith('.css'));
    let content = '';
    for (const file of files) {
        const filePath = path.join(cssDir, file);
        content += fs.readFileSync(filePath, 'utf8') + '\n';
    }
    return content;
}

// Read main.js if it exists
function readMainJS() {
    const mainPath = path.join(srcDir, 'main.js');
    if (fs.existsSync(mainPath)) {
        return fs.readFileSync(mainPath, 'utf8');
    }
    return '';
}

// Build the HTML
function buildHTML() {
    const libJS = readLibFiles();
    const srcJS = readSrcFiles();
    const mainJS = readMainJS();
    const css = readCssFiles();
    
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Fiiiish - Procedural Aquatic Ecosystem</title>
    <style>
${css}
    </style>
</head>
<body>
    <canvas id="c"></canvas>
    <div id="ui">
        <div class="panel">
            <h3>Fiiiish Controls</h3>
            <label>Seed: <input type="number" id="seed" value="42" min="1" max="999999"></label>
            <label>Plants: <input type="range" id="plants" min="1" max="200" value="60"><span id="plantsVal">60</span></label>
            <label>Mini Floaters: <input type="range" id="mini" min="0" max="400" value="120"><span id="miniVal">120</span></label>
            <label>Grass: <input type="range" id="grass" min="0" max="600" value="120"><span id="grassVal">120</span></label>
            <label>Fauna: <input type="range" id="fauna" min="0" max="80" value="25"><span id="faunaVal">25</span></label>
            <label>Fish: <input type="range" id="fish" min="0" max="40" value="12"><span id="fishVal">12</span></label>
            <label>Depth: <input type="range" id="depth" min="0" max="1" step="0.01" value="0.5"><span id="depthVal">0.50</span></label>
            <label>Flow: <input type="range" id="flow" min="0" max="1" step="0.01" value="0.3"><span id="flowVal">0.30</span></label>
            <label>Light: <input type="range" id="light" min="0" max="1" step="0.01" value="0.6"><span id="lightVal">0.60</span></label>
            <label>Nutrients: <input type="range" id="nutrients" min="0" max="1" step="0.01" value="0.5"><span id="nutrientsVal">0.50</span></label>
            <label>Toxicity: <input type="range" id="toxicity" min="0" max="1" step="0.01" value="0.2"><span id="toxicityVal">0.20</span></label>
            <label>Alienness: <input type="range" id="alienness" min="0" max="1" step="0.01" value="0.4"><span id="aliennessVal">0.40</span></label>
            <label>Mutation: <input type="range" id="mutation" min="0" max="1" step="0.01" value="0.15"><span id="mutationVal">0.15</span></label>
            <label>Richness: 
                <select id="richnessMode">
                    <option value="auto">Auto (from seed)</option>
                    <option value="restricted">Restricted</option>
                    <option value="lean">Lean</option>
                    <option value="balanced" selected>Balanced</option>
                    <option value="rich">Rich</option>
                    <option value="lush">Lush</option>
                </select>
            </label>
            <div id="richnessInfo"></div>
            <button id="regenBtn">Regenerate (R)</button>
            <button id="pauseBtn">Pause (P)</button>
            <button id="screenshotBtn">Screenshot (S)</button>
        </div>
    </div>
    <script>
${libJS}
${srcJS}
${mainJS}
    </script>
</body>
</html>`;
    
    fs.writeFileSync(outputPath, html);
    console.log(`Built ${outputPath}`);
}

buildHTML();
