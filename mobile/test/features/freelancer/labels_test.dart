import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:skills_app/features/freelancer/data/label.dart';
import 'package:skills_app/features/person/person_router_paths.dart';

import '../../support/fake_api.dart';
import '../../support/test_app.dart';
import 'profile_test.dart' show profileJson;

Map<String, Object?> label(String id, String name, String type) => {
  'id': id,
  'label_name': name,
  'label_type': type,
  'is_active': true,
};

// Deliberately not in display order, to prove the screen sorts levels.
final catalog = [
  label('s1', 'Carpentry', 'skill'),
  label('s2', 'Painting', 'skill'),
  label('s3', 'Plumbing', 'skill'),
  label('l1', 'Arabic', 'language'),
  label('l2', 'English', 'language'),
  label('v3', 'Expert', 'skill_level'),
  label('v1', 'Standard', 'skill_level'),
  label('v2', 'High', 'skill_level'),
  label('v4', 'Apprentice', 'skill_level'),
];

Map<String, Object?> withLabels(List<Map<String, Object?>> chosen) => {
  ...profileJson(),
  'labels': chosen,
};

Map<String, Object?> chosen(
  Map<String, Object?> label, [
  Map<String, Object?>? level,
]) => {'label': label, 'level': level};

Future<TestApp> openLabels(
  WidgetTester tester, {
  List<Map<String, Object?>>? labels,
  List<Map<String, Object?>>? catalogJson,
  FakeReply? catalogReply,
  List<Object?>? suggestions,
  Map<String, String> words = defaultWords,
  Size size = const Size(400, 900),
  double textScale = 1.0,
}) async {
  final app = await pumpApp(
    tester,
    words: words,
    size: size,
    textScale: textScale,
    arrange: (adapter, store) {
      signedInAsProvider(adapter, store);
      adapter
        ..reply(
          'GET',
          '/freelancers/me',
          FakeReply(
            200,
            withLabels(
              labels ??
                  [
                    chosen(
                      label('s3', 'Plumbing', 'skill'),
                      label('v3', 'Expert', 'skill_level'),
                    ),
                    chosen(label('l2', 'English', 'language')),
                    // An admin switched this label off: it is no longer in the catalogue.
                    chosen(label('x9', 'Welding', 'skill')),
                  ],
            ),
          ),
        )
        ..reply(
          'GET',
          '/labels',
          catalogReply ?? FakeReply(200, catalogJson ?? catalog),
        )
        ..reply(
          'GET',
          '/freelancers/me/skill-suggestions',
          FakeReply(200, suggestions ?? <Object?>[]),
        );
    },
  );
  await openAt(tester, personSkills);
  return app;
}

Future<void> check(WidgetTester tester, String name) async {
  final tile = find.widgetWithText(CheckboxListTile, name);
  await tester.scrollUntilVisible(
    tile,
    100,
    scrollable: find.byType(Scrollable).first,
  );
  await tester.pumpAndSettle();
  await tester.tap(tile, warnIfMissed: false);
  await tester.pumpAndSettle();
}

bool isChecked(WidgetTester tester, String name) => tester
    .widget<CheckboxListTile>(find.widgetWithText(CheckboxListTile, name))
    .value!;

void main() {
  group('sortLevels', () {
    Label level(String name) =>
        Label(id: name, name: name, type: 'skill_level', isActive: true);
    List<String> order(List<String> names) =>
        sortLevels(names.map(level).toList()).map((l) => l.name).toList();

    test('Standard, High, Expert, in that order', () {
      expect(order(['Expert', 'Standard', 'High']), [
        'Standard',
        'High',
        'Expert',
      ]);
    });

    test('any other level comes after them, by name, ignoring case', () {
      expect(order(['zeta', 'Expert', 'Apprentice', 'Standard']), [
        'Standard',
        'Expert',
        'Apprentice',
        'zeta',
      ]);
    });

    test('the same number keeps a stable, alphabetical order', () {
      expect(order(['50% b', '50% a']), ['50% a', '50% b']);
    });
  });

  group('labels screen', () {
    testWidgets('opens at its address and shows the saved choice', (
      tester,
    ) async {
      await openLabels(tester);
      expect(
        find.text(
          'Choose what work hosts can search for. Give each skill a level if you like. Saving replaces your whole selection.',
        ),
        findsOneWidget,
      );
      expect(find.text('Skills (1 selected)'), findsOneWidget);
      expect(find.text('Languages (1 selected)'), findsOneWidget);
      expect(isChecked(tester, 'Plumbing'), isTrue);
      expect(isChecked(tester, 'Carpentry'), isFalse);
      expect(isChecked(tester, 'English'), isTrue);
      expect(find.text('Welding'), findsNothing); // switched off by an admin
      expect(find.textContaining('Nativity'), findsNothing);
    });

    testWidgets('a kind without labels says so', (tester) async {
      await openLabels(tester);
      await tester.scrollUntilVisible(
        find.text('Availability (0 selected)'),
        100,
        scrollable: find.byType(Scrollable).first,
      );
      expect(
        find.text('No labels of this kind are available yet.'),
        findsOneWidget,
      );
    });

    testWidgets(
      'one level for her skill, below the skills, starting at the saved one',
      (tester) async {
        await openLabels(tester);
        expect(find.byKey(const Key('skill-level')), findsOneWidget);
        expect(
          tester
              .widget<DropdownButtonFormField<String>>(
                find.byKey(const Key('skill-level')),
              )
              .initialValue,
          'v3', // the saved level, Expert
        );
      },
    );

    testWidgets(
      'levels are offered Standard, High, Expert, then any other, with no "No level"',
      (tester) async {
        await openLabels(tester);
        await tester.ensureVisible(find.byKey(const Key('skill-level')));
        await tester.tap(find.byKey(const Key('skill-level')));
        await tester.pumpAndSettle();
        final names = tester
            .widgetList<Text>(
              find.descendant(
                of: find.byType(Scrollable).last,
                matching: find.byType(Text),
              ),
            )
            .map((t) => t.data)
            .whereType<String>()
            .where(
              (t) => ['Standard', 'High', 'Expert', 'Apprentice'].contains(t),
            )
            .toList();
        expect(
          names,
          containsAllInOrder(['Standard', 'High', 'Expert', 'Apprentice']),
        );
        expect(find.text('No level'), findsNothing);
      },
    );

    testWidgets('a provider offers one skill: ticking another unticks hers', (
      tester,
    ) async {
      final app = await openLabels(tester);
      await check(tester, 'Carpentry');
      expect(isChecked(tester, 'Carpentry'), isTrue);
      expect(isChecked(tester, 'Plumbing'), isFalse);
      await check(tester, 'Arabic');
      await check(tester, 'English'); // remove English
      app.adapter.reply(
        'PUT',
        '/freelancers/me/labels',
        FakeReply(200, <Object?>[]),
      );
      await tapKey(tester, 'labels-save');
      final body =
          app.adapter.seen.firstWhere((r) => r.method == 'PUT').body! as Map;
      expect(body, {
        'labels': [
          // The new skill takes her level, Expert.
          {'label_id': 's1', 'level_label_id': 'v3'},
          {'label_id': 'l1', 'level_label_id': null},
        ],
      });
      expect(find.text('Saved.'), findsOneWidget);
    });

    testWidgets('the level can be changed', (tester) async {
      final app = await openLabels(tester);
      await tester.ensureVisible(find.byKey(const Key('skill-level')));
      await tester.tap(find.byKey(const Key('skill-level')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('High').last);
      await tester.pumpAndSettle();
      app.adapter.reply(
        'PUT',
        '/freelancers/me/labels',
        FakeReply(200, <Object?>[]),
      );
      await tapKey(tester, 'labels-save');
      final body =
          app.adapter.seen.firstWhere((r) => r.method == 'PUT').body! as Map;
      expect((body['labels'] as List).first, {
        'label_id': 's3',
        'level_label_id': 'v2',
      });
    });

    testWidgets('groups show under their name; four or more open and close', (
      tester,
    ) async {
      await openLabels(
        tester,
        catalogJson: [
          ...catalog,
          label('r1', 'Real estate: Buying', 'skill'),
          for (final (n, name) in [
            'Cloud',
            'DevOps',
            'Networking',
            'Support',
          ].indexed)
            label('i$n', 'IT: $name', 'skill'),
        ],
      );
      expect(find.text('Real estate'), findsOneWidget);
      expect(find.widgetWithText(CheckboxListTile, 'Buying'), findsOneWidget);
      final panel = find.byKey(const Key('skill-panel-IT'));
      await tester.ensureVisible(panel);
      expect(find.text('4 skills'), findsOneWidget);
      expect(find.widgetWithText(CheckboxListTile, 'Cloud'), findsNothing);
      await tester.tap(find.text('IT'));
      await tester.pumpAndSettle();
      await check(tester, 'Cloud');
      expect(find.text('1 of 4 chosen'), findsOneWidget);
    });

    testWidgets('suggests a missing skill, which then waits for approval', (
      tester,
    ) async {
      final app = await openLabels(tester);
      final box = find.byKey(const Key('suggest-skill'));
      await tester.ensureVisible(box);
      await tester.enterText(box, 'Pet sitting');
      app.adapter
        ..reply(
          'POST',
          '/freelancers/me/skill-suggestions',
          FakeReply(201, {'id': 'g1', 'name': 'Pet sitting'}),
        )
        ..setReply(
          'GET',
          '/freelancers/me/skill-suggestions',
          FakeReply(200, [
            {'id': 'g1', 'name': 'Pet sitting'},
          ]),
        );
      await tester.ensureVisible(find.byKey(const Key('suggest-send')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('suggest-send')));
      await tester.pumpAndSettle();
      final sent = app.adapter.seen.lastWhere(
        (r) => r.method == 'POST' && r.path.endsWith('/skill-suggestions'),
      );
      expect(sent.body, {'name': 'Pet sitting'});
      expect(find.text('Pet sitting (waiting for approval)'), findsOneWidget);
    });

    testWidgets('a saved skill without a level is given the first one', (
      tester,
    ) async {
      final app = await openLabels(
        tester,
        labels: [chosen(label('s3', 'Plumbing', 'skill'))],
      );
      app.adapter.reply(
        'PUT',
        '/freelancers/me/labels',
        FakeReply(200, <Object?>[]),
      );
      await tapKey(tester, 'labels-save');
      final body =
          app.adapter.seen.firstWhere((r) => r.method == 'PUT').body! as Map;
      expect(body['labels'], [
        {'label_id': 's3', 'level_label_id': 'v1'},
      ]);
    });

    testWidgets(
      'a level the server attached to a non-skill label is not sent back',
      (tester) async {
        final app = await openLabels(
          tester,
          labels: [
            chosen(
              label('s3', 'Plumbing', 'skill'),
              label('v3', 'Expert', 'skill_level'),
            ),
            // Levels belong to skills; this one could be neither seen nor cleared on this screen.
            chosen(
              label('l2', 'English', 'language'),
              label('v1', 'Standard', 'skill_level'),
            ),
          ],
        );
        app.adapter.reply(
          'PUT',
          '/freelancers/me/labels',
          FakeReply(200, <Object?>[]),
        );
        await tapKey(tester, 'labels-save');
        final body =
            app.adapter.seen.firstWhere((r) => r.method == 'PUT').body! as Map;
        expect(body['labels'], [
          {'label_id': 's3', 'level_label_id': 'v3'},
          {'label_id': 'l2', 'level_label_id': null},
        ]);
      },
    );

    testWidgets('choosing nothing at all is saved as an empty set', (
      tester,
    ) async {
      final app = await openLabels(tester);
      await check(tester, 'Plumbing');
      await check(tester, 'English');
      app.adapter.reply(
        'PUT',
        '/freelancers/me/labels',
        FakeReply(200, <Object?>[]),
      );
      await tapKey(tester, 'labels-save');
      expect(
        (app.adapter.seen.firstWhere((r) => r.method == 'PUT').body!
            as Map)['labels'],
        isEmpty,
      );
    });

    testWidgets('the confirmation goes away when the choice changes', (
      tester,
    ) async {
      final app = await openLabels(tester);
      app.adapter.reply(
        'PUT',
        '/freelancers/me/labels',
        FakeReply(200, <Object?>[]),
      );
      await tapKey(tester, 'labels-save');
      expect(find.text('Saved.'), findsOneWidget);
      await check(tester, 'Painting');
      expect(find.text('Saved.'), findsNothing);
    });

    testWidgets(
      'a label that is no longer available shows the message, not the confirmation',
      (tester) async {
        final app = await openLabels(tester);
        app.adapter.reply(
          'PUT',
          '/freelancers/me/labels',
          FakeReply(422, apiError('unknown_label')),
        );
        await tapKey(tester, 'labels-save');
        expect(
          find.text(
            'One of the selected labels is no longer available. Go back and try again.',
          ),
          findsOneWidget,
        );
        expect(find.text('Saved.'), findsNothing);
      },
    );

    testWidgets('a failed catalogue load can be retried', (tester) async {
      final app = await openLabels(
        tester,
        catalogReply: FakeReply(503, apiError('service_unavailable')),
      );
      expect(
        find.text(
          'The service is temporarily unavailable. Please try again soon.',
        ),
        findsOneWidget,
      );
      app.adapter.setReply('GET', '/labels', FakeReply(200, catalog));
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(find.text('Skills (1 selected)'), findsOneWidget);
    });

    testWidgets('the lead text uses the server words', (tester) async {
      await openLabels(tester, words: churchWords);
      expect(
        find.textContaining('Choose what searchers can search for.'),
        findsOneWidget,
      );
    });

    testWidgets('works at text scale 2.0 on a small phone', (tester) async {
      await openLabels(tester, size: const Size(320, 640), textScale: 2.0);
      expect(tester.takeException(), isNull);
      await tester.scrollUntilVisible(
        find.byKey(const Key('labels-save')),
        400,
        scrollable: find.byType(Scrollable).first,
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('tap targets are large enough and labelled', (tester) async {
      final handle = tester.ensureSemantics();
      await openLabels(tester);
      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      handle.dispose();
    });
  });
}
