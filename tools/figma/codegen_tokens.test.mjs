import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { colorToDart, generate, gradeKey } from './codegen_tokens.mjs';
import { buildT } from './build/foundations_data.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const tokens = JSON.parse(readFileSync(resolve(ROOT, 'tools/figma/design/tokens.json'), 'utf8'));

test('colorToDart formats opaque and translucent colours', () => {
  assert.equal(colorToDart({ hex: '#1F5C4D', alpha: 1 }), 'Color(0xFF1F5C4D)');
  assert.equal(colorToDart({ hex: '#17170F', alpha: 0.3412 }), 'Color(0x5717170F)');
  assert.equal(colorToDart({ hex: '#000000', alpha: 0.6196 }), 'Color(0x9E000000)');
  assert.equal(colorToDart({ hex: '#abcdef' }), 'Color(0xFFABCDEF)');
});

test('gradeKey maps grade labels to Dart identifier suffixes', () => {
  assert.equal(gradeKey('A'), 'A');
  assert.equal(gradeKey('A-'), 'AMinus');
  assert.equal(gradeKey('B-'), 'BMinus');
  assert.equal(gradeKey('C-'), 'CMinus');
  assert.equal(gradeKey('NC'), 'Nc');
  assert.equal(gradeKey('blank'), 'Blank');
});

test('generate is deterministic and contains zero ignore comments', () => {
  const first = generate(tokens, { format: false });
  const second = generate(tokens, { format: false });
  assert.equal(first, second);
  assert.ok(!first.includes('// ignore'));
  assert.ok(!first.includes('/* ignore'));
  assert.ok(first.includes('abstract final class GeneratedSpace'));
  assert.ok(first.includes('abstract final class GeneratedSchemes'));
  assert.ok(first.includes("static const Color mintLightAccent = Color(0xFF1F5C4D);"));
  assert.ok(first.includes("static const Color mintDarkAccent = Color(0xFFCDE8C8);"));
});

test('generate omits letterSpacing when zero and height when null', () => {
  const out = generate(tokens, { format: false });
  const bodyBlock = out.match(/static const TextStyle body = TextStyle\(([\s\S]*?)\);/)?.[1] ?? '';
  assert.ok(!bodyBlock.includes('letterSpacing:'), 'body should omit zero letterSpacing');
  assert.ok(bodyBlock.includes('height: 1.25,'));

  const buttonBlock = out.match(/static const TextStyle button = TextStyle\(([\s\S]*?)\);/)?.[1] ?? '';
  assert.ok(!buttonBlock.includes('letterSpacing:'), 'button should omit zero letterSpacing');
  assert.ok(!buttonBlock.includes('height:'), 'button should omit null height');
});

test('generate handles 2-stop null and 3-stop explicit medal stops', () => {
  const out = generate(tokens, { format: false });
  assert.ok(out.includes('static const List<double> page1Stops = [0, 0.55, 1];'));
  assert.ok(out.includes('static const List<double>? page4Stops = null;'));
  assert.ok(out.includes('static const List<double>? card1Stops = null;'));
});

test('codegen_tokens.mjs --check passes against committed tokens.g.dart', () => {
  const out = execFileSync(process.execPath, [resolve(HERE, 'codegen_tokens.mjs'), '--check'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.match(out, /tokens\.g\.dart: ok/);
});

test('foundations_data buildT uses populated schemes.mint from tokens.json', () => {
  const T = buildT(tokens);
  assert.equal(T.light.accent, '#1F5C4D');
  assert.equal(T.light.hero, '#B4DED0');
  assert.equal(T.light.onHero, '#17170F');
  assert.equal(T.light.onHeroMuted, '#24564A');
  assert.equal(T.dark.accent, '#CDE8C8');
  assert.equal(T.dark.hero, '#CDE8C8');
  assert.equal(T.dark.onHero, '#14210F');
  assert.equal(T.dark.onHeroMuted, '#14210F');
});
