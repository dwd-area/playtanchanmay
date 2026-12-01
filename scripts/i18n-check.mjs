#!/usr/bin/env node
// Checks translations in src/i18n/locales/*.json against en.json (the source of truth).
//   npm run i18n:check             report problems (exit 1 on errors)
//   npm run i18n:check -- --strict also fail on warnings
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LOCALES_DIR = join(ROOT, 'src', 'i18n', 'locales');
const SRC_DIR = join(ROOT, 'src');
const BASE = 'en';
const STRICT = process.argv.includes('--strict');

const errors = [];
const warnings = [];

// ── load ─────────────────────────────────────────────────────────────────────
const langs = readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const flat = {};
for (const lang of langs) flat[lang] = flatten(JSON.parse(readFileSync(join(LOCALES_DIR, `${lang}.json`), 'utf8')));
const base = flat[BASE];
if (!base) {
  console.error(`Missing ${BASE}.json in ${LOCALES_DIR}`);
  process.exit(1);
}

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string' || Array.isArray(v)) out[key] = v;
    else if (v && typeof v === 'object') flatten(v, key, out);
  }
  return out;
}
const placeholders = (v) =>
  [...new Set([...String(Array.isArray(v) ? v.join('\n') : v).matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join(', ');

// ── 1. compare every language with the base ─────────────────────────────────
for (const lang of langs.filter((l) => l !== BASE)) {
  const other = flat[lang];
  const missing = Object.keys(base).filter((k) => !(k in other));
  const extra = Object.keys(other).filter((k) => !(k in base));
  if (missing.length) errors.push(`[${lang}] missing ${missing.length} key(s):\n    ${missing.join('\n    ')}`);
  if (extra.length) errors.push(`[${lang}] key(s) not in ${BASE}.json:\n    ${extra.join('\n    ')}`);

  const badVars = [];
  const lengthDiff = [];
  const same = [];
  for (const [key, baseVal] of Object.entries(base)) {
    const val = other[key];
    if (val === undefined) continue;
    if (Array.isArray(baseVal) !== Array.isArray(val)) {
      errors.push(`[${lang}] "${key}" is a ${Array.isArray(val) ? 'list' : 'string'} but ${BASE} has a ${Array.isArray(baseVal) ? 'list' : 'string'}`);
      continue;
    }
    if (placeholders(baseVal) !== placeholders(val)) badVars.push(`${key}  ${BASE}: {${placeholders(baseVal)}}  ${lang}: {${placeholders(val)}}`);
    if (Array.isArray(baseVal) && baseVal.length !== val.length) lengthDiff.push(`${key}  ${BASE}: ${baseVal.length}  ${lang}: ${val.length}`);
    const identical = Array.isArray(baseVal) ? baseVal.every((s, i) => s === val[i]) : baseVal === val;
    if (identical && /[A-Za-zÀ-ỹ]{3,}/.test(String(Array.isArray(val) ? val.join(' ') : val))) same.push(key);
  }
  if (badVars.length) errors.push(`[${lang}] {placeholder} mismatch:\n    ${badVars.join('\n    ')}`);
  if (lengthDiff.length) warnings.push(`[${lang}] list length differs:\n    ${lengthDiff.join('\n    ')}`);
  if (same.length) warnings.push(`[${lang}] identical to ${BASE} (maybe untranslated, or a name that needs no translation):\n    ${same.join('\n    ')}`);
}

// ── 2. compare the code with the base ───────────────────────────────────────
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}
const code = walk(SRC_DIR).map((f) => readFileSync(f, 'utf8')).join('\n');

// static calls: t('a.b') / tList('a.b') / tDyn('a.b')
const staticKeys = new Set();
for (const m of code.matchAll(/\b(?:t|tList|tDyn)\(\s*['"`]([\w.]+)['"`]/g)) staticKeys.add(m[1]);
for (const key of staticKeys) if (!(key in base)) errors.push(`code uses "${key}" but ${BASE}.json has no such key`);

// dynamic calls: tDyn(`games.${id}.name`) → everything under "games." counts as used
const dynPrefixes = [...code.matchAll(/\btDyn\(\s*`([\w.]*)\$\{/g)].map((m) => m[1]);
const isUsed = (key) =>
  staticKeys.has(key) ||
  dynPrefixes.some((p) => key.startsWith(p)) ||
  code.includes(`'${key}'`) ||
  code.includes(`"${key}"`) ||
  code.includes(`\`${key}\``);
const unused = Object.keys(base).filter((k) => !isUsed(k));
if (unused.length) warnings.push(`unused key(s) in ${BASE}.json:\n    ${unused.join('\n    ')}`);

// every registered game needs a name and description in every language
const gamesDir = join(SRC_DIR, 'games');
for (const dir of readdirSync(gamesDir)) {
  const idx = join(gamesDir, dir, 'index.ts');
  try {
    const id = readFileSync(idx, 'utf8').match(/^  id:\s*['"](\w+)['"]/m)?.[1];
    if (!id) continue;
    for (const lang of langs)
      for (const field of ['name', 'desc'])
        if (!(`games.${id}.${field}` in flat[lang])) errors.push(`[${lang}] missing games.${id}.${field} (game "${id}")`);
  } catch {
    /* not a game folder */
  }
}

// ── report ───────────────────────────────────────────────────────────────────
const total = Object.keys(base).length;
console.log(`i18n: ${langs.length} language(s) [${langs.join(', ')}], ${total} keys in ${BASE}.json`);
for (const w of warnings) console.log(`\nWARN  ${w}`);
for (const e of errors) console.log(`\nERROR ${e}`);
const failed = errors.length > 0 || (STRICT && warnings.length > 0);
console.log(`\n${errors.length} error(s), ${warnings.length} warning(s)${failed ? '' : ' - OK'}`);
process.exit(failed ? 1 : 0);
