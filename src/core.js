const F32_EXP_BITS = 8;
const F32_MANT_BITS = 23;
const F32_BIAS = 127;
const F32_SIGN_MASK = 0x80000000;
const F32_EXP_MASK = 0x7f800000;
const F32_MANT_MASK = 0x007fffff;

const F64_EXP_BITS = 11;
const F64_MANT_BITS = 52;
const F64_BIAS = 1023;

/**
 * Parses a 32-bit unsigned integer into a JavaScript number.
 *
 * The bit layout follows IEEE 754 single precision:
 *   bit 31: sign
 *   bits 30..23: exponent (biased by 127)
 *   bits 22..0: fraction
 *
 * We return the canonical JavaScript NaN for any NaN payload because
 * JavaScript has a single NaN value; preserving payload bits is impossible
 * without a custom wrapper type, and the README documents that trade-off.
 *
 * @param {number} bits unsigned 32-bit integer
 * @returns {number}
 */
export function parseFloat32(bits) {
  bits = bits >>> 0;
  const sign = (bits & F32_SIGN_MASK) >>> 31;
  const exp = (bits >>> F32_MANT_BITS) & 0xff;
  const mant = bits & F32_MANT_MASK;

  if (exp === 0xff) {
    if (mant === 0) {
      return sign ? -Infinity : Infinity;
    }
    return NaN;
  }

  let value;
  if (exp === 0) {
    // Subnormal: 2^-126 * (mant / 2^23)
    value = mant * Math.pow(2, -149);
  } else {
    // Normal: 2^(exp-127) * (1 + mant / 2^23)
    value = (1 + mant * Math.pow(2, -23)) * Math.pow(2, exp - F32_BIAS);
  }
  return sign ? -value : value;
}

/**
 * Parses a 64-bit unsigned integer (as a BigInt) into a JavaScript number.
 *
 * The bit layout follows IEEE 754 double precision:
 *   bit 63: sign
 *   bits 62..52: exponent (biased by 1023)
 *   bits 51..0: fraction
 *
 * BigInt is used because JavaScript numbers cannot represent 64 bits exactly.
 * The function requires a BigInt argument so the caller cannot accidentally
 * pass a lossy Number.
 *
 * @param {bigint} bits unsigned 64-bit integer
 * @returns {number}
 */
export function parseFloat64(bits) {
  if (typeof bits !== 'bigint') {
    throw new TypeError('parseFloat64 expects a BigInt');
  }
  const sign = (bits >> 63n) & 1n;
  const exp = Number((bits >> 52n) & 0x7ffn);
  const mant = bits & 0xfffffffffffffn;

  if (exp === 0x7ff) {
    if (mant === 0n) {
      return sign ? -Infinity : Infinity;
    }
    return NaN;
  }

  let value;
  if (exp === 0) {
    // Subnormal: 2^-1022 * (mant / 2^52)
    value = Number(mant) * Math.pow(2, -1074);
  } else {
    // Normal: 2^(exp-1023) * (1 + mant / 2^52)
    value = (1 + Number(mant) * Math.pow(2, -52)) * Math.pow(2, exp - F64_BIAS);
  }
  return sign ? -value : value;
}

/**
 * Serializes a JavaScript number to its IEEE 754 single-precision bit pattern.
 *
 * The return value is a JavaScript number in the range [0, 2^32).
 * JavaScript's bitwise operators are 32-bit signed, so we use >>> 0 to keep
 * the result unsigned.
 *
 * Rounding uses round-to-nearest, ties-to-even, which matches the default
 * IEEE 754 rounding mode and the behaviour of Math.fround. We use Math.fround
 * to get the rounded value, then decode its bits.
 *
 * @param {number} value
 * @returns {number} unsigned 32-bit integer
 */
export function serializeFloat32(value) {
  value = Math.fround(value);

  if (Number.isNaN(value)) {
    // Canonical quiet NaN: sign 0, exponent all ones, quiet bit set, rest zero.
    return 0x7fc00000;
  }

  const sign = value < 0 || Object.is(value, -0) ? 1 : 0;
  const abs = sign ? -value : value;

  if (abs === Infinity) {
    return ((sign << 31) | F32_EXP_MASK) >>> 0;
  }

  if (abs === 0) {
    return (sign << 31) >>> 0;
  }

  // Decompose abs into exponent and fraction using frexp-like logic.
  // Math.log2 is not exact near powers of two, so we use a loop-free approach
  // based on the binary representation via Math.clz32 on a scaled integer.
  // Simpler and exact: use the fact that Math.fround gives a float32.
  // We can extract exponent by repeatedly dividing, but that is slow.
  // Instead use DataView to read the bits of the float32 directly.
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setFloat32(0, abs, false);
  const bits = view.getUint32(0, false);
  return ((sign << 31) | (bits & 0x7fffffff)) >>> 0;
}

/**
 * Serializes a JavaScript number to its IEEE 754 double-precision bit pattern.
 *
 * The return value is a BigInt in the range [0, 2^64).
 * BigInt is required because JavaScript numbers cannot hold 64 bits exactly.
 *
 * Rounding is whatever the JavaScript engine uses when converting the number;
 * JavaScript numbers are already IEEE 754 doubles, so no rounding occurs.
 *
 * @param {number} value
 * @returns {bigint} unsigned 64-bit integer
 */
export function serializeFloat64(value) {
  if (Number.isNaN(value)) {
    // Canonical quiet NaN: sign 0, exponent all ones, quiet bit set, rest zero.
    return 0x7ff8000000000000n;
  }

  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setFloat64(0, value, false);
  let hi = BigInt(view.getUint32(0, false));
  let lo = BigInt(view.getUint32(4, false));
  return (hi << 32n) | lo;
}
