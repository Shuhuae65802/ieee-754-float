import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseFloat32,
  parseFloat64,
  serializeFloat32,
  serializeFloat64,
} from '../src/index.js';

test('parseFloat32 parses +0 and -0', () => {
  assert.equal(parseFloat32(0x00000000), 0);
  assert.ok(Object.is(parseFloat32(0x00000000), 0));
  assert.ok(Object.is(parseFloat32(0x80000000), -0));
});

test('parseFloat32 parses one', () => {
  // 1.0f = 0x3f800000
  assert.equal(parseFloat32(0x3f800000), 1);
});

test('parseFloat32 parses subnormal minimum', () => {
  // Smallest positive subnormal: 0x00000001 = 2^-149
  assert.equal(parseFloat32(0x00000001), Math.pow(2, -149));
});

test('parseFloat32 parses infinity and NaN', () => {
  assert.equal(parseFloat32(0x7f800000), Infinity);
  assert.equal(parseFloat32(0xff800000), -Infinity);
  assert.ok(Number.isNaN(parseFloat32(0x7fc00000)));
  assert.ok(Number.isNaN(parseFloat32(0x7f800001)));
});

test('parseFloat32 parses maximum finite', () => {
  // 0x7f7fffff is the largest finite float32.
  const max = parseFloat32(0x7f7fffff);
  assert.ok(Math.abs(max - 3.4028234663852886e38) < 1e31);
});

test('parseFloat64 parses +0 and -0', () => {
  assert.ok(Object.is(parseFloat64(0x0000000000000000n), 0));
  assert.ok(Object.is(parseFloat64(0x8000000000000000n), -0));
});

test('parseFloat64 parses one', () => {
  // 1.0 = 0x3ff0000000000000
  assert.equal(parseFloat64(0x3ff0000000000000n), 1);
});

test('parseFloat64 parses subnormal minimum', () => {
  // Smallest positive subnormal: 0x0000000000000001 = 2^-1074
  assert.equal(parseFloat64(0x0000000000000001n), Math.pow(2, -1074));
});

test('parseFloat64 parses infinity and NaN', () => {
  assert.equal(parseFloat64(0x7ff0000000000000n), Infinity);
  assert.equal(parseFloat64(0xfff0000000000000n), -Infinity);
  assert.ok(Number.isNaN(parseFloat64(0x7ff8000000000000n)));
  assert.ok(Number.isNaN(parseFloat64(0x7ff0000000000001n)));
});

test('parseFloat64 rejects non-BigInt', () => {
  assert.throws(() => parseFloat64(0), TypeError);
  assert.throws(() => parseFloat64('0'), TypeError);
});

test('serializeFloat32 round-trips simple values', () => {
  assert.equal(serializeFloat32(0), 0x00000000);
  assert.equal(serializeFloat32(-0), 0x80000000);
  assert.equal(serializeFloat32(1), 0x3f800000);
  assert.equal(serializeFloat32(-1), 0xbf800000);
  assert.equal(serializeFloat32(Infinity), 0x7f800000);
  assert.equal(serializeFloat32(-Infinity), 0xff800000);
});

test('serializeFloat32 produces canonical NaN', () => {
  assert.equal(serializeFloat32(NaN), 0x7fc00000);
});

test('serializeFloat32 rounds to nearest even', () => {
  // 0.1f is 0x3dcccccd
  assert.equal(serializeFloat32(0.1), 0x3dcccccd);
  // 0.2f is 0x3e4ccccd
  assert.equal(serializeFloat32(0.2), 0x3e4ccccd);
});

test('serializeFloat64 round-trips simple values', () => {
  assert.equal(serializeFloat64(0), 0x0000000000000000n);
  assert.equal(serializeFloat64(-0), 0x8000000000000000n);
  assert.equal(serializeFloat64(1), 0x3ff0000000000000n);
  assert.equal(serializeFloat64(-1), 0xbff0000000000000n);
  assert.equal(serializeFloat64(Infinity), 0x7ff0000000000000n);
  assert.equal(serializeFloat64(-Infinity), 0xfff0000000000000n);
});

test('serializeFloat64 produces canonical NaN', () => {
  assert.equal(serializeFloat64(NaN), 0x7ff8000000000000n);
});

test('serializeFloat64 round-trips a non-trivial value', () => {
  const value = 0.1;
  const bits = serializeFloat64(value);
  assert.equal(parseFloat64(bits), value);
});

test('parseFloat32 and serializeFloat32 round-trip', () => {
  const samples = [0, -0, 1, -1, 0.1, 0.2, 3.5, -3.5, 1e-40, 1e38];
  for (const v of samples) {
    const bits = serializeFloat32(v);
    const back = parseFloat32(bits);
    if (Number.isNaN(v)) {
      assert.ok(Number.isNaN(back));
    } else if (Object.is(v, -0)) {
      assert.ok(Object.is(back, -0));
    } else {
      assert.equal(back, Math.fround(v));
    }
  }
});
