import 'dart:convert';
import 'dart:io';

import 'package:cgpa_calculator/shared/theme/palette.dart';
import 'package:cgpa_calculator/shared/theme/style.dart';
import 'package:cgpa_calculator/shared/theme/tokens.dart';
import 'package:cgpa_calculator/shared/widgets/amber_pill.dart';
import 'package:cgpa_calculator/shared/widgets/app_card.dart';
import 'package:cgpa_calculator/shared/widgets/card_row.dart';
import 'package:cgpa_calculator/shared/widgets/circle_icon_button.dart';
import 'package:cgpa_calculator/shared/widgets/code_badge.dart';
import 'package:cgpa_calculator/shared/widgets/count_badge.dart';
import 'package:cgpa_calculator/shared/widgets/count_pill.dart';
import 'package:cgpa_calculator/shared/widgets/grade_chip.dart';
import 'package:cgpa_calculator/shared/widgets/mini_chip.dart';
import 'package:cgpa_calculator/shared/widgets/outlined_pill.dart';
import 'package:cgpa_calculator/shared/widgets/pill_button.dart';
import 'package:cgpa_calculator/shared/widgets/stat_card.dart';
import 'package:cgpa_calculator/shared/widgets/tag_badge.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

// The looks in tools/figma/design/kit_styles.json against the compiled
// <Widget>Style members the kit widgets read.

typedef _Read = Object Function(AppPalette p, AppStyle s, String variant);

final _compiled = <String, Map<String, _Read>>{
  'amber_pill': {
    'height': (p, s, v) => AmberPillStyle.height,
    'padding': (p, s, v) => AmberPillStyle.padding,
    'strokeWidth': (p, s, v) => AmberPillStyle.strokeWidth,
    'ink': (p, s, v) => AmberPillStyle.ink(p),
    'label': (p, s, v) => AmberPillStyle.label(s),
  },
  'app_card': {
    'padding': (p, s, v) => AppCardStyle.padding,
    'radius': (p, s, v) => AppCardStyle.radius(s),
    'fill': (p, s, v) => AppCardStyle.fill(p),
  },
  'card_row': {
    'dividerHeight': (p, s, v) => CardRowStyle.dividerHeight,
    'dividerInset': (p, s, v) => CardRowStyle.dividerInset,
    'dividerColor': (p, s, v) => CardRowStyle.dividerColor(p),
    'minHeight': (p, s, v) => CardRowStyle.minHeight,
    'padding': (p, s, v) => CardRowStyle.padding,
    'leadingGap': (p, s, v) => CardRowStyle.leadingGap,
    'badgeGap': (p, s, v) => CardRowStyle.badgeGap,
    'trailingGap': (p, s, v) => CardRowStyle.trailingGap,
    'title': (p, s, v) => CardRowStyle.title(s),
    'subtitle': (p, s, v) => CardRowStyle.subtitle(s),
    'mutedInk': (p, s, v) => CardRowStyle.mutedInk(p),
  },
  'circle_icon_button': {
    'size': (p, s, v) => CircleIconButtonStyle.size,
    'iconSize': (p, s, v) => CircleIconButtonStyle.iconSize,
    'fill': (p, s, v) => CircleIconButtonStyle.fill(p, v == 'true'),
    'ink': (p, s, v) => CircleIconButtonStyle.ink(p, v == 'true'),
  },
  'code_badge': {
    'width': (p, s, v) => CodeBadgeStyle.width,
    'height': (p, s, v) => CodeBadgeStyle.height,
    'radius': (p, s, v) => CodeBadgeStyle.radius,
    'emptyStrokeWidth': (p, s, v) => CodeBadgeStyle.emptyStrokeWidth,
    'emptyStroke': (p, s, v) => CodeBadgeStyle.emptyStroke(p),
    'fill': (p, s, v) => CodeBadgeStyle.fill(p, CodeTone.values.byName(v)),
    'ink': (p, s, v) => CodeBadgeStyle.ink(p, CodeTone.values.byName(v)),
    'label': (p, s, v) => CodeBadgeStyle.label(s),
  },
  'count_badge': {
    'height': (p, s, v) => CountBadgeStyle.height(v == 'true'),
    'padding': (p, s, v) => CountBadgeStyle.padding(v == 'true'),
    'radius': (p, s, v) => CountBadgeStyle.radius(v == 'true'),
    'fill': (p, s, v) => CountBadgeStyle.fill(p, CountTone.values.byName(v)),
    'ink': (p, s, v) => CountBadgeStyle.ink(p, CountTone.values.byName(v)),
    'label': (p, s, v) => CountBadgeStyle.label(s, v == 'true'),
  },
  'count_pill': {
    'height': (p, s, v) => CountPillStyle.height,
    'padding': (p, s, v) => CountPillStyle.padding,
    'fill': (p, s, v) => CountPillStyle.fill(p, v == 'true'),
    'stroke': (p, s, v) => CountPillStyle.stroke(p, v == 'true'),
    'ink': (p, s, v) => CountPillStyle.ink(p, v == 'true'),
    'label': (p, s, v) => CountPillStyle.label(s),
  },
  'grade_chip': {
    'minWidth': (p, s, v) => GradeChipStyle.minWidth,
    'minHeight': (p, s, v) => GradeChipStyle.minHeight,
    'padding': (p, s, v) => GradeChipStyle.padding,
    'radius': (p, s, v) => GradeChipStyle.radius(s),
    'label': (p, s, v) => GradeChipStyle.label(s),
  },
  'mini_chip': {
    'minHeight': (p, s, v) => MiniChipStyle.minHeight,
    'padding': (p, s, v) => MiniChipStyle.padding,
    'radius': (p, s, v) => MiniChipStyle.radius,
    'fill': (p, s, v) => MiniChipStyle.fill(p),
    'stroke': (p, s, v) => MiniChipStyle.stroke(p),
    'ink': (p, s, v) => MiniChipStyle.ink(p),
    'label': (p, s, v) => MiniChipStyle.label(s),
  },
  'outlined_pill': {
    'height': (p, s, v) => OutlinedPillStyle.height,
    'padding': (p, s, v) => OutlinedPillStyle.padding,
    'strokeWidth': (p, s, v) => OutlinedPillStyle.strokeWidth,
    'iconGap': (p, s, v) => OutlinedPillStyle.iconGap,
    'iconSize': (p, s, v) => OutlinedPillStyle.iconSize,
    'ink': (p, s, v) => OutlinedPillStyle.ink(p),
    'label': (p, s, v) => OutlinedPillStyle.label(s),
  },
  'pill_button': {
    'height': (p, s, v) => PillButtonStyle.height,
    'iconOnlyHeight': (p, s, v) => PillButtonStyle.iconOnlyHeight,
    'paddingX': (p, s, v) => PillButtonStyle.paddingX,
    'iconOnlySize': (p, s, v) => PillButtonStyle.iconOnlySize,
    'iconSize': (p, s, v) => PillButtonStyle.iconSize,
    'iconGap': (p, s, v) => PillButtonStyle.iconGap,
    'fill': (p, s, v) => PillButtonStyle.fill(p, v == 'true'),
    'ink': (p, s, v) => PillButtonStyle.ink(p, v == 'true'),
    'stroke': (p, s, v) => PillButtonStyle.stroke(p),
    'label': (p, s, v) => PillButtonStyle.label(s, v == 'true'),
  },
  'stat_card': {
    'padding': (p, s, v) => StatCardStyle.padding,
    'radius': (p, s, v) => StatCardStyle.radius(s),
    'labelIconSize': (p, s, v) => StatCardStyle.labelIconSize,
    'valueGap': (p, s, v) => StatCardStyle.valueGap,
    'captionGap': (p, s, v) => StatCardStyle.captionGap,
    'fill': (p, s, v) => StatCardStyle.fill(p, v == 'true'),
    'ink': (p, s, v) => StatCardStyle.ink(p, v == 'true'),
    'mutedInk': (p, s, v) => StatCardStyle.mutedInk(p, v == 'true'),
    'label': (p, s, v) => StatCardStyle.label(s),
    'value': (p, s, v) => StatCardStyle.value(s, v == 'true'),
    'caption': (p, s, v) => StatCardStyle.caption(s),
  },
  'tag_badge': {
    'height': (p, s, v) => TagBadgeStyle.height,
    'padding': (p, s, v) => TagBadgeStyle.padding,
    'radius': (p, s, v) => TagBadgeStyle.radius,
    'fill': (p, s, v) => TagBadgeStyle.fill(p, TagTone.values.byName(v)),
    'ink': (p, s, v) => TagBadgeStyle.ink(p, TagTone.values.byName(v)),
    'label': (p, s, v) => TagBadgeStyle.label(s),
  },
};

/// The values of each axis a look varies by.
final _axes = <String, List<String>>{
  'bool': ['true', 'false'],
  'CodeTone': [for (final v in CodeTone.values) v.name],
  'CountTone': [for (final v in CountTone.values) v.name],
  'TagTone': [for (final v in TagTone.values) v.name],
};

const _loud = AppStyle(
  id: 'loud',
  label: 'Loud',
  shape: StyleShape(
    check: 101,
    chip: 102,
    badge: 103,
    row: 104,
    card: 105,
    hero: 106,
    nav: 107,
  ),
  text: StyleType(
    family: 'Loud',
    display: TextStyle(fontFamily: 'Loud', fontSize: 31),
    title: TextStyle(fontFamily: 'Loud', fontSize: 32),
    sheetTitle: TextStyle(fontFamily: 'Loud', fontSize: 33),
    editorial: TextStyle(fontFamily: 'Loud', fontSize: 34),
    section: TextStyle(fontFamily: 'Loud', fontSize: 35),
    body: TextStyle(fontFamily: 'Loud', fontSize: 36),
    button: TextStyle(fontFamily: 'Loud', fontSize: 37),
    gradeChip: TextStyle(fontFamily: 'Loud', fontSize: 38),
    label: TextStyle(fontFamily: 'Loud', fontSize: 39),
    caption: TextStyle(fontFamily: 'Loud', fontSize: 40),
  ),
);

double _number(Object v) => switch (v) {
  num n => n.toDouble(),
  'Space.sm' => Space.sm,
  'Sizes.iconButton' => Sizes.iconButton,
  'Sizes.pill' => Sizes.pill,
  'Sizes.pillSmall' => Sizes.pillSmall,
  'Sizes.gradeChipHeight' => Sizes.gradeChipHeight,
  'Sizes.gradeChipMinWidth' => Sizes.gradeChipMinWidth,
  _ => throw ArgumentError('add $v here'),
};

double _radius(Object v, StyleShape s) => switch (v) {
  num n => n.toDouble(),
  'chip' => s.chip,
  'row' => s.row,
  'card' => s.card,
  _ => throw ArgumentError('add $v here'),
};

Color _color(Object v, AppPalette p) => switch (v) {
  {'mix': [Object a, Object b, num t]} =>
    Color.lerp(_color(a, p), _color(b, p), t.toDouble())!,
  {'light': Object light, 'dark': Object dark} => _color(
    p.isDark ? dark : light,
    p,
  ),
  'transparent' => Colors.transparent,
  String hex when hex.startsWith('#') => Color(
    int.parse(hex.substring(1), radix: 16),
  ),
  'surface' => p.surface,
  'surfaceSunken' => p.surfaceSunken,
  'background' => p.background,
  'text' => p.text,
  'textMuted' => p.textMuted,
  'divider' => p.divider,
  'outline' => p.outline,
  'accent' => p.accent,
  'icon' => p.icon,
  'inverse' => p.inverse,
  'onInverse' => p.onInverse,
  'hero' => p.hero,
  'onHero' => p.onHero,
  'onHeroMuted' => p.onHeroMuted,
  'noticeTone.fill' => p.noticeTone.fill,
  'noticeTone.text' => p.noticeTone.text,
  'mutedTone.fill' => p.mutedTone.fill,
  'mutedTone.text' => p.mutedTone.text,
  _ => throw ArgumentError('add $v here'),
};

TextStyle _text(Map<String, dynamic> v, StyleType t) {
  final base = switch (v['style']) {
    'display' => t.display,
    'body' => t.body,
    'button' => t.button,
    'gradeChip' => t.gradeChip,
    'label' => t.label,
    'caption' => t.caption,
    final other => throw ArgumentError('add $other here'),
  };
  final weight = v['fontWeight'] as int?;
  return base.copyWith(
    fontSize: (v['fontSize'] as num?)?.toDouble(),
    fontWeight: weight == null ? null : FontWeight.values[weight ~/ 100 - 1],
    letterSpacing: (v['letterSpacing'] as num?)?.toDouble(),
  );
}

EdgeInsets _insets(Map<String, dynamic> v) {
  double side(String k, String axis) =>
      _number((v[k] ?? v[axis] ?? 0) as Object);
  return EdgeInsets.fromLTRB(
    side('left', 'horizontal'),
    side('top', 'vertical'),
    side('right', 'horizontal'),
    side('bottom', 'vertical'),
  );
}

Object _want(String type, dynamic v, AppPalette p, AppStyle s) =>
    switch (type) {
      'number' => _number(v as Object),
      'radius' => _radius(v as Object, s.shape),
      'color' => _color(v as Object, p),
      'text' => _text(v as Map<String, dynamic>, s.text),
      'insets' => _insets(v as Map<String, dynamic>),
      _ => throw ArgumentError('add $type here'),
    };

void main() {
  final json = jsonDecode(
    File('tools/figma/design/kit_styles.json').readAsStringSync(),
  );
  final spec = json['widgets'] as Map<String, dynamic>;

  group('kit look specs', () {
    test('the generated files are current', () {
      final r = Process.runSync('node', [
        'tools/figma/codegen_kit_styles.mjs',
        '--check',
      ]);
      expect(r.exitCode, 0, reason: '${r.stderr}');
    });

    test('every widget in the spec is compared below', () {
      expect(_compiled.keys.toSet(), spec.keys.toSet());
    });

    for (final MapEntry(key: name, value: look) in spec.entries) {
      test('$name: compiled look equals the spec, and the widget reads it', () {
        final tokens = look['tokens'] as Map<String, dynamic>;
        final variants = look['variants'] as Map<String, dynamic>?;
        final read = _compiled[name]!;
        expect(read.keys.toSet(), tokens.keys.toSet());
        final source = File('lib/shared/widgets/$name.dart').readAsStringSync();
        tokens.forEach((token, t) {
          expect(
            source,
            matches(RegExp('Style\\s*\\.$token\\b')),
            reason: '$name.dart does not read $token',
          );
          final by = t['by'] as String?;
          final values =
              by == null
                  ? <String, dynamic>{'': t['value']}
                  : t['values'] as Map<String, dynamic>;
          if (by != null) {
            expect(values.keys.toSet(), _axes[variants![by]]!.toSet());
          }
          for (final p in [AppPalette.light, AppPalette.dark]) {
            for (final s in [AppStyle.standard, _loud]) {
              values.forEach((v, raw) {
                expect(
                  read[token]!(p, s, v),
                  _want(t['type'] as String, raw, p, s),
                  reason: '$name.$token $v, ${p.name}, ${s.id}',
                );
              });
            }
          }
        });
      });
    }
  });
}
