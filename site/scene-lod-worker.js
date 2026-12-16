// The simplifier and its temporary WebAssembly heap only live for this job.
// Pack quantized/interleaved GLB positions here, off the UI thread. The
// simplifier measures relative error, so uniform integer scaling is fine.
import {MeshoptSimplifier as simplifier} from './vendor/meshopt_simplifier.js';

self.onmessage = async ({data}) => {
  try {
    await simplifier.ready;
    const {indices, positions, count, stride, offset, error} = data;
    const xyz = new Float32Array(count * 3);
    for (let i=0, p=offset; i<count; i++, p+=stride) {
      xyz[i*3] = positions[p];
      xyz[i*3+1] = positions[p+1];
      xyz[i*3+2] = positions[p+2];
    }
    const target = 3 * Math.floor(indices.length / 3 * .2);
    const input = indices instanceof Uint32Array ? indices : new Uint32Array(indices);
    // Bound working memory for very large single meshes. The full topology
    // always returns for the final frame, regardless of the active profile.
    const [result] = count > 240000
      ? simplifier.simplifySloppy(input, xyz, 3, null, target, error)
      : simplifier.simplify(input, xyz, 3, target, error);
    const output = result instanceof indices.constructor ? result : new indices.constructor(result);
    self.postMessage(output, [output.buffer]);
  } catch {
    self.postMessage(null);
  }
};
