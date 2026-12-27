const test = require('node:test');
const assert = require('node:assert/strict');
const { parseWlan, parseNetstat, trafficRates } = require('./metrics.cjs');
const { mbps } = require('./test-engine.cjs');
test('Windows WLAN fields', () => {
  assert.deepEqual(parseWlan(' Signal : 61%\n Band : 2.4 GHz\n Receive rate (Mbps) : 121.5\n Transmit rate (Mbps) : 120'),
    { signal: 61, band: '2.4 GHz', receiveLink: 121.5, transmitLink: 120 });
});
test('macOS counters', () => {
  assert.deepEqual(parseNetstat('Name Mtu Network Address Ipkts Ierrs Ibytes Opkts Oerrs Obytes Coll\nen0 1500 <Link#6> aa:bb 20 0 1000 10 0 500 0'),
    { received: 1000, sent: 500 });
});
test('rates reset when adapter changes', () => {
  assert.deepEqual(trafficRates({ name: 'a', time: 1000, received: 0, sent: 0 }, { name: 'a', time: 2000, received: 125000, sent: 250000 }), { down: 1, up: 2 });
  assert.deepEqual(trafficRates({ name: 'a', time: 1000 }, { name: 'b', time: 2000 }), { down: 0, up: 0 });
  assert.equal(mbps(6250000, 1000), 50);
});
