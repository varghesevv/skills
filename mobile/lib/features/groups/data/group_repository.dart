import '../../../core/api/api_client.dart';
import '../../../core/api/parse.dart';
import '../../../core/pin.dart';
import '../../leader/data/leader_models.dart';
import 'group_models.dart';

/// The calls about home groups: moves, stepping down, invitations and closing
/// (docs/specification/04-api.md).
class GroupRepository {
  GroupRepository(this._api);

  final ApiClient _api;

  static const pageSize = 50;

  /// The moves that concern you, as the member or as the leader of either group, newest first.
  Future<LeaderPage<MoveRow>> moves({int offset = 0}) async => parseResponse(
    await _api.get(
      '/move-requests',
      query: {'limit': pageSize, 'offset': offset},
    ),
    (json) => LeaderPage(
      items: [
        for (final item in json['items'] as List)
          MoveRow.fromJson(Map<String, Object?>.from(item as Map)),
      ],
      total: json['total'] as int,
    ),
  );

  /// Asking is the member's own agreement; the leaders of both groups must agree too. Throws
  /// `ApiException` (`request_open`, `invalid_choice`, `leads_a_group`, `not_admitted`).
  Future<MoveRow> askToMove(String homeGroupId) async => parseResponse(
    await _api.post('/move-requests', body: {'home_group_id': homeGroupId}),
    MoveRow.fromJson,
  );

  /// Throws `ApiException` (`not_open`, `already_agreed`, `request_stale`, `not_found`).
  Future<MoveRow> agree(String id) async => parseResponse(
    await _api.post('/move-requests/$id/agree'),
    MoveRow.fromJson,
  );

  Future<MoveRow> cancel(String id) async => parseResponse(
    await _api.post('/move-requests/$id/cancel'),
    MoveRow.fromJson,
  );

  /// An ADMIN or the OWNER replace the leader of a group, or hand on their own, with a member of
  /// it. [former] is `provider` or `searcher` for a VERIFIER, `keep` for an ADMIN or the OWNER.
  /// Throws `ApiException` (`successor_not_member`, `invalid_choice`, `status_not_allowed`,
  /// `state_changed`, `not_found`). Answers the group's name and the new leader's name.
  Future<(String group, String leader)> replaceLeader(
    String groupId,
    String successorId,
    String former,
  ) async => parseResponse(
    await _api.put(
      '/home-groups/$groupId/leader',
      body: {'successor_id': successorId, 'former_leader_status': former},
    ),
    (json) => (
      (json['group'] as Map)['name'] as String,
      (json['leader'] as Map)['name'] as String,
    ),
  );

  /// The leader's open request to step down, if any: its id and when it was asked.
  Future<(String id, DateTime asked)?> myStepDown() async =>
      parseResponse(await _api.get('/step-down-requests/mine'), (json) {
        final request = json['request'];
        if (request is! Map) return null;
        return (
          request['id'] as String,
          DateTime.parse(request['created_at'] as String),
        );
      });

  /// A VERIFIER asks the ADMIN to appoint who leads their group from now on. Throws
  /// `ApiException` (`step_down_open`, `status_not_allowed`).
  Future<void> askToStepDown(String reason) async {
    await _api.post(
      '/step-down-requests',
      body: {'reason': reason.trim().isEmpty ? null : reason.trim()},
    );
  }

  Future<void> withdrawStepDown(String id) async {
    await _api.post('/step-down-requests/$id/withdraw');
  }

  /// The links to the leader's group that still work, without tokens. Throws `ApiException`
  /// (`no_home_group` for an ADMIN or the OWNER who has handed their group on).
  Future<List<GroupInvitationRow>> invitations() async => parseResponse(
    await _api.get('/verifier/group-invitations'),
    (json) => [
      for (final item in json['items'] as List)
        GroupInvitationRow.fromJson(Map<String, Object?>.from(item as Map)),
    ],
  );

  /// The token is in the answer once; only a hash is kept.
  Future<GroupInvitationCreated> createInvitation() async => parseResponse(
    await _api.post('/verifier/group-invitations'),
    GroupInvitationCreated.fromJson,
  );

  Future<void> revokeInvitation(String id) async {
    await _api.delete('/verifier/group-invitations/$id');
  }

  /// The leader closes their own group, being its last member, by joining another one. [former]
  /// is `provider` or `searcher` for a VERIFIER, `keep` for an ADMIN or the OWNER. Throws
  /// `ApiException` (`group_not_empty`, `invalid_choice`, `state_changed`, `not_found`). Answers
  /// the closed group's name and the joined group's name.
  Future<(String closed, String joined)> closeGroup(
    String groupId,
    String moveToGroupId,
    String former,
  ) async => parseResponse(
    await _api.post(
      '/home-groups/$groupId/close',
      body: {'move_to_group_id': moveToGroupId, 'former_leader_status': former},
    ),
    (json) => (
      (json['closed_group'] as Map)['name'] as String,
      (json['joined_group'] as Map)['name'] as String,
    ),
  );

  /// Where the group meets on the map, the community it is in, and whether you may move it.
  /// Its members, its leader, the ADMIN and the OWNER see it (D-59).
  Future<GroupPinView> pin(String groupId) async => parseResponse(
    await _api.get('/home-groups/$groupId/location'),
    GroupPinView.fromJson,
  );

  /// The leader moves the pin, or removes it with null.
  Future<GroupPinView> savePin(String groupId, Pin? pin) async => parseResponse(
    await _api.put('/home-groups/$groupId/pin', body: {'pin': pin?.toJson()}),
    GroupPinView.fromJson,
  );
}

/// A group's pin as its people see it.
class GroupPinView {
  const GroupPinView({this.pin, this.community, required this.canEdit});

  factory GroupPinView.fromJson(Map<String, Object?> json) => GroupPinView(
    pin: Pin.fromJson(json['pin']),
    community: json['community'] as String?,
    canEdit: json['can_edit'] as bool? ?? false,
  );

  final Pin? pin;
  final String? community;
  final bool canEdit;
}
