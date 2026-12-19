// Local ComfyUI API contract: https://docs.comfy.org/development/comfyui-server/comms_routes
const MAX_STATUS_BYTES = 256 * 1024;
export function comfyOrigin(value = 'http://127.0.0.1:8188') {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) throw Error('Invalid ComfyUI URL');
  let url;
  try { url = new URL(value); } catch { throw Error('Invalid ComfyUI URL'); }
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) throw Error('Invalid ComfyUI URL');
  if (url.pathname !== '/' || url.search || url.hash) throw Error('ComfyUI URL must be a server origin');
  return url;
}
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export async function checkComfyStatus(origin, {fetcher=fetch, timeoutMs=3000}={}) {
  const signal = AbortSignal.timeout(timeoutMs);
  const response = await fetcher(new URL('/system_stats', comfyOrigin(origin)), {signal, redirect:'error'});
  if (!response.ok) throw Error('HTTP ' + response.status);
  if (!/^application\/json\b/i.test(response.headers.get('content-type') ?? '')) {
    await response.body?.cancel();
    throw Error('Expected JSON from /system_stats');
  }
  if (Number(response.headers.get('content-length')) > MAX_STATUS_BYTES) {
    await response.body?.cancel();
    throw Error('ComfyUI status response exceeds size limit');
  }
  const chunks = [];
  let bytes=0;
  for await (const chunk of response.body ?? []) {
    signal.throwIfAborted();
    bytes+=chunk.byteLength;
    if (bytes > MAX_STATUS_BYTES) throw Error('ComfyUI status response exceeds size limit');
    chunks.push(chunk);
  }
  signal.throwIfAborted();
  let status;
  try {status = JSON.parse(Buffer.concat(chunks).toString('utf8'));}
  catch {throw Error('Invalid JSON from /system_stats');}
  if (!object(status?.system) || !Array.isArray(status.devices) || !status.devices.every(object)) {
    throw Error('Unrecognized ComfyUI /system_stats response');
  }
}
