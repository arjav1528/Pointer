import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate, stale } from './codegen_kit_styles.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const spec = json('tools/figma/design/kit_styles.json');
const tokens = json('tools/figma/design/tokens.json');
const files = generate(spec, tokens);
const one = (token, variants) =>
  Object.values(generate({ widgets: { x: { variants, tokens: { t: token } } } }, tokens))[0];

// A temp checkout holding the generated files, removed after fn.
function withTree(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-styles-'));
  try {
    fs.mkdirSync(path.join(root, 'lib/shared/widgets'), { recursive: true });
    for (const [f, s] of Object.entries(files)) fs.writeFileSync(path.join(root, f), s);
    fn(root);
  } finally { fs.rmSync(root, { recursive: true }); }
}

test('same spec, same output', () => {
  assert.deepEqual(generate(structuredClone(spec), structuredClone(tokens)), files);
  assert.ok(Object.keys(files).length >= 12);
});

test('no ignore comments, no Radii or TypeScale, header names the source', () => {
  for (const [f, s] of Object.entries(files)) {
    assert.doesNotMatch(s, /\/\/\s*ignore/, f);
    assert.doesNotMatch(s, /\b(Radii|TypeScale)\./, f);
    assert.match(s, /^\/\/ GENERATED from tools\/figma\/design\/kit_styles\.json by tools\/figma\/codegen_kit_styles\.mjs — do not edit\.\n/, f);
  }
});

test('--check passes on the repo', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/figma/codegen_kit_styles.mjs'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});

test('an edited, a missing and an orphaned file are each reported', () => withTree((root) => {
  assert.deepEqual(stale(root, files), []);
  const [edited, missing] = Object.keys(files);
  const orphan = 'lib/shared/widgets/gone.style.g.dart';
  fs.appendFileSync(path.join(root, edited), '\n');
  fs.rmSync(path.join(root, missing));
  fs.writeFileSync(path.join(root, orphan), '');
  assert.deepEqual(stale(root, files).map((l) => l.split(' ')[0]), [edited, missing, orphan]);
}));

test('a changed value makes only its file stale', () => withTree((root) => {
  const next = structuredClone(spec);
  next.widgets.amber_pill.tokens.height.value++;
  assert.deepEqual(stale(root, generate(next, tokens)).map((l) => l.split(' ')[0]),
    ['lib/shared/widgets/amber_pill.style.g.dart']);
}));

test('values it cannot use are refused', () => {
  for (const t of [
    { type: 'number', value: 'Radii.card' },
    { type: 'number', value: 'Space.nope' },
    { type: 'color', value: '#FFF' },
    { type: 'color', value: 'p.text; evil()' },
    { type: 'text', value: { style: 'body', height: 2 } },
    { type: 'shadow', value: 1 },
    { type: 'number', by: 'tone', values: { a: 1 } },
  ]) assert.throws(() => one(t), /cannot use/, JSON.stringify(t));
  assert.throws(() => one({ type: 'number', by: 'on', values: { true: 1 } }, { on: 'bool' }), /cannot use/);
});

// Needs Dart, which the generator does not.
if (spawnSync('dart', ['--version']).status === 0) test('output is laid out as the Dart formatter does', () => withTree((root) => {
  // Every way a line can break, beyond what today's spec needs.
  const long = { style: 'gradeChip', fontSize: 10.5, fontWeight: 800 };
  const wide = generate({ widgets: { wide: {
    variants: { tone: 'SomeLongToneName', on: 'bool' },
    tokens: {
      ink: { type: 'color', by: 'tone', values: { officialAndLong: { light: '#FF1F5240', dark: 'noticeTone.text' }, b: 'text' } },
      aRatherLongInkName: { type: 'color', value: { light: '#FF1F5240', dark: 'noticeTone.text' } },
      label: { type: 'text', by: 'on', values: { true: long, false: { ...long, letterSpacing: -0.3 } } },
      plain: { type: 'text', value: long },
      wide: { type: 'text', value: { ...long, letterSpacing: -0.3 } },
      pad: { type: 'insets', by: 'on', values: { true: { left: 1, top: 2, right: 3, bottom: 4 }, false: { horizontal: 'Space.gutter', vertical: 'Space.gutter' } } },
    },
  } } }, tokens);
  for (const [f, s] of Object.entries(wide)) fs.writeFileSync(path.join(root, f), s);
  const r = spawnSync('dart', ['format', '--language-version=3.7', '--output=none', '--set-exit-if-changed', root], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
}));
