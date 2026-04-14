import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

const pattern = [
  "  XXX   XXX  ",
  " XXXXX XXXXX ",
  "XXXXXXXXXXXXX",
  "XXXXXXXXXXXXX",
  "XXXXXXXXXXXXX",
  " XXXXXXXXXXX ",
  "  XXXXXXXXX  ",
  "   XXXXXXX   ",
  "    XXXXX    ",
  "     XXX     ",
  "      X      "
];

const DEPTH = 4;

export function createHeartGeometry() {
  const geometries: THREE.BufferGeometry[] = [];
  const baseGeometry = new THREE.BoxGeometry(0.96, 0.96, 0.96);

  const width = pattern[0].length;
  const height = pattern.length;
  const offsetX = (width - 1) / 2;
  const offsetY = (height - 1) / 2;
  const offsetZ = (DEPTH - 1) / 2;

  for (let y = 0; y < height; y++) {
    const row = pattern[y];
    for (let x = 0; x < width; x++) {
      if (row[x] === 'X') {
        for (let z = 0; z < DEPTH; z++) {
          const geom = baseGeometry.clone();
          geom.translate(
            x - offsetX,
            (height - 1 - y) - offsetY,
            z - offsetZ
          );
          geometries.push(geom);
        }
      }
    }
  }

  const merged = BufferGeometryUtils.mergeGeometries(geometries);
  // Scale down for the rain effect
  merged.scale(0.1, 0.1, 0.1);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export function createCloudGeometry() {
  const geometries: THREE.BufferGeometry[] = [];
  const baseGeometry = new THREE.BoxGeometry(1, 1, 1);
  
  // A blocky, voxel-style cloud pattern
  const positions = [
    [0,0,0], [1,0,0], [-1,0,0], [2,0,0], [-2,0,0],
    [0,1,0], [1,1,0], [-1,1,0],
    [0,0,1], [1,0,1], [-1,0,1],
    [0,0,-1], [1,0,-1], [-1,0,-1],
    [0,1,1], [0,1,-1], [1,1,1], [-1,1,-1]
  ];

  for (const pos of positions) {
    const geom = baseGeometry.clone();
    geom.translate(pos[0], pos[1], pos[2]);
    geometries.push(geom);
  }

  return BufferGeometryUtils.mergeGeometries(geometries);
}
