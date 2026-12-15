import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:skills_app/features/person/person_router_paths.dart';

import '../../support/fake_api.dart';
import '../../support/test_app.dart';

const _noNotes = {'items': [], 'total': 0, 'unread_count': 0};
const _groups = {
  'items': [
    {'id': 'group-1', 'name': 'Riverside', 'leader_name': 'Lena Leader'},
  ],
};

Map<String, Object?> _where({required bool canEdit, bool pinned = true}) => {
  'location': 'Al Rigga Road',
  'pin': pinned ? {'lat': 25.27, 'lng': 55.31} : null,
  'community': pinned ? 'Naif' : null,
  'area': 'Deira',
  'can_edit': canEdit,
};

void main() {
  testWidgets(
    'a member sees where their group meets on My account, and cannot move it',
    (tester) async {
      await pumpApp(
        tester,
        arrange: (adapter, store) {
          signedInAsPerson(adapter, store, personJson(status: 'searcher'));
          adapter
            ..reply('GET', '/me/notifications', FakeReply(200, _noNotes))
            ..reply(
              'GET',
              '/home-groups/group-1/location',
              FakeReply(200, _where(canEdit: false)),
            );
        },
      );
      await tester.pumpAndSettle();
      // Not on the home page: it is on My account.
      expect(find.byKey(const Key('group-pin')), findsNothing);
      await openAt(tester, personAccount);
      await tester.scrollUntilVisible(
        find.byKey(const Key('group-pin')),
        100,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.byKey(const Key('group-pin')), findsOneWidget);
      expect(find.text('Where it meets, on the map'), findsOneWidget);
      expect(find.text('In Naif'), findsOneWidget);
      expect(find.byKey(const Key('group-pin-clear')), findsNothing);
    },
  );

  testWidgets('a member whose group has no pin sees no map', (tester) async {
    await pumpApp(
      tester,
      arrange: (adapter, store) {
        signedInAsPerson(adapter, store, personJson(status: 'searcher'));
        adapter
          ..reply('GET', '/me/notifications', FakeReply(200, _noNotes))
          ..reply(
            'GET',
            '/home-groups/group-1/location',
            FakeReply(200, _where(canEdit: false, pinned: false)),
          );
      },
    );
    await tester.pumpAndSettle();
    await openAt(tester, personAccount);
    expect(find.byKey(const Key('group-pin')), findsNothing);
  });

  testWidgets('the leader removes the pin on My group', (tester) async {
    final app = await pumpApp(
      tester,
      arrange: (adapter, store) {
        signedInAsPerson(
          adapter,
          store,
          personJson(
            status: 'verifier',
            name: 'Lena Leader',
            leader: 'Lena Leader',
          ),
        );
        adapter
          ..reply('GET', '/me/notifications', FakeReply(200, _noNotes))
          ..reply(
            'GET',
            '/step-down-requests/mine',
            FakeReply(200, {'request': null}),
          )
          ..reply(
            'GET',
            '/churches/church-1/home-groups',
            FakeReply(200, _groups),
          )
          ..reply(
            'GET',
            '/home-groups/group-1/location',
            FakeReply(200, _where(canEdit: true)),
          )
          ..reply(
            'PUT',
            '/home-groups/group-1/pin',
            FakeReply(200, _where(canEdit: true, pinned: false)),
          );
      },
    );
    await tapKey(tester, 'leader-group');
    await tester.pumpAndSettle();
    expect(find.textContaining('Tap the map to move the pin'), findsOneWidget);
    await tapKey(tester, 'group-pin-clear');
    await tester.pumpAndSettle();
    final put = app.adapter.seen.firstWhere(
      (r) => r.method == 'PUT' && r.path == '/home-groups/group-1/pin',
    );
    expect(put.body, {'pin': null});
    expect(find.text('The pin was saved.'), findsOneWidget);
  });
}
