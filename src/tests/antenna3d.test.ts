/**
 * Antenna3D Module Tests
 * Tests for the 3D antenna visualization module exports and types
 */

import { describe, it, expect } from 'vitest';

// We can't fully test Three.js modules in Node without WebGL
// These tests validate the module exports and types
describe('Antenna3D Module Exports', () => {
    it('should export init function', async () => {
        const module = await import('../lib/antenna3d');
        expect(typeof module.init).toBe('function');
    });

    it('should export update function', async () => {
        const module = await import('../lib/antenna3d');
        expect(typeof module.update).toBe('function');
    });

    it('should export toggleAutoRotate function', async () => {
        const module = await import('../lib/antenna3d');
        expect(typeof module.toggleAutoRotate).toBe('function');
    });

    it('should export resetCamera function', async () => {
        const module = await import('../lib/antenna3d');
        expect(typeof module.resetCamera).toBe('function');
    });

    it('should export dispose function', async () => {
        const module = await import('../lib/antenna3d');
        expect(typeof module.dispose).toBe('function');
    });
});
