/**
 * RF Physics Engine
 * Contains all physics calculations and constants for antenna and frequency simulations
 */

// ============================================
// Type Definitions
// ============================================

export type FrequencyKey = 900 | 2400 | 5000 | 6000;
export type AntennaType = 'omni' | 'yagi' | 'dish';
export type PatternType = 'toroid' | 'directional' | 'pencil';
export type WallMaterialType = 'drywall' | 'wood' | 'glass' | 'concrete' | 'brick' | 'metal';
export type TreeDensity = 'sparse' | 'medium' | 'dense';

export interface FrequencyBand {
    name: string;
    frequency: number;
    wavelength: number;
    color: string;
    penetrationWalls: number;
    typicalRangeM: number;
    maxSpeedMbps: number;
    treeAttenuationDbPerM: number;
    wallAttenuationDb: number;
    freeSpaceLossRef: number;
    description: string;
}

export interface AntennaTypeDefinition {
    name: string;
    gainDbi: number;
    horizontalBeamwidth: number;
    verticalBeamwidth: number;
    patternType: PatternType;
    description: string;
    uses: string[];
}

export interface WallMaterial {
    name: string;
    attenuation: Record<FrequencyKey, number>;
    description: string;
}

export interface YagiDimensions {
    totalLengthM: number;
    elementLengthM: number;
    elementSpacingM: number;
    numElements: number;
    boomLengthM: number;
    wavelengthM: number;
}

export interface RadiationPatternPoint {
    angle: number;
    gain: number;
}

export interface WaveFront {
    position: number;
    opacity: number;
    wavelength: number;
}

export interface Obstacle {
    type: 'wall' | 'exterior' | 'trees';
    position: number;
    depthM?: number;
}

export interface SignalResult {
    position: number;
    signal: number;
    type?: string;
}

export interface ObstacleOptions {
    wallMaterial?: WallMaterialType;
    exteriorMaterial?: WallMaterialType;
    treeDensity?: TreeDensity;
    useITUModel?: boolean;
}

export interface ObstacleConfig extends ObstacleOptions {
    walls?: number;
    treeDepthM?: number;
    exteriorWall?: boolean;
}

// ============================================
// Constants
// ============================================

/** Speed of light in m/s */
export const C = 299792458;

/**
 * Visualization time scale constant
 * Real wave traverses 30m in 100ns, but we show 30m in ~3 seconds
 */
export const TIME_DILATION_FACTOR = 3e7;

/** Frequency band definitions */
export const FREQUENCY_BANDS: Record<FrequencyKey, FrequencyBand> = {
    900: {
        name: '900 MHz (HaLow)',
        frequency: 900e6,
        wavelength: C / 900e6,
        color: '#ff6b35',
        penetrationWalls: 10,
        typicalRangeM: 2000,
        maxSpeedMbps: 30,
        treeAttenuationDbPerM: 0.05,
        wallAttenuationDb: 3,
        freeSpaceLossRef: 31.5,
        description: 'Sub-GHz frequencies excel at long-range IoT applications.'
    },
    2400: {
        name: '2.4 GHz WiFi',
        frequency: 2.4e9,
        wavelength: C / 2.4e9,
        color: '#00d4ff',
        penetrationWalls: 5,
        typicalRangeM: 60,
        maxSpeedMbps: 150,
        treeAttenuationDbPerM: 0.15,
        wallAttenuationDb: 6,
        freeSpaceLossRef: 40,
        description: 'The workhorse of WiFi. Good balance of range and speed.'
    },
    5000: {
        name: '5 GHz WiFi',
        frequency: 5e9,
        wavelength: C / 5e9,
        color: '#8b5cf6',
        penetrationWalls: 2,
        typicalRangeM: 30,
        maxSpeedMbps: 500,
        treeAttenuationDbPerM: 0.25,
        wallAttenuationDb: 10,
        freeSpaceLossRef: 46,
        description: 'Higher frequency means more bandwidth for faster speeds.'
    },
    6000: {
        name: '6 GHz WiFi 6E',
        frequency: 6e9,
        wavelength: C / 6e9,
        color: '#ec4899',
        penetrationWalls: 1,
        typicalRangeM: 20,
        maxSpeedMbps: 1000,
        treeAttenuationDbPerM: 0.35,
        wallAttenuationDb: 12,
        freeSpaceLossRef: 48,
        description: 'The newest WiFi band offers fastest speeds with minimal congestion.'
    }
};

/** Antenna type definitions */
export const ANTENNA_TYPES: Record<AntennaType, AntennaTypeDefinition> = {
    omni: {
        name: 'Omnidirectional Antenna',
        gainDbi: 2,
        horizontalBeamwidth: 360,
        verticalBeamwidth: 80,
        patternType: 'toroid',
        description: 'Radiates equally in all horizontal directions.',
        uses: ['WiFi routers', 'Mobile phones', 'Broadcast towers', 'Indoor access points']
    },
    yagi: {
        name: 'Yagi-Uda Antenna',
        gainDbi: 12,
        horizontalBeamwidth: 50,
        verticalBeamwidth: 50,
        patternType: 'directional',
        description: 'Directional antenna with elements that focus energy into a beam.',
        uses: ['Point-to-point links', 'Long-range WiFi', 'Amateur radio', 'TV reception']
    },
    dish: {
        name: 'Parabolic Dish Antenna',
        gainDbi: 35,
        horizontalBeamwidth: 3,
        verticalBeamwidth: 3,
        patternType: 'pencil',
        description: 'Parabolic reflector focuses radio waves into narrow beam.',
        uses: ['Satellite communication', 'Long-range PtP links', 'Radio astronomy']
    }
};

/** Wall material definitions (IEEE 802.11 + ITU-R P.2040) */
export const WALL_MATERIALS: Record<WallMaterialType, WallMaterial> = {
    drywall: {
        name: 'Drywall/Plasterboard',
        attenuation: { 900: 2, 2400: 3, 5000: 4, 6000: 5 },
        description: 'Standard interior wall construction'
    },
    wood: {
        name: 'Wood Paneling',
        attenuation: { 900: 3, 2400: 4, 5000: 6, 6000: 7 },
        description: 'Solid wood or wood panel walls'
    },
    glass: {
        name: 'Glass Window',
        attenuation: { 900: 2, 2400: 3, 5000: 4, 6000: 4 },
        description: 'Single-pane glass window'
    },
    concrete: {
        name: 'Concrete',
        attenuation: { 900: 10, 2400: 12, 5000: 15, 6000: 18 },
        description: 'Reinforced concrete wall'
    },
    brick: {
        name: 'Brick',
        attenuation: { 900: 8, 2400: 10, 5000: 14, 6000: 16 },
        description: 'Standard brick wall'
    },
    metal: {
        name: 'Metal/Foil',
        attenuation: { 900: 25, 2400: 30, 5000: 35, 6000: 40 },
        description: 'Metal siding, foil insulation, or metal door'
    }
};

/** ITU-R P.833-9 vegetation attenuation model */
export const VEGETATION_MODEL = {
    gamma: 0.6,

    getAttenuation(frequencyHz: number, distanceM: number, density: TreeDensity = 'medium'): number {
        if (!Number.isFinite(frequencyHz) || !Number.isFinite(distanceM) || frequencyHz <= 0 || distanceM <= 0) {
            return 0;
        }
        const fGHz = frequencyHz / 1e9;
        const densityFactors: Record<TreeDensity, number> = { sparse: 0.5, medium: 1.0, dense: 1.8 };
        const factor = densityFactors[density] ?? 1.0;

        const A = 0.2 * factor;
        const B = 0.3;
        const maxAttenuation = 40;

        const attenuation = A * Math.pow(fGHz, B) * Math.pow(distanceM, this.gamma);
        return Math.min(attenuation, maxAttenuation);
    }
};

// ============================================
// Antenna Calculations
// ============================================

/** Calculate wavelength from frequency */
export function wavelength(frequencyHz: number): number {
    if (!Number.isFinite(frequencyHz) || frequencyHz <= 0) return 0;
    return C / frequencyHz;
}

/** Calculate antenna element length (λ/2 for dipole) */
export function antennaElementLength(frequencyHz: number): number {
    return wavelength(frequencyHz) / 2;
}

/** Calculate near-field distance (Rayleigh distance: 2D²/λ) */
export function nearFieldDistance(antennaSize: number, frequencyHz: number): number {
    if (!Number.isFinite(antennaSize) || !Number.isFinite(frequencyHz) || antennaSize <= 0 || frequencyHz <= 0) {
        return 0;
    }
    const lambda = wavelength(frequencyHz);
    return (2 * antennaSize * antennaSize) / lambda;
}

/** Calculate Yagi antenna dimensions */
export function yagiDimensions(frequencyHz: number, numElements: number = 5): YagiDimensions {
    const safeElements = Number.isFinite(numElements) && numElements >= 1 ? Math.floor(numElements) : 1;
    const lambda = wavelength(frequencyHz);
    const elementSpacing = lambda * 0.3;
    const totalLength = elementSpacing * (safeElements - 1);
    const elementLength = lambda / 2;

    return {
        totalLengthM: totalLength,
        elementLengthM: elementLength,
        elementSpacingM: elementSpacing,
        numElements: safeElements,
        boomLengthM: totalLength,
        wavelengthM: lambda
    };
}

/** Calculate parabolic dish diameter for given gain */
export function dishDiameter(frequencyHz: number, gainDbi: number = 35): number {
    if (!Number.isFinite(frequencyHz) || !Number.isFinite(gainDbi) || frequencyHz <= 0) return 0;
    const lambda = wavelength(frequencyHz);
    const efficiency = 0.55;
    const gainLinear = Math.pow(10, gainDbi / 10);
    return lambda * Math.sqrt(gainLinear / (Math.PI * Math.PI * efficiency));
}

/** Generate radiation pattern points */
export function radiationPattern(antennaType: AntennaType, numPoints: number = 360): RadiationPatternPoint[] {
    const antenna = ANTENNA_TYPES[antennaType];
    if (!antenna || !Number.isFinite(numPoints) || numPoints <= 0) return [];

    const count = Math.floor(numPoints);
    const points: RadiationPatternPoint[] = [];

    for (let i = 0; i < count; i++) {
        const angle = (i / count) * 2 * Math.PI;
        let gain: number;

        switch (antenna.patternType) {
            case 'toroid':
                gain = 0.95 + 0.05 * Math.cos(angle * 4);
                break;
            case 'directional': {
                const mainLobe = Math.pow(Math.cos(angle / 2), 8);
                const sideLobes = 0.15 * Math.pow(Math.abs(Math.sin(angle * 3)), 2);
                const backLobe = 0.1 * Math.pow(Math.cos(angle / 2 + Math.PI / 2), 4);
                gain = Math.max(mainLobe, sideLobes, backLobe);
                break;
            }
            case 'pencil': {
                const pencilLobe = Math.pow(Math.cos(angle / 2), 50);
                const pencilSidelobes = 0.02 * Math.pow(Math.abs(Math.sin(angle * 8)), 2);
                gain = Math.max(pencilLobe, pencilSidelobes);
                break;
            }
            default:
                gain = 0.5;
        }

        points.push({ angle, gain });
    }

    return points;
}

// ============================================
// Propagation Calculations
// ============================================

/** Calculate Free Space Path Loss in dB (Friis Transmission Equation) */
export function freeSpacePathLoss(distanceM: number, frequencyHz: number): number {
    if (!Number.isFinite(distanceM) || !Number.isFinite(frequencyHz) || distanceM <= 0 || frequencyHz <= 0) {
        return 0;
    }
    return 20 * Math.log10(distanceM) + 20 * Math.log10(frequencyHz) - 147.55;
}

/** Calculate total attenuation through obstacles */
export function obstacleAttenuation(
    frequencyKey: FrequencyKey,
    numWalls: number,
    treeDepthM: number,
    hasExteriorWall: boolean,
    options: ObstacleOptions = {}
): number {
    const band = FREQUENCY_BANDS[frequencyKey];
    if (!band) return 0;

    const wallMaterial = WALL_MATERIALS[options.wallMaterial ?? 'drywall'];
    const exteriorMaterial = WALL_MATERIALS[options.exteriorMaterial ?? 'brick'];
    const treeDensity = options.treeDensity ?? 'medium';
    const useITUModel = options.useITUModel !== false;

    const safeWalls = Number.isFinite(numWalls) && numWalls > 0 ? numWalls : 0;
    const safeTreeDepth = Number.isFinite(treeDepthM) && treeDepthM > 0 ? treeDepthM : 0;

    let totalDb = 0;

    // Wall attenuation (ITU-R P.2040-3 / IEEE 802.11)
    const wallLoss = wallMaterial?.attenuation[frequencyKey] ?? band.wallAttenuationDb;
    totalDb += safeWalls * wallLoss;

    // Tree attenuation (ITU-R P.833-9 or legacy linear)
    if (safeTreeDepth > 0) {
        if (useITUModel) {
            totalDb += VEGETATION_MODEL.getAttenuation(band.frequency, safeTreeDepth, treeDensity);
        } else {
            totalDb += safeTreeDepth * band.treeAttenuationDbPerM;
        }
    }

    // Exterior wall
    if (hasExteriorWall) {
        const extLoss = exteriorMaterial?.attenuation[frequencyKey] ?? band.wallAttenuationDb * 2;
        totalDb += extLoss;
    }

    return totalDb;
}

/** Simple obstacle attenuation (backward compatibility) */
export function obstacleAttenuationSimple(
    frequencyKey: FrequencyKey,
    numWalls: number,
    treeDepthM: number,
    hasExteriorWall: boolean
): number {
    return obstacleAttenuation(frequencyKey, numWalls, treeDepthM, hasExteriorWall, {
        useITUModel: false
    });
}

/** Calculate signal strength at distance (dBm link budget) */
export function signalStrength(
    frequencyKey: FrequencyKey,
    distanceM: number,
    txPowerDbm: number,
    antennaGainDbi: number,
    obstacles: ObstacleConfig = {}
): number {
    const band = FREQUENCY_BANDS[frequencyKey];
    if (!band || !Number.isFinite(distanceM) || distanceM <= 0) return txPowerDbm + antennaGainDbi;

    const fspl = freeSpacePathLoss(distanceM, band.frequency);
    const obstacleDb = obstacleAttenuation(
        frequencyKey,
        obstacles.walls ?? 0,
        obstacles.treeDepthM ?? 0,
        obstacles.exteriorWall ?? false,
        {
            wallMaterial: obstacles.wallMaterial,
            exteriorMaterial: obstacles.exteriorMaterial,
            treeDensity: obstacles.treeDensity,
            useITUModel: obstacles.useITUModel
        }
    );

    return txPowerDbm + antennaGainDbi - fspl - obstacleDb;
}

/** Calculate wave propagation positions for animation */
export function waveFronts(frequencyKey: FrequencyKey, time: number, maxRange: number): WaveFront[] {
    const band = FREQUENCY_BANDS[frequencyKey];
    if (!band || !Number.isFinite(time) || !Number.isFinite(maxRange) || maxRange <= 0) return [];

    const waves: WaveFront[] = [];
    const waveSpeed = 300;
    const waveSpacing = 50 * (band.wavelength / 0.125);
    const numWaves = Math.ceil(maxRange / waveSpacing) + 2;

    for (let i = 0; i < numWaves; i++) {
        const basePosition = (time * waveSpeed + i * waveSpacing) % (maxRange + waveSpacing);
        const opacity = Math.max(0, 1 - basePosition / maxRange);
        waves.push({
            position: basePosition,
            opacity: opacity * 0.6,
            wavelength: band.wavelength
        });
    }

    return waves;
}

/** Calculate signal penetration through obstacles */
export function signalThroughObstacles(
    frequencyKey: FrequencyKey,
    inputSignal: number,
    obstacles: Obstacle[],
    options: ObstacleOptions = {}
): SignalResult[] {
    const band = FREQUENCY_BANDS[frequencyKey];
    if (!band) return [];

    const wallMaterial = options.wallMaterial ? WALL_MATERIALS[options.wallMaterial] : undefined;
    const exteriorMaterial = options.exteriorMaterial ? WALL_MATERIALS[options.exteriorMaterial] : undefined;
    const treeDensity = options.treeDensity ?? 'medium';
    const useITUModel = options.useITUModel === true;

    let currentSignal = inputSignal;
    const results: SignalResult[] = [{ position: 0, signal: currentSignal }];

    for (const obstacle of obstacles) {
        let attenuationDb = 0;

        switch (obstacle.type) {
            case 'wall':
                attenuationDb = wallMaterial?.attenuation[frequencyKey] ?? band.wallAttenuationDb;
                break;
            case 'exterior':
                attenuationDb = exteriorMaterial?.attenuation[frequencyKey] ?? band.wallAttenuationDb * 2;
                break;
            case 'trees': {
                const depth = Math.max(0, obstacle.depthM ?? 0);
                if (depth > 0) {
                    attenuationDb = useITUModel
                        ? VEGETATION_MODEL.getAttenuation(band.frequency, depth, treeDensity)
                        : depth * band.treeAttenuationDbPerM;
                }
                break;
            }
            default:
                attenuationDb = 0;
        }

        currentSignal *= Math.pow(10, -attenuationDb / 20);
        results.push({
            position: obstacle.position,
            signal: currentSignal,
            type: obstacle.type
        });
    }

    return results;
}
