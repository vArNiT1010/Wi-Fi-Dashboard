const $ = id => document.getElementById(id);
const api = window.dashboard;
let previous = null, latest = null, paused = false, pending = false, testing = false;
const samples = [];
const themes = ['ocean', 'violet', 'daylight', 'sunset'];
function setTheme(theme) {
  document.documentElement.dataset.theme = themes.includes(theme) ? theme : 'ocean';
  $('theme').value = document.documentElement.dataset.theme;
  try { localStorage.setItem('theme', $('theme').value); } catch {}
  draw();
}
function draw() {
  const canvas = $('chart'), rect = canvas.getBoundingClientRect(), scale = window.devicePixelRatio || 1;
  if (!rect.width || !rect.height) return;
  canvas.width = Math.round(rect.width * scale); canvas.height = Math.round(rect.height * scale);
  const ctx = canvas.getContext('2d'); ctx.scale(scale, scale);
  const css = getComputedStyle(document.documentElement);
  const color = name => css.getPropertyValue(name).trim();
  const w = rect.width, h = rect.height, left = 44, right = w - 8, top = 8, bottom = h - 20;
  const max = Math.max(1, ...samples.flatMap(x => [x.down, x.up]));
  ctx.font = '11px system-ui'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = bottom - (bottom - top) * i / 4;
    ctx.strokeStyle = color('--grid'); ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
    ctx.fillStyle = color('--muted'); ctx.fillText((max * i / 4).toFixed(1), 0, y + 4);
  }
  for (const [key, accent] of [['down','--accent'], ['up','--second']]) {
    ctx.strokeStyle = color(accent); ctx.lineWidth = 2; ctx.beginPath();
    samples.forEach((point, i) => {
      const x = left + (right - left) * i / 59, y = bottom - (bottom - top) * point[key] / max;
      if (i === 0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    });
    ctx.stroke();
  }
  ctx.fillStyle = color('--muted'); ctx.fillText('Mbps · last 5 minutes', left, h - 3);
}
function updateTip(data, rates) {
  if (data.error) $('tip').textContent = 'Connection statistics are unavailable. You can still run an internet speed test.';
  else if (data.signal !== null && data.signal !== undefined && data.signal < 55)
    $('tip').textContent = 'Signal is weak. Move closer to the router and compare speed tests.';
  else if (rates.down + rates.up > 15)
    $('tip').textContent = 'Your device is transferring data. Pause large downloads or uploads before testing.';
  else if (data.band?.includes('2.4'))
    $('tip').textContent = 'You are on 2.4 GHz. Try 5 GHz if your router supports it, or test closer to the router.';
  else $('tip').textContent = 'For a useful comparison, pause other transfers and run a speed test near your router.';
}
async function poll() {
  if (paused || pending) return;
  pending = true;
  try {
    const data = await api.metrics();
    if (paused) return;
    latest = data;
    if (data.error) {
      previous = null; $('adapter').textContent = data.error; updateTip(data, {down:0, up:0}); return;
    }
    const same = previous && previous.name === data.name && data.time > previous.time;
    const seconds = same ? (data.time - previous.time) / 1000 : 1;
    const rates = same ? {
      down: Math.max(0, (data.received - previous.received) * 8 / seconds / 1e6),
      up: Math.max(0, (data.sent - previous.sent) * 8 / seconds / 1e6)
    } : {down:0, up:0};
    if (!same) samples.length = 0;
    previous = data; samples.push(rates); if (samples.length > 60) samples.shift();
    $('signal').textContent = data.signal ? data.signal + '%' : 'N/A';
    $('band').textContent = data.band || (data.wifi ? 'N/A' : 'Wired');
    $('rxlink').textContent = data.receiveLink ? data.receiveLink + ' Mbps' : 'N/A';
    $('txlink').textContent = data.transmitLink ? data.transmitLink + ' Mbps' : 'N/A';
    $('traffic').textContent = '↓ ' + rates.down.toFixed(2) + ' Mbps   ↑ ' + rates.up.toFixed(2) + ' Mbps';
    $('adapter').textContent = data.platform + ' · ' + data.name;
    updateTip(data, rates); draw();
  } catch { $('adapter').textContent = 'Connection statistics unavailable'; }
  finally { pending = false; }
}
function comparison() {
  const plan = Number($('plan').value), down = Number($('download').dataset.value);
  $('comparison').textContent = plan > 0 && down > 0
    ? 'Last download test reached ' + Math.round(down / plan * 100) + '% of your entered plan speed.'
    : 'Enter your plan speed and run a test to compare.';
}
function report(update) {
  $('stage').textContent = update.stage + (update.stage === 'Complete' ? ' · Cloudflare' : '…');
  $('progress').value = update.progress;
  for (const key of ['download','upload']) if (Number.isFinite(update[key])) {
    $(key).textContent = update[key].toFixed(1) + ' Mbps'; $(key).dataset.value = update[key];
  }
  if (Number.isFinite(update.latency)) $('latency').textContent = Math.round(update.latency) + ' ms';
  comparison();
}
$('start').addEventListener('click', async () => {
  if (testing) return;
  testing = true; $('start').disabled = true; $('cancel').hidden = false;
  $('progress').value = 0;
  for (const key of ['download','upload','latency']) { $(key).textContent = '—'; delete $(key).dataset.value; }
  comparison();
  try { await api.startTest(); }
  catch (error) { $('stage').textContent = 'Test stopped or unavailable. Check your connection and try again.'; }
  finally { testing = false; $('start').disabled = false; $('cancel').hidden = true; }
});
$('cancel').addEventListener('click', () => api.cancelTest());
$('pause').addEventListener('click', () => {
  paused = !paused; previous = null;
  $('pause').textContent = paused ? 'Resume monitor' : 'Pause monitor';
  if (!paused) poll();
});
$('theme').addEventListener('change', e => setTheme(e.target.value));
$('plan').addEventListener('input', comparison);
api.onProgress(report);
window.addEventListener('resize', draw);
let theme = 'ocean'; try { theme = localStorage.getItem('theme') || theme; } catch {}
setTheme(theme); comparison(); poll(); setInterval(poll, 5000);
