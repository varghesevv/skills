import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/fake_api.dart';
import '../../support/test_app.dart';

const _noNotes = {'items': [], 'total': 0, 'unread_count': 0};

const _wendy = {
  'id': 'p9',
  'full_name': 'Wendy Waiting',
  'area': 'Jumeirah 1, near Mercato',
  'introduction': 'New in Dubai, at the church on Sundays.',
  'requested_status': 'provider',
  'created_at': '2026-12-10T08:00:00Z',
};

Map<String, Object?> _page(List<Object?> items) => {
  'items': items,
  'total': items.length,
};

Future<TestApp> _open(
  WidgetTester tester, {
  void Function(FakeAdapter adapter)? arrange,
}) async {
  final app = await pumpApp(
    tester,
    arrange: (adapter, store) {
      signedInAsPerson(
        adapter,
        store,
        personJson(status: 'verifier', name: 'Lena Leader'),
      );
      adapter.reply('GET', '/me/notifications', FakeReply(200, _noNotes));
      arrange?.call(adapter);
    },
  );
  await tapKey(tester, 'leader-placements');
  return app;
}

void main() {
  testWidgets('a leader sees who waits and takes them into their group', (
    tester,
  ) async {
    final app = await _open(
      tester,
      arrange: (a) => a
        ..setReply('GET', '/placements', FakeReply(200, _page([_wendy])))
        ..reply(
          'POST',
          '/placements/p9/take',
          FakeReply(200, {'id': 'p9', 'home_group': 'group-1'}),
        ),
    );
    expect(find.text('Wendy Waiting'), findsOneWidget);
    expect(
      find.textContaining('Lives in Jumeirah 1, near Mercato'),
      findsOneWidget,
    );
    expect(find.byKey(const Key('introduction-p9')), findsOneWidget);
    app.adapter.setReply('GET', '/placements', FakeReply(200, _page([])));
    await tapKey(tester, 'take-p9');
    expect(
      find.text('Wendy Waiting is now an applicant in your home group.'),
      findsOneWidget,
    );
    expect(app.adapter.count('POST', '/placements/p9/take'), 1);
    expect(find.text('Nobody is waiting to be placed.'), findsOneWidget);
  });

  testWidgets('says so when another leader took them first', (tester) async {
    await _open(
      tester,
      arrange: (a) => a
        ..setReply('GET', '/placements', FakeReply(200, _page([_wendy])))
        ..reply(
          'POST',
          '/placements/p9/take',
          FakeReply(409, {
            'error': {'code': 'not_waiting', 'message': 'x'},
          }),
        ),
    );
    await tapKey(tester, 'take-p9');
    expect(
      find.textContaining('Someone else placed this person a moment ago'),
      findsOneWidget,
    );
  });
}
