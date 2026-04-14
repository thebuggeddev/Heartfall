import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createHeartGeometry, createCloudGeometry } from './heart';
import { setupLights } from './lights';

export function initScene(
  container: HTMLElement, 
  onScore: () => void,
  onMiss: () => void
) {
  let currentState = 'start';
  
  // Scene setup
  const scene = new THREE.Scene();
  // Fog removed for clear mountain view

  // Camera setup
  const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  container.appendChild(renderer.domElement);

  // Add Lights
  setupLights(scene);

  // Physics World
  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, -1.5, 0), // Start with very gentle gravity
  });
  world.allowSleep = true;

  // Physics Materials
  const heartPhysMat = new CANNON.Material('heart');
  const heartContactMat = new CANNON.ContactMaterial(heartPhysMat, heartPhysMat, {
    friction: 0.1,
    restitution: 0.5,
  });
  world.addContactMaterial(heartContactMat);

  // Voxel Clouds
  const cloudGeo = createCloudGeometry();
  const cloudMat = new THREE.MeshStandardMaterial({ 
    color: 0xffffff, 
    roughness: 1, 
    flatShading: true 
  });
  const cloudsGroup = new THREE.Group();
  
  for(let i = 0; i < 15; i++) {
    const cloud = new THREE.Mesh(cloudGeo, cloudMat);
    cloud.position.set(
      (Math.random() - 0.5) * 120, 
      15 + Math.random() * 20, 
      (Math.random() - 0.5) * 120 - 20
    );
    const scale = 1.5 + Math.random() * 2.5;
    cloud.scale.set(scale, scale, scale);
    cloud.rotation.y = Math.random() * Math.PI;
    cloudsGroup.add(cloud);
  }
  scene.add(cloudsGroup);

  // Low Poly Terrain
  const terrainGeo = new THREE.PlaneGeometry(400, 400, 40, 40);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const distFromCenter = Math.abs(x);
    let y = -25; // Base valley level
    if (distFromCenter > 20) {
      y += (distFromCenter - 20) * 0.8; // Mountains
    }
    y += (Math.random() - 0.5) * 8; // Noise
    pos.setY(i, y);
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x5b9d7a, // Greenish
    flatShading: true,
    roughness: 0.9,
    metalness: 0.1
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  scene.add(terrain);

  // Hearts InstancedMesh
  const MAX_HEARTS = 200; // Reduced max since they are recycled quickly
  const heartGeo = createHeartGeometry();
  const heartMat = new THREE.MeshStandardMaterial({
    color: 0xFF3B3B,
    roughness: 0.6,
    metalness: 0.1,
  });
  
  const instancedMesh = new THREE.InstancedMesh(heartGeo, heartMat, MAX_HEARTS);
  instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  instancedMesh.castShadow = true;
  instancedMesh.receiveShadow = true;
  instancedMesh.frustumCulled = false; // Prevent disappearing
  instancedMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1000); // Fix raycasting for moving instances
  
  // Initialize all instances to scale 0 so they are invisible until spawned
  const initialDummy = new THREE.Object3D();
  initialDummy.position.set(0, -1000, 0); // Move far away to prevent raycast blocking
  initialDummy.scale.set(0, 0, 0);
  initialDummy.updateMatrix();
  for (let i = 0; i < MAX_HEARTS; i++) {
    instancedMesh.setMatrixAt(i, initialDummy.matrix);
  }
  instancedMesh.instanceMatrix.needsUpdate = true;
  
  scene.add(instancedMesh);

  const bodies: CANNON.Body[] = [];
  const scales: THREE.Vector3[] = [];
  const isExploding: boolean[] = [];
  let activeHearts = 0;
  let scoreInternal = 0;

  const heartShape = new CANNON.Box(new CANNON.Vec3(0.65, 0.55, 0.2));

  const recycleHeart = (idx: number) => {
    const body = bodies[idx];
    body.position.set((Math.random() - 0.5) * 24, 20 + Math.random() * 5, (Math.random() - 0.5) * 4);
    body.velocity.set(0, -Math.random() * 0.5, 0); // Slower initial downward push
    body.angularVelocity.set(Math.random() * 5, Math.random() * 5, Math.random() * 5);
    body.wakeUp();
    scales[idx].set(1, 1, 1);
    isExploding[idx] = false;
  };

  const spawnHeart = () => {
    if (activeHearts >= MAX_HEARTS) return;

    const idx = activeHearts;
    const body = new CANNON.Body({
      mass: 1,
      material: heartPhysMat,
      position: new CANNON.Vec3((Math.random() - 0.5) * 24, 20 + Math.random() * 5, (Math.random() - 0.5) * 4),
      velocity: new CANNON.Vec3(0, -Math.random() * 0.5, 0), // Slower initial downward push
      linearDamping: 0.1,
      angularDamping: 0.1,
    });
    body.addShape(heartShape);
    body.angularVelocity.set(Math.random() * 5, Math.random() * 5, Math.random() * 5);
    body.quaternion.setFromEuler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    
    const scale = new THREE.Vector3(1, 1, 1);
    scales.push(scale);
    isExploding.push(false);

    world.addBody(body);
    bodies.push(body);
    activeHearts++;
  };

  let lastSpawnTime = 0;

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const pointerDownPos = new THREE.Vector2();

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos.set(e.clientX, e.clientY);
  };

  const onPointerUp = (e: PointerEvent) => {
    if (currentState !== 'playing') return;
    if ((e.target as HTMLElement).closest('button')) return;
    
    // Distinguish between click and drag
    const dist = pointerDownPos.distanceTo(new THREE.Vector2(e.clientX, e.clientY));
    if (dist > 10) return; // It was a drag, don't trigger click
    
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const ray = raycaster.ray;
    
    let hitId = -1;
    let minDist = Infinity;

    // Custom robust distance check with a tight radius
    for (let i = 0; i < activeHearts; i++) {
      if (isExploding[i]) continue;
      
      const pos = bodies[i].position;
      const heartVec = new THREE.Vector3(pos.x, pos.y, pos.z);
      
      // Calculate distance from the ray to the heart's center
      const distToRay = ray.distanceToPoint(heartVec);
      
      // Tight hit radius (hearts are roughly 1.3 units wide)
      if (distToRay < 1.5) { 
        // Find the closest one to the camera if multiple overlap
        const distToCamera = camera.position.distanceTo(heartVec);
        if (distToCamera < minDist) {
          minDist = distToCamera;
          hitId = i;
        }
      }
    }

    let audioCtx: AudioContext | null = null;
    const playCatchSound = () => {
      if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.1);
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.1);
    };

    if (hitId !== -1) {
      const instanceId = hitId;
      isExploding[instanceId] = true;
      playCatchSound();
      onScore();
      scoreInternal++;

      // Make it spin wildly while exploding
      const body = bodies[instanceId];
      body.angularVelocity.set(
        (Math.random() - 0.5) * 30,
        (Math.random() - 0.5) * 30,
        (Math.random() - 0.5) * 30
      );

      gsap.to(scales[instanceId], {
        x: 2.0, y: 2.0, z: 2.0,
        duration: 0.15,
        ease: "back.out(1.7)",
        onComplete: () => {
          gsap.to(scales[instanceId], {
            x: 0, y: 0, z: 0,
            duration: 0.15,
            ease: "power2.in",
            onComplete: () => {
              recycleHeart(instanceId);
            }
          });
        }
      });
    }
  };
  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointerup', onPointerUp);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.enablePan = false;
  controls.enableZoom = false; // Disable zooming
  controls.minPolarAngle = Math.PI / 2; // Lock vertical rotation
  controls.maxPolarAngle = Math.PI / 2;

  const updateCamera = () => {
    const aspect = container.clientWidth / container.clientHeight;
    camera.aspect = aspect;
    const distance = aspect < 1 ? 45 / aspect : 35;
    camera.position.set(0, 5, distance);
    camera.updateProjectionMatrix();
    controls.target.set(0, 5, 0);
    controls.update();
  };
  
  updateCamera();

  const clock = new THREE.Clock();
  const dummy = new THREE.Object3D();

  const animate = () => {
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.1);
    
    if (currentState === 'playing') {
      // Dynamic difficulty: start with 1 heart, add 1 more every 5 points
      const targetHearts = Math.min(MAX_HEARTS, 1 + Math.floor(scoreInternal / 5));
      if (activeHearts < targetHearts && clock.getElapsedTime() - lastSpawnTime > 1.0) {
        spawnHeart();
        lastSpawnTime = clock.getElapsedTime();
      }

      // Start with very gentle gravity, slowly increase but at a much slower rate
      world.gravity.set(0, -1.5 - (scoreInternal * 0.03), 0);
      world.step(1 / 60, delta, 3);

      for (let i = 0; i < activeHearts; i++) {
        if (bodies[i].position.y < -20 && !isExploding[i]) {
          onMiss();
          recycleHeart(i);
        }

        dummy.position.copy(bodies[i].position as any);
        dummy.quaternion.copy(bodies[i].quaternion as any);
        dummy.scale.copy(scales[i]);
        dummy.updateMatrix();
        instancedMesh.setMatrixAt(i, dummy.matrix);
      }
      
      if (activeHearts > 0) {
        instancedMesh.instanceMatrix.needsUpdate = true;
      }
    }

    controls.update();

    cloudsGroup.rotation.y += 0.0005;

    renderer.render(scene, camera);
  };

  animate();

  const onWindowResize = () => {
    updateCamera();
    renderer.setSize(container.clientWidth, container.clientHeight);
  };
  window.addEventListener('resize', onWindowResize);

  const setGameState = (state: string) => {
    currentState = state;
  };

  const reset = () => {
    scoreInternal = 0;
    activeHearts = 0;
    for (let i = 0; i < bodies.length; i++) {
      world.removeBody(bodies[i]);
    }
    bodies.length = 0;
    scales.length = 0;
    isExploding.length = 0;
    for (let i = 0; i < MAX_HEARTS; i++) {
      instancedMesh.setMatrixAt(i, initialDummy.matrix);
    }
    instancedMesh.instanceMatrix.needsUpdate = true;
    lastSpawnTime = clock.getElapsedTime();
  };

  return {
    cleanup: () => {
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onWindowResize);
      controls.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    },
    setGameState,
    reset
  };
}
