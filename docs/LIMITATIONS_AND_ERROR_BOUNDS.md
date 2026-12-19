# Model Scope, Limitations & Error Bounds

## 1. Engineering Scope

RF Explorer is an **educational and exploratory RF link-budget and antenna-pattern visualizer** spanning four reference bands (`900 MHz`, `2.4 GHz`, `5 GHz`, `6 GHz`). It is designed to build physical intuition for Friis free-space spreading, building/foliage attenuation scaling, and antenna directivity.

It is **not** a full-wave electromagnetic solver, ray-tracing site-survey engine, or regulatory compliance tool, and must **not** be used for FCC/ISED/ETSI spectrum coordination, structural RF exposure compliance, or safety-of-life link engineering.

---

## 2. Propagation & Link-Budget Approximations

| Model Aspect | Implemented Approximation (`src/`) | Physical Limitation / Error Bound |
| :--- | :--- | :--- |
| **Free-Space Path Loss (`freeSpacePathLoss`)** | `20 * log10(d) + 20 * log10(f) - 147.55` (`d <= 0` clamped to `0`) | Constant `-147.55` rounds `20 * log10(4 * pi / C) = -147.5522` (`+0.0022 dB` offset). Assumes unobstructed far-field `1 / d^2` spreading; omits near-field coupling for `d < 2 * D^2 / lambda`, Two-Ray ground bounce (`1 / d^4` beyond breakpoint), and Earth curvature (`k`-factor). |
| **Wall & Building Attenuation (`WALL_MATERIALS`, `obstacleAttenuation`)** | Fixed normal-incidence loss per wall across 6 presets (`drywall` `2–5 dB`, `wood` `3–7 dB`, `glass` `2–4 dB`, `concrete` `10–18 dB`, `brick` `8–16 dB`, `metal` `25–40 dB`) at `[900, 2400, 5000, 6000]` MHz; exterior wall fixed to `brick` in UI (`src/app.ts`, `src/lib/propagation3d.ts`) | Neglects wall thickness, rebar grid density, concrete moisture, low-E window coatings, oblique-incidence `1 / cos(theta)` path lengthening, and cavity resonances/standing waves between parallel walls. |
| **Vegetation Decay (`VEGETATION_MODEL`)** | Single-regime parametric expression `min(0.2 * k * f_GHz^0.3 * d^0.6, 40)` (`k = 0.5 / 1.0 / 1.8` for `sparse / medium / dense`) | Hard saturation cap at `40 dB`; omits dual-slope scatter/ground-bypass terms in ITU-R P.833-9, seasonal leaf-on vs. leafless state, trunk vs. canopy height, and wind-induced Doppler fading. Legacy `obstacleAttenuationSimple` (`useITUModel: false`) uses linear `d * band.treeAttenuationDbPerM`, diverging substantially at long paths (at `2.4 GHz`, `100 m` medium canopy yields `4.12 dB` under ITU vs. `15.0 dB` under the legacy linear helper). |
| **Link-Budget UI Preset (`updateFrequencyUI`)** | Displays `#stat-link-budget` from `signalStrength(band, 30, 20, 2, ...)` | Evaluates a fixed canonical scenario (`30 m` range, `20 dBm` TX, `2 dBi` antenna, `0` or `3` interior walls, `0` or `100 m` canopy, optional `brick` exterior wall). Does not yet expose sliders for arbitrary distance, TX power, antenna gain, or receiver sensitivity. |
| **Wavefront & 2D Signal Bar Scaling (`app.ts`, `propagation3d.ts`, `signalThroughObstacles`)** | Scales normalized wave amplitude via `10^(-L_dB / 20)` (field-voltage scaling) while `signalStrength` computes power in dBm (`P_tx + G_ant - FSPL - L_obs`) | The 2D HUD percentage readout (`Math.round(endSignal * 100)%`) tracks field-amplitude ratio rather than linear power ratio (`10^(-L_dB / 10)`), and excludes FSPL distance loss (`distanceFade` is visual-only). |
| **3D Wall Reflections (`spawnReflection`)** | Spawns visual reverse spheres at `obs.x - 0.5` with fixed `0.5` amplitude (`bounceCount <= 2`) | Purely illustrative; reflection amplitude ignores dielectric Fresnel reflection coefficients, incidence angle, and multipath coherent phase summation at the receiver. |
| **Band Reference Stats (`FREQUENCY_BANDS`)** | Static per-band constants (`typicalRangeM`, `penetrationWalls`, `maxSpeedMbps`) | Reference capabilities for typical consumer Wi-Fi / HaLow deployments; **not** dynamically recomputed from link margin, bandwidth, or modulation/coding scheme (MCS). |

---

## 3. Antenna Radiation & Geometry Approximations

| Component | Implemented Behavior (`src/`) | Physical Limitation / Error Bound |
| :--- | :--- | :--- |
| **2D Polar Patterns (`radiationPattern`)** | Closed-form heuristic envelopes: `omni` (`0.95 + 0.05 * cos(4 * angle)`), `yagi` (`max(cos^8(angle / 2), 0.15 * sin^2(3 * angle), 0.1 * cos^4(angle / 2 + pi / 2))`), `dish` (`max(cos^50(angle / 2), 0.02 * sin^2(8 * angle))`) | Qualitative lobe shapes for educational contrast; not derived from Method-of-Moments (e.g., NEC-2) current integration, aperture Fourier transforms ($J_1(ka\sin\theta)/(ka\sin\theta)$), or measured anechoic chamber patterns. |
| **3D Radiation Meshes (`antenna3d.ts`)** | `createToroidPattern`, `createDirectionalPattern` (`mainLobeScale = 0.6`), and `createPencilPattern` (`beamLength = 5`, frustum radius `0.3 + 0.5 * t`) | The 3D dish beam is rendered as a geometric tapered frustum rather than an Airy-disk main lobe + sidelobes; `omni` torus uses `0.3 + 0.7 * cos^2(v)` elevation shaping rather than an exact half-wave dipole `cos((pi/2)*cos(theta)) / sin(theta)` pattern. |
| **Physical Sizing (`yagiDimensions`, `dishDiameter`)** | `yagiDimensions` assumes uniform `0.3 * lambda` spacing and `lambda / 2` element length (while `buildYagiAntenna` visually scales reflector height by `1.1x` and directors by `0.9x`); `dishDiameter(f, 35)` solves for fixed `35 dBi` gain and `0.55` aperture efficiency | Real Yagi arrays tune reflector/director lengths and non-uniform element spacing to control front-to-back ratio and feedpoint impedance. Real fixed-size dishes vary in gain as `(D / lambda)^2` rather than resizing aperture to hold `35 dBi` constant across bands; 3D mesh sizes are also clamped for viewport readability (`buildOmniAntenna`, `buildYagiAntenna`, `buildDishAntenna`). |
| **Near-Field Boundary (`nearFieldDistance`)** | Fraunhofer/Rayleigh distance `2 * D^2 / lambda`, clamped visually to `[0.8, 3]` scene units (`buildNearFieldZone`) | Reactive near-field boundary (`0.62 * sqrt(D^3 / lambda)`) and near-field phase curvature / impedance detuning are not modeled. |

---

## 4. Explicit System Omissions

To remain lightweight and deterministic in-browser, `rf-explorer` deliberately omits:

- **Receiver & Noise Floor Modeling:** Thermal noise floor (`kTB`), receiver noise figure (`NF`), SNR/SINR, fade margin, and dynamic MCS throughput curves.
- **Diffraction & Multipath Fading:** Knife-edge diffraction over obstacles (ITU-R P.526), Fresnel-zone clearance checks, Rayleigh/Rician small-scale fading, and log-normal shadow fading.
- **Polarization & Hardware Losses:** Cross-polarization mismatch, feedline/connector loss, VSWR mismatch, radome loss, PA compression, and regulatory EIRP caps.
- **Atmospheric & Terrain Effects:** Gaseous absorption (ITU-R P.676), rain fade (ITU-R P.838), digital elevation terrain profiles (DEM), and dielectric wave-speed reduction (`c / sqrt(epsilon_r)` — wave animation uses `TIME_DILATION_FACTOR = 3e7` visually).
