const { randomBytes, randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const BASE = 'https://speed.cloudflare.com';
function mbps(bytes, milliseconds) {
  return milliseconds > 0 ? bytes * 8 / milliseconds / 1000 : 0;
}
async function runTest(report, signal) {
  const update = (stage, progress, values = {}) => report({ stage, progress, ...values });
  const download = async (size) => {
    const begin = performance.now();
    const res = await fetch(`${BASE}/__down?bytes=${size}&nonce=${randomUUID()}`, { signal, cache: 'no-store' });
    if (!res.ok || !res.body) throw new Error(`Download server returned ${res.status}.`);
    let count = 0;
    for await (const chunk of res.body) count += chunk.byteLength;
    if (count !== size) throw new Error('The test server returned an unexpected amount of data.');
    return performance.now() - begin;
  };
  const upload = async (size) => {
    const data = randomBytes(size);
    const begin = performance.now();
    const res = await fetch(`${BASE}/__up`, {
      method: 'POST', body: data, headers: { 'Content-Type': 'application/octet-stream' }, signal
    });
    if (!res.ok) throw new Error(`Upload server returned ${res.status}.`);
    await res.arrayBuffer();
    return performance.now() - begin;
  };
  const latency = [];
  update('Measuring latency', 2);
  for (let i = 0; i < 3; i++) {
    const begin = performance.now();
    const res = await fetch(`${BASE}/__down?bytes=0&nonce=${randomUUID()}`, { signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`Latency server returned ${res.status}.`);
    await res.arrayBuffer();
    latency.push(performance.now() - begin);
  }
  latency.sort((a, b) => a - b);
  const ping = latency[1];
  update('Measuring download', 20, { latency: ping });
  await download(1000000);
  let downTime = 0;
  for (let i = 0; i < 2; i++) {
    downTime += await download(8000000);
    update('Measuring download', 30 + i * 20, { latency: ping, download: mbps((i + 1) * 8000000, downTime) });
  }
  const down = mbps(16000000, downTime);
  update('Measuring upload', 55, { latency: ping, download: down });
  await upload(1000000);
  let upTime = 0;
  for (let i = 0; i < 2; i++) {
    upTime += await upload(4000000);
    update('Measuring upload', 70 + i * 15, { latency: ping, download: down, upload: mbps((i + 1) * 4000000, upTime) });
  }
  const result = { latency: ping, download: down, upload: mbps(8000000, upTime) };
  update('Complete', 100, result);
  return result;
}
module.exports = { runTest, mbps };
