/**
 * RF Explorer - 3D Propagation Visualization
 * Three.js scene showing wave propagation through obstacles
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as RFPhysics from './physics';
import type { FrequencyKey, FrequencyBand, WallMaterialType, TreeDensity } from './physics';

// ============================================
// Types
// ============================================

interface PropagationConfig {
    frequencyKey: FrequencyKey;
    walls: boolean;
    trees: boolean;
    exterior: boolean;
    wallMaterial: WallMaterialType;
    treeDensity: TreeDensity;
    playing: boolean;
    compareAll: boolean;
}

interface Obstacle {
    mesh: THREE.Object3D;
    type: 'wall' | 'exterior' | 'trees';
    x: number;
    width: number;
    depthM?: number;
}

interface WaveObject {
    mesh: THREE.Mesh;
    inner: THREE.Mesh;
    frequencyKey: FrequencyKey;
    band: FrequencyBand;
    signal: number;
    speed: number;
    maxRadius: number;
    spawn: number;
    isReflection: boolean;
    bounceCount: number;
    hasSpawnedReflections: Record<number, boolean>;
}

interface Colors {
    [key: number]: number;
    wall: number;
    exterior: number;
    tree: number;
    ground: number;
    transmitter: number;
    receiver: number;
}

interface SpawnOptions {
    isReflection?: boolean;
    position?: { x: number; y: number; z: number };
    amplitude?: number;
    bounceCount?: number;
}

// ============================================
// Module State
// ============================================

let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let renderer: THREE.WebGLRenderer | null = null;
let controls: OrbitControls | null = null;
const waves: WaveObject[] = [];
let obstacles: Obstacle[] = [];
let transmitter: THREE.Group | null = null;
export let receiver: THREE.Group | null = null;
let isInitialized = false;
let animationId: number | null = null;
let resizeObserver: ResizeObserver | null = null;
let clock: THREE.Clock | null = null;
let lastSpawnTime = 0;

const config: PropagationConfig = {
    frequencyKey: 900,
    walls: true,
    trees: false,
    exterior: false,
    wallMaterial: 'drywall',
    treeDensity: 'medium',
    playing: true,
    compareAll: false
};

const COLORS: Colors = {
    900: 0xff6b35,
    2400: 0x00d4ff,
    5000: 0x8b5cf6,
    6000: 0xec4899,
    wall: 0x6666aa,
    exterior: 0x504540,
    tree: 0x228b22,
    ground: 0x1a1a2e,
    transmitter: 0x4ade80,
    receiver: 0xffffff
};

const SCENE_WIDTH = 30;
const SCENE_DEPTH = 15;
const WALL_HEIGHT = 4;

// ============================================
// Initialization
// ============================================

export function init(canvas: HTMLCanvasElement): void {
    if (!canvas || isInitialized) return;

    clock = new THREE.Clock();

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a1a);
    scene.fog = new THREE.FogExp2(0x0a0a1a, 0.02);

    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera = new THREE.PerspectiveCamera(
        50,
        aspect,
        0.1,
        1000
    );
    camera.position.set(0, 12.5, 21);
    camera.lookAt(0, 0, 0);

    renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true
    });
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 50;
    controls.minDistance = 10;
    controls.maxPolarAngle = Math.PI / 2.2;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.7);
    directionalLight.position.set(10, 20, 10);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    scene.add(directionalLight);

    // Ground
    const groundGeom = new THREE.PlaneGeometry(SCENE_WIDTH + 10, SCENE_DEPTH + 10);
    const groundMat = new THREE.MeshStandardMaterial({
        color: COLORS.ground,
        roughness: 0.9,
        metalness: 0.1
    });
    const ground = new THREE.Mesh(groundGeom, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.1;
    ground.receiveShadow = true;
    scene.add(ground);

    const gridHelper = new THREE.GridHelper(SCENE_WIDTH + 10, 20, 0x333355, 0x222244);
    gridHelper.position.y = 0;
    scene.add(gridHelper);

    createTransmitterReceiver();
    rebuildObstacles();

    isInitialized = true;

    resizeObserver = new ResizeObserver(() => {
        if (!canvas.clientWidth || !canvas.clientHeight || !camera || !renderer) return;
        camera.aspect = canvas.clientWidth / canvas.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    });
    resizeObserver.observe(canvas);

    animate();
}

function createTransmitterReceiver(): void {
    if (!scene) return;

    const txGroup = new THREE.Group();

    const towerGeom = new THREE.CylinderGeometry(0.2, 0.3, 3, 8);
    const towerMat = new THREE.MeshStandardMaterial({
        color: COLORS.transmitter,
        emissive: COLORS.transmitter,
        emissiveIntensity: 0.3
    });
    const tower = new THREE.Mesh(towerGeom, towerMat);
    tower.position.y = 1.5;
    tower.castShadow = true;
    txGroup.add(tower);

    const antennaGeom = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8);
    const antenna = new THREE.Mesh(antennaGeom, towerMat);
    antenna.position.y = 3.5;
    txGroup.add(antenna);

    const glowGeom = new THREE.SphereGeometry(0.5, 16, 16);
    const glowMat = new THREE.MeshBasicMaterial({
        color: COLORS.transmitter,
        transparent: true,
        opacity: 0.3
    });
    const glow = new THREE.Mesh(glowGeom, glowMat);
    glow.position.y = 3.5;
    txGroup.add(glow);

    txGroup.position.set(-SCENE_WIDTH / 2 + 2, 0, 0);
    scene.add(txGroup);
    transmitter = txGroup;

    const rxGroup = new THREE.Group();
    const rxBaseGeom = new THREE.BoxGeometry(0.8, 0.3, 0.8);
    const rxBaseMat = new THREE.MeshStandardMaterial({
        color: COLORS.receiver,
        roughness: 0.5
    });
    const rxBase = new THREE.Mesh(rxBaseGeom, rxBaseMat);
    rxBase.position.y = 0.15;
    rxGroup.add(rxBase);

    const rxAntennaGeom = new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8);
    const rxAntenna = new THREE.Mesh(rxAntennaGeom, rxBaseMat);
    rxAntenna.position.y = 0.7;
    rxGroup.add(rxAntenna);

    rxGroup.position.set(SCENE_WIDTH / 2 - 2, 0, 0);
    scene.add(rxGroup);
    receiver = rxGroup;
}

// ============================================
// Obstacles
// ============================================

function disposeObjectTree(obj: THREE.Object3D): void {
    obj.traverse(child => {
        const mesh = child as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
            if (Array.isArray(mesh.material)) {
                mesh.material.forEach(m => m.dispose());
            } else {
                (mesh.material as THREE.Material).dispose();
            }
        }
    });
}

function rebuildObstacles(): void {
    if (!scene) return;

    obstacles.forEach(obs => {
        scene!.remove(obs.mesh);
        disposeObjectTree(obs.mesh);
    });
    obstacles = [];

    const wallSpacing = SCENE_WIDTH / 5;
    const xPos = -SCENE_WIDTH / 2 + wallSpacing + 3;

    if (config.walls) {
        for (let i = 0; i < 3; i++) {
            createWall(xPos + i * wallSpacing, 'interior');
        }
    }

    if (config.trees) {
        const treeStartX = config.walls ? xPos + 3.5 * wallSpacing : xPos;
        createTreeZone(treeStartX, 8);
    }

    if (config.exterior) {
        const extX = config.trees
            ? (config.walls ? xPos + 3.5 * wallSpacing + 10 : xPos + 10)
            : (config.walls ? xPos + 3.5 * wallSpacing : xPos + 5);
        createWall(Math.min(extX, SCENE_WIDTH / 2 - 4), 'exterior');
    }
}

function createWall(x: number, type: 'interior' | 'exterior'): void {
    if (!scene) return;

    const width = type === 'exterior' ? 0.5 : 0.3;
    const height = type === 'exterior' ? WALL_HEIGHT + 0.5 : WALL_HEIGHT;
    const color = type === 'exterior' ? COLORS.exterior : COLORS.wall;

    const geom = new THREE.BoxGeometry(width, height, SCENE_DEPTH - 2);
    const mat = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.7,
        metalness: 0.1,
        transparent: true,
        opacity: 0.85
    });
    const wall = new THREE.Mesh(geom, mat);
    wall.position.set(x, height / 2, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);

    obstacles.push({
        mesh: wall,
        type: type === 'exterior' ? 'exterior' : 'wall',
        x: x,
        width: width
    });
}

function createTreeZone(startX: number, zoneWidth: number): void {
    if (!scene) return;

    const treeGroup = new THREE.Group();

    const foliageGeom = new THREE.PlaneGeometry(zoneWidth, SCENE_DEPTH - 2);
    const foliageMat = new THREE.MeshStandardMaterial({
        color: COLORS.tree,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide
    });
    const foliagePlane = new THREE.Mesh(foliageGeom, foliageMat);
    foliagePlane.rotation.x = -Math.PI / 2;
    foliagePlane.position.set(startX + zoneWidth / 2, 0.05, 0);
    treeGroup.add(foliagePlane);

    const treeMat = new THREE.MeshStandardMaterial({ color: COLORS.tree, roughness: 0.8 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.9 });

    for (let tx = startX + 1; tx < startX + zoneWidth - 1; tx += 2) {
        for (let tz = -SCENE_DEPTH / 2 + 2; tz < SCENE_DEPTH / 2 - 2; tz += 2.5) {
            const offsetX = (Math.random() - 0.5) * 1;
            const offsetZ = (Math.random() - 0.5) * 1;
            const height = 2 + Math.random() * 1.5;

            const trunkGeom = new THREE.CylinderGeometry(0.1, 0.15, height * 0.4, 6);
            const trunk = new THREE.Mesh(trunkGeom, trunkMat);
            trunk.position.set(tx + offsetX, height * 0.2, tz + offsetZ);
            trunk.castShadow = true;
            treeGroup.add(trunk);

            const foliageTreeGeom = new THREE.ConeGeometry(0.8, height * 0.7, 8);
            const foliageTree = new THREE.Mesh(foliageTreeGeom, treeMat);
            foliageTree.position.set(tx + offsetX, height * 0.6, tz + offsetZ);
            foliageTree.castShadow = true;
            treeGroup.add(foliageTree);
        }
    }

    scene.add(treeGroup);
    obstacles.push({
        mesh: treeGroup,
        type: 'trees',
        x: startX,
        width: zoneWidth,
        depthM: 100
    });
}

// ============================================
// Waves
// ============================================

function spawnWave(frequencyKey: FrequencyKey, options: SpawnOptions = {}): void {
    if (!scene || !clock || !transmitter) return;

    const band = RFPhysics.FREQUENCY_BANDS[frequencyKey];
    if (!band) return;

    const color = COLORS[frequencyKey];
    const isReflection = options.isReflection || false;
    const startPosition = options.position || { x: transmitter.position.x, y: 3.5, z: 0 };
    const amplitude = options.amplitude || 1.0;
    const bounceCount = options.bounceCount || 0;

    if (amplitude < 0.1 || bounceCount > 2) return;

    const waveGeom = new THREE.SphereGeometry(0.5, 16, 16);
    const waveMat = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.6 * amplitude,
        wireframe: true
    });
    const wave = new THREE.Mesh(waveGeom, waveMat);
    wave.position.set(startPosition.x, startPosition.y, startPosition.z);
    scene.add(wave);

    const innerGeom = new THREE.SphereGeometry(0.3, 12, 12);
    const innerMat = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.3 * amplitude
    });
    const innerWave = new THREE.Mesh(innerGeom, innerMat);
    wave.add(innerWave);

    waves.push({
        mesh: wave,
        inner: innerWave,
        frequencyKey: frequencyKey,
        band: band,
        signal: amplitude,
        speed: 8,
        maxRadius: SCENE_WIDTH + 5,
        spawn: clock.getElapsedTime(),
        isReflection: isReflection,
        bounceCount: bounceCount,
        hasSpawnedReflections: {}
    });
}

function spawnReflection(originalWave: WaveObject, obstacle: Obstacle): void {
    const reflectionAmplitude = originalWave.signal * 0.5;
    const reflectionX = obstacle.x - 0.5;

    spawnWave(originalWave.frequencyKey, {
        isReflection: true,
        position: { x: reflectionX, y: 3.5, z: 0 },
        amplitude: reflectionAmplitude,
        bounceCount: originalWave.bounceCount + 1
    });
}

function updateWaves(): void {
    if (!scene || !clock) return;

    const currentTime = clock.getElapsedTime();

    for (let i = waves.length - 1; i >= 0; i--) {
        const wave = waves[i];
        const age = currentTime - wave.spawn;
        const radius = age * wave.speed;

        wave.mesh.scale.setScalar(radius);

        let signal = wave.isReflection ? wave.signal : 1.0;
        for (let obsIdx = 0; obsIdx < obstacles.length; obsIdx++) {
            const obs = obstacles[obsIdx];
            const waveReachesObstacle = wave.mesh.position.x + radius > obs.x;

            if (waveReachesObstacle) {
                if (!wave.hasSpawnedReflections[obsIdx] &&
                    (obs.type === 'wall' || obs.type === 'exterior') &&
                    wave.signal > 0.15) {
                    wave.hasSpawnedReflections[obsIdx] = true;
                    spawnReflection(wave, obs);
                }

                if (obs.type === 'wall') {
                    const wallDb =
                        RFPhysics.WALL_MATERIALS[config.wallMaterial]?.attenuation[wave.frequencyKey] ??
                        wave.band.wallAttenuationDb;
                    signal *= Math.pow(10, -wallDb / 20);
                } else if (obs.type === 'exterior') {
                    const extDb =
                        RFPhysics.WALL_MATERIALS.brick.attenuation[wave.frequencyKey] ??
                        wave.band.wallAttenuationDb * 2;
                    signal *= Math.pow(10, -extDb / 20);
                } else if (obs.type === 'trees') {
                    const penetration = Math.min(radius - (obs.x - wave.mesh.position.x), obs.width);
                    if (penetration > 0 && obs.depthM) {
                        const effectiveDepthM = (penetration / obs.width) * obs.depthM;
                        const treeDb = RFPhysics.VEGETATION_MODEL.getAttenuation(
                            wave.band.frequency,
                            effectiveDepthM,
                            config.treeDensity
                        );
                        signal *= Math.pow(10, -treeDb / 20);
                    }
                }
            }
        }
        if (!wave.isReflection) {
            wave.signal = signal;
        }

        const distanceFade = Math.max(0, 1 - radius / wave.maxRadius);
        (wave.mesh.material as THREE.MeshBasicMaterial).opacity = wave.signal * distanceFade * 0.6;
        (wave.inner.material as THREE.MeshBasicMaterial).opacity = wave.signal * distanceFade * 0.3;

        if (radius > wave.maxRadius || wave.signal * distanceFade < 0.01) {
            scene.remove(wave.mesh);
            wave.mesh.geometry.dispose();
            (wave.mesh.material as THREE.Material).dispose();
            waves.splice(i, 1);
        }
    }
}

// ============================================
// Animation
// ============================================

function animate(): void {
    if (!isInitialized || !controls || !renderer || !scene || !camera || !clock) return;

    animationId = requestAnimationFrame(animate);

    const currentTime = clock.getElapsedTime();
    controls.update();

    if (config.playing) {
        const spawnInterval = config.compareAll ? 0.4 : 0.3;
        if (currentTime - lastSpawnTime > spawnInterval) {
            if (config.compareAll) {
                ([900, 2400, 5000, 6000] as FrequencyKey[]).forEach((freq, i) => {
                    setTimeout(() => spawnWave(freq), i * 80);
                });
            } else {
                spawnWave(config.frequencyKey);
            }
            lastSpawnTime = currentTime;
        }
    }

    updateWaves();

    if (transmitter) {
        const glow = transmitter.children[2];
        if (glow) {
            glow.scale.setScalar(1 + Math.sin(currentTime * 4) * 0.2);
        }
    }

    renderer.render(scene, camera);
}

// ============================================
// Public API
// ============================================

export function updateConfig(newConfig: Partial<PropagationConfig>): void {
    const needsRebuild = newConfig.walls !== config.walls ||
        newConfig.trees !== config.trees ||
        newConfig.exterior !== config.exterior;

    Object.assign(config, newConfig);

    if (needsRebuild && isInitialized) {
        rebuildObstacles();
    }
}

export function setFrequency(freqKey: FrequencyKey): void {
    config.frequencyKey = freqKey;
}

export function setPlaying(playing: boolean): void {
    config.playing = playing;
}

export function setCompareAll(compareAll: boolean): void {
    config.compareAll = compareAll;
}

export function resetCamera(): void {
    if (!camera || !controls) return;
    camera.position.set(0, 12.5, 21);
    controls.target.set(0, 0, 0);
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
    waves.forEach(w => {
        if (scene) scene.remove(w.mesh);
        w.mesh.geometry.dispose();
        (w.mesh.material as THREE.Material).dispose();
    });
    waves.length = 0;
    obstacles.forEach(obs => {
        if (scene) scene.remove(obs.mesh);
        disposeObjectTree(obs.mesh);
    });
    obstacles = [];
    if (renderer) {
        renderer.dispose();
        renderer = null;
    }
    isInitialized = false;
}
