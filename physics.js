/**
 * RF Physics Engine
 * Contains all physics calculations and constants for antenna and frequency simulations
 */

const RFPhysics = (() => {
    // Speed of light in m/s
    const C = 299792458;
    
    // Frequency band definitions
    const FREQUENCY_BANDS = {
        900: {
            name: '900 MHz (HaLow)',
            frequency: 900e6, // Hz
            wavelength: C / 900e6, // ~0.333m
            color: '#ff6b35',
            penetrationWalls: 10,
            typicalRangeM: 2000,
            maxSpeedMbps: 30,
            treeAttenuationDbPerM: 0.05,
            wallAttenuationDb: 3,
            freeSpaceLossRef: 31.5, // dB at 1m
            description: 'Sub-GHz frequencies excel at long-range IoT applications. The longer wavelength diffracts around obstacles effectively, making it ideal for smart agriculture, industrial sensors, and rural connectivity.'
        },
        2400: {
            name: '2.4 GHz WiFi',
            frequency: 2.4e9,
            wavelength: C / 2.4e9, // ~0.125m
            color: '#00d4ff',
            penetrationWalls: 5,
            typicalRangeM: 60,
            maxSpeedMbps: 150,
            treeAttenuationDbPerM: 0.15,
            wallAttenuationDb: 6,
            freeSpaceLossRef: 40,
            description: 'The workhorse of WiFi. Good balance of range and speed, but heavily congested due to widespread use by routers, Bluetooth, microwaves, and countless other devices.'
        },
        5000: {
            name: '5 GHz WiFi',
            frequency: 5e9,
            wavelength: C / 5e9, // ~0.06m
            color: '#8b5cf6',
            penetrationWalls: 2,
            typicalRangeM: 30,
            maxSpeedMbps: 500,
            treeAttenuationDbPerM: 0.25,
            wallAttenuationDb: 10,
            freeSpaceLossRef: 46,
            description: 'Higher frequency means more bandwidth for faster speeds, but shorter range and weaker wall penetration. Best for high-demand devices near the router.'
        },
        6000: {
            name: '6 GHz WiFi 6E',
            frequency: 6e9,
            wavelength: C / 6e9, // ~0.05m
            color: '#ec4899',
            penetrationWalls: 1,
            typicalRangeM: 20,
            maxSpeedMbps: 1000,
            treeAttenuationDbPerM: 0.35,
            wallAttenuationDb: 12,
            freeSpaceLossRef: 48,
            description: 'The newest WiFi band offers fastest speeds with minimal congestion, but signals struggle with any obstacle. Ideal for same-room connections requiring maximum throughput.'
        }
    };
    
    // Antenna type definitions
    const ANTENNA_TYPES = {
        omni: {
            name: 'Omnidirectional Antenna',
            gainDbi: 2,
            horizontalBeamwidth: 360,
            verticalBeamwidth: 80,
            patternType: 'toroid',
            description: 'Radiates equally in all horizontal directions, creating a donut-shaped pattern. Ideal for WiFi routers and mobile devices where the direction of other devices is unknown.',
            uses: ['WiFi routers', 'Mobile phones', 'Broadcast towers', 'Indoor access points']
        },
        yagi: {
            name: 'Yagi-Uda Antenna',
            gainDbi: 12,
            horizontalBeamwidth: 50,
            verticalBeamwidth: 50,
            patternType: 'directional',
            description: 'A directional antenna with driven element, reflector, and directors that focus energy into a beam. More elements = narrower beam and higher gain.',
            uses: ['Point-to-point links', 'Long-range WiFi', 'Amateur radio', 'TV reception']
        },
        dish: {
            name: 'Parabolic Dish Antenna',
            gainDbi: 35,
            horizontalBeamwidth: 3,
            verticalBeamwidth: 3,
            patternType: 'pencil',
            description: 'Uses a parabolic reflector to focus radio waves into an extremely narrow beam. Highest gain but requires precise aiming.',
            uses: ['Satellite communication', 'Long-range PtP links', 'Radio astronomy', 'Microwave backhaul']
        }
    };
    
    /**
     * Calculate wavelength from frequency
     * @param {number} frequencyHz - Frequency in Hz
     * @returns {number} Wavelength in meters
     */
    function wavelength(frequencyHz) {
        return C / frequencyHz;
    }
    
    /**
     * Calculate antenna element length (approximately λ/2 for dipole)
     * @param {number} frequencyHz - Frequency in Hz
     * @returns {number} Element length in meters
     */
    function antennaElementLength(frequencyHz) {
        return wavelength(frequencyHz) / 2;
    }
    
    /**
     * Calculate Yagi antenna total length based on number of elements
     * @param {number} frequencyHz - Frequency in Hz
     * @param {number} numElements - Number of elements (typically 3-15)
     * @returns {object} Antenna dimensions
     */
    function yagiDimensions(frequencyHz, numElements = 5) {
        const lambda = wavelength(frequencyHz);
        const elementSpacing = lambda * 0.3; // Typical spacing
        const totalLength = elementSpacing * (numElements - 1);
        const elementLength = lambda / 2;
        
        return {
            totalLengthM: totalLength,
            elementLengthM: elementLength,
            elementSpacingM: elementSpacing,
            numElements: numElements,
            boomLengthM: totalLength,
            wavelengthM: lambda
        };
    }
    
    /**
     * Calculate parabolic dish diameter for given gain
     * @param {number} frequencyHz - Frequency in Hz
     * @param {number} gainDbi - Desired gain in dBi
     * @returns {number} Dish diameter in meters
     */
    function dishDiameter(frequencyHz, gainDbi = 35) {
        const lambda = wavelength(frequencyHz);
        // Gain ≈ (π * D / λ)² * efficiency (assume 0.55 efficiency)
        // D = λ * sqrt(Gain / (π² * efficiency))
        const efficiency = 0.55;
        const gainLinear = Math.pow(10, gainDbi / 10);
        return lambda * Math.sqrt(gainLinear / (Math.PI * Math.PI * efficiency));
    }
    
    /**
     * Calculate Free Space Path Loss (FSPL) in dB
     * @param {number} distanceM - Distance in meters
     * @param {number} frequencyHz - Frequency in Hz
     * @returns {number} Path loss in dB
     */
    function freeSpacePathLoss(distanceM, frequencyHz) {
        if (distanceM <= 0) return 0;
        // FSPL = 20*log10(d) + 20*log10(f) + 20*log10(4π/c)
        // Simplified: FSPL = 20*log10(d) + 20*log10(f) - 147.55
        return 20 * Math.log10(distanceM) + 20 * Math.log10(frequencyHz) - 147.55;
    }
    
    /**
     * Calculate total attenuation through obstacles
     * @param {number} frequencyKey - Frequency band key (900, 2400, 5000, 6000)
     * @param {number} numWalls - Number of interior walls
     * @param {number} treeDepthM - Depth of tree coverage in meters
     * @param {boolean} hasExteriorWall - Whether there's an exterior wall
     * @returns {number} Total attenuation in dB
     */
    function obstacleAttenuation(frequencyKey, numWalls, treeDepthM, hasExteriorWall) {
        const band = FREQUENCY_BANDS[frequencyKey];
        if (!band) return 0;
        
        let totalDb = 0;
        
        // Wall attenuation
        totalDb += numWalls * band.wallAttenuationDb;
        
        // Tree attenuation
        totalDb += treeDepthM * band.treeAttenuationDbPerM;
        
        // Exterior wall (typically 2x interior wall)
        if (hasExteriorWall) {
            totalDb += band.wallAttenuationDb * 2;
        }
        
        return totalDb;
    }
    
    /**
     * Calculate signal strength at distance considering obstacles
     * @param {number} frequencyKey - Frequency band key
     * @param {number} distanceM - Distance in meters
     * @param {number} txPowerDbm - Transmit power in dBm
     * @param {number} antennaGainDbi - Antenna gain in dBi
     * @param {object} obstacles - Obstacle configuration
     * @returns {number} Received signal strength in dBm
     */
    function signalStrength(frequencyKey, distanceM, txPowerDbm, antennaGainDbi, obstacles = {}) {
        const band = FREQUENCY_BANDS[frequencyKey];
        if (!band || distanceM <= 0) return txPowerDbm + antennaGainDbi;
        
        const fspl = freeSpacePathLoss(distanceM, band.frequency);
        const obstacleDb = obstacleAttenuation(
            frequencyKey,
            obstacles.walls || 0,
            obstacles.treeDepthM || 0,
            obstacles.exteriorWall || false
        );
        
        return txPowerDbm + antennaGainDbi - fspl - obstacleDb;
    }
    
    /**
     * Generate radiation pattern points for antenna visualization
     * @param {string} antennaType - Type of antenna (omni, yagi, dish)
     * @param {number} numPoints - Number of points to generate
     * @returns {Array} Array of {angle, gain} points (gain normalized 0-1)
     */
    function radiationPattern(antennaType, numPoints = 360) {
        const antenna = ANTENNA_TYPES[antennaType];
        if (!antenna) return [];
        
        const points = [];
        const beamwidthRad = (antenna.horizontalBeamwidth / 2) * (Math.PI / 180);
        
        for (let i = 0; i < numPoints; i++) {
            const angle = (i / numPoints) * 2 * Math.PI;
            let gain;
            
            switch (antenna.patternType) {
                case 'toroid':
                    // Omnidirectional: constant in azimuth, cosine in elevation
                    gain = 0.7 + 0.3 * Math.abs(Math.sin(angle * 2));
                    break;
                    
                case 'directional':
                    // Yagi: main lobe + sidelobes
                    const mainLobe = Math.pow(Math.cos(angle / 2), 8);
                    const sideLobes = 0.15 * Math.pow(Math.abs(Math.sin(angle * 3)), 2);
                    const backLobe = 0.1 * Math.pow(Math.cos(angle / 2 + Math.PI / 2), 4);
                    gain = Math.max(mainLobe, sideLobes, backLobe);
                    break;
                    
                case 'pencil':
                    // Dish: very narrow main lobe, minimal sidelobes
                    const pencilLobe = Math.pow(Math.cos(angle / 2), 50);
                    const pencilSidelobes = 0.02 * Math.pow(Math.abs(Math.sin(angle * 8)), 2);
                    gain = Math.max(pencilLobe, pencilSidelobes);
                    break;
                    
                default:
                    gain = 0.5;
            }
            
            points.push({ angle, gain });
        }
        
        return points;
    }
    
    /**
     * Calculate wave propagation positions for animation
     * @param {number} frequencyKey - Frequency band key
     * @param {number} time - Current time in seconds
     * @param {number} maxRange - Maximum visualization range in pixels
     * @returns {Array} Array of wave fronts with positions and opacities
     */
    function waveFronts(frequencyKey, time, maxRange) {
        const band = FREQUENCY_BANDS[frequencyKey];
        if (!band) return [];
        
        const waves = [];
        const waveSpeed = 300; // Pixels per second (scaled visualization)
        const waveSpacing = 50 * (band.wavelength / 0.125); // Scale spacing by wavelength relative to 2.4GHz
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
    
    /**
     * Calculate signal penetration through obstacles for visualization
     * @param {number} frequencyKey - Frequency band key
     * @param {number} inputSignal - Input signal level (0-1)
     * @param {Array} obstacles - Array of obstacles with type and position
     * @returns {Array} Array of signal levels after each obstacle
     */
    function signalThroughObstacles(frequencyKey, inputSignal, obstacles) {
        const band = FREQUENCY_BANDS[frequencyKey];
        if (!band) return [];
        
        let currentSignal = inputSignal;
        const results = [{ position: 0, signal: currentSignal }];
        
        for (const obstacle of obstacles) {
            let attenuationFactor;
            
            switch (obstacle.type) {
                case 'wall':
                    attenuationFactor = Math.pow(10, -band.wallAttenuationDb / 20);
                    break;
                case 'exterior':
                    attenuationFactor = Math.pow(10, -band.wallAttenuationDb * 2 / 20);
                    break;
                case 'trees':
                    const treeDb = obstacle.depthM * band.treeAttenuationDbPerM;
                    attenuationFactor = Math.pow(10, -treeDb / 20);
                    break;
                default:
                    attenuationFactor = 1;
            }
            
            currentSignal *= attenuationFactor;
            results.push({
                position: obstacle.position,
                signal: currentSignal,
                type: obstacle.type
            });
        }
        
        return results;
    }

    // Public API
    return {
        C,
        FREQUENCY_BANDS,
        ANTENNA_TYPES,
        wavelength,
        antennaElementLength,
        yagiDimensions,
        dishDiameter,
        freeSpacePathLoss,
        obstacleAttenuation,
        signalStrength,
        radiationPattern,
        waveFronts,
        signalThroughObstacles
    };
})();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = RFPhysics;
}
