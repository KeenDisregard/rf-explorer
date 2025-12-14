/**
 * RF Explorer - 3D Antenna Visualization
 * Uses Three.js to render 3D antenna models and radiation patterns
 */

const Antenna3D = (() => {
    let scene, camera, renderer, controls;
    let antennaGroup, patternMesh;
    let isInitialized = false;
    let animationId = null;
    let currentConfig = { type: 'omni', frequencyKey: 2400 };

    // Colors matching the 2D design
    const COLORS = {
        900: 0xff6b35,
        2400: 0x00d4ff,
        5000: 0x8b5cf6,
        6000: 0xec4899,
        accent: 0x4ade80,
        grid: 0x333366
    };

    /**
     * Initialize the Three.js scene
     * @param {HTMLCanvasElement} canvas - The canvas element to render to
     */
    function init(canvas) {
        if (!canvas || isInitialized) return;

        // Scene setup
        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0a0a1a);
        scene.fog = new THREE.Fog(0x0a0a1a, 10, 50);

        // Camera
        camera = new THREE.PerspectiveCamera(
            60,
            canvas.clientWidth / canvas.clientHeight,
            0.1,
            1000
        );
        camera.position.set(5, 4, 8);
        camera.lookAt(0, 0, 0);

        // Renderer
        renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            antialias: true,
            alpha: true
        });
        renderer.setSize(canvas.clientWidth, canvas.clientHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        // Controls
        controls = new THREE.OrbitControls(camera, renderer.domElement);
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

        // Axes helper (smaller, subtle)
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
     * Build 3D antenna model based on type
     */
    function buildAntenna(type, frequencyKey) {
        // Clear existing antenna
        while (antennaGroup.children.length > 0) {
            const child = antennaGroup.children[0];
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
                if (Array.isArray(child.material)) {
                    child.material.forEach(m => m.dispose());
                } else {
                    child.material.dispose();
                }
            }
            antennaGroup.remove(child);
        }

        const color = COLORS[frequencyKey] || COLORS[2400];
        const freqBand = RFPhysics.FREQUENCY_BANDS[frequencyKey];

        // Scale factor for visualization (real antennas would be too small/large)
        const baseScale = 1;

        switch (type) {
            case 'omni':
                buildOmniAntenna(color, freqBand, baseScale);
                break;
            case 'yagi':
                buildYagiAntenna(color, freqBand, baseScale);
                break;
            case 'dish':
                buildDishAntenna(color, freqBand, baseScale);
                break;
        }

        // Add radiation pattern
        buildRadiationPattern(type, color);

        // Add near-field zone visualization
        buildNearFieldZone(type, freqBand, color);

        currentConfig = { type, frequencyKey };
    }

    /**
     * Build near-field zone visualization
     * Shows where radiation pattern isn't yet fully formed
     */
    let nearFieldMesh = null;
    function buildNearFieldZone(type, freqBand, color) {
        // Remove old near-field zone
        if (nearFieldMesh) {
            scene.remove(nearFieldMesh);
            nearFieldMesh.geometry.dispose();
            nearFieldMesh.material.dispose();
            nearFieldMesh = null;
        }

        // Calculate antenna size based on type
        let antennaSize;
        switch (type) {
            case 'omni':
                antennaSize = RFPhysics.antennaElementLength(freqBand.frequency);
                break;
            case 'yagi':
                const dims = RFPhysics.yagiDimensions(freqBand.frequency, 5);
                antennaSize = dims.totalLengthM;
                break;
            case 'dish':
                antennaSize = RFPhysics.dishDiameter(freqBand.frequency, 35);
                break;
            default:
                antennaSize = 0.5;
        }

        // Calculate near-field distance (Rayleigh distance: 2D²/λ)
        const nfDistance = RFPhysics.nearFieldDistance(antennaSize, freqBand.frequency);

        // Clamp visualization size (real distances can be huge for dishes)
        const visualRadius = Math.max(0.8, Math.min(3, nfDistance * 0.5));

        // Create dashed sphere to mark near-field boundary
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

    function buildOmniAntenna(color, freqBand, scale) {
        const elemLength = RFPhysics.antennaElementLength(freqBand.frequency);
        const visualHeight = Math.max(0.5, Math.min(2, elemLength * 3));

        // Main vertical element
        const elementGeom = new THREE.CylinderGeometry(0.05, 0.05, visualHeight, 16);
        const elementMat = new THREE.MeshStandardMaterial({
            color: color,
            metalness: 0.8,
            roughness: 0.2,
            emissive: color,
            emissiveIntensity: 0.3
        });
        const element = new THREE.Mesh(elementGeom, elementMat);
        element.position.y = visualHeight / 2;
        antennaGroup.add(element);

        // Base/mount
        const baseGeom = new THREE.CylinderGeometry(0.15, 0.2, 0.1, 16);
        const baseMat = new THREE.MeshStandardMaterial({
            color: 0x444444,
            metalness: 0.9,
            roughness: 0.3
        });
        const base = new THREE.Mesh(baseGeom, baseMat);
        antennaGroup.add(base);

        // Glow ring at base
        const ringGeom = new THREE.TorusGeometry(0.25, 0.02, 8, 32);
        const ringMat = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.6
        });
        const ring = new THREE.Mesh(ringGeom, ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.05;
        antennaGroup.add(ring);
    }

    function buildYagiAntenna(color, freqBand, scale) {
        const dims = RFPhysics.yagiDimensions(freqBand.frequency, 5);
        const visualBoomLength = Math.max(1.5, Math.min(4, dims.totalLengthM * 2));
        const visualElemHeight = Math.max(0.3, Math.min(1.2, dims.elementLengthM * 2));
        const elemSpacing = visualBoomLength / 4;

        // Boom (horizontal)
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

        // Elements
        const elementMat = new THREE.MeshStandardMaterial({
            color: color,
            metalness: 0.8,
            roughness: 0.2,
            emissive: color,
            emissiveIntensity: 0.2
        });

        for (let i = 0; i < 5; i++) {
            const isReflector = i === 0;
            const isDriven = i === 1;
            const height = isReflector ? visualElemHeight * 1.1 :
                isDriven ? visualElemHeight :
                    visualElemHeight * 0.9;

            const elemGeom = new THREE.CylinderGeometry(0.02, 0.02, height, 8);
            const elem = new THREE.Mesh(elemGeom, elementMat.clone());

            if (isDriven) {
                elem.material.emissiveIntensity = 0.5;
            }

            elem.position.set(
                -visualBoomLength / 2 + i * elemSpacing,
                0.5,
                0
            );
            antennaGroup.add(elem);
        }

        // Direction arrow
        const arrowGeom = new THREE.ConeGeometry(0.1, 0.3, 8);
        const arrowMat = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.6
        });
        const arrow = new THREE.Mesh(arrowGeom, arrowMat);
        arrow.rotation.z = -Math.PI / 2;
        arrow.position.set(visualBoomLength / 2 + 0.3, 0.5, 0);
        antennaGroup.add(arrow);

        // Mount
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

    function buildDishAntenna(color, freqBand, scale) {
        const diameter = RFPhysics.dishDiameter(freqBand.frequency, 35);
        const visualDiameter = Math.max(1.5, Math.min(3, diameter * 1.5));
        const depth = visualDiameter * 0.2;

        // Parabolic dish (using lathe geometry)
        const points = [];
        const segments = 30;
        for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const r = t * visualDiameter / 2;
            const y = (t * t) * depth; // Parabolic curve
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

        // Feed horn/LNB
        const feedGeom = new THREE.CylinderGeometry(0.08, 0.12, 0.3, 16);
        const feedMat = new THREE.MeshStandardMaterial({
            color: color,
            metalness: 0.7,
            roughness: 0.3,
            emissive: color,
            emissiveIntensity: 0.4
        });
        const feed = new THREE.Mesh(feedGeom, feedMat);
        feed.rotation.x = Math.PI / 2;
        feed.position.set(0, 0.5, visualDiameter * 0.3);
        antennaGroup.add(feed);

        // Support arm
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

        // Dish rim glow
        const rimGeom = new THREE.TorusGeometry(visualDiameter / 2, 0.02, 8, 64);
        const rimMat = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.4
        });
        const rim = new THREE.Mesh(rimGeom, rimMat);
        rim.position.set(0, 0.5, 0);
        antennaGroup.add(rim);

        // Mount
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

    /**
     * Build 3D radiation pattern visualization
     */
    function buildRadiationPattern(type, color) {
        const pattern = RFPhysics.radiationPattern(type, 72);

        // Remove old pattern
        if (patternMesh) {
            scene.remove(patternMesh);
            patternMesh.geometry.dispose();
            patternMesh.material.dispose();
        }

        // Create 3D pattern based on antenna type
        let geometry;

        switch (type) {
            case 'omni':
                // Toroidal pattern (donut shape)
                geometry = createToroidPattern(pattern);
                break;
            case 'yagi':
                // Directional lobe pattern
                geometry = createDirectionalPattern(pattern, 0.6);
                break;
            case 'dish':
                // Narrow pencil beam
                geometry = createPencilPattern(pattern);
                break;
            default:
                geometry = new THREE.SphereGeometry(2, 32, 32);
        }

        const material = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.25,
            wireframe: false,
            side: THREE.DoubleSide
        });

        patternMesh = new THREE.Mesh(geometry, material);
        patternMesh.position.y = 0.5;
        scene.add(patternMesh);

        // Add wireframe overlay
        const wireMat = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.5,
            wireframe: true
        });
        const wireMesh = new THREE.Mesh(geometry.clone(), wireMat);
        wireMesh.position.y = 0.5;
        patternMesh.add(wireMesh);
    }

    function createToroidPattern(pattern) {
        // Create a torus-like shape representing omni pattern
        const geometry = new THREE.BufferGeometry();
        const vertices = [];
        const indices = [];

        const radialSegments = 36;
        const tubularSegments = 24;
        const baseRadius = 2.5;
        const tubeRadius = 0.8;

        for (let i = 0; i <= radialSegments; i++) {
            const u = (i / radialSegments) * Math.PI * 2;
            const patternGain = pattern[Math.floor((i / radialSegments) * (pattern.length - 1))].gain;

            for (let j = 0; j <= tubularSegments; j++) {
                const v = (j / tubularSegments) * Math.PI * 2;

                // Modify tube radius based on vertical position (elevation pattern)
                const elevationFactor = 0.3 + 0.7 * Math.pow(Math.cos(v), 2);
                const r = baseRadius * patternGain;
                const tr = tubeRadius * elevationFactor;

                const x = (r + tr * Math.cos(v)) * Math.cos(u);
                const z = (r + tr * Math.cos(v)) * Math.sin(u);
                const y = tr * Math.sin(v);

                vertices.push(x, y, z);
            }
        }

        // Create indices for triangles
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

    function createDirectionalPattern(pattern, mainLobeScale = 1) {
        // Create directional lobe pattern for Yagi
        const geometry = new THREE.BufferGeometry();
        const vertices = [];
        const indices = [];

        const thetaSegments = 36;
        const phiSegments = 24;

        for (let i = 0; i <= thetaSegments; i++) {
            const theta = (i / thetaSegments) * Math.PI * 2;
            const patternIdx = Math.floor((i / thetaSegments) * (pattern.length - 1));
            const gain = pattern[patternIdx].gain;

            for (let j = 0; j <= phiSegments; j++) {
                const phi = (j / phiSegments) * Math.PI;

                // Shape the pattern - stronger in forward direction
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

    function createPencilPattern(pattern) {
        // Create narrow pencil beam for dish
        const geometry = new THREE.BufferGeometry();
        const vertices = [];
        const indices = [];

        const segments = 32;
        const lengthSegments = 20;
        const beamLength = 5;
        const baseRadius = 0.3;

        for (let i = 0; i <= lengthSegments; i++) {
            const t = i / lengthSegments;
            const z = -t * beamLength;
            const radius = baseRadius + t * 0.5; // Slight expansion
            const opacity = 1 - t * 0.8; // Fade with distance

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

        // Rotate to point forward (in +Z direction from antenna)
        geometry.rotateX(Math.PI / 2);

        return geometry;
    }

    /**
     * Animation loop
     */
    function animate() {
        if (!isInitialized) return;

        animationId = requestAnimationFrame(animate);

        // Update controls
        controls.update();

        // Animate pattern
        if (patternMesh) {
            const time = Date.now() * 0.001;
            patternMesh.material.opacity = 0.2 + Math.sin(time * 2) * 0.05;

            // Subtle rotation for omni pattern
            if (currentConfig.type === 'omni') {
                patternMesh.rotation.y += 0.002;
            }
        }

        renderer.render(scene, camera);
    }

    /**
     * Update antenna configuration
     */
    function update(type, frequencyKey) {
        if (!isInitialized) return;
        if (type === currentConfig.type && frequencyKey === currentConfig.frequencyKey) return;

        buildAntenna(type, frequencyKey);
    }

    /**
     * Toggle auto-rotation
     */
    function toggleAutoRotate(enabled) {
        if (controls) {
            controls.autoRotate = enabled;
        }
    }

    /**
     * Reset camera position
     */
    function resetCamera() {
        if (!camera || !controls) return;

        camera.position.set(5, 4, 8);
        controls.target.set(0, 0.5, 0);
        controls.update();
    }

    /**
     * Cleanup
     */
    function dispose() {
        if (animationId) {
            cancelAnimationFrame(animationId);
        }

        if (renderer) {
            renderer.dispose();
        }

        isInitialized = false;
    }

    // Public API
    return {
        init,
        update,
        toggleAutoRotate,
        resetCamera,
        dispose
    };
})();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Antenna3D;
}
