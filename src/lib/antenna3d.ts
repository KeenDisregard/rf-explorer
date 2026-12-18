/**
 * RF Explorer - 3D Antenna Visualization
 * Uses Three.js to render 3D antenna models and radiation patterns
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as RFPhysics from './physics';
import type { FrequencyKey, AntennaType, FrequencyBand, RadiationPatternPoint } from './physics';

// ============================================
// Types
// ============================================

interface AntennaConfig {
    type: AntennaType;
    frequencyKey: FrequencyKey;
}

interface Colors {
    [key: number]: number;
    accent: number;
    grid: number;
}

// ============================================
// Module State
// ============================================

let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let renderer: THREE.WebGLRenderer | null = null;
let controls: OrbitControls | null = null;
let antennaGroup: THREE.Group | null = null;
let patternMesh: THREE.Mesh | null = null;
let nearFieldMesh: THREE.Mesh | null = null;
let isInitialized = false;
let animationId: number | null = null;
let resizeObserver: ResizeObserver | null = null;
let currentConfig: AntennaConfig = { type: 'omni', frequencyKey: 2400 };

const COLORS: Colors = {
    900: 0xff6b35,
    2400: 0x00d4ff,
    5000: 0x8b5cf6,
    6000: 0xec4899,
    accent: 0x4ade80,
    grid: 0x333366
};

// ============================================
// Initialization
// ============================================

export function init(canvas: HTMLCanvasElement): void {
    if (!canvas || isInitialized) return;

    // Scene setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a1a);
    scene.fog = new THREE.Fog(0x0a0a1a, 10, 50);

    // Camera
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera = new THREE.PerspectiveCamera(
        60,
        aspect,
        0.1,
        1000
    );
    camera.position.set(3.5, 2.6, 5.6);
    camera.lookAt(0, 0.5, 0);

    // Renderer
    renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true
    });
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Controls
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 20;
    controls.minDistance = 3;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.5;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 5);
    scene.add(directionalLight);

    const pointLight = new THREE.PointLight(0x00d4ff, 0.5, 20);
    pointLight.position.set(-3, 3, 3);
    scene.add(pointLight);

    // Grid helper
    const gridHelper = new THREE.GridHelper(20, 20, COLORS.grid, 0x222244);
    gridHelper.position.y = -3;
    scene.add(gridHelper);

    // Axes helper
    const axesHelper = new THREE.AxesHelper(1);
    axesHelper.position.set(-4, -2.9, -4);
    scene.add(axesHelper);

    // Create antenna group
    antennaGroup = new THREE.Group();
    scene.add(antennaGroup);

    // Build initial antenna
    buildAntenna('omni', 2400);

    isInitialized = true;

    // Handle resize
    resizeObserver = new ResizeObserver(() => {
        if (!canvas.clientWidth || !canvas.clientHeight || !camera || !renderer) return;
        camera.aspect = canvas.clientWidth / canvas.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    });
    resizeObserver.observe(canvas);

    // Start animation
    animate();
}

// ============================================
// Antenna Building
// ============================================

function buildAntenna(type: AntennaType, frequencyKey: FrequencyKey): void {
    if (!antennaGroup || !scene) return;

    // Clear existing antenna
    while (antennaGroup.children.length > 0) {
        const child = antennaGroup.children[0] as THREE.Mesh;
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
            if (Array.isArray(child.material)) {
                child.material.forEach(m => m.dispose());
            } else {
                (child.material as THREE.Material).dispose();
            }
        }
        antennaGroup.remove(child);
    }

    const color = COLORS[frequencyKey] || COLORS[2400];
    const freqBand = RFPhysics.FREQUENCY_BANDS[frequencyKey];

    switch (type) {
        case 'omni':
            buildOmniAntenna(color, freqBand);
            break;
        case 'yagi':
            buildYagiAntenna(color, freqBand);
            break;
        case 'dish':
            buildDishAntenna(color, freqBand);
            break;
    }

    buildRadiationPattern(type, color);
    buildNearFieldZone(type, freqBand);

    currentConfig = { type, frequencyKey };
}

function buildNearFieldZone(type: AntennaType, freqBand: FrequencyBand): void {
    if (!scene) return;

    if (nearFieldMesh) {
        scene.remove(nearFieldMesh);
        nearFieldMesh.geometry.dispose();
        (nearFieldMesh.material as THREE.Material).dispose();
        nearFieldMesh = null;
    }

    let antennaSize: number;
    switch (type) {
        case 'omni':
            antennaSize = RFPhysics.antennaElementLength(freqBand.frequency);
            break;
        case 'yagi': {
            const dims = RFPhysics.yagiDimensions(freqBand.frequency, 5);
            antennaSize = dims.totalLengthM;
            break;
        }
        case 'dish':
            antennaSize = RFPhysics.dishDiameter(freqBand.frequency, 35);
            break;
        default:
            antennaSize = 0.5;
    }

    const nfDistance = RFPhysics.nearFieldDistance(antennaSize, freqBand.frequency);
    const visualRadius = Math.max(0.8, Math.min(3, nfDistance * 0.5));

    const geometry = new THREE.SphereGeometry(visualRadius, 24, 24);
    const material = new THREE.MeshBasicMaterial({
        color: 0xffaa00,
        transparent: true,
        opacity: 0.1,
        wireframe: true
    });

    nearFieldMesh = new THREE.Mesh(geometry, material);
    nearFieldMesh.position.y = 0.5;
    scene.add(nearFieldMesh);
}

function buildOmniAntenna(color: number, freqBand: FrequencyBand): void {
    if (!antennaGroup) return;

    const elemLength = RFPhysics.antennaElementLength(freqBand.frequency);
    const visualHeight = Math.max(0.5, Math.min(2, elemLength * 3));

    const elementGeom = new THREE.CylinderGeometry(0.05, 0.05, visualHeight, 16);
    const elementMat = new THREE.MeshStandardMaterial({
        color,
        metalness: 0.8,
        roughness: 0.2,
        emissive: color,
        emissiveIntensity: 0.3
    });
    const element = new THREE.Mesh(elementGeom, elementMat);
    element.position.y = visualHeight / 2;
    antennaGroup.add(element);

    const baseGeom = new THREE.CylinderGeometry(0.15, 0.2, 0.1, 16);
    const baseMat = new THREE.MeshStandardMaterial({
        color: 0x444444,
        metalness: 0.9,
        roughness: 0.3
    });
    const base = new THREE.Mesh(baseGeom, baseMat);
    antennaGroup.add(base);

    const ringGeom = new THREE.TorusGeometry(0.25, 0.02, 8, 32);
    const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.6
    });
    const ring = new THREE.Mesh(ringGeom, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.05;
    antennaGroup.add(ring);
}

function buildYagiAntenna(color: number, freqBand: FrequencyBand): void {
    if (!antennaGroup) return;

    const dims = RFPhysics.yagiDimensions(freqBand.frequency, 5);
    const visualBoomLength = Math.max(1.5, Math.min(4, dims.totalLengthM * 2));
    const visualElemHeight = Math.max(0.3, Math.min(1.2, dims.elementLengthM * 2));
    const elemSpacing = visualBoomLength / 4;

    const boomGeom = new THREE.CylinderGeometry(0.03, 0.03, visualBoomLength, 8);
    const boomMat = new THREE.MeshStandardMaterial({
        color: 0x888888,
        metalness: 0.9,
        roughness: 0.2
    });
    const boom = new THREE.Mesh(boomGeom, boomMat);
    boom.rotation.z = Math.PI / 2;
    boom.position.set(0, 0.5, 0);
    antennaGroup.add(boom);

    const elementMat = new THREE.MeshStandardMaterial({
        color,
        metalness: 0.8,
        roughness: 0.2,
        emissive: color,
        emissiveIntensity: 0.2
    });

    for (let i = 0; i < 5; i++) {
        const isReflector = i === 0;
        const isDriven = i === 1;
        const height = isReflector ? visualElemHeight * 1.1 :
            isDriven ? visualElemHeight : visualElemHeight * 0.9;

        const elemGeom = new THREE.CylinderGeometry(0.02, 0.02, height, 8);
        const elem = new THREE.Mesh(elemGeom, elementMat.clone());

        if (isDriven) {
            (elem.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5;
        }

        elem.position.set(-visualBoomLength / 2 + i * elemSpacing, 0.5, 0);
        antennaGroup.add(elem);
    }

    const arrowGeom = new THREE.ConeGeometry(0.1, 0.3, 8);
    const arrowMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.6
    });
    const arrow = new THREE.Mesh(arrowGeom, arrowMat);
    arrow.rotation.z = -Math.PI / 2;
    arrow.position.set(visualBoomLength / 2 + 0.3, 0.5, 0);
    antennaGroup.add(arrow);

    const mountGeom = new THREE.BoxGeometry(0.2, 0.5, 0.2);
    const mountMat = new THREE.MeshStandardMaterial({
        color: 0x444444,
        metalness: 0.8,
        roughness: 0.4
    });
    const mount = new THREE.Mesh(mountGeom, mountMat);
    mount.position.y = 0.25;
    antennaGroup.add(mount);
}

function buildDishAntenna(color: number, freqBand: FrequencyBand): void {
    if (!antennaGroup) return;

    const diameter = RFPhysics.dishDiameter(freqBand.frequency, 35);
    const visualDiameter = Math.max(1.5, Math.min(3, diameter * 1.5));
    const depth = visualDiameter * 0.2;

    const points: THREE.Vector2[] = [];
    const segments = 30;
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const r = t * visualDiameter / 2;
        const y = (t * t) * depth;
        points.push(new THREE.Vector2(r, y));
    }

    const dishGeom = new THREE.LatheGeometry(points, 32);
    const dishMat = new THREE.MeshStandardMaterial({
        color: 0xcccccc,
        metalness: 0.9,
        roughness: 0.1,
        side: THREE.DoubleSide
    });
    const dish = new THREE.Mesh(dishGeom, dishMat);
    dish.rotation.x = Math.PI / 2;
    dish.position.set(0, 0.5, -depth / 2);
    antennaGroup.add(dish);

    const feedGeom = new THREE.CylinderGeometry(0.08, 0.12, 0.3, 16);
    const feedMat = new THREE.MeshStandardMaterial({
        color,
        metalness: 0.7,
        roughness: 0.3,
        emissive: color,
        emissiveIntensity: 0.4
    });
    const feed = new THREE.Mesh(feedGeom, feedMat);
    feed.rotation.x = Math.PI / 2;
    feed.position.set(0, 0.5, visualDiameter * 0.3);
    antennaGroup.add(feed);

    const armGeom = new THREE.CylinderGeometry(0.02, 0.02, visualDiameter * 0.5, 8);
    const armMat = new THREE.MeshStandardMaterial({
        color: 0x666666,
        metalness: 0.8,
        roughness: 0.3
    });
    const arm = new THREE.Mesh(armGeom, armMat);
    arm.rotation.x = Math.PI / 4;
    arm.position.set(0, 0.5 + visualDiameter * 0.15, visualDiameter * 0.1);
    antennaGroup.add(arm);

    const rimGeom = new THREE.TorusGeometry(visualDiameter / 2, 0.02, 8, 64);
    const rimMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.4
    });
    const rim = new THREE.Mesh(rimGeom, rimMat);
    rim.position.set(0, 0.5, 0);
    antennaGroup.add(rim);

    const mountGeom = new THREE.CylinderGeometry(0.15, 0.2, 0.5, 16);
    const mountMat = new THREE.MeshStandardMaterial({
        color: 0x444444,
        metalness: 0.8,
        roughness: 0.4
    });
    const mount = new THREE.Mesh(mountGeom, mountMat);
    mount.position.y = 0.25;
    antennaGroup.add(mount);
}

// ============================================
// Radiation Pattern
// ============================================

function buildRadiationPattern(type: AntennaType, color: number): void {
    if (!scene) return;

    const pattern = RFPhysics.radiationPattern(type, 72);

    if (patternMesh) {
        patternMesh.traverse(obj => {
            const mesh = obj as THREE.Mesh;
            if (mesh.geometry) mesh.geometry.dispose();
            if (mesh.material) {
                if (Array.isArray(mesh.material)) {
                    mesh.material.forEach(m => m.dispose());
                } else {
                    (mesh.material as THREE.Material).dispose();
                }
            }
        });
        scene.remove(patternMesh);
        patternMesh = null;
    }

    let geometry: THREE.BufferGeometry;

    switch (type) {
        case 'omni':
            geometry = createToroidPattern(pattern);
            break;
        case 'yagi':
            geometry = createDirectionalPattern(pattern, 0.6);
            break;
        case 'dish':
            geometry = createPencilPattern();
            break;
        default:
            geometry = new THREE.SphereGeometry(2, 32, 32);
    }

    const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.25,
        wireframe: false,
        side: THREE.DoubleSide
    });

    patternMesh = new THREE.Mesh(geometry, material);
    patternMesh.position.y = 0.5;
    scene.add(patternMesh);

    const wireMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.5,
        wireframe: true
    });
    const wireMesh = new THREE.Mesh(geometry.clone(), wireMat);
    wireMesh.position.y = 0;
    patternMesh.add(wireMesh);
}

function createToroidPattern(pattern: RadiationPatternPoint[]): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const indices: number[] = [];

    const radialSegments = 36;
    const tubularSegments = 24;
    const baseRadius = 2.5;
    const tubeRadius = 0.8;

    for (let i = 0; i <= radialSegments; i++) {
        const u = (i / radialSegments) * Math.PI * 2;
        const patternGain = pattern[Math.floor((i / radialSegments) * (pattern.length - 1))].gain;

        for (let j = 0; j <= tubularSegments; j++) {
            const v = (j / tubularSegments) * Math.PI * 2;
            const elevationFactor = 0.3 + 0.7 * Math.pow(Math.cos(v), 2);
            const r = baseRadius * patternGain;
            const tr = tubeRadius * elevationFactor;

            const x = (r + tr * Math.cos(v)) * Math.cos(u);
            const z = (r + tr * Math.cos(v)) * Math.sin(u);
            const y = tr * Math.sin(v);

            vertices.push(x, y, z);
        }
    }

    for (let i = 0; i < radialSegments; i++) {
        for (let j = 0; j < tubularSegments; j++) {
            const a = i * (tubularSegments + 1) + j;
            const b = a + tubularSegments + 1;
            const c = a + 1;
            const d = b + 1;

            indices.push(a, b, c);
            indices.push(b, d, c);
        }
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    return geometry;
}

function createDirectionalPattern(pattern: RadiationPatternPoint[], mainLobeScale: number = 1): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const indices: number[] = [];

    const thetaSegments = 36;
    const phiSegments = 24;

    for (let i = 0; i <= thetaSegments; i++) {
        const theta = (i / thetaSegments) * Math.PI * 2;
        const patternIdx = Math.floor((i / thetaSegments) * (pattern.length - 1));
        const gain = pattern[patternIdx].gain;

        for (let j = 0; j <= phiSegments; j++) {
            const phi = (j / phiSegments) * Math.PI;
            const elevationGain = Math.pow(Math.sin(phi), 0.5);
            const r = gain * 3 * mainLobeScale * elevationGain;

            const x = r * Math.sin(phi) * Math.cos(theta);
            const y = r * Math.cos(phi);
            const z = r * Math.sin(phi) * Math.sin(theta);

            vertices.push(x, y, z);
        }
    }

    for (let i = 0; i < thetaSegments; i++) {
        for (let j = 0; j < phiSegments; j++) {
            const a = i * (phiSegments + 1) + j;
            const b = a + phiSegments + 1;
            const c = a + 1;
            const d = b + 1;

            indices.push(a, b, c);
            indices.push(b, d, c);
        }
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    return geometry;
}

function createPencilPattern(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const indices: number[] = [];

    const segments = 32;
    const lengthSegments = 20;
    const beamLength = 5;
    const baseRadius = 0.3;

    for (let i = 0; i <= lengthSegments; i++) {
        const t = i / lengthSegments;
        const z = -t * beamLength;
        const radius = baseRadius + t * 0.5;

        for (let j = 0; j <= segments; j++) {
            const theta = (j / segments) * Math.PI * 2;
            const x = radius * Math.cos(theta);
            const y = radius * Math.sin(theta);

            vertices.push(x, y, z);
        }
    }

    for (let i = 0; i < lengthSegments; i++) {
        for (let j = 0; j < segments; j++) {
            const a = i * (segments + 1) + j;
            const b = a + segments + 1;
            const c = a + 1;
            const d = b + 1;

            indices.push(a, b, c);
            indices.push(b, d, c);
        }
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.rotateY(Math.PI);

    return geometry;
}

// ============================================
// Animation
// ============================================

function animate(): void {
    if (!isInitialized || !controls || !renderer || !scene || !camera) return;

    animationId = requestAnimationFrame(animate);
    controls.update();

    if (patternMesh) {
        const time = Date.now() * 0.001;
        (patternMesh.material as THREE.MeshBasicMaterial).opacity = 0.2 + Math.sin(time * 2) * 0.05;

        if (currentConfig.type === 'omni') {
            patternMesh.rotation.y += 0.002;
        }
    }

    renderer.render(scene, camera);
}

// ============================================
// Public API
// ============================================

export function update(type: AntennaType, frequencyKey: FrequencyKey): void {
    if (!isInitialized) return;
    if (type === currentConfig.type && frequencyKey === currentConfig.frequencyKey) return;
    buildAntenna(type, frequencyKey);
}

export function toggleAutoRotate(enabled: boolean): void {
    if (controls) {
        controls.autoRotate = enabled;
    }
}

export function resetCamera(): void {
    if (!camera || !controls) return;
    camera.position.set(3.5, 2.6, 5.6);
    controls.target.set(0, 0.5, 0);
    controls.update();
}

export function dispose(): void {
    if (animationId) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }
    if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
    }
    if (renderer) {
        renderer.dispose();
        renderer = null;
    }
    isInitialized = false;
}
