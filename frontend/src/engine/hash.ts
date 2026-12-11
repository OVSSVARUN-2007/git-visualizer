/**
 * Pure synchronous SHA-1 implementation matching Git's exact object hashing:
 * sha1(`${type} ${byteLength}\0${content}`)
 */

function rotl(n: number, s: number): number {
  return (n << s) | (n >>> (32 - s));
}

export function sha1Bytes(bytes: Uint8Array): string {
  const ml = bytes.length * 8;
  // Pad with 0x80, zeros, and 64-bit big-endian length
  const totalLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(totalLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(ml / 0x100000000);
  const lowBits = ml >>> 0;
  view.setUint32(totalLen - 8, highBits, false);
  view.setUint32(totalLen - 4, lowBits, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;

  const w = new Int32Array(80);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getInt32(offset + i * 4, false);
    }
    for (let i = 16; i < 80; i++) {
      w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i++) {
      let f: number;
      let k: number;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }

      const temp = (rotl(a, 5) + f + e + k + w[i]) | 0;
      e = d;
      d = c;
      c = rotl(b, 30) | 0;
      b = a;
      a = temp;
    }

    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
  }

  return [h0, h1, h2, h3, h4]
    .map((h) => (h >>> 0).toString(16).padStart(8, '0'))
    .join('');
}

const encoder = new TextEncoder();

export function gitObjectHash(type: 'blob' | 'tree' | 'commit' | 'tag', body: string): string {
  const bodyBytes = encoder.encode(body);
  const headerBytes = encoder.encode(`${type} ${bodyBytes.length}\0`);
  const combined = new Uint8Array(headerBytes.length + bodyBytes.length);
  combined.set(headerBytes);
  combined.set(bodyBytes, headerBytes.length);
  return sha1Bytes(combined);
}

export function gitBlobHash(content: string): { id: string; size: number } {
  const bodyBytes = encoder.encode(content);
  const headerBytes = encoder.encode(`blob ${bodyBytes.length}\0`);
  const combined = new Uint8Array(headerBytes.length + bodyBytes.length);
  combined.set(headerBytes);
  combined.set(bodyBytes, headerBytes.length);
  return { id: sha1Bytes(combined), size: bodyBytes.length };
}
