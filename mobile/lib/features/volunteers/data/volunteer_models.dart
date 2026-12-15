import '../../../core/meeting.dart';
import '../../../core/pin.dart';
import '../../../core/strings/app_text.dart';

/// A name the app shows, with its id.
class Ref {
  const Ref(this.id, this.name);

  factory Ref.fromJson(Object? json) {
    final map = Map<String, Object?>.from(json as Map);
    return Ref(map['id'] as String, map['name'] as String);
  }

  final String id;
  final String name;
}

/// An offer to lead a home group: when the member is free each week, where they live and how far
/// they travel (docs/verification.md, "Volunteers").
class LeaderOffer {
  const LeaderOffer({
    required this.id,
    required this.person,
    required this.availability,
    required this.area,
    required this.travelKm,
    this.pin,
  });

  factory LeaderOffer.fromJson(Map<String, Object?> json) => LeaderOffer(
    id: json['id'] as String,
    person: Ref.fromJson(json['person']),
    availability: [
      for (final slot in json['availability'] as List)
        Meeting.fromJson(Map<String, Object?>.from(slot as Map)),
    ],
    area: json['area'] as String,
    travelKm: json['travel_km'] as int,
    pin: Pin.fromJson(json['pin']),
  );

  final String id;
  final Ref person;
  final List<Meeting> availability;
  final String area;
  final int travelKm;

  /// Where they live, seen only by the ADMIN and the OWNER (D-59).
  final Pin? pin;
}

/// A home offered for a home group: where, the weekdays and the window of time it is free (its
/// group's leader chooses the meeting inside it, D-58), and how many it holds. [group] is the group that
/// meets there, once the ADMIN has paired it with a leader.
class HomeOffer {
  const HomeOffer({
    required this.id,
    required this.host,
    required this.hostAdmitted,
    required this.location,
    required this.area,
    required this.days,
    required this.starts,
    required this.ends,
    required this.capacity,
    required this.group,
    this.pin,
  });

  factory HomeOffer.fromJson(Map<String, Object?> json) => HomeOffer(
    id: json['id'] as String,
    host: Ref.fromJson(json['host']),
    hostAdmitted: json['host_admitted'] as bool,
    location: json['location'] as String,
    area: json['area'] as String,
    days: [for (final day in json['days'] as List) day as String],
    starts: clock((json['window'] as Map)['starts'] as String),
    ends: clock((json['window'] as Map)['ends'] as String),
    capacity: json['capacity'] as int,
    group: json['group'] == null ? null : Ref.fromJson(json['group']),
    pin: Pin.fromJson(json['pin']),
  );

  final String id;
  final Ref host;
  final bool hostAdmitted;
  final String location;
  final String area;
  final List<String> days;
  final String starts;
  final String ends;
  final int capacity;
  final Ref? group;

  /// The home on the map, seen by those who see its address (D-59).
  final Pin? pin;

  /// "Tuesdays and Thursdays, free 18:00 to 22:00".
  String describe(AppText text) {
    final names = [for (final day in days) text('meeting.days.$day')];
    final list = names.length > 1
        ? text('common.and', {
            'first': names.sublist(0, names.length - 1).join(', '),
            'last': names.last,
          })
        : names.join();
    return text('meeting.free', {'days': list, 'starts': starts, 'ends': ends});
  }
}

/// A home to offer, as sent.
class HomeOfferDraft {
  const HomeOfferDraft({
    required this.location,
    required this.area,
    required this.days,
    required this.starts,
    required this.ends,
    required this.capacity,
    this.pin,
  });

  final String location;
  final String area;
  final List<String> days;
  final String starts;
  final String ends;
  final int capacity;
  final Pin? pin;

  Map<String, Object?> toJson() => {
    'location': location,
    'pin': pin?.toJson(),
    'area': area,
    'days': days,
    'window': {'starts': starts, 'ends': ends},
    'capacity': capacity,
  };
}

/// What the member has offered.
class MyVolunteering {
  const MyVolunteering({
    required this.hostStatus,
    required this.leaderOffer,
    required this.homeOffers,
  });

  factory MyVolunteering.fromJson(Map<String, Object?> json) => MyVolunteering(
    hostStatus: json['host_status'] as String,
    leaderOffer: json['leader_offer'] == null
        ? null
        : LeaderOffer.fromJson(
            Map<String, Object?>.from(json['leader_offer'] as Map),
          ),
    homeOffers: [
      for (final home in json['home_offers'] as List)
        HomeOffer.fromJson(Map<String, Object?>.from(home as Map)),
    ],
  );

  final String hostStatus;
  final LeaderOffer? leaderOffer;
  final List<HomeOffer> homeOffers;
}

/// A leader free on some of a home's days while it is free: for each such day, the meeting the
/// group would start with.
class LeaderMatch {
  const LeaderMatch(this.leaderOfferId, this.meetings, [this.km]);

  final String leaderOfferId;
  final List<Meeting> meetings;

  /// How far the leader lives from the home, when both have a pin. The nearest come first.
  final double? km;
}

/// A group on the ADMIN's map.
class GroupPin {
  const GroupPin(this.id, this.name, this.pin);

  final String id;
  final String name;
  final Pin pin;
}

/// A home waiting for a leader, with the offers to lead that are free when it is.
class HomeWithLeaders {
  const HomeWithLeaders(this.home, this.leaders);

  final HomeOffer home;
  final List<LeaderMatch> leaders;
}

/// The ADMIN's view of the volunteers of their church.
class VolunteerBoard {
  const VolunteerBoard({
    required this.homes,
    required this.leaders,
    this.groups = const [],
  });

  factory VolunteerBoard.fromJson(Map<String, Object?> json) => VolunteerBoard(
    homes: [
      for (final item in json['homes'] as List)
        HomeWithLeaders(
          HomeOffer.fromJson(
            Map<String, Object?>.from((item as Map)['home'] as Map),
          ),
          [
            for (final match in item['leaders'] as List)
              LeaderMatch((match as Map)['leader_offer_id'] as String, [
                for (final m in match['meetings'] as List)
                  Meeting.fromJson(Map<String, Object?>.from(m as Map)),
              ], (match['km'] as num?)?.toDouble()),
          ],
        ),
    ],
    leaders: [
      for (final item in json['leaders'] as List)
        LeaderOffer.fromJson(Map<String, Object?>.from(item as Map)),
    ],
    groups: [
      for (final item in (json['groups'] as List?) ?? const [])
        if (Pin.fromJson((item as Map)['pin']) case final pin?)
          GroupPin(item['id'] as String, item['name'] as String, pin),
    ],
  );

  final List<HomeWithLeaders> homes;
  final List<LeaderOffer> leaders;

  /// The church's groups that have a pin (D-59).
  final List<GroupPin> groups;
}
