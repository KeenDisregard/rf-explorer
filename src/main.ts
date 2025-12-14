/**
 * RF Explorer - Main Application Entry Point
 * This file initializes the application and sets up event handlers
 */

import './styles/index.css';
import * as RFPhysics from './lib/physics';

// Re-export physics for global access (temporary during migration)
(window as unknown as { RFPhysics: typeof RFPhysics }).RFPhysics = RFPhysics;

console.log('RF Explorer initialized with TypeScript');
console.log('Available frequency bands:', Object.keys(RFPhysics.FREQUENCY_BANDS));

// TODO: Migrate remaining modules (index.js, antenna3d.js, propagation3d.js) to TypeScript
// For now, load them dynamically to maintain functionality during transition

// Load legacy scripts for backward compatibility during migration
const legacyScripts = [
    '../physics.js',      // Original IIFE version (still needed for legacy consumers)
    '../antenna3d.js',
    '../propagation3d.js',
    '../index.js'
];

legacyScripts.forEach(script => {
    const scriptEl = document.createElement('script');
    scriptEl.src = script;
    document.body.appendChild(scriptEl);
});
