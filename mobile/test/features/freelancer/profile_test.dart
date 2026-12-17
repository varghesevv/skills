import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:skills_app/core/providers.dart';

import '../../support/fake_api.dart';
import '../../support/test_app.dart';

Map<String, Object?> profileJson({
  String? name = 'Pat Example',
  Object? rate = 45.5,
  String? currency = 'AED',
  bool negotiable = true,
  bool whatsapp = true,
  String? nationality = 'Examplean',
  String? language = 'English',
  Map<String, Object?>? pin,
  int? radius,
  String? address,
  String? about,
  List<Object?> labels = const [],
}) => {
  'id': 'f1',
  'full_name': name,
  'email': 'person@example.test',
  'mobile_number': '+971501234567',
  'whatsapp_availability': whatsapp,
  'nationality': nationality,
  'primary_language': language,
  'rate_per_hour': rate,
  'rate_currency': currency,
  'is_rate_negotiable': negotiable,
  'labels': labels,
  'pin': pin,
  'travel_radius_km': radius,
  'business_address': address,
  'about_me': about,
  'created_at': '2026-10-01T10:00:00Z',
};

Map<String, Object?> _label(String id, String name, String type) => {
  'id': id,
  'label_name': name,
  'label_type': type,
  'is_active': true,
};

final plumbing = _label('s1', 'Plumbing', 'skill');
final english = _label('l1', 'English', 'language');
final arabic = _label('l2', 'Arabic', 'language');
final weekends = _label('t1', 'Weekends', 'timing');
final standard = _label('v1', 'Standard', 'skill_level');
final high = _label('v2', 'High', 'skill_level');
final profileCatalog = [plumbing, english, arabic, weekends, standard, high];

/// Her saved skill (High), timing and language.
final savedLabels = [
  {'label': plumbing, 'level': high},
  {'label': weekends, 'level': null},
  {'label': english, 'level': null},
];

Future<TestApp> openProfile(
  WidgetTester tester, {
  Map<String, Object?>? profile,
  FakeReply? reply,
  Map<String, String> words = defaultWords,
  Size size = const Size(400, 900),
  double textScale = 1.0,
  List<Override> overrides = const [],
}) async {
  final app = await pumpApp(
    tester,
    words: words,
    size: size,
    textScale: textScale,
    overrides: overrides,
    arrange: (adapter, store) {
      signedInAsProvider(adapter, store);
      adapter
        ..reply(
          'GET',
          '/freelancers/me',
          reply ?? FakeReply(200, profile ?? profileJson(labels: savedLabels)),
        )
        ..reply('GET', '/labels', FakeReply(200, profileCatalog))
        ..reply('PUT', '/freelancers/me/labels', FakeReply(200, <Object?>[]));
    },
  );
  await tapKey(tester, 'provider-profile');
  return app;
}

Map<Object?, Object?> lastBody(TestApp app, String method, String path) =>
    app.adapter.seen
            .lastWhere((r) => r.method == method && r.path == path)
            .body!
        as Map;

/// Scrolls the page until [finder] is built. A drag would move the map instead of the page
/// whenever it starts on the map, so the page is moved directly.
Future<void> reveal(WidgetTester tester, Finder finder) async {
  final page = tester.state<ScrollableState>(find.byType(Scrollable).first);
  while (finder.evaluate().isEmpty &&
      page.position.pixels < page.position.maxScrollExtent) {
    page.position.jumpTo(page.position.pixels + 300);
    await tester.pumpAndSettle();
  }
  await tester.ensureVisible(finder.first);
  await tester.pumpAndSettle();
}

/// Reveals the button or field with this key, then taps it.
Future<void> tapOnPage(WidgetTester tester, String key) async {
  await reveal(tester, find.byKey(Key(key)));
  await tapKey(tester, key);
}

String fieldText(WidgetTester tester, String label) => tester
    .widget<TextField>(find.widgetWithText(TextField, label))
    .controller!
    .text;

void main() {
  group('profile screen', () {
    // Story S118 (D-68): everyone who offers a skill has a pin.
    testWidgets('says the pin is needed, and asks for it before the skill', (
      tester,
    ) async {
      await openProfile(tester);
      await reveal(tester, find.textContaining('Needed to offer a skill'));
      expect(find.textContaining('Needed to offer a skill'), findsOneWidget);
      await reveal(tester, find.byKey(const Key('labels-pin-first')));
      expect(
        find.text(
          'Put your pin on the map on your profile before you choose your skill.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('does not ask for the pin once there is one', (tester) async {
      await openProfile(
        tester,
        profile: profileJson(
          labels: savedLabels,
          pin: {'lat': 25.2, 'lng': 55.27},
        ),
      );
      await reveal(tester, find.byKey(const Key('skill-level')));
      expect(find.byKey(const Key('labels-pin-first')), findsNothing);
    });

    testWidgets('shows the saved values', (tester) async {
      await openProfile(tester);
      expect(fieldText(tester, 'Full name'), 'Pat Example');
      expect(fieldText(tester, 'Mobile number'), '+971501234567');
      // Nationality and the WhatsApp yes/no are no longer asked here.
      expect(find.widgetWithText(TextField, 'Nationality'), findsNothing);
      expect(fieldText(tester, 'Primary language'), 'English');
      expect(fieldText(tester, 'Rate per hour'), '45.5');
      // No currency box: every rate is in the currency of Skills.
      expect(find.text('Currency'), findsNothing);
    });

    testWidgets(
      'a whole-number rate is shown without decimals and no rate is empty',
      (tester) async {
        await openProfile(tester, profile: profileJson(rate: 45.0));
        expect(fieldText(tester, 'Rate per hour'), '45');
      },
    );

    testWidgets('a profile without a rate shows empty rate fields', (
      tester,
    ) async {
      await openProfile(
        tester,
        profile: profileJson(
          rate: null,
          currency: null,
          nationality: null,
          language: null,
        ),
      );
      expect(fieldText(tester, 'Rate per hour'), isEmpty);
      expect(fieldText(tester, 'Primary language'), isEmpty);
    });

    testWidgets('a failed load shows the message and loads again on retry', (
      tester,
    ) async {
      final app = await openProfile(
        tester,
        reply: FakeReply(503, apiError('service_unavailable')),
      );
      expect(
        find.text(
          'The service is temporarily unavailable. Please try again soon.',
        ),
        findsOneWidget,
      );
      app.adapter.setReply(
        'GET',
        '/freelancers/me',
        FakeReply(200, profileJson()),
      );
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(fieldText(tester, 'Full name'), 'Pat Example');
    });

    testWidgets(
      '"Try again" shows the spinner again while the new answer is awaited',
      (tester) async {
        final app = await openProfile(
          tester,
          reply: FakeReply(503, apiError('service_unavailable')),
        );
        expect(
          find.text(
            'The service is temporarily unavailable. Please try again soon.',
          ),
          findsOneWidget,
        );
        final gate = Completer<void>();
        app.adapter.setReply(
          'GET',
          '/freelancers/me',
          FakeReply(200, profileJson(), const {}, gate.future),
        );
        await tester.tap(find.text('Try again'));
        // The request is in flight and the server has not answered yet.
        await tester.pump();
        await tester.pump();
        expect(find.byType(CircularProgressIndicator), findsOneWidget);
        expect(
          find.text(
            'The service is temporarily unavailable. Please try again soon.',
          ),
          findsNothing,
        );
        gate.complete();
        await tester.pumpAndSettle();
        expect(fieldText(tester, 'Full name'), 'Pat Example');
        expect(find.byType(CircularProgressIndicator), findsNothing);
      },
    );

    testWidgets('checks the fields before saving', (tester) async {
      final app = await openProfile(tester);
      await typeInto(tester, 'Full name', 'P');
      await typeInto(tester, 'Mobile number', 'call me');
      await typeInto(tester, 'Rate per hour', '45.555');
      await tapKey(tester, 'profile-save');
      expect(
        find.text('Enter your name (2 to 200 characters).'),
        findsOneWidget,
      );
      expect(
        find.text(
          'Start with + and the country code, such as +971 50 123 4567.',
        ),
        findsOneWidget,
      );
      expect(find.text('Enter an amount such as 45 or 45.50.'), findsOneWidget);
      expect(app.adapter.count('PUT', '/freelancers/me'), 0);
    });

    testWidgets('saves a clean body and shows the confirmation', (
      tester,
    ) async {
      final app = await openProfile(tester);
      await typeInto(tester, 'Full name', '  Pat Changed ');
      await typeInto(tester, 'Mobile number', '+971 50-111 2222');
      await typeInto(tester, 'Rate per hour', '60');
      await typeInto(tester, 'Radius of travel', '15');
      await typeInto(tester, 'Business address', ' Office 12, Al Barsha 1 ');
      app.adapter.reply(
        'PUT',
        '/freelancers/me',
        FakeReply(
          200,
          profileJson(
            name: 'Pat Changed',
            rate: 60.0,
            radius: 15,
            address: 'Office 12, Al Barsha 1',
            labels: savedLabels,
          ),
        ),
      );
      await tapKey(tester, 'profile-save');
      expect(lastBody(app, 'PUT', '/freelancers/me'), {
        'full_name': 'Pat Changed',
        'mobile_number': '+971501112222',
        // Not asked here: both go back as they were.
        'whatsapp_availability': true,
        'nationality': 'Examplean',
        'primary_language': 'English',
        'rate_per_hour': 60.0,
        'rate_currency': 'AED',
        'is_rate_negotiable': true,
        'pin': null,
        'travel_radius_km': 15,
        'business_address': 'Office 12, Al Barsha 1',
      });
      expect(find.text('Saved.'), findsOneWidget);
      expect(fieldText(tester, 'Rate per hour'), '60');
    });

    testWidgets('clearing the rate sends nulls', (tester) async {
      final app = await openProfile(tester);
      await typeInto(tester, 'Rate per hour', '');
      app.adapter.reply(
        'PUT',
        '/freelancers/me',
        FakeReply(200, profileJson(rate: null, currency: null)),
      );
      await tapKey(tester, 'profile-save');
      final body = lastBody(app, 'PUT', '/freelancers/me');
      expect(body['rate_per_hour'], isNull);
      expect(body['rate_currency'], isNull);
    });

    testWidgets('Negotiable is saved with her details', (tester) async {
      final app = await openProfile(tester);
      final tile = find.widgetWithText(CheckboxListTile, 'Negotiable');
      await tester.ensureVisible(tile);
      await tester.pumpAndSettle();
      await tester.tap(tile, warnIfMissed: false);
      await tester.pumpAndSettle();
      app.adapter.reply(
        'PUT',
        '/freelancers/me',
        FakeReply(200, profileJson(negotiable: false, labels: savedLabels)),
      );
      await tapKey(tester, 'profile-save');
      expect(
        lastBody(app, 'PUT', '/freelancers/me')['is_rate_negotiable'],
        false,
      );
    });

    testWidgets(
      'the languages are saved with her details; her skill and timing go back as they were',
      (tester) async {
        final app = await openProfile(tester);
        await tapKey(tester, 'language-l2'); // Arabic on
        await tapKey(tester, 'language-l1'); // English off
        app.adapter.reply(
          'PUT',
          '/freelancers/me',
          FakeReply(200, profileJson(labels: savedLabels)),
        );
        await tapKey(tester, 'profile-save');
        expect(lastBody(app, 'PUT', '/freelancers/me/labels'), {
          'labels': [
            {'label_id': 's1', 'level_label_id': 'v2'},
            {'label_id': 't1', 'level_label_id': null},
            {'label_id': 'l2', 'level_label_id': null},
          ],
        });
      },
    );

    testWidgets('checks the radius before saving', (tester) async {
      final app = await openProfile(tester);
      await typeInto(tester, 'Radius of travel', '900');
      await tapKey(tester, 'profile-save');
      expect(
        find.text('Enter whole kilometres, from 1 to 500.'),
        findsOneWidget,
      );
      expect(app.adapter.count('PUT', '/freelancers/me'), 0);
    });

    testWidgets('leaving the business address puts the pin there', (
      tester,
    ) async {
      final app = await openProfile(tester);
      app.adapter.reply(
        'GET',
        '/places/find',
        FakeReply(200, {'lat': 25.11, 'lng': 55.2}),
      );
      await typeInto(tester, 'Business address', 'Al Barsha 1, Dubai');
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pumpAndSettle();
      final asked = app.adapter.seen.lastWhere((r) => r.path == '/places/find');
      expect(asked.query, {'q': 'Al Barsha 1, Dubai'});
      app.adapter.reply(
        'PUT',
        '/freelancers/me',
        FakeReply(200, profileJson(labels: savedLabels)),
      );
      await tapKey(tester, 'profile-save');
      expect(lastBody(app, 'PUT', '/freelancers/me')['pin'], {
        'lat': 25.11,
        'lng': 55.2,
      });
    });

    testWidgets('says so when the address is not on the map', (tester) async {
      final app = await openProfile(tester);
      app.adapter.reply('GET', '/places/find', FakeReply(200, null));
      await typeInto(tester, 'Business address', 'Nowhere at all');
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pumpAndSettle();
      expect(
        find.text(
          'That address was not found on the map. Tap the map where it is instead.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('the WhatsApp button opens a chat with her number', (
      tester,
    ) async {
      final opened = <Uri>[];
      await openProfile(
        tester,
        overrides: [
          webLauncherProvider.overrideWithValue((uri) async {
            opened.add(uri);
            return true;
          }),
        ],
      );
      await tapKey(tester, 'whatsapp-link');
      expect(opened, [Uri.parse('https://wa.me/971501234567')]);
    });

    testWidgets('About me is saved on its own, keeping the rest', (
      tester,
    ) async {
      final app = await openProfile(
        tester,
        profile: profileJson(about: 'Hello', labels: savedLabels),
      );
      await reveal(tester, find.byKey(const Key('about-me')));
      expect(fieldText(tester, 'About me'), 'Hello');
      expect(find.text('5 of 500 characters'), findsOneWidget);
      await typeInto(tester, 'About me', 'Eight years in Dubai.');
      app.adapter.reply(
        'PUT',
        '/freelancers/me',
        FakeReply(200, profileJson(about: 'Eight years in Dubai.')),
      );
      await tapOnPage(tester, 'about-save');
      final body = lastBody(app, 'PUT', '/freelancers/me');
      expect(body['about_me'], 'Eight years in Dubai.');
      expect(body['rate_per_hour'], 45.5);
      // The place is left out, so the server keeps it.
      expect(body.containsKey('pin'), isFalse);
      expect(body.containsKey('business_address'), isFalse);
    });

    testWidgets(
      'the skills panel saves the skills; the rest go back as they were',
      (tester) async {
        final app = await openProfile(tester);
        await tapOnPage(tester, 'skills-save');
        expect(lastBody(app, 'PUT', '/freelancers/me/labels'), {
          'labels': [
            {'label_id': 's1', 'level_label_id': 'v2'},
            {'label_id': 't1', 'level_label_id': null},
            {'label_id': 'l1', 'level_label_id': null},
          ],
        });
      },
    );

    testWidgets(
      'the timings panel saves the timings; the rest go back as they were',
      (tester) async {
        final app = await openProfile(tester);
        final tile = find.widgetWithText(CheckboxListTile, 'Weekends');
        await reveal(tester, tile);
        await tester.tap(tile, warnIfMissed: false);
        await tester.pumpAndSettle();
        await tapOnPage(tester, 'timings-save');
        expect(lastBody(app, 'PUT', '/freelancers/me/labels'), {
          'labels': [
            {'label_id': 's1', 'level_label_id': 'v2'},
            {'label_id': 'l1', 'level_label_id': null},
          ],
        });
      },
    );

    testWidgets('links to her periods away', (tester) async {
      final app = await openProfile(tester);
      app.adapter.reply(
        'GET',
        '/freelancers/me/unavailability',
        FakeReply(200, <Object?>[]),
      );
      await tapOnPage(tester, 'open-availability');
      expect(find.text('Periods away'), findsWidgets);
    });

    testWidgets(
      'server field errors appear at the field and the confirmation is not shown',
      (tester) async {
        final app = await openProfile(tester);
        app.adapter.reply(
          'PUT',
          '/freelancers/me',
          FakeReply(422, {
            'error': {
              'code': 'validation_error',
              'message': 'm',
              'details': {
                'fields': [
                  {
                    'field': 'mobile_number',
                    'message': 'Not a valid number for this country.',
                  },
                ],
              },
            },
          }),
        );
        await tapKey(tester, 'profile-save');
        expect(
          find.text('Not a valid number for this country.'),
          findsOneWidget,
        );
        expect(
          find.text('Please correct the highlighted fields.'),
          findsOneWidget,
        );
        expect(find.text('Saved.'), findsNothing);
      },
    );

    testWidgets('editing after a save hides the confirmation', (tester) async {
      final app = await openProfile(tester);
      app.adapter.reply(
        'PUT',
        '/freelancers/me',
        FakeReply(200, profileJson()),
      );
      await tapKey(tester, 'profile-save');
      expect(find.text('Saved.'), findsOneWidget);
      await typeInto(tester, 'Full name', 'Someone Else');
      await tester.pump();
      expect(find.text('Saved.'), findsNothing);
    });

    testWidgets('works at text scale 2.0 on a small phone', (tester) async {
      await openProfile(tester, size: const Size(320, 640), textScale: 2.0);
      expect(tester.takeException(), isNull);
      // Down to the end of the page, through every panel.
      await reveal(tester, find.byKey(const Key('open-availability')));
      expect(tester.takeException(), isNull);
    });

    testWidgets('tap targets are large enough and labelled', (tester) async {
      final handle = tester.ensureSemantics();
      await openProfile(tester);
      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      handle.dispose();
    });
  });
}
