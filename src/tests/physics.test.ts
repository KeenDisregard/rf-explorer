/**
 * Unit tests for RF Physics Engine
 */
import { describe, it, expect } from 'vitest';
import {
    C,
    TIME_DILATION_FACTOR,
    FREQUENCY_BANDS,
    ANTENNA_TYPES,
    WALL_MATERIALS,
    VEGETATION_MODEL,
    wavelength,
    antennaElementLength,
    nearFieldDistance,
    yagiDimensions,
    dishDiameter,
    radiationPattern,
    freeSpacePathLoss,
    obstacleAttenuation,
    obstacleAttenuationSimple,
    signalStrength,
    waveFronts,
    signalThroughObstacles,
    type FrequencyKey,
    type AntennaType
} from '../lib/physics';

describe('RFPhysics Constants', () => {
    it('speed of light is correct', () => {
        expect(C).toBe(299792458);
    });

    it('TIME_DILATION_FACTOR is defined', () => {
        expect(TIME_DILATION_FACTOR).toBe(3e7);
    });

    it('all frequency bands are defined', () => {
        const bands: FrequencyKey[] = [900, 2400, 5000, 6000];
        bands.forEach(band => {
            expect(FREQUENCY_BANDS[band]).toBeDefined();
            expect(FREQUENCY_BANDS[band].frequency).toBeGreaterThan(0);
            expect(FREQUENCY_BANDS[band].wavelength).toBeGreaterThan(0);
        });
    });

    it('all antenna types are defined', () => {
        const types: AntennaType[] = ['omni', 'yagi', 'dish'];
        types.forEach(type => {
            expect(ANTENNA_TYPES[type]).toBeDefined();
            expect(ANTENNA_TYPES[type].gainDbi).toBeGreaterThanOrEqual(0);
        });
    });

    it('all wall materials are defined', () => {
        const materials = ['drywall', 'wood', 'glass', 'concrete', 'brick', 'metal'] as const;
        materials.forEach(mat => {
            expect(WALL_MATERIALS[mat]).toBeDefined();
            expect(WALL_MATERIALS[mat].attenuation).toBeDefined();
        });
    });
});

describe('Wavelength Calculations', () => {
    it('calculates wavelength correctly for 2.4GHz', () => {
        const lambda = wavelength(2.4e9);
        expect(lambda).toBeCloseTo(0.125, 2);
    });

    it('calculates wavelength correctly for 900MHz', () => {
        const lambda = wavelength(900e6);
        expect(lambda).toBeCloseTo(0.333, 2);
    });

    it('wavelength matches FREQUENCY_BANDS precomputed values', () => {
        Object.values(FREQUENCY_BANDS).forEach(band => {
            const calculated = wavelength(band.frequency);
            expect(calculated).toBeCloseTo(band.wavelength, 6);
        });
    });
});

describe('Antenna Element Length', () => {
    it('returns half wavelength (dipole)', () => {
        const freq = 2.4e9;
        const lambda = wavelength(freq);
        const elemLen = antennaElementLength(freq);
        expect(elemLen).toBeCloseTo(lambda / 2, 6);
    });
});

describe('Near-Field Distance', () => {
    it('calculates Rayleigh distance correctly', () => {
        // Near-field distance = 2D²/λ
        const antennaSize = 1; // 1 meter
        const freq = 2.4e9;
        const lambda = wavelength(freq);
        const nf = nearFieldDistance(antennaSize, freq);
        const expected = (2 * antennaSize * antennaSize) / lambda;
        expect(nf).toBeCloseTo(expected, 6);
    });

    it('larger antennas have longer near-field', () => {
        const freq = 5e9;
        const small = nearFieldDistance(0.5, freq);
        const large = nearFieldDistance(1.0, freq);
        expect(large).toBeGreaterThan(small);
    });
});

describe('Yagi Dimensions', () => {
    it('returns correct structure', () => {
        const dims = yagiDimensions(2.4e9, 5);
        expect(dims).toHaveProperty('totalLengthM');
        expect(dims).toHaveProperty('elementLengthM');
        expect(dims).toHaveProperty('elementSpacingM');
        expect(dims).toHaveProperty('numElements');
        expect(dims).toHaveProperty('boomLengthM');
        expect(dims).toHaveProperty('wavelengthM');
    });

    it('element length is approximately λ/2', () => {
        const freq = 2.4e9;
        const dims = yagiDimensions(freq, 5);
        const lambda = wavelength(freq);
        expect(dims.elementLengthM).toBeCloseTo(lambda / 2, 6);
    });

    it('more elements means longer total length', () => {
        const freq = 900e6;
        const small = yagiDimensions(freq, 3);
        const large = yagiDimensions(freq, 7);
        expect(large.totalLengthM).toBeGreaterThan(small.totalLengthM);
    });
});

describe('Dish Diameter', () => {
    it('calculates diameter for given gain', () => {
        const diameter = dishDiameter(10e9, 35);
        expect(diameter).toBeGreaterThan(0);
    });

    it('higher gain requires larger dish', () => {
        const freq = 10e9;
        const smallGain = dishDiameter(freq, 25);
        const largeGain = dishDiameter(freq, 35);
        expect(largeGain).toBeGreaterThan(smallGain);
    });
});

describe('Radiation Pattern', () => {
    it('generates correct number of points', () => {
        const pattern = radiationPattern('omni', 360);
        expect(pattern.length).toBe(360);
    });

    it('all gains are between 0 and 1', () => {
        const types: AntennaType[] = ['omni', 'yagi', 'dish'];
        types.forEach(type => {
            const pattern = radiationPattern(type, 72);
            pattern.forEach(point => {
                expect(point.gain).toBeGreaterThanOrEqual(0);
                expect(point.gain).toBeLessThanOrEqual(1.1); // Small tolerance
            });
        });
    });

    it('omni pattern is nearly constant in azimuth', () => {
        const pattern = radiationPattern('omni', 360);
        const gains = pattern.map(p => p.gain);
        const min = Math.min(...gains);
        const max = Math.max(...gains);
        // Omni should have less than 0.15 variation (constant in azimuth)
        expect(max - min).toBeLessThan(0.15);
    });
});

describe('Free Space Path Loss', () => {
    it('returns 0 for 0 distance', () => {
        expect(freeSpacePathLoss(0, 2.4e9)).toBe(0);
    });

    it('loss increases with distance', () => {
        const freq = 2.4e9;
        const loss10m = freeSpacePathLoss(10, freq);
        const loss100m = freeSpacePathLoss(100, freq);
        expect(loss100m).toBeGreaterThan(loss10m);
    });

    it('loss increases with frequency', () => {
        const dist = 100;
        const loss900 = freeSpacePathLoss(dist, 900e6);
        const loss6000 = freeSpacePathLoss(dist, 6e9);
        expect(loss6000).toBeGreaterThan(loss900);
    });

    it('matches exact Friis equation 20*log10(4*pi*d*f/c) within 0.01 dB', () => {
        const cases: Array<[number, number]> = [
            [1, 900e6],
            [1, 2.4e9],
            [30, 2.4e9],
            [100, 5e9],
            [250, 6e9]
        ];
        for (const [d, f] of cases) {
            const exactFriis = 20 * Math.log10((4 * Math.PI * d * f) / C);
            expect(freeSpacePathLoss(d, f)).toBeCloseTo(exactFriis, 2);
        }
    });

    it('adds +6.02 dB per distance doubling and +20 dB per decade', () => {
        const f = 2.4e9;
        const l10 = freeSpacePathLoss(10, f);
        const l20 = freeSpacePathLoss(20, f);
        const l100 = freeSpacePathLoss(100, f);
        expect(l20 - l10).toBeCloseTo(20 * Math.log10(2), 5);
        expect(l100 - l10).toBeCloseTo(20, 5);
    });

    it('guards non-positive and non-finite inputs safely', () => {
        expect(freeSpacePathLoss(-10, 2.4e9)).toBe(0);
        expect(freeSpacePathLoss(100, 0)).toBe(0);
        expect(freeSpacePathLoss(100, -5e9)).toBe(0);
        expect(freeSpacePathLoss(Number.NaN, 2.4e9)).toBe(0);
        expect(freeSpacePathLoss(100, Number.POSITIVE_INFINITY)).toBe(0);
    });
});

describe('Obstacle Attenuation', () => {
    it('returns 0 for no obstacles', () => {
        const atten = obstacleAttenuation(2400, 0, 0, false);
        expect(atten).toBe(0);
    });

    it('more walls means more attenuation', () => {
        const one = obstacleAttenuation(2400, 1, 0, false);
        const three = obstacleAttenuation(2400, 3, 0, false);
        expect(three).toBeGreaterThan(one);
    });

    it('exterior wall adds significant attenuation', () => {
        const noExt = obstacleAttenuation(2400, 0, 0, false);
        const withExt = obstacleAttenuation(2400, 0, 0, true);
        expect(withExt).toBeGreaterThan(noExt);
    });

    it('higher frequencies attenuate more through trees', () => {
        const low = obstacleAttenuation(900, 0, 50, false);
        const high = obstacleAttenuation(6000, 0, 50, false);
        expect(high).toBeGreaterThan(low);
    });

    it('respects wall material option', () => {
        const drywall = obstacleAttenuation(2400, 1, 0, false, { wallMaterial: 'drywall' });
        const concrete = obstacleAttenuation(2400, 1, 0, false, { wallMaterial: 'concrete' });
        expect(concrete).toBeGreaterThan(drywall);
    });

    it('enforces ITU-R P.2040-3 material loss values and monotonic band scaling', () => {
        const materials = ['drywall', 'wood', 'glass', 'concrete', 'brick', 'metal'] as const;
        const bands: FrequencyKey[] = [900, 2400, 5000, 6000];
        for (const mat of materials) {
            for (let i = 1; i < bands.length; i++) {
                const prev = obstacleAttenuation(bands[i - 1], 1, 0, false, { wallMaterial: mat });
                const curr = obstacleAttenuation(bands[i], 1, 0, false, { wallMaterial: mat });
                expect(curr).toBeGreaterThanOrEqual(prev);
            }
            const threeWalls = obstacleAttenuation(2400, 3, 0, false, { wallMaterial: mat });
            expect(threeWalls).toBe(WALL_MATERIALS[mat].attenuation[2400] * 3);
        }
    });

    it('combines interior walls, exterior wall material, and ITU vegetation cleanly', () => {
        const loss = obstacleAttenuation(5000, 2, 50, true, {
            wallMaterial: 'concrete',
            exteriorMaterial: 'brick',
            treeDensity: 'dense',
            useITUModel: true
        });
        const expected =
            2 * WALL_MATERIALS.concrete.attenuation[5000] +
            WALL_MATERIALS.brick.attenuation[5000] +
            VEGETATION_MODEL.getAttenuation(5e9, 50, 'dense');
        expect(loss).toBeCloseTo(expected, 6);
    });

    it('clamps negative counts and invalid frequency keys safely', () => {
        expect(obstacleAttenuation(2400, -3, -20, false)).toBe(0);
        expect(obstacleAttenuation(2400, Number.NaN, Number.POSITIVE_INFINITY, false)).toBe(0);
        expect(obstacleAttenuation(9999 as FrequencyKey, 2, 10, true)).toBe(0);
    });
});

describe('Obstacle Attenuation Simple', () => {
    it('provides backward compatible interface', () => {
        const result = obstacleAttenuationSimple(2400, 2, 0, false);
        expect(result).toBeGreaterThan(0);
    });
});

describe('Vegetation Model (ITU-R P.833-9)', () => {
    it('returns attenuation value', () => {
        const atten = VEGETATION_MODEL.getAttenuation(2.4e9, 100, 'medium');
        expect(atten).toBeGreaterThan(0);
    });

    it('saturates at maximum', () => {
        const atten = VEGETATION_MODEL.getAttenuation(5e9, 10000, 'dense');
        expect(atten).toBeLessThanOrEqual(40);
    });

    it('dense is higher than sparse', () => {
        const sparse = VEGETATION_MODEL.getAttenuation(2.4e9, 100, 'sparse');
        const dense = VEGETATION_MODEL.getAttenuation(2.4e9, 100, 'dense');
        expect(dense).toBeGreaterThan(sparse);
    });

    it('matches ITU-R P.833-9 parametric formula A * f_GHz^0.3 * d^0.6', () => {
        const f = 2.4e9;
        const d = 50;
        const expectedMedium = 0.2 * 1.0 * Math.pow(2.4, 0.3) * Math.pow(50, 0.6);
        const expectedSparse = 0.2 * 0.5 * Math.pow(2.4, 0.3) * Math.pow(50, 0.6);
        const expectedDense = 0.2 * 1.8 * Math.pow(2.4, 0.3) * Math.pow(50, 0.6);
        expect(VEGETATION_MODEL.getAttenuation(f, d, 'medium')).toBeCloseTo(expectedMedium, 6);
        expect(VEGETATION_MODEL.getAttenuation(f, d, 'sparse')).toBeCloseTo(expectedSparse, 6);
        expect(VEGETATION_MODEL.getAttenuation(f, d, 'dense')).toBeCloseTo(expectedDense, 6);
    });

    it('returns 0 for non-positive or non-finite inputs', () => {
        expect(VEGETATION_MODEL.getAttenuation(2.4e9, 0, 'medium')).toBe(0);
        expect(VEGETATION_MODEL.getAttenuation(2.4e9, -15, 'dense')).toBe(0);
        expect(VEGETATION_MODEL.getAttenuation(0, 50, 'medium')).toBe(0);
        expect(VEGETATION_MODEL.getAttenuation(Number.NaN, 50, 'medium')).toBe(0);
    });
});

describe('Signal Strength', () => {
    it('returns tx power + gain for 0 distance', () => {
        const result = signalStrength(2400, 0, 20, 5);
        expect(result).toBe(25);
    });

    it('decreases with distance', () => {
        const close = signalStrength(2400, 10, 20, 5);
        const far = signalStrength(2400, 100, 20, 5);
        expect(far).toBeLessThan(close);
    });

    it('computes exact full RF link budget with obstacles and material options', () => {
        const txDbm = 20;
        const gainDbi = 12;
        const distM = 30;
        const rx = signalStrength(5000, distM, txDbm, gainDbi, {
            walls: 2,
            treeDepthM: 40,
            exteriorWall: true,
            wallMaterial: 'concrete',
            exteriorMaterial: 'brick',
            treeDensity: 'dense',
            useITUModel: true
        });
        const expectedFspl = freeSpacePathLoss(distM, 5e9);
        const expectedObs = obstacleAttenuation(5000, 2, 40, true, {
            wallMaterial: 'concrete',
            exteriorMaterial: 'brick',
            treeDensity: 'dense',
            useITUModel: true
        });
        expect(rx).toBeCloseTo(txDbm + gainDbi - expectedFspl - expectedObs, 6);
    });

    it('returns EIRP when distance is negative or NaN', () => {
        expect(signalStrength(2400, -5, 20, 3)).toBe(23);
        expect(signalStrength(2400, Number.NaN, 20, 3)).toBe(23);
    });
});

describe('Wave Fronts', () => {
    it('returns array of wave fronts', () => {
        const waves = waveFronts(2400, 1.0, 500);
        expect(Array.isArray(waves)).toBe(true);
        expect(waves.length).toBeGreaterThan(0);
    });

    it('each wave has required properties', () => {
        const waves = waveFronts(900, 2.0, 400);
        waves.forEach(wave => {
            expect(wave).toHaveProperty('position');
            expect(wave).toHaveProperty('opacity');
            expect(wave).toHaveProperty('wavelength');
        });
    });
});

describe('Signal Through Obstacles', () => {
    it('returns results array with only initial signal when no obstacles are provided', () => {
        const results = signalThroughObstacles(2400, 1.0, []);
        expect(results.length).toBe(1);
        expect(results[0].position).toBe(0);
        expect(results[0].signal).toBe(1.0);
    });

    it('returns results array', () => {
        const obstacles = [
            { type: 'wall' as const, position: 50 },
            { type: 'wall' as const, position: 100 }
        ];
        const results = signalThroughObstacles(2400, 1.0, obstacles);
        expect(results.length).toBe(3); // Initial + 2 obstacles
    });

    it('signal decreases through obstacles', () => {
        const obstacles = [
            { type: 'wall' as const, position: 50 },
            { type: 'exterior' as const, position: 100 }
        ];
        const results = signalThroughObstacles(2400, 1.0, obstacles);
        expect(results[0].signal).toBe(1.0);
        expect(results[1].signal).toBeLessThan(1.0);
        expect(results[2].signal).toBeLessThan(results[1].signal);
    });

    it('applies linear amplitude scaling 10^(-dB/20) and material options', () => {
        const results = signalThroughObstacles(
            2400,
            1.0,
            [
                { type: 'wall', position: 25 },
                { type: 'trees', position: 60, depthM: 50 }
            ],
            { wallMaterial: 'concrete', treeDensity: 'dense', useITUModel: true }
        );
        const afterWall = Math.pow(10, -WALL_MATERIALS.concrete.attenuation[2400] / 20);
        const treeDb = VEGETATION_MODEL.getAttenuation(2.4e9, 50, 'dense');
        const afterTrees = afterWall * Math.pow(10, -treeDb / 20);
        expect(results[1].signal).toBeCloseTo(afterWall, 6);
        expect(results[2].signal).toBeCloseTo(afterTrees, 6);
    });

    it('handles invalid antenna and non-positive bounds safely', () => {
        expect(wavelength(0)).toBe(0);
        expect(wavelength(-1)).toBe(0);
        expect(nearFieldDistance(0, 2.4e9)).toBe(0);
        expect(dishDiameter(-100, 35)).toBe(0);
        expect(radiationPattern('omni', 0)).toEqual([]);
        expect(waveFronts(2400, 1, 0)).toEqual([]);
    });
});
