# RF Explorer

Interactive physics-based visualization of antenna types and radio frequency characteristics. An educational tool demonstrating RF propagation, antenna radiation patterns, and signal attenuation.

![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)
![Vite](https://img.shields.io/badge/Vite-7.2-purple)
![Tests](https://img.shields.io/badge/Tests-52%20passing-green)
![License](https://img.shields.io/badge/License-MIT-yellow)

## Features

- **Antenna Radiation Patterns**: Visualize 2D and 3D radiation patterns for omni, Yagi, and parabolic dish antennas
- **Frequency Band Comparison**: Compare 900 MHz, 2.4 GHz, 5 GHz, and 6 GHz propagation characteristics
- **Signal Attenuation**: See how walls, trees, and obstacles affect signal strength
- **Physics-Based Calculations**: Real formulas for wavelength, FSPL, near-field distance, and more
- **Interactive Controls**: Adjust antenna types, frequencies, and environmental obstacles

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Open http://localhost:3456
```

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server with HMR |
| `npm run build` | TypeScript check + production build |
| `npm run preview` | Preview production build |
| `npm test` | Run unit tests (Vitest) |
| `npm run test:e2e` | Run E2E tests (Playwright) |
| `npm run lint` | Check code with ESLint |
| `npm run format` | Format code with Prettier |

## Tech Stack

- **Build**: [Vite](https://vitejs.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **3D Visualization**: [Three.js](https://threejs.org/)
- **Testing**: [Vitest](https://vitest.dev/) (unit) + [Playwright](https://playwright.dev/) (E2E)
- **Code Quality**: ESLint + Prettier
- **CI/CD**: GitHub Actions → GitHub Pages

## Project Structure

```
rf-explorer/
├── src/
│   ├── lib/
│   │   ├── physics.ts      # RF physics calculations (27 type definitions)
│   │   ├── antenna3d.ts    # Three.js antenna visualization
│   │   └── propagation3d.ts # Three.js wave propagation
│   ├── styles/
│   │   └── index.css       # Design system
│   ├── tests/
│   │   └── physics.test.ts # 37 unit tests
│   ├── app.ts              # Main application logic
│   ├── main.ts             # Entry point
│   └── index.html          # HTML template
├── e2e/
│   └── app.spec.ts         # 15 E2E tests
└── .github/
    └── workflows/
        └── ci.yml          # CI/CD pipeline
```

## Physics Module

The `physics.ts` module provides typed functions for RF calculations:

```typescript
import * as RFPhysics from './lib/physics';

// Get frequency band info
const band = RFPhysics.FREQUENCY_BANDS[2400]; // 2.4 GHz WiFi

// Calculate antenna dimensions
const yagiDims = RFPhysics.yagiDimensions(band.frequency, 5); // 5-element Yagi

// Get radiation pattern
const pattern = RFPhysics.radiationPattern('yagi', 360);

// Calculate free space path loss
const fspl = RFPhysics.freeSpacePathLoss(100, band.frequency); // 100m distance
```

## Test Coverage

| Test Type | Count | Coverage |
|-----------|-------|----------|
| Unit Tests | 37 | physics.ts functions |
| E2E Tests | 15 | Full user flows |

Run all tests:
```bash
npm test && npm run test:e2e
```

## Deployment

The GitHub Actions workflow automatically:
1. Runs TypeScript type checking
2. Runs ESLint
3. Runs unit tests
4. Builds production bundle
5. Deploys to GitHub Pages (on main/master push)

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes
4. Run tests: `npm test && npm run test:e2e`
5. Commit: `git commit -m 'Add amazing feature'`
6. Push: `git push origin feature/amazing-feature`
7. Open a Pull Request

## License

MIT License - see [LICENSE](LICENSE) for details.

## Acknowledgments

- RF physics formulas based on IEEE 802.11 and ITU-R P.833-9 standards
- Three.js for WebGL 3D rendering
- Vite for lightning-fast builds
