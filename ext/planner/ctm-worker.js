// Unpacks an RSI holoviewer model (.ctm, OpenCTM) off the page's thread, so the planner doesn't freeze meanwhile.
/* global CTM */
importScripts('vendor/lzma.js', 'vendor/ctm.js');

self.onmessage = ({ data }) => {
  try {
    const file = new CTM.File(new CTM.Stream(new Uint8Array(data.buffer)));
    const b = file.body;
    const indices = new Uint32Array(b.indices);
    const vertices = new Float32Array(b.vertices);
    const normals = b.normals ? new Float32Array(b.normals) : null;
    const list = [indices.buffer, vertices.buffer];
    if (normals) list.push(normals.buffer);
    self.postMessage({ id: data.id, indices, vertices, normals }, list);
  } catch (e) {
    self.postMessage({ id: data.id, error: String(e && e.message || e) });
  }
};
