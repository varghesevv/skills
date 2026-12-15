/// The statuses of the church trust model, as the server names them. Which screens a person
/// sees depends on this, read from the server (`GET /me`), never from the token.
enum PersonStatus {
  revoked,
  pending,
  searcher,
  provider,
  verifier,
  admin,
  owner;

  /// A provider: PROVIDER or higher. They have a profile, labels, availability and ratings.
  bool get isProvider => index >= PersonStatus.provider.index;

  /// A searcher: SEARCHER or higher. They can look for providers.
  bool get isSearcher => index >= PersonStatus.searcher.index;

  /// A leader: VERIFIER or higher. They see the applicants and members of their scope.
  bool get isLeader => index >= PersonStatus.verifier.index;

  static PersonStatus fromWire(String value) => PersonStatus.values.firstWhere(
    (status) => status.name == value,
    orElse: () => throw const FormatException('Unknown status'),
  );
}

class NamedRef {
  const NamedRef({required this.id, required this.name});

  factory NamedRef.fromJson(Map<String, Object?> json) =>
      NamedRef(id: json['id'] as String, name: json['name'] as String);

  final String id;
  final String name;
}

/// A person of the church trust model (`GET /me` with `user_type` `person`).
class PersonMe {
  const PersonMe({
    required this.id,
    required this.fullName,
    required this.email,
    required this.mobileNumber,
    required this.status,
    required this.requestedStatus,
    required this.church,
    required this.homeGroup,
    required this.leaderName,
    required this.statusSetByName,
    required this.flaggedForRecheck,
    required this.vouchCount,
    this.placementArea,
    this.hostStatus = 'none',
    this.christian = false,
  });

  factory PersonMe.fromJson(Map<String, Object?> json) {
    final group = json['home_group'] as Map?;
    final leader = json['leader'] as Map?;
    final setBy = json['status_set_by'] as Map?;
    return PersonMe(
      id: json['id'] as String,
      fullName: json['full_name'] as String,
      email: json['email'] as String,
      mobileNumber: json['mobile_number'] as String,
      status: PersonStatus.fromWire(json['status'] as String),
      requestedStatus: json['requested_status'] as String?,
      church: NamedRef.fromJson(
        Map<String, Object?>.from(json['church'] as Map),
      ),
      homeGroup: group == null
          ? null
          : NamedRef.fromJson(Map<String, Object?>.from(group)),
      leaderName: leader?['name'] as String?,
      statusSetByName: setBy?['name'] as String?,
      flaggedForRecheck: json['flagged_for_recheck'] as bool,
      vouchCount: json['vouch_count'] as int,
      placementArea: json['placement_area'] as String?,
      hostStatus: json['host_status'] as String? ?? 'none',
      christian: json['christian'] as bool? ?? false,
    );
  }

  final String id;
  final String fullName;
  final String email;
  final String mobileNumber;
  final PersonStatus status;

  /// `searcher` or `provider`: what an applicant applied for.
  final String? requestedStatus;

  /// A searcher who asked to become a provider (or an applicant who applied as one).
  bool get asksToProvide => requestedStatus == 'provider';
  final NamedRef church;
  final NamedRef? homeGroup;
  final String? leaderName;
  final String? statusSetByName;
  final bool flaggedForRecheck;
  final int vouchCount;

  /// While PENDING and waiting for a leader to place them: the area they gave. They have no
  /// home group until then.
  final String? placementArea;

  /// `none`, `pending_host` or `host`: whether they offer a home, beside their status and never
  /// part of it (decision D-57).
  final String hostStatus;

  /// Their leader confirmed the provider conditions, such as a credible testimony (D-67). Set
  /// for PROVIDER and above; on a searcher it is what marks them as a Christian.
  final bool christian;

  /// A Christian: PROVIDER or above, or a searcher marked Christian. Vouching and offering to
  /// lead need it (D-66, D-67); the server decides in the end.
  bool get isChristian =>
      status.isProvider || (status == PersonStatus.searcher && christian);
}
