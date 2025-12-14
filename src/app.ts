/**
 * RF Explorer - Main Application
 * Interactive physics-based visualization of antenna types and radio frequencies
 */

import * as RFPhysics from './lib/physics';
import * as Antenna3D from './lib/antenna3d';
import * as Propagation3D from './lib/propagation3d';
import type { FrequencyKey, AntennaType } from './lib/physics';

// ============================================
// Types
// ============================================

interface AppState {
    currentSection: string;
    antenna: {
        type: AntennaType;
        frequencyKey: FrequencyKey;
        viewMode: '2d' | '3d';
    };
    frequency: {
        band: FrequencyKey;
        playing: boolean;
        compareAll: boolean;
        viewMode: '2d' | '3d';
    };
    environment: {
        walls: boolean;
        trees: boolean;
        exterior: boolean;
    };
    comparison: {
        a: { antenna: AntennaType; freq: FrequencyKey };
        b: { antenna: AntennaType; freq: FrequencyKey };
    };
    animation: {
        time: number;
        lastFrameTime: number;
    };
}

interface Obstacle {
    type: 'wall' | 'trees' | 'exterior';
    x: number;
    width: number;
    depthM?: number;
    label: string;
}

interface SignalLevel {
    x: number;
    signal: number;
}

interface CanvasSize {
    width: number;
    height: number;
}

// ============================================
// Application Entry Point
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    // ============================================
    // State Management
    // ============================================
    const state: AppState = {
        currentSection: 'hero',
        antenna: {
            type: 'omni',
            frequencyKey: 2400,
            viewMode: '2d'
        },
        frequency: {
            band: 900,
            playing: true,
            compareAll: false,
            viewMode: '2d'
        },
        environment: {
            walls: true,
            trees: false,
            exterior: false
        },
        comparison: {
            a: { antenna: 'omni', freq: 900 },
            b: { antenna: 'yagi', freq: 5000 }
        },
        animation: {
            time: 0,
            lastFrameTime: 0
        }
    };

    // ============================================
    // Canvas Contexts
    // ============================================
    const heroCanvas = document.getElementById('hero-canvas') as HTMLCanvasElement | null;
    const antennaCanvas = document.getElementById('antenna-canvas') as HTMLCanvasElement | null;
    const frequencyCanvas = document.getElementById('frequency-canvas') as HTMLCanvasElement | null;
    const comparisonCanvasA = document.getElementById('comparison-canvas-a') as HTMLCanvasElement | null;
    const comparisonCanvasB = document.getElementById('comparison-canvas-b') as HTMLCanvasElement | null;

    const heroCtx = heroCanvas?.getContext('2d');
    const antennaCtx = antennaCanvas?.getContext('2d');
    const frequencyCtx = frequencyCanvas?.getContext('2d');
    const compCtxA = comparisonCanvasA?.getContext('2d');
    const compCtxB = comparisonCanvasB?.getContext('2d');

    // ============================================
    // Utility Functions
    // ============================================
    function resizeCanvas(canvas: HTMLCanvasElement | null): CanvasSize | undefined {
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        const ctx = canvas.getContext('2d');
        ctx?.scale(dpr, dpr);
        return { width: rect.width, height: rect.height };
    }

    function resizeAllCanvases(): void {
        resizeCanvas(heroCanvas);
        resizeCanvas(antennaCanvas);
        resizeCanvas(frequencyCanvas);
        resizeCanvas(comparisonCanvasA);
        resizeCanvas(comparisonCanvasB);
    }

    // Debounce resize
    let resizeTimeout: ReturnType<typeof setTimeout>;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(resizeAllCanvases, 100);
    });

    // ============================================
    // Hero Animation
    // ============================================
    function drawHero(time: number): void {
        if (!heroCtx || !heroCanvas) return;

        const { width, height } = heroCanvas.getBoundingClientRect();
        heroCtx.clearRect(0, 0, width, height);

        const centerX = width / 2;
        const centerY = height / 2;
        const maxRadius = Math.max(width, height);

        const numRings = 8;
        const ringSpeed = 50;

        for (let i = 0; i < numRings; i++) {
            const baseRadius = ((time * ringSpeed + i * (maxRadius / numRings)) % maxRadius);
            const opacity = (1 - baseRadius / maxRadius) * 0.3;

            const hue = 180 + (baseRadius / maxRadius) * 60;
            heroCtx.strokeStyle = `hsla(${hue}, 80%, 60%, ${opacity})`;
            heroCtx.lineWidth = 2;

            heroCtx.beginPath();
            heroCtx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2);
            heroCtx.stroke();
        }

        const gradient = heroCtx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 100);
        gradient.addColorStop(0, 'rgba(0, 212, 255, 0.3)');
        gradient.addColorStop(0.5, 'rgba(139, 92, 246, 0.1)');
        gradient.addColorStop(1, 'transparent');

        heroCtx.fillStyle = gradient;
        heroCtx.beginPath();
        heroCtx.arc(centerX, centerY, 100, 0, Math.PI * 2);
        heroCtx.fill();
    }

    // ============================================
    // Antenna Visualization
    // ============================================
    function drawAntennaPattern(time: number): void {
        if (!antennaCtx || !antennaCanvas) return;

        const { width, height } = antennaCanvas.getBoundingClientRect();
        antennaCtx.clearRect(0, 0, width, height);

        const centerX = width / 2;
        const centerY = height / 2;
        const maxRadius = Math.min(width, height) * 0.4;

        const pattern = RFPhysics.radiationPattern(state.antenna.type, 360);
        const antenna = RFPhysics.ANTENNA_TYPES[state.antenna.type];
        const freqBand = RFPhysics.FREQUENCY_BANDS[state.antenna.frequencyKey];

        if (!pattern.length || !freqBand) return;

        // Draw grid circles
        antennaCtx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        antennaCtx.lineWidth = 1;
        for (let r = 0.25; r <= 1; r += 0.25) {
            antennaCtx.beginPath();
            antennaCtx.arc(centerX, centerY, maxRadius * r, 0, Math.PI * 2);
            antennaCtx.stroke();
        }

        // Draw grid lines
        for (let a = 0; a < 360; a += 30) {
            const rad = a * Math.PI / 180;
            antennaCtx.beginPath();
            antennaCtx.moveTo(centerX, centerY);
            antennaCtx.lineTo(
                centerX + Math.cos(rad) * maxRadius,
                centerY + Math.sin(rad) * maxRadius
            );
            antennaCtx.stroke();
        }

        // Draw radiation pattern with animation
        const pulsePhase = Math.sin(time * 2) * 0.1 + 1;

        antennaCtx.beginPath();
        for (let i = 0; i < pattern.length; i++) {
            const { angle, gain } = pattern[i];
            const radius = gain * maxRadius * pulsePhase;
            const x = centerX + Math.cos(angle - Math.PI / 2) * radius;
            const y = centerY + Math.sin(angle - Math.PI / 2) * radius;

            if (i === 0) {
                antennaCtx.moveTo(x, y);
            } else {
                antennaCtx.lineTo(x, y);
            }
        }
        antennaCtx.closePath();

        const gradient = antennaCtx.createRadialGradient(centerX, centerY, 0, centerX, centerY, maxRadius);
        gradient.addColorStop(0, freqBand.color + '40');
        gradient.addColorStop(0.7, freqBand.color + '20');
        gradient.addColorStop(1, 'transparent');
        antennaCtx.fillStyle = gradient;
        antennaCtx.fill();

        antennaCtx.strokeStyle = freqBand.color;
        antennaCtx.lineWidth = 2;
        antennaCtx.stroke();

        drawAntennaIcon(antennaCtx, centerX, centerY, state.antenna.type, freqBand.color);

        // Draw beam width indicator
        if (state.antenna.type !== 'omni') {
            const beamAngle = (antenna.horizontalBeamwidth / 2) * Math.PI / 180;
            antennaCtx.strokeStyle = freqBand.color + '60';
            antennaCtx.lineWidth = 1;
            antennaCtx.setLineDash([5, 5]);

            antennaCtx.beginPath();
            antennaCtx.moveTo(centerX, centerY);
            antennaCtx.lineTo(
                centerX + Math.cos(-Math.PI / 2 + beamAngle) * maxRadius * 1.1,
                centerY + Math.sin(-Math.PI / 2 + beamAngle) * maxRadius * 1.1
            );
            antennaCtx.moveTo(centerX, centerY);
            antennaCtx.lineTo(
                centerX + Math.cos(-Math.PI / 2 - beamAngle) * maxRadius * 1.1,
                centerY + Math.sin(-Math.PI / 2 - beamAngle) * maxRadius * 1.1
            );
            antennaCtx.stroke();
            antennaCtx.setLineDash([]);
        }

        // Labels
        antennaCtx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        antennaCtx.font = '12px Inter, sans-serif';
        antennaCtx.textAlign = 'center';
        antennaCtx.fillText('0°', centerX, centerY - maxRadius - 10);
        antennaCtx.fillText('180°', centerX, centerY + maxRadius + 20);
        antennaCtx.fillText('90°', centerX + maxRadius + 20, centerY + 4);
        antennaCtx.fillText('270°', centerX - maxRadius - 25, centerY + 4);
    }

    function drawAntennaIcon(ctx: CanvasRenderingContext2D, x: number, y: number, type: AntennaType, color: string): void {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = color;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;

        switch (type) {
            case 'omni':
                ctx.beginPath();
                ctx.roundRect(-3, -20, 6, 40, 2);
                ctx.fill();
                break;

            case 'yagi':
                ctx.fillRect(-25, -2, 50, 4);
                for (let i = -2; i <= 2; i++) {
                    const elemHeight = i === -1 ? 18 : 14;
                    ctx.fillRect(i * 10 - 2, -elemHeight, 4, elemHeight * 2);
                }
                break;

            case 'dish':
                ctx.beginPath();
                ctx.arc(0, 0, 20, -0.7 * Math.PI, -0.3 * Math.PI, false);
                ctx.lineWidth = 4;
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(-5, -15);
                ctx.stroke();
                ctx.fillRect(-6, -18, 4, 4);
                break;
        }

        ctx.restore();
    }

    // ============================================
    // Frequency Propagation Visualization
    // ============================================
    function drawFrequencyPropagation(time: number): void {
        if (!frequencyCtx || !frequencyCanvas) return;

        const { width, height } = frequencyCanvas.getBoundingClientRect();
        frequencyCtx.clearRect(0, 0, width, height);

        const startX = 60;
        const endX = width - 40;
        const centerY = height / 2;

        const obstacles: Obstacle[] = [];
        const currentX = startX + 80;

        if (state.environment.walls) {
            const wallSpacing = (endX - startX - 200) / 4;
            for (let i = 0; i < 3; i++) {
                obstacles.push({
                    type: 'wall',
                    x: currentX + i * wallSpacing,
                    width: 8,
                    label: 'Wall'
                });
            }
        }

        if (state.environment.trees) {
            const treeStartX = state.environment.walls ? currentX + 3 * ((endX - startX - 200) / 4) + 50 : currentX;
            obstacles.push({
                type: 'trees',
                x: treeStartX,
                width: 100,
                depthM: 100,
                label: '100m Trees'
            });
        }

        if (state.environment.exterior) {
            const extX = obstacles.length > 0
                ? obstacles[obstacles.length - 1].x + obstacles[obstacles.length - 1].width + 30
                : currentX;
            obstacles.push({
                type: 'exterior',
                x: Math.min(extX, endX - 60),
                width: 15,
                label: 'Ext. Wall'
            });
        }

        // Draw obstacles
        for (const obs of obstacles) {
            if (obs.type === 'wall') {
                frequencyCtx.fillStyle = 'rgba(100, 100, 150, 0.8)';
                frequencyCtx.fillRect(obs.x, centerY - 100, obs.width, 200);
            } else if (obs.type === 'trees') {
                const treeGradient = frequencyCtx.createLinearGradient(obs.x, 0, obs.x + obs.width, 0);
                treeGradient.addColorStop(0, 'rgba(34, 139, 34, 0.3)');
                treeGradient.addColorStop(0.5, 'rgba(34, 139, 34, 0.5)');
                treeGradient.addColorStop(1, 'rgba(34, 139, 34, 0.3)');
                frequencyCtx.fillStyle = treeGradient;
                frequencyCtx.fillRect(obs.x, centerY - 120, obs.width, 240);

                frequencyCtx.fillStyle = 'rgba(34, 139, 34, 0.8)';
                for (let tx = obs.x + 15; tx < obs.x + obs.width - 10; tx += 25) {
                    for (let ty = centerY - 80; ty < centerY + 80; ty += 40) {
                        drawTree(frequencyCtx, tx + Math.random() * 10, ty + Math.random() * 10, 15);
                    }
                }
            } else if (obs.type === 'exterior') {
                frequencyCtx.fillStyle = 'rgba(80, 70, 60, 0.9)';
                frequencyCtx.fillRect(obs.x, centerY - 110, obs.width, 220);
            }

            frequencyCtx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            frequencyCtx.font = '10px Inter, sans-serif';
            frequencyCtx.textAlign = 'center';
            frequencyCtx.fillText(obs.label, obs.x + obs.width / 2, centerY + 130);
        }

        // Draw transmitter
        frequencyCtx.fillStyle = '#4ade80';
        frequencyCtx.beginPath();
        frequencyCtx.arc(startX, centerY, 12, 0, Math.PI * 2);
        frequencyCtx.fill();
        frequencyCtx.fillStyle = '#fff';
        frequencyCtx.font = '10px Inter, sans-serif';
        frequencyCtx.textAlign = 'center';
        frequencyCtx.fillText('TX', startX, centerY + 4);

        // Draw waves
        const freqsToDraw: FrequencyKey[] = state.frequency.compareAll
            ? [900, 2400, 5000, 6000]
            : [state.frequency.band];

        for (const freqKey of freqsToDraw) {
            drawFrequencyWaves(frequencyCtx, freqKey, time, startX, endX, centerY, obstacles);
        }

        // Draw receiver
        frequencyCtx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        frequencyCtx.beginPath();
        frequencyCtx.arc(endX - 20, centerY, 12, 0, Math.PI * 2);
        frequencyCtx.fill();
        frequencyCtx.strokeStyle = '#fff';
        frequencyCtx.lineWidth = 2;
        frequencyCtx.stroke();
        frequencyCtx.fillStyle = '#fff';
        frequencyCtx.font = '10px Inter, sans-serif';
        frequencyCtx.fillText('RX', endX - 20, centerY + 4);
    }

    function drawFrequencyWaves(
        ctx: CanvasRenderingContext2D,
        freqKey: FrequencyKey,
        time: number,
        startX: number,
        endX: number,
        centerY: number,
        obstacles: Obstacle[]
    ): void {
        const band = RFPhysics.FREQUENCY_BANDS[freqKey];
        if (!band) return;

        const waveSpeed = state.frequency.playing ? 80 : 0;
        const range = endX - startX;

        const wavelengthPx = Math.max(15, band.wavelength * 150);

        let currentSignal = 1.0;
        const signalLevels: SignalLevel[] = [{ x: startX, signal: 1.0 }];

        for (const obs of obstacles) {
            let attenuation: number;
            if (obs.type === 'wall') {
                attenuation = Math.pow(10, -band.wallAttenuationDb / 20);
            } else if (obs.type === 'trees') {
                const treeDb = (obs.depthM ?? 0) * band.treeAttenuationDbPerM;
                attenuation = Math.pow(10, -treeDb / 20);
            } else if (obs.type === 'exterior') {
                attenuation = Math.pow(10, -(band.wallAttenuationDb * 2) / 20);
            } else {
                attenuation = 1;
            }

            signalLevels.push({ x: obs.x, signal: currentSignal });
            currentSignal *= attenuation;
            signalLevels.push({ x: obs.x + obs.width, signal: currentSignal });
        }
        signalLevels.push({ x: endX, signal: currentSignal });

        const numWaves = 15;
        const yOffset = freqKey === 900 ? -30 : freqKey === 2400 ? -10 : freqKey === 5000 ? 10 : 30;

        for (let w = 0; w < numWaves; w++) {
            const wavePhase = ((time * waveSpeed + w * wavelengthPx) % range);
            const waveX = startX + wavePhase;

            let signalLevel = 1.0;
            for (let i = 0; i < signalLevels.length - 1; i++) {
                if (waveX >= signalLevels[i].x && waveX < signalLevels[i + 1].x) {
                    signalLevel = signalLevels[i].signal;
                    break;
                }
            }
            if (waveX >= signalLevels[signalLevels.length - 1].x) {
                signalLevel = signalLevels[signalLevels.length - 1].signal;
            }

            const distanceFade = 1 - (wavePhase / range) * 0.3;
            const opacity = signalLevel * distanceFade * 0.7;

            if (opacity < 0.02) continue;

            ctx.strokeStyle = band.color;
            ctx.globalAlpha = opacity;
            ctx.lineWidth = 2 + signalLevel;

            ctx.beginPath();
            ctx.arc(waveX, centerY + yOffset, 8 + signalLevel * 15, -Math.PI * 0.4, Math.PI * 0.4);
            ctx.stroke();
        }

        ctx.globalAlpha = 1;

        // Signal strength indicator
        const endSignal = signalLevels[signalLevels.length - 1].signal;
        const barHeight = 60;
        const barWidth = 8;
        const barX = endX + 10;
        const barY = centerY + yOffset - barHeight / 2;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(barX, barY, barWidth, barHeight);

        ctx.fillStyle = band.color;
        ctx.fillRect(barX, barY + barHeight * (1 - endSignal), barWidth, barHeight * endSignal);

        ctx.fillStyle = band.color;
        ctx.font = '10px JetBrains Mono, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${Math.round(endSignal * 100)}%`, barX + barWidth + 4, centerY + yOffset + 4);
    }

    function drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
        ctx.beginPath();
        ctx.moveTo(x, y - size);
        ctx.lineTo(x - size * 0.6, y + size * 0.3);
        ctx.lineTo(x + size * 0.6, y + size * 0.3);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(100, 70, 40, 0.8)';
        ctx.fillRect(x - 2, y + size * 0.3, 4, size * 0.3);
        ctx.fillStyle = 'rgba(34, 139, 34, 0.8)';
    }

    // ============================================
    // Comparison View
    // ============================================
    function drawComparison(
        ctx: CanvasRenderingContext2D | null | undefined,
        canvas: HTMLCanvasElement | null,
        config: { antenna: AntennaType; freq: FrequencyKey },
        time: number
    ): void {
        if (!ctx || !canvas) return;

        const { width, height } = canvas.getBoundingClientRect();
        ctx.clearRect(0, 0, width, height);

        const centerX = width / 2;
        const centerY = height / 2;
        const maxRadius = Math.min(width, height) * 0.35;

        const pattern = RFPhysics.radiationPattern(config.antenna, 360);
        const freqBand = RFPhysics.FREQUENCY_BANDS[config.freq];

        if (!pattern.length || !freqBand) return;

        const pulsePhase = Math.sin(time * 2) * 0.05 + 1;

        ctx.beginPath();
        for (let i = 0; i < pattern.length; i++) {
            const { angle, gain } = pattern[i];
            const radius = gain * maxRadius * pulsePhase;
            const x = centerX + Math.cos(angle - Math.PI / 2) * radius;
            const y = centerY + Math.sin(angle - Math.PI / 2) * radius;

            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();

        const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, maxRadius);
        gradient.addColorStop(0, freqBand.color + '50');
        gradient.addColorStop(1, freqBand.color + '10');
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.strokeStyle = freqBand.color;
        ctx.lineWidth = 2;
        ctx.stroke();

        drawAntennaIcon(ctx, centerX, centerY, config.antenna, freqBand.color);

        const antenna = RFPhysics.ANTENNA_TYPES[config.antenna];
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.font = '11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${antenna.gainDbi} dBi   |   ${antenna.horizontalBeamwidth}°`, centerX, height - 15);
    }

    // ============================================
    // Geometry Display
    // ============================================
    function updateGeometryDisplay(): void {
        const geometryViz = document.getElementById('geometry-viz');
        if (!geometryViz) return;

        const freqKey = state.antenna.frequencyKey;
        const freqBand = RFPhysics.FREQUENCY_BANDS[freqKey];
        const antennaType = state.antenna.type;

        if (!freqBand) return;

        geometryViz.innerHTML = '';

        const container = document.createElement('div');
        container.style.cssText = 'display: flex; align-items: center; justify-content: center; gap: 8px; height: 100%;';

        if (antennaType === 'yagi') {
            const dims = RFPhysics.yagiDimensions(freqBand.frequency, 5);
            const scale = Math.min(180 / (dims.totalLengthM * 100), 50 / (dims.elementLengthM * 100));

            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '180');
            svg.setAttribute('height', '50');
            svg.setAttribute('viewBox', '0 0 180 50');

            const boom = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            boom.setAttribute('x', '10');
            boom.setAttribute('y', '23');
            boom.setAttribute('width', `${dims.totalLengthM * 100 * scale}`);
            boom.setAttribute('height', '4');
            boom.setAttribute('fill', freqBand.color);
            boom.setAttribute('rx', '1');
            svg.appendChild(boom);

            for (let i = 0; i < dims.numElements; i++) {
                const elemX = 10 + i * dims.elementSpacingM * 100 * scale;
                const elemHeight = dims.elementLengthM * 100 * scale * (i === 1 ? 1 : 0.85);
                const elem = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
                elem.setAttribute('x', String(elemX - 1.5));
                elem.setAttribute('y', String(25 - elemHeight / 2));
                elem.setAttribute('width', '3');
                elem.setAttribute('height', String(elemHeight));
                elem.setAttribute('fill', freqBand.color);
                elem.setAttribute('rx', '1');
                svg.appendChild(elem);
            }

            container.appendChild(svg);

            const dimText = document.createElement('div');
            dimText.style.cssText = 'font-size: 10px; color: #a0a0c0; font-family: "JetBrains Mono", monospace;';
            dimText.innerHTML = `${(dims.totalLengthM * 100).toFixed(0)}cm × ${(dims.elementLengthM * 100).toFixed(0)}cm`;
            container.appendChild(dimText);

        } else if (antennaType === 'dish') {
            const diameter = RFPhysics.dishDiameter(freqBand.frequency, 35);
            const scaledDia = Math.min(45, diameter * 40);

            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '60');
            svg.setAttribute('height', '50');

            const arc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            const arcPath = `M ${30 - scaledDia / 2} 35 Q 30 ${35 - scaledDia * 0.7} ${30 + scaledDia / 2} 35`;
            arc.setAttribute('d', arcPath);
            arc.setAttribute('stroke', freqBand.color);
            arc.setAttribute('stroke-width', '4');
            arc.setAttribute('fill', 'none');
            svg.appendChild(arc);

            container.appendChild(svg);

            const dimText = document.createElement('div');
            dimText.style.cssText = 'font-size: 10px; color: #a0a0c0; font-family: "JetBrains Mono", monospace;';
            dimText.innerHTML = `⌀${(diameter * 100).toFixed(0)}cm`;
            container.appendChild(dimText);

        } else {
            const elemLength = RFPhysics.antennaElementLength(freqBand.frequency);
            const scaledHeight = Math.min(40, elemLength * 120);

            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '30');
            svg.setAttribute('height', '50');

            const dipole = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            dipole.setAttribute('x', '12');
            dipole.setAttribute('y', String((50 - scaledHeight) / 2));
            dipole.setAttribute('width', '6');
            dipole.setAttribute('height', String(scaledHeight));
            dipole.setAttribute('fill', freqBand.color);
            dipole.setAttribute('rx', '2');
            svg.appendChild(dipole);

            container.appendChild(svg);

            const dimText = document.createElement('div');
            dimText.style.cssText = 'font-size: 10px; color: #a0a0c0; font-family: "JetBrains Mono", monospace;';
            dimText.innerHTML = `~${(elemLength * 100).toFixed(1)}cm`;
            container.appendChild(dimText);
        }

        geometryViz.appendChild(container);
    }

    // ============================================
    // UI Updates
    // ============================================
    function updateAntennaUI(): void {
        const antenna = RFPhysics.ANTENNA_TYPES[state.antenna.type];
        const freqBand = RFPhysics.FREQUENCY_BANDS[state.antenna.frequencyKey];

        if (!antenna || !freqBand) return;

        const statGain = document.getElementById('stat-gain');
        const statBeamwidth = document.getElementById('stat-beamwidth');
        const statElementLength = document.getElementById('stat-element-length');
        const antennaName = document.getElementById('antenna-name');
        const antennaDesc = document.getElementById('antenna-desc');
        const usesList = document.getElementById('antenna-uses');

        if (statGain) statGain.textContent = `${antenna.gainDbi} dBi`;
        if (statBeamwidth) statBeamwidth.textContent = `${antenna.horizontalBeamwidth}°`;

        const elemLength = RFPhysics.antennaElementLength(freqBand.frequency);
        if (statElementLength) statElementLength.textContent = `~${(elemLength * 100).toFixed(1)} cm`;

        if (antennaName) antennaName.textContent = antenna.name;
        if (antennaDesc) antennaDesc.textContent = antenna.description;

        if (usesList) usesList.innerHTML = antenna.uses.map(u => `<li>${u}</li>`).join('');

        document.querySelectorAll('.antenna-btn').forEach(btn => {
            btn.classList.toggle('active', (btn as HTMLElement).dataset.type === state.antenna.type);
        });

        document.querySelectorAll('.freq-labels span').forEach((span, i) => {
            const freqs: FrequencyKey[] = [900, 2400, 5000, 6000];
            (span as HTMLElement).style.fontWeight = freqs[i] === state.antenna.frequencyKey ? '600' : '400';
            (span as HTMLElement).style.color = freqs[i] === state.antenna.frequencyKey ? '#fff' : '';
        });

        updateGeometryDisplay();
    }

    function updateFrequencyUI(): void {
        const freqBand = RFPhysics.FREQUENCY_BANDS[state.frequency.band];

        if (!freqBand) return;

        const freqName = document.getElementById('freq-name');
        const statWavelength = document.getElementById('stat-wavelength');
        const statRange = document.getElementById('stat-range');
        const statPenetration = document.getElementById('stat-penetration');
        const statSpeed = document.getElementById('stat-speed');
        const statTreeLoss = document.getElementById('stat-tree-loss');
        const freqDesc = document.getElementById('freq-desc');
        const playIcon = document.getElementById('play-icon');

        if (freqName) freqName.textContent = freqBand.name;
        if (statWavelength) statWavelength.textContent = `~${(freqBand.wavelength * 100).toFixed(1)} cm`;
        if (statRange) {
            statRange.textContent = freqBand.typicalRangeM >= 1000
                ? `${(freqBand.typicalRangeM / 1000).toFixed(1)} km`
                : `${freqBand.typicalRangeM} m`;
        }
        if (statPenetration) statPenetration.textContent = `${freqBand.penetrationWalls}+ walls`;
        if (statSpeed) {
            statSpeed.textContent = freqBand.maxSpeedMbps >= 1000
                ? `${(freqBand.maxSpeedMbps / 1000).toFixed(1)}+ Gbps`
                : `~${freqBand.maxSpeedMbps} Mbps`;
        }
        if (statTreeLoss) statTreeLoss.textContent = `~${freqBand.treeAttenuationDbPerM.toFixed(2)} dB/m`;
        if (freqDesc) freqDesc.textContent = freqBand.description;

        document.querySelectorAll('.freq-btn').forEach(btn => {
            btn.classList.toggle('active', parseInt((btn as HTMLElement).dataset.freq ?? '0') === state.frequency.band);
        });

        if (playIcon) playIcon.textContent = state.frequency.playing ? '⏸' : '▶';
    }

    function updateViewMode(): void {
        const container2D = document.getElementById('propagation-2d-container');
        const container3D = document.getElementById('propagation-3d-container');
        const btn2D = document.getElementById('btn-view-2d');
        const btn3D = document.getElementById('btn-view-3d');
        const resetViewBtn = document.getElementById('btn-reset-view');

        if (state.frequency.viewMode === '2d') {
            // Show 2D, hide 3D
            if (container2D) container2D.style.display = '';
            if (container3D) container3D.style.display = 'none';
            if (btn2D) btn2D.classList.add('active');
            if (btn3D) btn3D.classList.remove('active');
            if (resetViewBtn) resetViewBtn.style.display = 'none';
            // Trigger resize to ensure 2D canvases redraw correctly
            setTimeout(() => {
                resizeAllCanvases();
                window.dispatchEvent(new Event('resize'));
            }, 10);
        } else {
            // Show 3D, hide 2D
            if (container2D) container2D.style.display = 'none';
            if (container3D) container3D.style.display = '';
            if (btn2D) btn2D.classList.remove('active');
            if (btn3D) btn3D.classList.add('active');
            if (resetViewBtn) resetViewBtn.style.display = '';
            // Initialize 3D propagation if not yet done, then trigger resize
            initPropagation3DIfNeeded();
            setTimeout(() => window.dispatchEvent(new Event('resize')), 10);
        }
    }

    function updateAntennaViewMode(): void {
        const container2D = document.getElementById('antenna-2d-container');
        const container3D = document.getElementById('antenna-3d-container');
        const btn2D = document.getElementById('btn-antenna-view-2d');
        const btn3D = document.getElementById('btn-antenna-view-3d');
        const controls3D = document.getElementById('antenna-3d-controls');
        const useCases = document.getElementById('antenna-use-cases');
        const patternExplanation = document.getElementById('pattern-explanation');

        if (state.antenna.viewMode === '2d') {
            // Show 2D, hide 3D
            if (container2D) container2D.style.display = '';
            if (container3D) container3D.style.display = 'none';
            if (btn2D) btn2D.classList.add('active');
            if (btn3D) btn3D.classList.remove('active');
            if (controls3D) controls3D.style.display = 'none';
            if (useCases) useCases.style.display = '';
            if (patternExplanation) patternExplanation.style.display = 'none';
            // Trigger resize to ensure 2D canvases redraw correctly
            setTimeout(() => {
                resizeAllCanvases();
                window.dispatchEvent(new Event('resize'));
            }, 10);
        } else {
            // Show 3D, hide 2D
            if (container2D) container2D.style.display = 'none';
            if (container3D) container3D.style.display = '';
            if (btn2D) btn2D.classList.remove('active');
            if (btn3D) btn3D.classList.add('active');
            if (controls3D) controls3D.style.display = '';
            if (useCases) useCases.style.display = 'none';
            if (patternExplanation) patternExplanation.style.display = '';
            // Initialize 3D antenna if not yet done
            initAntenna3DIfNeeded();
            // Update Antenna3D with current state
            Antenna3D.update(state.antenna.type, state.antenna.frequencyKey);
            // Trigger resize to update 3D renderer dimensions
            setTimeout(() => window.dispatchEvent(new Event('resize')), 10);
        }
    }

    // ============================================
    // Event Handlers
    // ============================================
    function setupEventListeners(): void {
        document.getElementById('btn-antenna')?.addEventListener('click', () => {
            document.getElementById('antenna-section')?.scrollIntoView({ behavior: 'smooth' });
        });

        document.getElementById('btn-frequency')?.addEventListener('click', () => {
            document.getElementById('frequency-section')?.scrollIntoView({ behavior: 'smooth' });
        });

        document.querySelectorAll('.antenna-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                state.antenna.type = (btn as HTMLElement).dataset.type as AntennaType;
                updateAntennaUI();
                // Sync with Antenna3D if in 3D mode
                if (state.antenna.viewMode === '3d') {
                    Antenna3D.update(state.antenna.type, state.antenna.frequencyKey);
                }
            });
        });

        document.getElementById('antenna-freq-slider')?.addEventListener('input', (e) => {
            const freqs: FrequencyKey[] = [900, 2400, 5000, 6000];
            state.antenna.frequencyKey = freqs[parseInt((e.target as HTMLInputElement).value)];
            updateAntennaUI();
            // Sync with Antenna3D if in 3D mode
            if (state.antenna.viewMode === '3d') {
                Antenna3D.update(state.antenna.type, state.antenna.frequencyKey);
            }
        });

        // Antenna 2D/3D View Toggle
        document.getElementById('btn-antenna-view-2d')?.addEventListener('click', () => {
            state.antenna.viewMode = '2d';
            updateAntennaViewMode();
        });

        document.getElementById('btn-antenna-view-3d')?.addEventListener('click', () => {
            state.antenna.viewMode = '3d';
            updateAntennaViewMode();
        });

        document.querySelectorAll('.freq-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                state.frequency.band = parseInt((btn as HTMLElement).dataset.freq ?? '900') as FrequencyKey;
                state.frequency.compareAll = false;
                updateFrequencyUI();
                // Sync with 3D propagation
                Propagation3D.setFrequency(state.frequency.band);
            });
        });

        // Environment toggles - sync 2D state with 3D
        document.getElementById('toggle-walls')?.addEventListener('change', (e) => {
            state.environment.walls = (e.target as HTMLInputElement).checked;
            Propagation3D.updateConfig({ walls: state.environment.walls });
        });

        document.getElementById('toggle-trees')?.addEventListener('change', (e) => {
            state.environment.trees = (e.target as HTMLInputElement).checked;
            Propagation3D.updateConfig({ trees: state.environment.trees });
        });

        document.getElementById('toggle-exterior')?.addEventListener('change', (e) => {
            state.environment.exterior = (e.target as HTMLInputElement).checked;
            Propagation3D.updateConfig({ exterior: state.environment.exterior });
        });

        // 2D/3D View Toggle
        document.getElementById('btn-view-2d')?.addEventListener('click', () => {
            state.frequency.viewMode = '2d';
            updateViewMode();
        });

        document.getElementById('btn-view-3d')?.addEventListener('click', () => {
            state.frequency.viewMode = '3d';
            updateViewMode();
        });

        document.getElementById('btn-play')?.addEventListener('click', () => {
            state.frequency.playing = !state.frequency.playing;
            updateFrequencyUI();
            // Sync with 3D propagation
            Propagation3D.setPlaying(state.frequency.playing);
        });

        document.getElementById('btn-compare')?.addEventListener('click', () => {
            state.frequency.compareAll = !state.frequency.compareAll;
            const btn = document.getElementById('btn-compare');
            if (btn) {
                btn.classList.toggle('active', state.frequency.compareAll);
                btn.textContent = state.frequency.compareAll ? 'Single View' : 'Compare All';
            }
            // Sync with 3D propagation
            Propagation3D.setCompareAll(state.frequency.compareAll);
        });

        // Reset View button (for 3D mode)
        document.getElementById('btn-reset-view')?.addEventListener('click', () => {
            Propagation3D.resetCamera();
        });

        document.getElementById('config-a-antenna')?.addEventListener('change', (e) => {
            state.comparison.a.antenna = (e.target as HTMLSelectElement).value as AntennaType;
        });

        document.getElementById('config-a-freq')?.addEventListener('change', (e) => {
            state.comparison.a.freq = parseInt((e.target as HTMLSelectElement).value) as FrequencyKey;
        });

        document.getElementById('config-b-antenna')?.addEventListener('change', (e) => {
            state.comparison.b.antenna = (e.target as HTMLSelectElement).value as AntennaType;
        });

        document.getElementById('config-b-freq')?.addEventListener('change', (e) => {
            state.comparison.b.freq = parseInt((e.target as HTMLSelectElement).value) as FrequencyKey;
        });


        // The auto-rotate and reset-camera handlers work with the controls in the unified antenna section

        document.getElementById('toggle-autorotate')?.addEventListener('change', (e) => {
            Antenna3D.toggleAutoRotate((e.target as HTMLInputElement).checked);
        });

        document.getElementById('btn-reset-camera')?.addEventListener('click', () => {
            Antenna3D.resetCamera();
        });
    }

    // ============================================
    // Animation Loop
    // ============================================
    function animate(timestamp: number): void {
        const deltaTime = (timestamp - state.animation.lastFrameTime) / 1000;
        state.animation.lastFrameTime = timestamp;
        state.animation.time += deltaTime;

        const time = state.animation.time;

        drawHero(time);
        drawAntennaPattern(time);
        drawFrequencyPropagation(time);
        drawComparison(compCtxA, comparisonCanvasA, state.comparison.a, time);
        drawComparison(compCtxB, comparisonCanvasB, state.comparison.b, time);

        requestAnimationFrame(animate);
    }

    // ============================================
    // Initialization
    // ============================================
    let antenna3DInitialized = false;
    let propagation3DInitialized = false;

    function init(): void {
        resizeAllCanvases();
        setupEventListeners();
        updateAntennaUI();
        updateFrequencyUI();

        // 3D modules are initialized lazily when first switched to 3D view
        // This ensures canvases have proper dimensions (not hidden)

        requestAnimationFrame(animate);
        console.log('RF Explorer initialized');
    }

    function initAntenna3DIfNeeded(): void {
        if (antenna3DInitialized) return;
        const antenna3DCanvas = document.getElementById('antenna-3d-canvas') as HTMLCanvasElement | null;
        if (antenna3DCanvas) {
            Antenna3D.init(antenna3DCanvas);
            antenna3DInitialized = true;
            console.log('3D Antenna visualization initialized (lazy)');
        }
    }

    function initPropagation3DIfNeeded(): void {
        if (propagation3DInitialized) return;
        const propagation3DCanvas = document.getElementById('propagation-3d-canvas') as HTMLCanvasElement | null;
        if (propagation3DCanvas) {
            Propagation3D.init(propagation3DCanvas);
            propagation3DInitialized = true;
            console.log('3D Propagation visualization initialized (lazy)');
        }
    }



    init();
});
