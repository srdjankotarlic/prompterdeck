'use strict';
// Copies the browser build of transformers.js and the ONNX runtime's
// WebAssembly files into vendor/, where the app serves them to its speech
// page. Run before packaging; the files are not kept in git.
const fs = require('fs');
const path = require('path');

const dist = path.join(path.dirname(require.resolve('@huggingface/transformers')), '..', 'dist');
const out = path.join(__dirname, '..', 'vendor');
fs.mkdirSync(out, { recursive: true });
for (const name of ['transformers.min.js', 'ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm']) {
  fs.copyFileSync(path.join(dist, name), path.join(out, name));
}
// Loaded by the runtime when it starts its worker thread.
const ort = path.join(path.dirname(require.resolve('onnxruntime-web')), 'ort.bundle.min.mjs');
fs.copyFileSync(fs.existsSync(ort) ? ort : path.join(dist, '..', '..', '..', 'onnxruntime-web', 'dist', 'ort.bundle.min.mjs'), path.join(out, 'ort.bundle.min.mjs'));
console.log('speech engine copied to vendor/');
