// Fastest top-10 word frequency in Node.
//
// The input is lowercase a-z words separated by whitespace, so a word is
// a maximal run of bytes in [97, 122] and every other byte separates.
// One pass over the raw buffer counts words in a custom open-addressing
// table. Words of up to six letters pack exactly into 30 bits (five bits
// per letter, a=1..z=26), so for them the packed value itself is the
// table key and a hit needs no byte comparison. Longer words roll a
// multiply hash seeded from that pack; a hash hit is always verified
// byte for byte, so hash collisions can never merge distinct words.
// The answer is the ten highest counts, ties in ascending byte order
// (a word that prefixes another comes first). Reads the sole
// /input/<id>.in and writes /output/<id>.out; argv paths override for
// local testing.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

let inPath = process.argv[2];
let outPath = process.argv[3];
if (!inPath) {
  const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  const name = readdirSync(inDir).find((f) => f.endsWith('.in'));
  inPath = inDir + '/' + name;
  outPath = outDir + '/' + name.slice(0, -3) + '.out';
}
const buf = readFileSync(inPath);
const n = buf.length;

// Start modest and double on demand: most texts hold far fewer distinct
// words than bytes, and a smaller table stays cache-friendly. The grow
// path keeps correctness (and speed) when distinct words are plentiful.
let cap = 1024;
while (cap < 65536 && cap * 16 < n) cap <<= 1;
let mask = cap - 1;
let starts = new Int32Array(cap).fill(-1);
let lens = new Int32Array(cap);
let counts = new Int32Array(cap);
let keys = new Int32Array(cap);
let slots = [];
let distinct = 0;

function mix(x) {
  let h = x;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  return h;
}

function grow() {
  const oldStarts = starts, oldLens = lens, oldCounts = counts, oldKeys = keys;
  cap <<= 1;
  mask = cap - 1;
  starts = new Int32Array(cap).fill(-1);
  lens = new Int32Array(cap);
  counts = new Int32Array(cap);
  keys = new Int32Array(cap);
  slots = [];
  for (let k = 0; k < oldStarts.length; k++) {
    const s = oldStarts[k];
    if (s < 0) continue;
    const len = oldLens[k];
    const key = oldKeys[k];
    let idx = (len <= 6 ? mix(key ^ len) : key) & mask;
    while (starts[idx] >= 0) idx = (idx + 1) & mask;
    starts[idx] = s;
    lens[idx] = len;
    counts[idx] = oldCounts[k];
    keys[idx] = key;
    slots.push(idx);
  }
}

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) { i++; continue; }
  const start = i;
  let pack = 0;
  const stop = start + 6 < n ? start + 6 : n;
  while (i < stop) {
    c = buf[i];
    if (c < 97 || c > 122) break;
    pack = (pack << 5) | (c - 96);
    i++;
  }
  let key;
  if (i < n && buf[i] >= 97 && buf[i] <= 122) {
    // Seventh letter exists: roll a hash over the rest, seeded by the
    // exact pack of the first six so prefixes still separate words.
    let hash = pack ^ 0x2545;
    while (i < n) {
      c = buf[i];
      if (c < 97 || c > 122) break;
      hash = (Math.imul(hash, 137) + c) | 0;
      i++;
    }
    key = mix(hash ^ (i - start));
  } else {
    key = pack;
  }
  const len = i - start;
  let idx = (len <= 6 ? mix(key ^ len) : key) & mask;
  for (;;) {
    const s = starts[idx];
    if (s < 0) {
      starts[idx] = start;
      lens[idx] = len;
      counts[idx] = 1;
      keys[idx] = key;
      slots.push(idx);
      distinct++;
      if (distinct * 4 > cap * 3) grow();
      break;
    }
    if (keys[idx] === key && lens[idx] === len) {
      if (len <= 6) { counts[idx]++; break; }
      let same = true;
      for (let k = 0; k < len; k++) {
        if (buf[s + k] !== buf[start + k]) { same = false; break; }
      }
      if (same) { counts[idx]++; break; }
    }
    idx = (idx + 1) & mask;
  }
}

// Ascending byte order between two slots; shorter prefix first.
function compareSlots(a, b) {
  const sa = starts[a], sb = starts[b];
  const la = lens[a], lb = lens[b];
  const m = la < lb ? la : lb;
  for (let k = 0; k < m; k++) {
    const d = buf[sa + k] - buf[sb + k];
    if (d !== 0) return d;
  }
  return la - lb;
}

// Best ten so far, kept sorted by count descending, then word ascending.
// A candidate that cannot beat the current tenth is skipped at once;
// equal counts must win the byte-order comparison to enter.
const top = [];
for (let si = 0; si < slots.length; si++) {
  const slot = slots[si];
  const cnt = counts[slot];
  if (top.length === 10) {
    const worst = top[9];
    if (cnt < counts[worst]) continue;
    if (cnt === counts[worst] && compareSlots(slot, worst) >= 0) continue;
  }
  let pos = top.length < 10 ? top.length : 9;
  while (pos > 0) {
    const prev = top[pos - 1];
    if (counts[prev] > cnt) break;
    if (counts[prev] === cnt && compareSlots(prev, slot) < 0) break;
    pos--;
  }
  const end = top.length < 10 ? top.length : 9;
  for (let k = end; k > pos; k--) top[k] = top[k - 1];
  top[pos] = slot;
}

let out = '';
for (const slot of top) {
  out += buf.toString('latin1', starts[slot], starts[slot] + lens[slot]);
  out += ' ' + counts[slot] + '\n';
}
writeFileSync(outPath, out);
