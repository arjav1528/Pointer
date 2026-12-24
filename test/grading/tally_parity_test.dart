import 'package:cgpa_calculator/core/grading/cgpa.dart';
import 'package:cgpa_calculator/core/grading/forecast.dart';
import 'package:cgpa_calculator/core/grading/grade_scale.dart';
import 'package:cgpa_calculator/core/grading/minor_progress.dart';
import 'package:cgpa_calculator/core/models/minors.dart';
import 'package:cgpa_calculator/core/settings/home_state.dart';
import 'package:cgpa_calculator/course.dart';
import 'package:flutter_test/flutter_test.dart';

Course _c(String id, int g, {double cr = 3, String sem = '3 - 1', int? g2}) =>
    Course(
      title: id,
      id: id,
      credits: cr,
      grade1: g,
      grade2: g2 ?? GradeCode.clr,
      discipline: 'A7',
      sem: sem,
      elective: 'Open Elective',
    );

/// Data Science with these courses; none is the degree's own core.
MinorProgress _minor(List<Course> all) =>
    minorProgress(minorNamed('Data Science')!, all, '--A7');

const _ids = ['BITS F464', 'CS F320', 'MATH F432'];

void main() {
  group('minorProgress agrees with tally', () {
    final grades = {
      'letter': 8,
      'GD': GradeCode.gd,
      'descriptive': GradeCode.good,
      'NC': GradeCode.nc,
      'W': GradeCode.w,
      'RC': GradeCode.rc,
      'Ongoing': GradeCode.ongoing,
      'AU': GradeCode.au,
    };
    for (final MapEntry(:key, :value) in grades.entries) {
      test('beside an A, $key', () {
        final all = [_c(_ids[0], 10), _c(_ids[1], value, cr: 4)];
        final counted = [
          all[0],
          if (value > 0 || creditsWithoutPoints(value)) all[1],
        ];
        final t = tally(counted, Profile.actual);
        final pr = _minor(all);
        expect(pr.gpa, t.gpa);
        expect(pr.units, t.shownCredits);
        expect(pr.courses, counted.length);
      });
    }

    test('no letter grade, no GPA', () {
      expect(_minor([_c(_ids[0], GradeCode.gd)]).gpa, isNull);
    });

    test('a repeat counts its latest letter grade, whatever the order', () {
      final first = _c(_ids[0], 5, sem: '2 - 1');
      final again = _c(_ids[0], 9, sem: '3 - 1');
      for (final all in [
        [first, again],
        [again, first],
      ]) {
        final pr = _minor(all);
        expect((pr.gpa, pr.units, pr.courses), (9.0, 3.0, 1));
      }
    });

    test('a later NC, W or Ongoing leaves the old letter counting', () {
      for (final g in [GradeCode.nc, GradeCode.w, GradeCode.ongoing]) {
        final pr = _minor([
          _c(_ids[0], 6, sem: '2 - 1'),
          _c(_ids[0], g, sem: '3 - 1'),
        ]);
        expect((pr.gpa, pr.courses), (6.0, 1));
      }
    });

    test('a later letter grade replaces an earlier GD', () {
      final pr = _minor([
        _c(_ids[0], GradeCode.gd, sem: '2 - 1'),
        _c(_ids[0], 7, sem: '3 - 1'),
      ]);
      expect(pr.gpa, 7.0);
    });

    test('a damaged credit value counts as none', () {
      final pr = _minor([_c(_ids[0], 10), _c(_ids[1], 8, cr: double.nan)]);
      expect((pr.units, pr.gpa), (3.0, 10.0));
    });
  });

  group('forecast', () {
    final done = tally([
      _c('A', 8),
      _c('B', GradeCode.gd),
      _c('C', GradeCode.nc),
    ], Profile.actual);

    test('withPlanned is the tally with a course of that average', () {
      final planned = withPlanned(done, 4, 9);
      final t = done + tally([_c('D', 9, cr: 4)], Profile.actual);
      expect(planned.points, t.points);
      expect(planned.gradedCredits, t.gradedCredits);
      expect(planned.shownCredits, t.shownCredits);
      expect(withPlanned(done, 2, 7.5).points, done.points + 15);
    });

    test('a damaged credit value counts as none', () {
      expect(withPlanned(done, double.nan, 9).gpa, done.gpa);
      final all = [
        _c('D', GradeCode.clr),
        _c('E', GradeCode.ongoing, cr: double.nan),
      ];
      expect(remainingCredits(all, '--A7'), 3.0);
      expect(futureSemesters(all, '--A7', ['3 - 1']).single.credits, 3.0);
    });
  });

  test('the selected profile changes neither: both read Actual', () {
    final was = selectedprofile;
    addTearDown(() => selectedprofile = was);
    selectedprofile = 2;
    expect(_minor([_c(_ids[0], 6, g2: 10)]).gpa, 6.0);
    expect(remainingCredits([_c('D', GradeCode.clr, g2: 10)], '--A7'), 3.0);
  });
}
