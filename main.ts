import { readFileSync, readdirSync, openSync, writeSync, closeSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const inName = readdirSync(inDir)[0];
const rows = JSON.parse(readFileSync(inDir + '/' + inName, 'utf8'));

const NEED = /[",\n\r]/;

// Column registry: full dotted name -> provisional index (first-seen order).
const colOf = Object.create(null);
const names = [];

// Path trie. Node = [childrenBySegment, columnIndexOrMinus1, fullDottedName].
// A leaf looks its column up by the short key segment only; the full dotted
// name is built once, when a path is first seen, never rebuilt per row.
const root = [Object.create(null), -1, ''];

// Flattened cells for every row, in two flat arrays; rowStart[r] is the
// offset of row r's first cell (rowStart has one extra entry at the end).
const cellCol = [];
const cellText = [];
const rowStart = [0];

function quote(s) {
  return s.indexOf('"') < 0 ? '"' + s + '"' : '"' + s.replace(/"/g, '""') + '"';
}

function walk(obj, node) {
  const kids = node[0];
  for (const k in obj) {
    let child = kids[k];
    if (child === undefined) {
      child = [Object.create(null), -1, node[2] === '' ? k : node[2] + '.' + k];
      kids[k] = child;
    }
    const v = obj[k];
    if (v === null) {
      leaf(child, '');
    } else {
      const t = typeof v;
      if (t === 'object') {
        if (Array.isArray(v)) {
          let s = JSON.stringify(v);
          // More than one item always puts a comma in the JSON text.
          if (v.length > 1 || NEED.test(s)) s = quote(s);
          leaf(child, s);
        } else {
          walk(v, child);
        }
      } else if (t === 'string') {
        leaf(child, NEED.test(v) ? quote(v) : v);
      } else {
        // number or boolean: String() writes both exactly as JSON does.
        leaf(child, String(v));
      }
    }
  }
}

function leaf(node, text) {
  let ci = node[1];
  if (ci < 0) {
    // First leaf at this path. A dotted key ("a.b") and a nested path
    // (a -> b) are different trie nodes with the same full name; the
    // registry gives them one shared column.
    ci = colOf[node[2]];
    if (ci === undefined) {
      ci = names.length;
      colOf[node[2]] = ci;
      names.push(node[2]);
    }
    node[1] = ci;
  }
  cellCol.push(ci);
  cellText.push(text);
}

for (let r = 0; r < rows.length; r++) {
  walk(rows[r], root);
  rowStart.push(cellCol.length);
}

// Header order is JavaScript's default string sort (UTF-16 code units).
const sorted = names.slice().sort();
const nCols = sorted.length;
const remap = new Array(nCols);
for (let i = 0; i < nCols; i++) remap[colOf[sorted[i]]] = i;

const outName = inName.endsWith('.in') ? inName.slice(0, -3) + '.out' : inName + '.out';
const fd = openSync(outDir + '/' + outName, 'w');

let out = '';
for (let i = 0; i < nCols; i++) {
  if (i > 0) out += ',';
  const name = sorted[i];
  out += NEED.test(name) ? quote(name) : name;
}
out += '\n';

// One scratch row reused for every line: place the row's cells, join
// natively (sparse rows are mostly commas), then clear the same slots.
const scratch = new Array(nCols).fill('');
for (let r = 0; r < rows.length; r++) {
  const start = rowStart[r];
  const end = rowStart[r + 1];
  for (let j = start; j < end; j++) scratch[remap[cellCol[j]]] = cellText[j];
  out += scratch.join(',') + '\n';
  for (let j = start; j < end; j++) scratch[remap[cellCol[j]]] = '';
  if (out.length > 65536) {
    writeSync(fd, out);
    out = '';
  }
}
if (out !== '') writeSync(fd, out);
closeSync(fd);
