/**
 * RF Explorer - Main Application Entry Point
 * All modules now migrated to TypeScript
 */

import './styles/index.css';

// Import physics module for global access (still used by some HTML inline scripts)
import * as RFPhysics from './lib/physics';
(window as unknown as { RFPhysics: typeof RFPhysics }).RFPhysics = RFPhysics;

// Import 3D modules for global access
import * as Antenna3D from './lib/antenna3d';
import * as Propagation3D from './lib/propagation3d';
(window as unknown as { Antenna3D: typeof Antenna3D }).Antenna3D = Antenna3D;
(window as unknown as { Propagation3D: typeof Propagation3D }).Propagation3D = Propagation3D;

// Import main application (initializes on DOMContentLoaded)
import { initApp } from './app';

// Initialize the application when the DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

console.log('RF Explorer - Full TypeScript build');
