import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';

const htmlPath = path.resolve(__dirname, '../../src/index.html');
const htmlContent = fs.readFileSync(htmlPath, 'utf8');

// Mock dependencies
vi.mock('../lib/physics', () => ({
    ANTENNA_TYPES: {
        omni: { gainDbi: 2, horizontalBeamwidth: 360, name: 'Omni', description: 'Omni desc', uses: ['WiFi'] },
        yagi: { gainDbi: 10, horizontalBeamwidth: 60, name: 'Yagi', description: 'Yagi desc', uses: ['TV'] },
        dish: { gainDbi: 30, horizontalBeamwidth: 5, name: 'Dish', description: 'Dish desc', uses: ['Satellite'] }
    },
    FREQUENCY_BANDS: {
        900: { frequency: 900, name: '900 MHz', wavelength: 0.33, typicalRangeM: 1000, penetrationWalls: 10, maxSpeedMbps: 30, treeAttenuationDbPerM: 0.05, description: '900 desc', color: '#ff0000' },
        2400: { frequency: 2400, name: '2.4 GHz', wavelength: 0.125, typicalRangeM: 100, penetrationWalls: 3, maxSpeedMbps: 150, treeAttenuationDbPerM: 0.5, description: '2.4 desc', color: '#00ff00' },
        5000: { frequency: 5000, name: '5 GHz', wavelength: 0.06, typicalRangeM: 50, penetrationWalls: 1, maxSpeedMbps: 867, treeAttenuationDbPerM: 1, description: '5 desc', color: '#0000ff' },
        6000: { frequency: 6000, name: '6 GHz', wavelength: 0.05, typicalRangeM: 30, penetrationWalls: 0, maxSpeedMbps: 1200, treeAttenuationDbPerM: 1.5, description: '6 desc', color: '#ff00ff' }
    },
    antennaElementLength: vi.fn().mockReturnValue(0.165),
    radiationPattern: vi.fn().mockReturnValue([{ angle: 0, gain: 1 }]),
    yagiDimensions: vi.fn().mockReturnValue({ totalLengthM: 1, elementLengthM: 0.5, numElements: 5, elementSpacingM: 0.2 }),
    dishDiameter: vi.fn().mockReturnValue(1)
}));

const mockAntenna3D = {
    init: vi.fn(),
    update: vi.fn(),
    toggleAutoRotate: vi.fn(),
    resetCamera: vi.fn()
};
vi.mock('../lib/antenna3d', () => mockAntenna3D);

const mockPropagation3D = {
    init: vi.fn(),
    setFrequency: vi.fn(),
    updateConfig: vi.fn(),
    setPlaying: vi.fn(),
    setCompareAll: vi.fn(),
    resetCamera: vi.fn()
};
vi.mock('../lib/propagation3d', () => mockPropagation3D);

describe('App UI Interactions', () => {
    beforeEach(async () => {
        document.documentElement.innerHTML = htmlContent;

        const mockContext = {
            clearRect: vi.fn(),
            beginPath: vi.fn(),
            arc: vi.fn(),
            stroke: vi.fn(),
            fill: vi.fn(),
            fillRect: vi.fn(),
            fillText: vi.fn(),
            moveTo: vi.fn(),
            lineTo: vi.fn(),
            closePath: vi.fn(),
            createRadialGradient: vi.fn().mockReturnValue({ addColorStop: vi.fn() }),
            createLinearGradient: vi.fn().mockReturnValue({ addColorStop: vi.fn() }),
            scale: vi.fn(),
            translate: vi.fn(),
            save: vi.fn(),
            restore: vi.fn(),
            roundRect: vi.fn(),
            setLineDash: vi.fn(),
            measureText: vi.fn().mockReturnValue({ width: 10 })
        };

        window.HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(mockContext);
        window.HTMLCanvasElement.prototype.getBoundingClientRect = vi.fn().mockReturnValue({ width: 800, height: 600, top: 0, left: 0, right: 800, bottom: 600 } as unknown as DOMRect);

        // Mock scrollIntoView
        Element.prototype.scrollIntoView = vi.fn();

        vi.stubGlobal('requestAnimationFrame', vi.fn(() => {
            // we don't call it, just mock
            return 1;
        }));
        vi.stubGlobal('devicePixelRatio', 1);

        vi.resetModules();
        vi.clearAllMocks();
        await import('../app');

        document.dispatchEvent(new Event('DOMContentLoaded'));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        document.documentElement.innerHTML = '';
    });

    describe('Navigation', () => {
        it('scrolls to antenna section on button click', () => {
            const btn = document.getElementById('btn-antenna');
            const section = document.getElementById('antenna-section');
            btn?.click();
            expect(section?.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
        });

        it('scrolls to frequency section on button click', () => {
            const btn = document.getElementById('btn-frequency');
            const section = document.getElementById('frequency-section');
            btn?.click();
            expect(section?.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
        });
    });

    describe('Antenna Controls', () => {
        it('updates state and UI on antenna type change', () => {
            const yagiBtn = document.querySelector('button[data-type="yagi"]') as HTMLButtonElement;
            yagiBtn.click();

            expect(yagiBtn.classList.contains('active')).toBe(true);
            expect(document.getElementById('antenna-name')?.textContent).toBe('Yagi');
            expect(document.getElementById('antenna-desc')?.textContent).toBe('Yagi desc');
        });

        it('updates state and UI on frequency slider change', () => {
            const slider = document.getElementById('antenna-freq-slider') as HTMLInputElement;
            // 0 = 900, 1 = 2400, 2 = 5000, 3 = 6000
            slider.value = '2';
            slider.dispatchEvent(new Event('input'));

            // Should update UI to show 5000 MHz (5 GHz) active
            const freqLabels = Array.from(document.querySelectorAll('.freq-labels span')) as HTMLElement[];
            expect(freqLabels[2].style.fontWeight).toBe('600'); // 5000 MHz label
        });

        it('toggles antenna view modes (2D/3D)', () => {
            const btn2d = document.getElementById('btn-antenna-view-2d');
            const btn3d = document.getElementById('btn-antenna-view-3d');
            const container2d = document.getElementById('antenna-2d-container');
            const container3d = document.getElementById('antenna-3d-container');

            // Switch to 3D
            btn3d?.click();
            expect(btn3d?.classList.contains('active')).toBe(true);
            expect(container3d?.style.display).not.toBe('none');
            expect(mockAntenna3D.init).toHaveBeenCalled();

            // Switch back to 2D
            btn2d?.click();
            expect(btn2d?.classList.contains('active')).toBe(true);
            expect(container2d?.style.display).not.toBe('none');
        });

        it('handles 3D auto-rotate toggle', () => {
            const toggle = document.getElementById('toggle-autorotate') as HTMLInputElement;
            toggle.checked = false;
            toggle.dispatchEvent(new Event('change'));
            expect(mockAntenna3D.toggleAutoRotate).toHaveBeenCalledWith(false);
        });

        it('handles 3D reset camera', () => {
            const resetBtn = document.getElementById('btn-reset-camera');
            resetBtn?.click();
            expect(mockAntenna3D.resetCamera).toHaveBeenCalled();
        });
    });

    describe('Frequency Controls', () => {
        it('updates state and UI on frequency band select', () => {
            const btn5g = document.querySelector('button[data-freq="5000"]') as HTMLButtonElement;
            btn5g.click();

            expect(btn5g.classList.contains('active')).toBe(true);
            expect(document.getElementById('freq-name')?.textContent).toBe('5 GHz');
            expect(document.getElementById('freq-desc')?.textContent).toBe('5 desc');
            expect(mockPropagation3D.setFrequency).toHaveBeenCalledWith(5000);
        });

        it('toggles environment settings', () => {
            const toggleWalls = document.getElementById('toggle-walls') as HTMLInputElement;
            toggleWalls.checked = false;
            toggleWalls.dispatchEvent(new Event('change'));
            expect(mockPropagation3D.updateConfig).toHaveBeenCalledWith({ walls: false });

            const toggleTrees = document.getElementById('toggle-trees') as HTMLInputElement;
            toggleTrees.checked = true;
            toggleTrees.dispatchEvent(new Event('change'));
            expect(mockPropagation3D.updateConfig).toHaveBeenCalledWith({ trees: true });

            const toggleExterior = document.getElementById('toggle-exterior') as HTMLInputElement;
            toggleExterior.checked = true;
            toggleExterior.dispatchEvent(new Event('change'));
            expect(mockPropagation3D.updateConfig).toHaveBeenCalledWith({ exterior: true });
        });

        it('toggles frequency view modes (2D/3D)', () => {
            const btn2d = document.getElementById('btn-view-2d');
            const btn3d = document.getElementById('btn-view-3d');
            const container2d = document.getElementById('propagation-2d-container');
            const container3d = document.getElementById('propagation-3d-container');

            // Switch to 3D
            btn3d?.click();
            expect(btn3d?.classList.contains('active')).toBe(true);
            expect(container3d?.style.display).not.toBe('none');
            expect(mockPropagation3D.init).toHaveBeenCalled();

            // Switch back to 2D
            btn2d?.click();
            expect(btn2d?.classList.contains('active')).toBe(true);
            expect(container2d?.style.display).not.toBe('none');
        });

        it('toggles play/pause state', () => {
            const playBtn = document.getElementById('btn-play');
            playBtn?.click();
            // Initially true, so it becomes false
            expect(mockPropagation3D.setPlaying).toHaveBeenCalledWith(false);
            expect(document.getElementById('play-icon')?.textContent).toBe('▶');

            playBtn?.click();
            expect(mockPropagation3D.setPlaying).toHaveBeenCalledWith(true);
            expect(document.getElementById('play-icon')?.textContent).toBe('⏸');
        });

        it('toggles compare all mode', () => {
            const compareBtn = document.getElementById('btn-compare');
            compareBtn?.click();

            expect(compareBtn?.classList.contains('active')).toBe(true);
            expect(mockPropagation3D.setCompareAll).toHaveBeenCalledWith(true);

            compareBtn?.click();
            expect(compareBtn?.classList.contains('active')).toBe(false);
            expect(mockPropagation3D.setCompareAll).toHaveBeenCalledWith(false);
        });

        it('handles propagation 3D reset view', () => {
            const resetBtn = document.getElementById('btn-reset-view');
            resetBtn?.click();
            expect(mockPropagation3D.resetCamera).toHaveBeenCalled();
        });
    });
});
