/**
 * Propagation3D Module Tests
 * Tests for the 3D wave propagation module exports and types
 */

import { describe, it, expect } from 'vitest';

// We can't fully test Three.js modules in Node without WebGL
// These tests validate the module exports and types
describe('Propagation3D Module Exports', () => {
    it('should export init function', async () => {
        const module = await import('../lib/propagation3d');
        expect(typeof module.init).toBe('function');
    });

    it('should export updateConfig function', async () => {
        const module = await import('../lib/propagation3d');
        expect(typeof module.updateConfig).toBe('function');
    });

    it('should export setFrequency function', async () => {
        const module = await import('../lib/propagation3d');
        expect(typeof module.setFrequency).toBe('function');
    });

    it('should export setPlaying function', async () => {
        const module = await import('../lib/propagation3d');
        expect(typeof module.setPlaying).toBe('function');
    });

    it('should export setCompareAll function', async () => {
        const module = await import('../lib/propagation3d');
        expect(typeof module.setCompareAll).toBe('function');
    });

    it('should export resetCamera function', async () => {
        const module = await import('../lib/propagation3d');
        expect(typeof module.resetCamera).toBe('function');
    });

    it('should export dispose function', async () => {
        const module = await import('../lib/propagation3d');
        expect(typeof module.dispose).toBe('function');
    });

    it('should export receiver (for external access)', async () => {
        const module = await import('../lib/propagation3d');
        expect('receiver' in module).toBe(true);
    });
});
