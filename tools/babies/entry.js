// three.js r171 + what the Little Hero App 3D engine uses + the GLTF exporter, as window.LH_THREE (for bake.mjs only)
export * from 'three';
export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
export { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
export { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
