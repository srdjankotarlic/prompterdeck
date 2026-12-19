'use strict';
// Downloads the speech models for Follow my words and keeps them in the app's
// data folder. It starts by itself on the first start, so a new computer is
// ready before the first event: a broken connection resumes where it stopped,
// every file is checked against its SHA-256, and a full disk is reported.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Fixed versions, so every installation runs exactly the files that were
// tested. "best" is Whisper large-v3-turbo on the graphics card; "lighter"
// (graphics card) and "lighterCpu" (processor) are Whisper small for computers
// that cannot run it (see ui/speech.html).
const MODELS = {
  best: {
    id: 'onnx-community/whisper-large-v3-turbo',
    revision: '360ebcde2559d60bb474678be3c1de9ef347d01a',
    files: [
      ['config.json', 1332, '35cd83669f75bc2867f3b3a4461850392d5e308cd6ea951c3700539883c28df1'],
      ['generation_config.json', 3897, '16f95291d2f47c944d3c2b19390bba7965666555c1ea2a0bdc850d1fab45612f'],
      ['preprocessor_config.json', 340, '7ccc62c6f2765af1f3b46c00c9b5894426835a05021c8b9c01eecb6dfb542711'],
      ['tokenizer_config.json', 282843, '844b642c73a91359722f47b35705f7174686df33d252695d8572cf9ac03a6389'],
      ['tokenizer.json', 2480617, '6d8cbd7cd0d8d5815e478dac67b85a26bbe77c1f5e0c6d76d1ce2abc0e5f21ca'],
      ['onnx/encoder_model_fp16.onnx', 1274342603, 'fdadc70836e6b028fd5e580417c312208dad073d2d01e509e2d127c1373399d8'],
      ['onnx/decoder_model_merged_q4f16.onnx', 193505017, '45981cdd958a4c8e1447839850d2e6e27e30974ccbe31b4a1e5ebe9ad8965a5f']
    ]
  },
  lighter: {
    id: 'onnx-community/whisper-small',
    revision: '36050c46d777d46dc4b5f43f6d90574fc38f8732',
    files: [
      ['config.json', 2227, '457854d452f17661e197d74aee12b8e74fb75ba30ebfaa7426d0d61ea1e08a18'],
      ['generation_config.json', 3893, 'f538b28220c6a6d6f1af1458d4141cacb4ef4963df3de98a19490440c412ddf0'],
      ['preprocessor_config.json', 339, 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d'],
      ['tokenizer_config.json', 282683, '2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce'],
      ['tokenizer.json', 2480466, '27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566'],
      ['onnx/encoder_model_fp16.onnx', 176607756, '5549cd8666ff4b694ceb128bfa48b95bdcceec29075cf2c2212f90002cc058de'],
      ['onnx/decoder_model_merged_q4.onnx', 233149327, '795c61b344576719c2b249cc9911c78b4cc552c8c6a5407be21a3380a0791b13']
    ]
  },
  lighterCpu: {
    id: 'onnx-community/whisper-small',
    revision: '36050c46d777d46dc4b5f43f6d90574fc38f8732',
    files: [
      ['config.json', 2227, '457854d452f17661e197d74aee12b8e74fb75ba30ebfaa7426d0d61ea1e08a18'],
      ['generation_config.json', 3893, 'f538b28220c6a6d6f1af1458d4141cacb4ef4963df3de98a19490440c412ddf0'],
      ['preprocessor_config.json', 339, 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d'],
      ['tokenizer_config.json', 282683, '2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce'],
      ['tokenizer.json', 2480466, '27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566'],
      ['onnx/encoder_model_quantized.onnx', 92326160, 'a43a83f3c5361cd591cfa7c36f14b43cf7cb22f47a415cc14a8d557be800fa92'],
      ['onnx/decoder_model_merged_quantized.onnx', 156750845, 'ec07c3cbb64172c39791e26ee870a65ac22b458c36722bfe2776b3dbf741e0c9']
    ]
  }
};

const HOST = 'https://huggingface.co';
const SPARE_BYTES = 500e6;   // kept free on the disk after the download
const STALLED_MS = 30000;    // no data for this long: connect again
const RETRY_MS = [2000, 5000, 10000, 20000, 30000];

const totalBytes = (set) => MODELS[set].files.reduce((sum, [, size]) => sum + size, 0);

class ModelStore {
  constructor({ dir, fetch, onChange, host = HOST, freeBytes, retryMs = RETRY_MS, stalledMs = STALLED_MS, models = MODELS }) {
    Object.assign(this, { dir, fetch, host, retryMs, stalledMs, models });
    this.onChange = onChange || (() => {});
    this.freeBytes = freeBytes || (() => { const s = fs.statfsSync(dir); return s.bavail * s.bsize; });
    // state: idle, downloading, waiting (no connection), disk, paused, ready
    this.status = { state: 'idle', set: '', loaded: 0, total: 0, secondsLeft: 0 };
    this.run = null;
  }

  // The folder keeps the layout of earlier versions, so their models are used.
  file(set, name) { return path.join(this.dir, this.models[set].id, 'resolve', 'main', name); }
  size(file) { try { return fs.statSync(file).size; } catch { return -1; } }
  has(set) { return Boolean(this.models[set]) && this.models[set].files.every(([name, size]) => this.size(this.file(set, name)) === size); }

  update(change) {
    this.status = { ...this.status, ...change };
    this.onChange(this.status);
  }

  // Starts (or goes on with) the download of one set; resolves when it is
  // complete, or with false when it was paused or another set was asked for.
  ensure(set) {
    if (!this.models[set]) return Promise.resolve(false);
    const total = this.models[set].files.reduce((sum, [, size]) => sum + size, 0);
    if (this.has(set)) {
      this.stop();
      this.update({ state: 'ready', set, loaded: total, total, secondsLeft: 0 });
      return Promise.resolve(true);
    }
    if (this.run && this.run.set === set) return this.run.promise;
    this.stop();
    const run = { set, total, abort: new AbortController() };
    this.run = run;
    run.promise = this.download(run).finally(() => { if (this.run === run) this.run = null; });
    return run.promise;
  }

  stop() {
    if (!this.run) return;
    this.run.abort.abort();
    this.run = null;
  }

  pause(set) {
    this.stop();
    if (!this.has(set)) this.update({ state: 'paused', set, secondsLeft: 0, ...this.sizes(set) });
  }

  sizes(set) {
    let loaded = 0; let total = 0;
    for (const [name, size] of this.models[set].files) {
      const file = this.file(set, name);
      total += size;
      loaded += this.size(file) === size ? size : Math.min(size, Math.max(0, this.size(`${file}.part`)));
    }
    return { loaded, total };
  }

  async download(run) {
    const { signal } = run.abort;
    const pause = (ms) => new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
    });
    let failures = 0;
    while (!signal.aborted) {
      try {
        const { loaded, total } = this.sizes(run.set);
        fs.mkdirSync(this.dir, { recursive: true });
        if (this.freeBytes() < total - loaded + SPARE_BYTES) throw Object.assign(new Error('not enough free space'), { code: 'ENOSPC' });
        if (!failures) this.update({ state: 'downloading', set: run.set, loaded, total });
        for (const entry of this.models[run.set].files) {
          await this.downloadFile(run, entry, () => { failures = 0; });
          if (signal.aborted) return false;
        }
        this.update({ state: 'ready', set: run.set, loaded: total, total, secondsLeft: 0 });
        return true;
      } catch (err) {
        if (signal.aborted) return false;
        const disk = err.code === 'ENOSPC' || err.code === 'EDQUOT';
        if (!disk) console.error('Speech model download:', err.message);
        this.update({ state: disk ? 'disk' : 'waiting', set: run.set, secondsLeft: 0, ...this.sizes(run.set) });
        await pause(this.retryMs[Math.min(failures, this.retryMs.length - 1)]);
        failures += 1;
      }
    }
    return false;
  }

  async downloadFile(run, [name, size, sha256], gotData) {
    const file = this.file(run.set, name);
    if (this.size(file) === size) return;
    const part = `${file}.part`;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    let have = Math.max(0, this.size(part));
    if (have > size) { fs.rmSync(part); have = 0; }
    if (have < size) have = await this.receive(run, name, size, part, have, gotData);
    if (run.abort.signal.aborted) return;
    if (have !== size) throw new Error(`${name} ended early (${have} of ${size} bytes)`);
    const hash = crypto.createHash('sha256');
    for await (const chunk of fs.createReadStream(part, { highWaterMark: 1 << 20 })) hash.update(chunk);
    if (hash.digest('hex') !== sha256) { fs.rmSync(part); throw new Error(`${name} arrived damaged`); }
    fs.renameSync(part, file);
  }

  async receive(run, name, size, part, have, gotData) {
    const { id, revision } = this.models[run.set];
    const abort = new AbortController();
    const stop = () => abort.abort();
    run.abort.signal.addEventListener('abort', stop, { once: true });
    let timer = setTimeout(stop, this.stalledMs);
    let out;
    try {
      const response = await this.fetch(`${this.host}/${id}/resolve/${revision}/${name}`, {
        signal: abort.signal,
        headers: have ? { Range: `bytes=${have}-` } : {}
      });
      if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
      // A server that ignores the range sends the file from its start.
      const resumed = have > 0 && response.status === 206;
      if (!resumed) have = 0;
      out = await fs.promises.open(part, resumed ? 'a' : 'w');
      const before = this.sizes(run.set).loaded;
      const began = Date.now();
      let got = 0; let shown = 0;
      for await (const chunk of response.body) {
        clearTimeout(timer); timer = setTimeout(stop, this.stalledMs);
        if (run.abort.signal.aborted) return have;
        if (have + chunk.length > size) throw new Error(`${name} is longer than expected`);
        await out.write(chunk);
        have += chunk.length; got += chunk.length;
        gotData();
        if (Date.now() - shown < 250) continue;
        shown = Date.now();
        const loaded = before + got;
        const seconds = (shown - began) / 1000;   // too early to tell at first
        this.update({ state: 'downloading', loaded, total: run.total, secondsLeft: seconds < 3 ? this.status.secondsLeft : Math.round((run.total - loaded) / (got / seconds)) });
      }
      return have;
    } finally {
      clearTimeout(timer);
      run.abort.signal.removeEventListener('abort', stop);
      if (out) await out.close();
    }
  }
}

module.exports = { ModelStore, MODELS, totalBytes };
