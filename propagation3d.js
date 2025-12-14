/**
 * RF Explorer - 3D Propagation Visualization
 * Three.js scene showing wave propagation through obstacles
 */

const Propagation3D = (() => {
    let scene, camera, renderer, controls;
    let waves = [];
    let obstacles = [];
    let transmitter, receiver;
    let isInitialized = false;
    let animationId = null;
    let clock;

    // Configuration
    const config = {
        frequencyKey: 900,
        walls: true,
        trees: false,
        exterior: false,
        playing: true,
        compareAll: false
    };

    // Colors matching the design
    const COLORS = {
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

    // Scene dimensions
    const SCENE_WIDTH = 30;
    const SCENE_DEPTH = 15;
    const WALL_HEIGHT = 4;

    /**
     * Initialize the Three.js scene
     */
    function init(canvas) {
        if (!canvas || isInitialized) return;

        clock = new THREE.Clock();

        // Scene
        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0a0a1a);
        scene.fog = new THREE.FogExp2(0x0a0a1a, 0.02);

        // Camera
        camera = new THREE.PerspectiveCamera(
            50,
            canvas.clientWidth / canvas.clientHeight,
            0.1,
            1000
        );
        camera.position.set(0, 15, 25);
        camera.lookAt(0, 0, 0);

        // Renderer
        renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            antialias: true,
            alpha: true
        });
        renderer.setSize(canvas.clientWidth, canvas.clientHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        // Controls
        controls = new THREE.OrbitControls(camera, renderer.domElement);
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
        directionalLight.shadow.camera.near = 0.5;
        directionalLight.shadow.camera.far = 50;
        directionalLight.shadow.camera.left = -20;
        directionalLight.shadow.camera.right = 20;
        directionalLight.shadow.camera.top = 20;
        directionalLight.shadow.camera.bottom = -20;
        scene.add(directionalLight);

        // Ground plane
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

        // Grid
        const gridHelper = new THREE.GridHelper(SCENE_WIDTH + 10, 20, 0x333355, 0x222244);
        gridHelper.position.y = 0;
        scene.add(gridHelper);

        // Create transmitter and receiver
        createTransmitterReceiver();

        // Build initial obstacles
        rebuildObstacles();

        isInitialized = true;

        // Handle resize
        const resizeObserver = new ResizeObserver(() => {
            if (!canvas.clientWidth || !canvas.clientHeight) return;
            camera.aspect = canvas.clientWidth / canvas.clientHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(canvas.clientWidth, canvas.clientHeight);
        });
        resizeObserver.observe(canvas);

        // Start animation
        animate();
    }

    /**
     * Create transmitter and receiver markers
     */
    function createTransmitterReceiver() {
        // Transmitter (antenna tower)
        const txGroup = new THREE.Group();

        // Tower base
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

        // Antenna element
        const antennaGeom = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8);
        const antenna = new THREE.Mesh(antennaGeom, towerMat);
        antenna.position.y = 3.5;
        txGroup.add(antenna);

        // Glow sphere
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

        // Receiver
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

    /**
     * Build obstacles based on configuration
     */
    function rebuildObstacles() {
        // Remove existing obstacles
        obstacles.forEach(obs => {
            scene.remove(obs.mesh);
            if (obs.mesh.geometry) obs.mesh.geometry.dispose();
            if (obs.mesh.material) obs.mesh.material.dispose();
        });
        obstacles = [];

        const wallSpacing = SCENE_WIDTH / 5;
        let xPos = -SCENE_WIDTH / 2 + wallSpacing + 3;

        // Interior walls
        if (config.walls) {
            for (let i = 0; i < 3; i++) {
                createWall(xPos + i * wallSpacing, 'interior');
            }
        }

        // Trees
        if (config.trees) {
            const treeStartX = config.walls ? xPos + 3.5 * wallSpacing : xPos;
            createTreeZone(treeStartX, 8); // 8 units wide representing 100m
        }

        // Exterior wall
        if (config.exterior) {
            const extX = config.trees
                ? (config.walls ? xPos + 3.5 * wallSpacing + 10 : xPos + 10)
                : (config.walls ? xPos + 3.5 * wallSpacing : xPos + 5);
            createWall(Math.min(extX, SCENE_WIDTH / 2 - 4), 'exterior');
        }
    }

    /**
     * Create a wall obstacle
     */
    function createWall(x, type) {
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

    /**
     * Create tree zone
     */
    function createTreeZone(startX, zoneWidth) {
        // Ground foliage plane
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
        scene.add(foliagePlane);

        obstacles.push({
            mesh: foliagePlane,
            type: 'trees',
            x: startX,
            width: zoneWidth,
            depthM: 100
        });

        // Create individual trees
        const treeMat = new THREE.MeshStandardMaterial({
            color: COLORS.tree,
            roughness: 0.8
        });
        const trunkMat = new THREE.MeshStandardMaterial({
            color: 0x654321,
            roughness: 0.9
        });

        for (let tx = startX + 1; tx < startX + zoneWidth - 1; tx += 2) {
            for (let tz = -SCENE_DEPTH / 2 + 2; tz < SCENE_DEPTH / 2 - 2; tz += 2.5) {
                const offsetX = (Math.random() - 0.5) * 1;
                const offsetZ = (Math.random() - 0.5) * 1;
                const height = 2 + Math.random() * 1.5;

                // Trunk
                const trunkGeom = new THREE.CylinderGeometry(0.1, 0.15, height * 0.4, 6);
                const trunk = new THREE.Mesh(trunkGeom, trunkMat);
                trunk.position.set(tx + offsetX, height * 0.2, tz + offsetZ);
                trunk.castShadow = true;
                scene.add(trunk);

                // Foliage (cone)
                const foliageTreeGeom = new THREE.ConeGeometry(0.8, height * 0.7, 8);
                const foliageTree = new THREE.Mesh(foliageTreeGeom, treeMat);
                foliageTree.position.set(tx + offsetX, height * 0.6, tz + offsetZ);
                foliageTree.castShadow = true;
                scene.add(foliageTree);
            }
        }
    }

    /**
     * Spawn a new wave (optionally as a reflection)
     * @param {number} frequencyKey - Frequency band key
     * @param {object} options - Optional settings for reflection waves
     */
    function spawnWave(frequencyKey, options = {}) {
        const band = RFPhysics.FREQUENCY_BANDS[frequencyKey];
        if (!band) return;

        const color = COLORS[frequencyKey];
        const isReflection = options.isReflection || false;
        const startPosition = options.position || { x: transmitter.position.x, y: 3.5, z: 0 };
        const amplitude = options.amplitude || 1.0;
        const bounceCount = options.bounceCount || 0;

        // Don't spawn if amplitude too low or too many bounces
        if (amplitude < 0.1 || bounceCount > 2) return;

        // Create expanding sphere wave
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

        // Inner solid wave (dimmer for reflections)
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
            hasSpawnedReflections: {} // Track which obstacles have spawned reflections
        });
    }

    /**
     * Spawn a reflection wave from an obstacle hit
     */
    function spawnReflection(originalWave, obstacle) {
        const reflectionAmplitude = originalWave.signal * 0.5; // 50% amplitude reduction
        const reflectionX = obstacle.x - 0.5; // Just before the obstacle

        spawnWave(originalWave.frequencyKey, {
            isReflection: true,
            position: { x: reflectionX, y: 3.5, z: 0 },
            amplitude: reflectionAmplitude,
            bounceCount: originalWave.bounceCount + 1
        });
    }

    /**
     * Update wave positions and appearances
     */
    function updateWaves(deltaTime) {
        const currentTime = clock.getElapsedTime();

        for (let i = waves.length - 1; i >= 0; i--) {
            const wave = waves[i];
            const age = currentTime - wave.spawn;
            const radius = age * wave.speed;

            // Update scale
            wave.mesh.scale.setScalar(radius);

            // Calculate signal attenuation based on obstacles crossed
            let signal = wave.isReflection ? wave.signal : 1.0;
            for (let obsIdx = 0; obsIdx < obstacles.length; obsIdx++) {
                const obs = obstacles[obsIdx];
                const waveReachesObstacle = wave.mesh.position.x + radius > obs.x;

                if (waveReachesObstacle) {
                    // Spawn reflection if this is a hard obstacle and we haven't already
                    if (!wave.hasSpawnedReflections[obsIdx] &&
                        (obs.type === 'wall' || obs.type === 'exterior') &&
                        wave.signal > 0.15) {
                        wave.hasSpawnedReflections[obsIdx] = true;
                        spawnReflection(wave, obs);
                    }

                    if (obs.type === 'wall') {
                        signal *= Math.pow(10, -wave.band.wallAttenuationDb / 20);
                    } else if (obs.type === 'exterior') {
                        signal *= Math.pow(10, -(wave.band.wallAttenuationDb * 2) / 20);
                    } else if (obs.type === 'trees') {
                        const penetration = Math.min(radius - (obs.x - wave.mesh.position.x), obs.width);
                        if (penetration > 0) {
                            const treeDb = (penetration / obs.width) * obs.depthM * wave.band.treeAttenuationDbPerM;
                            signal *= Math.pow(10, -treeDb / 20);
                        }
                    }
                }
            }
            if (!wave.isReflection) {
                wave.signal = signal;
            }

            // Update opacity based on signal and distance
            const distanceFade = Math.max(0, 1 - radius / wave.maxRadius);
            wave.mesh.material.opacity = wave.signal * distanceFade * 0.6;
            wave.inner.material.opacity = wave.signal * distanceFade * 0.3;

            // Remove waves that are too far or too faint
            if (radius > wave.maxRadius || wave.signal * distanceFade < 0.01) {
                scene.remove(wave.mesh);
                wave.mesh.geometry.dispose();
                wave.mesh.material.dispose();
                waves.splice(i, 1);
            }
        }
    }

    /**
     * Animation loop
     */
    let lastSpawnTime = 0;
    function animate() {
        if (!isInitialized) return;

        animationId = requestAnimationFrame(animate);

        const deltaTime = clock.getDelta();
        const currentTime = clock.getElapsedTime();

        controls.update();

        // Spawn new waves periodically
        if (config.playing) {
            const spawnInterval = config.compareAll ? 0.4 : 0.3;
            if (currentTime - lastSpawnTime > spawnInterval) {
                if (config.compareAll) {
                    // Spawn all frequencies
                    [900, 2400, 5000, 6000].forEach((freq, i) => {
                        setTimeout(() => spawnWave(freq), i * 80);
                    });
                } else {
                    spawnWave(config.frequencyKey);
                }
                lastSpawnTime = currentTime;
            }
        }

        // Update waves
        updateWaves(deltaTime);

        // Animate transmitter glow
        if (transmitter) {
            const glow = transmitter.children[2];
            if (glow) {
                glow.scale.setScalar(1 + Math.sin(currentTime * 4) * 0.2);
            }
        }

        renderer.render(scene, camera);
    }

    /**
     * Update configuration
     */
    function updateConfig(newConfig) {
        const needsRebuild = newConfig.walls !== config.walls ||
            newConfig.trees !== config.trees ||
            newConfig.exterior !== config.exterior;

        Object.assign(config, newConfig);

        if (needsRebuild && isInitialized) {
            rebuildObstacles();
        }
    }

    /**
     * Set frequency
     */
    function setFrequency(freqKey) {
        config.frequencyKey = freqKey;
    }

    /**
     * Toggle play/pause
     */
    function setPlaying(playing) {
        config.playing = playing;
    }

    /**
     * Toggle compare all mode
     */
    function setCompareAll(compareAll) {
        config.compareAll = compareAll;
    }

    /**
     * Reset camera
     */
    function resetCamera() {
        if (!camera || !controls) return;
        camera.position.set(0, 15, 25);
        controls.target.set(0, 0, 0);
        controls.update();
    }

    /**
     * Cleanup
     */
    function dispose() {
        if (animationId) {
            cancelAnimationFrame(animationId);
        }
        waves.forEach(w => {
            scene.remove(w.mesh);
            w.mesh.geometry.dispose();
            w.mesh.material.dispose();
        });
        if (renderer) {
            renderer.dispose();
        }
        isInitialized = false;
    }

    return {
        init,
        updateConfig,
        setFrequency,
        setPlaying,
        setCompareAll,
        resetCamera,
        dispose
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = Propagation3D;
}
