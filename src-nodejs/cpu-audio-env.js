// ONNX Runtime ships the CPU execution provider; the audio lanes use it explicitly.
export function cpuAudioInstallEnv(env = process.env) {
  return { ...env, ONNXRUNTIME_NODE_INSTALL_CUDA: env.ONNXRUNTIME_NODE_INSTALL_CUDA ?? 'skip' };
}
