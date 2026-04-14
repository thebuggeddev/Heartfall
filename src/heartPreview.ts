import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createHeartGeometry } from './heart';

export function initHeartPreview(container: HTMLElement) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 4);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambientLight);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(5, 5, 5);
  scene.add(dirLight);

  const geo = createHeartGeometry();
  const mat = new THREE.MeshStandardMaterial({ color: 0xFF3B3B, roughness: 0.6 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(1.8, 1.8, 1.8);
  scene.add(mesh);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enableZoom = false;
  controls.enablePan = false;

  let animationFrameId: number;
  const animate = () => {
    animationFrameId = requestAnimationFrame(animate);
    controls.update();
    mesh.rotation.y += 0.01;
    renderer.render(scene, camera);
  };
  animate();

  return {
    cleanup: () => {
      cancelAnimationFrame(animationFrameId);
      controls.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    }
  };
}
