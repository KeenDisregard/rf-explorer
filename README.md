# RF Explorer

Interactive TypeScript + WebGL 3D radio-frequency link-budget and antenna radiation visualizer. Built with Vite and Three.js to model electromagnetic radiation patterns, free-space path loss (FSPL), building material attenuation, and foliage losses across sub-GHz and Wi-Fi spectrum bands (`900 MHz`, `2.4 GHz`, `5 GHz`, `6 GHz`).

![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)
![Vite](https://img.shields.io/badge/Vite-7.2-purple)
![Unit Tests](https://img.shields.io/badge/Vitest-63%20passing-green)
![E2E Tests](https://img.shields.io/badge/Playwright-13%20passing-green)
![License](https://img.shields.io/badge/License-MIT-yellow)

## Preview

| 3D Antenna Radiation & Near-Field View | 3D Link-Budget & Obstacle Propagation |
| :---: | :---: |
| ![3D Yagi-Uda Antenna Radiation Pattern](docs/screenshots/antenna-3d-yagi.png) | ![3D RF Propagation and Link Budget](docs/screenshots/propagation-3d-link-budget.png) |

## Key Capabilities

- **2D & 3D Antenna Radiation Patterns**: Interactive polar plots and Three.js WebGL 3D radiation meshes with Rayleigh near-field spheres for **Omnidirectional** (toroidal), **Yagi-Uda** (directional main + side lobes), and **Parabolic Dish** (pencil beam) antennas.
- **Real-Time RF Link-Budget Simulator**: Computes `30 m` received signal strength (`dBm`) dynamically across `900 MHz` (HaLow), `2.4 GHz`, `5 GHz`, and `6 GHz` bands with live wall-reflection and attenuation visuals.
- **Parametric Obstacle & Foliage Modeling**: Toggle interior walls (`drywall`, `wood`, `glass`, `concrete`, `brick`, `metal`), exterior walls, and `100 m` tree canopies (`sparse`, `medium`, `dense`) with coupled 2D/3D attenuation.
- **Frequency-Scaled Geometry**: Live SVG and 3D physical antenna sizing ($\lambda / 2$ dipole length, Yagi boom/element spacing, parabolic dish aperture) across spectrum bands.

## Architecture Overview

```text
rf-explorer/
├── src/
│   ├── lib/
│   │   ├── physics.ts          # Typed RF link-budget engine (Friis, ITU-R P.2040-3, P.833-9)
│   │   ├── antenna3d.ts        # Three.js WebGL 3D antenna geometry, radiation lobes & OrbitControls
│   │   └── propagation3d.ts    # Three.js WebGL 3D wavefront propagation, reflections & obstacle meshes
│   ├── styles/
│   │   └── index.css           # Responsive dark-glass design tokens & layout
│   ├── tests/
│   │   ├── physics.test.ts     # 50 RF physics & link-budget edge-case unit tests
│   │   ├── antenna3d.test.ts   # 5 3D antenna module contract tests
│   │   └── propagation3d.test.ts # 8 3D propagation module contract tests
│   ├── app.ts                  # State orchestration, dual 2D/3D canvas rendering & DOM bindings
│   ├── main.ts                 # Application entry point
│   └── index.html              # Semantic UI template
├── e2e/
│   └── app.spec.ts             # 13 Playwright headless Chromium + WebGL E2E tests
├── docs/
│   ├── LIMITATIONS_AND_ERROR_BOUNDS.md # Code-grounded model assumptions & error bounds
│   └── screenshots/            # High-DPI WebGL screenshots
└── .github/
    └── workflows/
        └── ci.yml              # GitHub Actions lint, type-check, test, build & Pages deploy
```

## Physics Models & Standards

The computational engine in `src/lib/physics.ts` implements:

- **Friis Free-Space Path Loss (FSPL)**:
  $$\text{FSPL}_{\text{dB}} = 20\log_{10}(d) + 20\log_{10}(f) - 147.55$$
  combined with EIRP and obstacle losses for link-budget estimation:
  $$P_{\text{rx}} = P_{\text{tx}} + G_{\text{ant}} - \text{FSPL}(d, f) - L_{\text{obstacles}}$$
- **Rayleigh Near-Field Boundary**: $R_{\text{nf}} = \frac{2 D^2}{\lambda}$, where $\lambda = c / f$.
- **Building & Wall Attenuation (ITU-R P.2040-3 & IEEE 802.11)**: Frequency-dependent dB losses for `drywall`, `wood`, `glass`, `concrete`, `brick`, and `metal`.
- **Vegetation Attenuation (ITU-R P.833-9)**: Parametric canopy decay $L_{\text{veg}} = \min\!\left(0.2 \, k_{\text{density}} \, f_{\text{GHz}}^{0.3} \, d^{0.6},\; 40\text{ dB}\right)$ across `sparse`, `medium`, and `dense` foliage.

## Model Scope, Limitations & Error Bounds

RF Explorer is an **educational and exploratory RF link-budget visualizer**, not a full-wave 3D EM solver, site-survey ray tracer, or certified regulatory/safety-of-life planning tool. Key verified approximations and boundaries in the implementation include:

- **Propagation & FSPL Approximations (`src/lib/physics.ts`):** `freeSpacePathLoss` uses the rounded `-147.55` constant (`~0.0022 dB` offset from `20*log10(4*pi/C)`) under unobstructed far-field `1/d^2` assumptions, without Two-Ray ground reflection, knife-edge diffraction (ITU-R P.526), Fresnel-zone clearance checks, terrain DEM profiles, or multipath fading.
- **Lumped Obstacle & Canopy Loss:** `WALL_MATERIALS` uses single normal-incidence dB presets (`drywall`, `wood`, `glass`, `concrete`, `brick`, `metal`) ignoring thickness, moisture, low-E coatings, and oblique incidence angles. `VEGETATION_MODEL` caps excess loss at `40 dB` (`0.2 * k * f_GHz^0.3 * d^0.6`), while the legacy `obstacleAttenuationSimple` helper uses linear `d * treeAttenuationDbPerM` scaling (`4.12 dB` vs. `15.00 dB` at `2.4 GHz`, `100 m` medium canopy).
- **Analytical Radiation Patterns & Visual Scaling (`src/lib/antenna3d.ts`, `src/lib/propagation3d.ts`, `src/app.ts`):** 2D/3D radiation patterns use closed-form heuristic lobes (and a tapered geometric frustum for the 3D parabolic dish) rather than Method-of-Moments (`NEC-2`) or Airy-disk aperture solves; 3D mesh sizes and near-field spheres (`2 * D^2 / lambda`) are visually clamped, 3D reflections use a fixed `0.5` bounce amplitude, and the 2D signal percentage indicator scales field amplitude (`10^(-dB/20)`) rather than linear power (`10^(-dB/10)`).
- **Omitted Channel & Hardware Effects:** Omits thermal noise floor, receiver noise figure, SNR/SINR, dynamic MCS throughput scaling (`FREQUENCY_BANDS` range/speed fields are static reference values), polarization mismatch, VSWR/cable loss, atmospheric gas/rain attenuation, and EIRP limits.

See [docs/LIMITATIONS_AND_ERROR_BOUNDS.md](docs/LIMITATIONS_AND_ERROR_BOUNDS.md) for the full code-grounded engineering breakdown and discrepancy bounds.

### Programmatic API Example

```typescript
import * as RFPhysics from './src/lib/physics';

const band = RFPhysics.FREQUENCY_BANDS[2400]; // 2.4 GHz WiFi
const yagi = RFPhysics.yagiDimensions(band.frequency, 5);
const fsplDb = RFPhysics.freeSpacePathLoss(30, band.frequency);

const rxDbm = RFPhysics.signalStrength(2400, 30, 20, 12, {
  walls: 3,
  treeDepthM: 100,
  exteriorWall: true,
  wallMaterial: 'concrete',
  exteriorMaterial: 'brick',
  treeDensity: 'medium',
  useITUModel: true
});
```

## Quick Start

```bash
# Install dependencies
npm ci

# Start Vite development server (http://localhost:3456)
npm run dev

# Build production bundle into dist/
npm run build

# Preview production bundle locally
npm run preview
```

## Verification & Scripts

| Command | Purpose |
| --- | --- |
| `npx tsc --noEmit` | Strict TypeScript type verification |
| `npm run lint` | ESLint static analysis across `src/` |
| `npm test -- --run` | Run 63 Vitest unit tests (`physics`, `antenna3d`, `propagation3d`) |
| `npm run test:e2e` | Run 13 Playwright headless Chromium + WebGL E2E tests |
| `npm run build` | Type-check and generate production Vite bundle in `dist/` |
| `npm run format` | Format source files with Prettier |

## License & Citations

MIT License — Copyright (c) 2024–2026 Evan Driscoll. See [LICENSE](LICENSE) for full terms.

### Technical References

- **ITU-R P.2040-3**: Effects of building materials and structures on radio-wave propagation
- **ITU-R P.833-9**: Attenuation in vegetation
- **IEEE 802.11**: Wireless LAN Medium Access Control (MAC) and Physical Layer (PHY) Specifications
- **Friis Transmission Equation**: Free-space path loss and link-budget modeling
- [Three.js](https://threejs.org/) for WebGL 3D rendering and [Vite](https://vite.dev/) for TypeScript bundling
