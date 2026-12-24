import * as THREE from "three";
import { ATLAS_TILES, createAtlas, MATERIAL_COUNT, TILES_PER_MATERIAL } from "./palette.js";

const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

const boxGeometry = new THREE.BoxGeometry(1, 1, 1);

function tileUvOffset(matIndex, tileSub = 0) {
  const tile = matIndex * TILES_PER_MATERIAL + tileSub;
  const tilesPerRow = ATLAS_TILES;
  const u = (tile % tilesPerRow) / tilesPerRow;
  const v = 1 - Math.floor(tile / tilesPerRow) / tilesPerRow - 1 / tilesPerRow;
  return { offset: new THREE.Vector2(u, v), repeat: new THREE.Vector2(1 / tilesPerRow, 1 / tilesPerRow) };
}

function materialForMat(atlas, matIndex) {
  const { offset, repeat } = tileUvOffset(matIndex, 0);
  const map = atlas.clone();
  map.offset.copy(offset);
  map.repeat.copy(repeat);
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.88,
    metalness: matIndex === 16 ? 0.35 : 0.04,
    transparent: matIndex === 43,
    opacity: matIndex === 43 ? 0.82 : 1,
  });
}

export class VoxelBatch {
  constructor() {
    /** @type {Map<number, THREE.Matrix4[]>} */
    this._buckets = new Map();
    const { texture } = createAtlas();
    this._atlas = texture;
    /** @type {THREE.InstancedMesh[]} */
    this.meshes = [];
    this.count = 0;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} mat
   * @param {number} [sx]
   * @param {number} [sy]
   * @param {number} [sz]
   * @param {number} [rotY]
   */
  push(x, y, z, mat, sx = 1, sy = 1, sz = 1, rotY = 0) {
    if (mat < 0 || mat >= MATERIAL_COUNT) return;
    let list = this._buckets.get(mat);
    if (!list) {
      list = [];
      this._buckets.set(mat, list);
    }
    _position.set(x + sx * 0.5, y + sy * 0.5, z + sz * 0.5);
    _euler.set(0, rotY, 0);
    _quaternion.setFromEuler(_euler);
    _scale.set(sx, sy, sz);
    _matrix.compose(_position, _quaternion, _scale);
    list.push(_matrix.clone());
    this.count++;
  }

  /** @param {THREE.Group} parent */
  build(parent) {
    for (const [matIndex, matrices] of this._buckets) {
      if (!matrices.length) continue;
      const mat = materialForMat(this._atlas, matIndex);
      const mesh = new THREE.InstancedMesh(boxGeometry, mat, matrices.length);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      for (let i = 0; i < matrices.length; i++) mesh.setMatrixAt(i, matrices[i]);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      parent.add(mesh);
      this.meshes.push(mesh);
    }
  }

  dispose() {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
    this.meshes.length = 0;
    this._atlas.dispose();
  }
}