const test = require('node:test');
const assert = require('node:assert');
globalThis.window = globalThis.window || {};
require('../tiktokwrapped/js/format.js');

test('short scroll distances are shown in metres, not as 0 km', () => {
  const { distance } = window.Zalip.fmt;
  assert.strictEqual(distance(0.045), '45 метров');
  assert.strictEqual(distance(0.0015 * 14), '21 метр');
  assert.strictEqual(distance(5.87), '5,9 км');
});
