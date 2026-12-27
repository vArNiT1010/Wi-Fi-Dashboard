const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const execute = promisify(execFile);
async function command(file, args) {
  const { stdout } = await execute(file, args, { timeout: 8000, windowsHide: true, maxBuffer: 1024 * 1024 });
  return stdout;
}
function parseWlan(text) {
  const field = (pattern) => text.match(pattern)?.[1]?.trim() ?? null;
  return {
    signal: Number(field(/^\s*Signal\s*:\s*(\d+)%/im)) || null,
    band: field(/^\s*Band\s*:\s*([^\r\n]+)/im),
    receiveLink: Number(field(/^\s*Receive rate\s*\(Mbps\)\s*:\s*([\d.]+)/im)) || null,
    transmitLink: Number(field(/^\s*Transmit rate\s*\(Mbps\)\s*:\s*([\d.]+)/im)) || null
  };
}
function parseNetstat(text) {
  const lines = text.trim().split(/\r?\n/).map(x => x.trim().split(/\s+/));
  const header = lines.find(x => x.includes('Ibytes') && x.includes('Obytes'));
  const row = lines.find(x => x.some(v => v.startsWith('<Link#')));
  if (!header || !row) throw new Error('Interface counters are unavailable.');
  const received = Number(row[header.indexOf('Ibytes')]);
  const sent = Number(row[header.indexOf('Obytes')]);
  if (!Number.isFinite(received) || !Number.isFinite(sent)) throw new Error('Invalid interface counters.');
  return { received, sent };
}
const windowsScript = `
$ErrorActionPreference = 'Stop'
$routes = Get-NetRoute -DestinationPrefix '0.0.0.0/0' | Sort-Object RouteMetric
$adapter = $null
foreach ($route in $routes) {
  $candidate = Get-NetAdapter -InterfaceIndex $route.InterfaceIndex -ErrorAction SilentlyContinue
  if ($candidate -and $candidate.Status -eq 'Up' -and $candidate.HardwareInterface) { $adapter = $candidate; break }
}
if (-not $adapter) { $adapter = Get-NetAdapter -Physical | Where-Object Status -eq 'Up' | Select-Object -First 1 }
if (-not $adapter) { throw 'No active physical adapter' }
$stats = Get-NetAdapterStatistics -Name $adapter.Name
@{ name=$adapter.Name; description=$adapter.InterfaceDescription; received=[double]$stats.ReceivedBytes; sent=[double]$stats.SentBytes; wifi=($adapter.NdisPhysicalMedium -eq 'Native 802.11' -or $adapter.Name -match 'Wi-Fi|Wireless|WLAN') } | ConvertTo-Json -Compress
`;
async function readWindows() {
  const raw = await command('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', windowsScript]);
  const data = JSON.parse(raw.trim());
  let wlan = {};
  if (data.wifi) {
    try { wlan = parseWlan(await command('netsh.exe', ['wlan', 'show', 'interfaces'])); } catch {}
  }
  return { ...data, ...wlan, platform: 'Windows', time: Date.now() };
}
async function readMac() {
  const route = await command('/sbin/route', ['-n', 'get', 'default']);
  const name = route.match(/^\s*interface:\s*(\S+)/m)?.[1];
  if (!name || !/^[a-z0-9]+$/i.test(name)) throw new Error('No default network interface.');
  const counters = parseNetstat(await command('/usr/sbin/netstat', ['-ibn', '-I', name]));
  let wifi = false;
  try {
    const ports = await command('/usr/sbin/networksetup', ['-listallhardwareports']);
    const match = ports.match(/Hardware Port: (?:Wi-Fi|AirPort)\s+Device: (\S+)/i);
    wifi = match?.[1] === name;
  } catch {}
  return { name, ...counters, wifi, platform: 'macOS', time: Date.now(),
    signal: null, band: null, receiveLink: null, transmitLink: null };
}
async function readMetrics() {
  try {
    if (process.platform === 'win32') return await readWindows();
    if (process.platform === 'darwin') return await readMac();
    return { error: 'This build supports Windows and macOS.' };
  } catch (error) {
    return { error: 'Connection statistics are unavailable on this device.' };
  }
}
function trafficRates(previous, current) {
  if (!previous || !current || previous.name !== current.name || current.time <= previous.time)
    return { down: 0, up: 0 };
  const seconds = (current.time - previous.time) / 1000;
  return {
    down: Math.max(0, (current.received - previous.received) * 8 / seconds / 1e6),
    up: Math.max(0, (current.sent - previous.sent) * 8 / seconds / 1e6)
  };
}
module.exports = { readMetrics, parseWlan, parseNetstat, trafficRates };
