# ieee-754-float

Parses and serializes IEEE 754 binary representations of single- and double-precision floating point numbers.

```js
import {
  parseFloat32,
  parseFloat64,
  serializeFloat32,
  serializeFloat64,
} from './src/index.js';

// 0x3f800000 is 1.0f
const one = parseFloat32(0x3f800000);
console.log(one); // 1

// 0x3ff0000000000000n is 1.0
const oneD = parseFloat64(0x3ff0000000000000n);
console.log(oneD); // 1

// Serialize back to bits
console.log(serializeFloat32(0.1).toString(16)); // 3dcccccd
console.log(serializeFloat64(0.1).toString(16)); // 3fb999999999999a
```

## Why this exists

JavaScript gives you `DataView` and `Float32Array`, but they are tied to an
`ArrayBuffer` and its byte order. Sometimes you have a raw 32-bit integer or a
64-bit `BigInt` and you want the float it represents, without allocating a
buffer or worrying about endianness. This library does that arithmetic directly.

The trade-off: `parseFloat32` and `parseFloat64` collapse every NaN payload to
the single JavaScript `NaN`. If you need to preserve signaling/quiet bits or
the payload, you need a different representation than a JavaScript `number`.

## The awkward edge

`parseFloat64` takes a `BigInt`, not a `number`. JavaScript numbers cannot
represent all 64-bit integers exactly, so accepting a `number` would silently
lose bits for large patterns. `serializeFloat64` likewise returns a `BigInt`.
For 32-bit values, ordinary numbers are exact, so `parseFloat32` and
`serializeFloat32` use `number`.

## Performance

The window keeps a bounded buffer, so `push` is constant time and memory does not
grow with the length of the stream. `peak` and `trough` are linear in the window
size, which is the trade that keeps `push` cheap.

## Design notes

The window stores values eagerly rather than keeping running aggregates. Running
sums drift with floating point over long streams, and recomputing from a small
buffer is cheap enough that the drift is not worth the speed.

