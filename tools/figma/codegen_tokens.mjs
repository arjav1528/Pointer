#!/usr/bin/env node
// Generates lib/shared/theme/tokens.g.dart from tools/figma/design/tokens.json.
// `--check` fails when the generated file is missing or stale.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DEFAULT_IN = resolve(ROOT, 'tools/figma/design/tokens.json');
const DEFAULT_OUT = resolve(ROOT, 'lib/shared/theme/tokens.g.dart');

export function colorToDart(entry) {
  const hex = entry.hex.replace(/^#/, '').toUpperCase();
  const a = Math.round((entry.alpha ?? 1) * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  return `Color(0x${a}${hex})`;
}

const fmtNum = (n) => (Number.isInteger(n) ? String(n) : String(n));

const upperFirst = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function gradeKey(raw) {
  if (raw === 'blank') return 'Blank';
  if (raw === 'NC') return 'Nc';
  return raw.replace(/-/g, 'Minus');
}

function tryDartFormat(src) {
  try {
    return execFileSync('dart', ['format', '--output=show', '--summary=none'], {
      input: src,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'ignore'],
    });
  } catch {
    return src;
  }
}

export function generate(tokens, { format = true } = {}) {
  const lines = [
    '// GENERATED from tools/figma/design/tokens.json by tools/figma/codegen_tokens.mjs — do not edit.',
    '// Run `node tools/figma/codegen_tokens.mjs` to regenerate.',
    "import 'package:flutter/widgets.dart';",
    '',
    'abstract final class GeneratedSpace {',
  ];

  for (const [k, v] of Object.entries(tokens.space)) {
    lines.push(`  static const double ${k} = ${fmtNum(v)};`);
  }
  lines.push('}', '', 'abstract final class GeneratedRadii {');
  for (const [k, v] of Object.entries(tokens.radii)) {
    lines.push(`  static const double ${k} = ${fmtNum(v)};`);
  }
  lines.push('}', '', 'abstract final class GeneratedSizes {');
  for (const [k, v] of Object.entries(tokens.sizes)) {
    lines.push(`  static const double ${k} = ${fmtNum(v)};`);
  }

  lines.push('}', '', 'abstract final class GeneratedTypeScale {');
  lines.push(`  static const String family = '${tokens.typeScale.dartFamily}';`);
  for (const [name, s] of Object.entries(tokens.typeScale.styles)) {
    lines.push(`  static const TextStyle ${name} = TextStyle(`);
    lines.push('    fontFamily: family,');
    lines.push(`    fontSize: ${fmtNum(s.fontSize)},`);
    lines.push(`    fontWeight: FontWeight.w${s.fontWeight},`);
    if (s.letterSpacing != null && s.letterSpacing !== 0) {
      lines.push(`    letterSpacing: ${fmtNum(s.letterSpacing)},`);
    }
    if (s.lineHeight != null) {
      lines.push(`    height: ${fmtNum(s.lineHeight)},`);
    }
    lines.push('  );');
  }

  lines.push('}', '', 'abstract final class GeneratedPaletteLight {');
  for (const [role, entry] of Object.entries(tokens.palette.light)) {
    lines.push(`  static const Color ${role} = ${colorToDart(entry)};`);
  }

  lines.push('}', '', 'abstract final class GeneratedPaletteDark {');
  for (const [role, entry] of Object.entries(tokens.palette.dark)) {
    lines.push(`  static const Color ${role} = ${colorToDart(entry)};`);
  }

  lines.push('}', '', 'abstract final class GeneratedGradeTones {');
  for (const mode of ['light', 'dark']) {
    for (const [raw, tone] of Object.entries(tokens.gradeTones[mode])) {
      const key = gradeKey(raw);
      lines.push(`  static const Color ${mode}${key}Fill = ${colorToDart(tone.fill)};`);
      lines.push(`  static const Color ${mode}${key}Text = ${colorToDart(tone.text)};`);
    }
  }

  lines.push('}', '', 'abstract final class GeneratedMedals {');
  for (const group of ['page', 'card']) {
    const list = tokens.medals[group] ?? [];
    list.forEach((m, idx) => {
      const n = idx + 1;
      const colorItems = m.stops.map((s) => colorToDart(s[1]));
      const singleLine = `  static const List<Color> ${group}${n}Colors = [${colorItems.join(', ')}];`;
      const positions = m.stops.map((s) => s[0]);
      const isDefaultTwoStop =
        positions.length === 2 && positions[0] === 0 && positions[1] === 1;
      if (singleLine.length <= 80) {
        lines.push(singleLine);
      } else {
        lines.push(`  static const List<Color> ${group}${n}Colors = [`);
        for (const item of colorItems) lines.push(`    ${item},`);
        lines.push('  ];');
      }
      lines.push(`  static const Color ${group}${n}Ink = ${colorToDart(m.ink)};`);
      if (isDefaultTwoStop) {
        lines.push(`  static const List<double>? ${group}${n}Stops = null;`);
      } else {
        lines.push(
          `  static const List<double> ${group}${n}Stops = [${positions.map(fmtNum).join(', ')}];`,
        );
      }
    });
  }

  lines.push('}', '', 'abstract final class GeneratedSchemes {');
  for (const [id, scheme] of Object.entries(tokens.schemes ?? {})) {
    lines.push(`  static const String ${id}Id = '${id}';`);
    lines.push(`  static const String ${id}Label = '${scheme.label}';`);
    for (const mode of ['light', 'dark']) {
      for (const [role, entry] of Object.entries(scheme[mode] ?? {})) {
        lines.push(
          `  static const Color ${id}${upperFirst(mode)}${upperFirst(role)} = ${colorToDart(entry)};`,
        );
      }
    }
  }

  lines.push('}', '', 'abstract final class GeneratedStyles {');
  for (const [id, style] of Object.entries(tokens.styles ?? {})) {
    lines.push(`  static const String ${id}Id = '${id}';`);
    lines.push(`  static const String ${id}Label = '${style.label}';`);
    lines.push(`  static const double ${id}Density = ${fmtNum(style.density)};`);
    for (const [rk, rv] of Object.entries(style.radii ?? {})) {
      lines.push(
        `  static const double ${id}Radius${upperFirst(rk)} = ${fmtNum(rv)};`,
      );
    }
  }

  lines.push('}', '');
  const raw = lines.join('\n');
  return format ? tryDartFormat(raw) : raw;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tokens = JSON.parse(readFileSync(DEFAULT_IN, 'utf8'));
  const dart = generate(tokens);
  if (process.argv.includes('--check')) {
    if (!existsSync(DEFAULT_OUT) || readFileSync(DEFAULT_OUT, 'utf8') !== dart) {
      console.error(
        'lib/shared/theme/tokens.g.dart is stale: run node tools/figma/codegen_tokens.mjs',
      );
      process.exit(1);
    }
    console.log('lib/shared/theme/tokens.g.dart: ok');
  } else {
    mkdirSync(dirname(DEFAULT_OUT), { recursive: true });
    writeFileSync(DEFAULT_OUT, dart);
    console.log('wrote lib/shared/theme/tokens.g.dart');
  }
}
