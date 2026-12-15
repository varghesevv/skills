import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/fake_api.dart';
import '../../support/test_app.dart';

const _noNotes = {'items': [], 'total': 0, 'unread_count': 0};
const _none = {
  'host_status': 'none',
  'leader_offer': null,
  'home_offers': <Object?>[],
};

Map<String, Object?> _slot(String day, String starts, String ends) => {
  'day': day,
  'starts': starts,
  'ends': ends,
};

Map<String, Object?> _home(String id, String area, {bool admitted = true}) => {
  'id': id,
  'host': {'id': 'h$id', 'name': 'Host $id'},
  'host_admitted': admitted,
  'location': 'Somewhere',
  'area': area,
  'days': ['tuesday', 'thursday'],
  'window': {'starts': '18:00:00', 'ends': '22:00:00'},
  'capacity': 12,
  'group': null,
};

// Sam is free Thursdays 19:00 to 22:00, inside the home's window (D-58).
final _match = {
  'leader_offer_id': 'l1',
  'meetings': [_slot('thursday', '19:00:00', '22:00:00')],
};

Future<TestApp> _open(
  WidgetTester tester,
  Map<String, Object?> me,
  String tile,
  void Function(FakeAdapter adapter) arrange,
) async {
  final app = await pumpApp(
    tester,
    size: const Size(400, 1400),
    arrange: (adapter, store) {
      signedInAsPerson(adapter, store, me);
      adapter.reply('GET', '/me/notifications', FakeReply(200, _noNotes));
      arrange(adapter);
    },
  );
  await tapKey(tester, tile);
  return app;
}

Future<void> _type(WidgetTester tester, String key, String value) async {
  await tester.ensureVisible(find.byKey(Key(key)));
  await tester.enterText(find.byKey(Key(key)), value);
  await tester.pumpAndSettle();
}

Future<void> _day(WidgetTester tester, String key, String label) async {
  await tester.ensureVisible(find.byKey(Key(key)));
  await tester.tap(find.byKey(Key(key)));
  await tester.pumpAndSettle();
  await tester.tap(find.text(label).last);
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('a searcher not marked Christian is told only Christians lead', (
    tester,
  ) async {
    await _open(
      tester,
      personJson(status: 'searcher', requested: null),
      'volunteer',
      (adapter) =>
          adapter..reply('GET', '/me/volunteering', FakeReply(200, _none)),
    );
    expect(
      find.text('Offering to lead a home group is not open to you.'),
      findsOneWidget,
    );
    // A plain searcher never sees the Christian flag (D-67).
    expect(find.textContaining('Christian'), findsNothing);
  });

  testWidgets('a member offers to lead, saying when they are free', (
    tester,
  ) async {
    final app = await _open(
      tester,
      personJson(status: 'searcher', requested: null, christian: true),
      'volunteer',
      (adapter) => adapter
        ..reply('GET', '/me/volunteering', FakeReply(200, _none))
        ..reply('PUT', '/me/leader-offer', FakeReply(200, <String, Object?>{})),
    );
    await tapKey(tester, 'free-tuesday');
    await tapKey(tester, 'free-thursday');
    await _day(tester, 'free-starts-0', '18:00');
    await _day(tester, 'free-ends-0', '22:00');
    await _type(tester, 'leader-area', 'Al Barsha');
    // As for a home: the times open at 20:00 to 22:00, and the distance is a counter at 10.
    expect(find.text('When you are free'), findsOneWidget);
    expect(find.text('Earliest start'), findsOneWidget);
    expect(find.text('How far you will travel (km)'), findsOneWidget);
    await tapKey(tester, 'travel-km-more');
    await tapKey(tester, 'travel-km-less');
    await tapKey(tester, 'travel-km-more');
    expect(find.text('11'), findsOneWidget);
    await _type(tester, 'travel-km', '15');
    await tapKey(tester, 'offer-to-lead');
    final put = app.adapter.seen.firstWhere(
      (r) => r.method == 'PUT' && r.path == '/me/leader-offer',
    );
    expect(put.body, {
      'availability': [
        _slot('tuesday', '18:00', '22:00'),
        _slot('thursday', '18:00', '22:00'),
      ],
      'area': 'Al Barsha',
      'travel_km': 15,
      'pin': null, // no pin dropped: it is optional
    });
    expect(
      find.textContaining('has been told', skipOffstage: false),
      findsOneWidget,
    );
  });

  testWidgets('a member offers their home', (tester) async {
    final app = await _open(
      tester,
      personJson(status: 'provider', requested: null),
      'volunteer',
      (adapter) => adapter
        ..reply('GET', '/me/volunteering', FakeReply(200, _none))
        ..reply('POST', '/me/home-offers', FakeReply(201, <String, Object?>{})),
    );
    await tester.tap(find.byKey(const Key('tab-home')));
    await tester.pumpAndSettle();
    await _type(tester, 'home-location', 'Marina Tower 4');
    await _type(tester, 'home-area', 'Dubai Marina');
    await tapKey(tester, 'home-thursday');
    await tapKey(tester, 'home-tuesday');
    // As on the web: the window opens at 20:00 to 22:00, and the host widens it.
    expect(find.text('Earliest start'), findsOneWidget);
    expect(find.text('Latest finish'), findsOneWidget);
    expect(find.text('20:00'), findsOneWidget);
    expect(find.text('22:00'), findsOneWidget);
    await _day(tester, 'home-starts-0', '18:00');
    // Seating capacity starts at 10 and steps with - and +.
    expect(find.text('Seating capacity'), findsOneWidget);
    expect(find.text('10'), findsOneWidget);
    await tapKey(tester, 'home-capacity-more');
    await tapKey(tester, 'home-capacity-more');
    await tapKey(tester, 'home-capacity-more');
    await tapKey(tester, 'home-capacity-less');
    expect(find.text('12'), findsOneWidget);
    await tapKey(tester, 'offer-home');
    final post = app.adapter.seen.firstWhere(
      (r) => r.method == 'POST' && r.path == '/me/home-offers',
    );
    expect(post.body, {
      'location': 'Marina Tower 4',
      'pin': null, // no pin dropped: it is optional
      'area': 'Dubai Marina',
      'days': ['tuesday', 'thursday'], // in the order of the week
      'window': {'starts': '18:00', 'ends': '22:00'},
      'capacity': 12,
    });
  });

  testWidgets('a leader is told they lead a group already', (tester) async {
    await _open(
      tester,
      personJson(
        status: 'verifier',
        requested: null,
        leader: 'Nadia Applicant',
      ),
      'volunteer',
      (adapter) =>
          adapter.reply('GET', '/me/volunteering', FakeReply(200, _none)),
    );
    expect(find.textContaining('lead a home group already'), findsOneWidget);
    expect(find.byKey(const Key('offer-to-lead')), findsNothing);
    expect(find.byKey(const Key('offer-home')), findsNothing);
  });

  testWidgets('Lead and Home are tabs, and Home holds the home form', (
    tester,
  ) async {
    await _open(
      tester,
      personJson(status: 'searcher', requested: null, christian: true),
      'volunteer',
      (adapter) =>
          adapter.reply('GET', '/me/volunteering', FakeReply(200, _none)),
    );
    expect(find.byKey(const Key('offer-to-lead')), findsOneWidget);
    expect(find.byKey(const Key('home-location')), findsNothing);
    await tester.tap(find.byKey(const Key('tab-home')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('home-location')), findsOneWidget);
    expect(find.text('Address'), findsOneWidget);
    // When the home is free sits in its own panel, the days beside the times.
    expect(find.byKey(const Key('home-when')), findsOneWidget);
    expect(find.byKey(const Key('offer-to-lead')), findsNothing);
  });

  testWidgets('the admin starts a group from a leader and a home that fit', (
    tester,
  ) async {
    final app = await _open(
      tester,
      personJson(status: 'admin', requested: null, leader: 'Nadia Applicant'),
      'admin-volunteers',
      (adapter) => adapter
        ..reply(
          'GET',
          '/volunteers',
          FakeReply(200, {
            'leaders': [
              {
                'id': 'l1',
                'person': {'id': 'p9', 'name': 'Sam Searcher'},
                'availability': [_slot('thursday', '19:00:00', '22:00:00')],
                'area': 'Al Barsha',
                'travel_km': 10,
              },
            ],
            'homes': [
              {
                'home': _home('a', 'Dubai Marina'),
                'leaders': [_match],
              },
              {'home': _home('b', 'Mirdif'), 'leaders': <Object?>[]},
              {
                'home': _home('c', 'Jumeirah', admitted: false),
                'leaders': [_match],
              },
            ],
          }),
        )
        ..reply(
          'POST',
          '/volunteers/pair',
          FakeReply(201, {
            'group': {'id': 'g9', 'name': 'Marina'},
          }),
        ),
    );
    expect(find.textContaining('No leader is free'), findsOneWidget);
    expect(find.textContaining('still waiting to be admitted'), findsOneWidget);
    expect(find.byKey(const Key('pair-b')), findsNothing);
    await _day(
      tester,
      'pair-leader-a',
      'Sam Searcher · Thursdays, 19:00 to 22:00 · Al Barsha, up to 10 km',
    );
    await _type(tester, 'pair-name-a', 'Marina');
    await tapKey(tester, 'pair-a');
    final post = app.adapter.seen.firstWhere(
      (r) => r.method == 'POST' && r.path == '/volunteers/pair',
    );
    expect(post.body, {
      'leader_offer_id': 'l1',
      'home_offer_id': 'a',
      'day': 'thursday',
      'group_name': 'Marina',
    });
    expect(
      find.text(
        'Marina was started. Sam Searcher leads it, at the home of Host a.',
      ),
      findsOneWidget,
    );
  });

  testWidgets('a tap on the map drops the pin and fills in the area', (
    tester,
  ) async {
    final app = await _open(
      tester,
      personJson(status: 'provider', requested: null),
      'volunteer',
      (adapter) => adapter
        ..reply('GET', '/me/volunteering', FakeReply(200, _none))
        ..reply(
          'GET',
          '/communities/at',
          FakeReply(200, {'community': 'Karama'}),
        )
        ..reply('POST', '/me/home-offers', FakeReply(201, <String, Object?>{})),
    );
    await tester.tap(find.byKey(const Key('tab-home')));
    await tester.pumpAndSettle();
    await _type(tester, 'home-location', 'Marina Tower 4');
    await tester.ensureVisible(find.byKey(const Key('home-pin')));
    await tester.tapAt(tester.getCenter(find.byKey(const Key('home-pin'))));
    await tester.pumpAndSettle(const Duration(milliseconds: 400));
    final asked = app.adapter.seen.lastWhere(
      (r) => r.path == '/communities/at',
    );
    expect(asked.query.keys, containsAll(['lat', 'lng']));
    expect(find.text('Karama'), findsOneWidget);
    expect(
      find.text('Filled in from the pin. Change it if you like.'),
      findsOneWidget,
    );
    await tapKey(tester, 'home-tuesday');
    await tapKey(tester, 'offer-home');
    final post = app.adapter.seen.firstWhere(
      (r) => r.method == 'POST' && r.path == '/me/home-offers',
    );
    final body = post.body as Map;
    expect(body['area'], 'Karama');
    expect((body['pin'] as Map).keys, {'lat', 'lng'});
  });

  testWidgets('the admin sees the nearest leader first, how far, and a map', (
    tester,
  ) async {
    Map<String, Object?> leader(String id, String name) => {
      'id': id,
      'person': {'id': 'p-$id', 'name': name},
      'availability': [_slot('thursday', '19:00:00', '22:00:00')],
      'area': 'JLT',
      'travel_km': 10,
      'pin': {'lat': 25.07, 'lng': 55.14},
    };
    Map<String, Object?> match(String id, double km) => {
      'leader_offer_id': id,
      'meetings': [_slot('thursday', '19:00:00', '22:00:00')],
      'km': km,
    };
    await _open(
      tester,
      personJson(status: 'admin', requested: null, leader: 'Nadia Applicant'),
      'admin-volunteers',
      (adapter) => adapter
        ..reply(
          'GET',
          '/volunteers',
          FakeReply(200, {
            'leaders': [
              leader('l1', 'Sam Searcher'),
              leader('l2', 'Priya Provider'),
            ],
            'homes': [
              {
                'home': {
                  ..._home('a', 'Dubai Marina'),
                  'pin': {'lat': 25.08, 'lng': 55.14},
                },
                'leaders': [match('l2', 1.2), match('l1', 7)],
              },
            ],
            'groups': [
              {
                'id': 'g1',
                'name': 'Riverside',
                'area': 'Deira',
                'pin': {'lat': 25.27, 'lng': 55.31},
              },
            ],
          }),
        ),
    );
    expect(find.byKey(const Key('volunteers-map')), findsOneWidget);
    expect(find.text('Home offered'), findsOneWidget);
    expect(find.text('Leader offering'), findsOneWidget);
    await tester.tap(find.byKey(const Key('pair-leader-a')));
    await tester.pumpAndSettle();
    final first = find.textContaining('Priya Provider ·').last;
    final second = find.textContaining('Sam Searcher ·').last;
    expect(tester.getTopLeft(first).dy < tester.getTopLeft(second).dy, isTrue);
    expect(find.textContaining('1.2 km away'), findsWidgets);
    expect(find.textContaining('· 7 km away'), findsWidgets);
  });
}
