# Fiiiish - Procedural Aquatic Ecosystem

A mesmerizing procedural aquatic ecosystem simulation featuring procedurally generated terrain, flora, fauna, and fish.

## Features

- **Procedural Terrain**: Dynamic cave-like underwater environments with walls, ceiling, ground, and rocks
- **Procedural Flora**: Plants with archetypes (flow streamliners, phototropic canopies, deep sparse, floating mats, crevice clingers, toxic aliens)
- **Procedural Fauna**: Micro creatures with flocking behavior (ciliates, flagellates, worms, radiolarians, medusas, crawlers, larvae)
- **Procedural Fish**: Fully articulated fish with realistic swimming animations
- **Mini Floaters**: Small floating propagules that drift with the current
- **Grasses**: Ground vegetation that sways with water flow

## Usage

### Option 1: Open the bundled HTML file (Recommended)

Simply open `fiiiish.html` in any modern web browser:

```bash
# On Linux/Mac
xdg-open fiiiish.html    # Linux
open fiiiish.html        # Mac

# On Windows
start fiiiish.html
```

Or just double-click the file in your file explorer.

### Option 2: Use the development setup

Open `index.html` in a browser with a local server:

```bash
# Using Python
python -m http.server 8000

# Then open http://localhost:8000 in your browser
```

### Option 3: Rebuild from source

If you want to rebuild the bundled HTML:

```bash
node build.js
```

This will create a new `fiiiish.html` file.

## Controls

- **R** or click "Regenerate" - Generate a new world with current settings
- **P** or click "Pause" - Pause/resume the simulation
- **S** or click "Screenshot" - Save a screenshot as PNG

### Sliders

- **Seed** - World seed for deterministic generation
- **Plants** - Number of flora entities
- **Mini Floaters** - Number of small floating organisms
- **Grass** - Density of ground vegetation
- **Fauna** - Number of micro creatures
- **Fish** - Number of fish
- **Depth** - Water depth parameter
- **Flow** - Water current strength
- **Light** - Light penetration
- **Nutrients** - Nutrient availability
- **Toxicity** - Environmental toxicity
- **Alienness** - How alien/exotic the lifeforms appear
- **Mutation** - Genetic mutation rate
- **Richness** - Overall ecosystem richness preset

## File Structure

```
fiiiish-refactored/
├── fiiiish.html          # Standalone bundled file (use this!)
├── index.html            # Development entry point
├── build.js              # Build script to create fiiiish.html
├── README.md             # This file
├── src/                  # Source modules
│   ├── config.js         # Configuration constants
│   ├── terrain.js        # Terrain generation
│   ├── plants.js         # Plant generation
│   ├── floaters.js       # Mini floater generation
│   ├── grasses.js        # Grass generation
│   ├── creatures.js      # Creature AI and rendering
│   └── main.js           # Main game loop
├── lib/                  # Utility libraries
│   ├── utils.js          # General utilities
│   ├── noise.js          # Perlin noise
│   └── console.js        # Debug console
└── css/                  # Stylesheets
    └── style.css         # Main stylesheet
```

## Technical Details

- Pure JavaScript, no external dependencies
- Canvas 2D rendering
- Procedural generation using seeded random number generators
- Spatial hashing for efficient collision detection
- L-system inspired plant growth
- Boids-style flocking for creatures
- Skeletal animation for fish

## Browser Support

Works in all modern browsers:
- Chrome/Edge (recommended)
- Firefox
- Safari

## License

Open source - feel free to use, modify, and share!
