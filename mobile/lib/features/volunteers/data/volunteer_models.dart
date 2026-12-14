import '../../../core/meeting.dart';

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
  );

  final String id;
  final Ref person;
  final List<Meeting> availability;
  final String area;
  final int travelKm;
}

/// A home offered for a home group: where, when and how many it holds. [group] is the group that
/// meets there, once the ADMIN has paired it with a leader.
class HomeOffer {
  const HomeOffer({
    required this.id,
    required this.host,
    required this.hostAdmitted,
    required this.location,
    required this.area,
    required this.slot,
    required this.capacity,
    required this.group,
  });

  factory HomeOffer.fromJson(Map<String, Object?> json) => HomeOffer(
    id: json['id'] as String,
    host: Ref.fromJson(json['host']),
    hostAdmitted: json['host_admitted'] as bool,
    location: json['location'] as String,
    area: json['area'] as String,
    slot: Meeting.fromJson(Map<String, Object?>.from(json['slot'] as Map)),
    capacity: json['capacity'] as int,
    group: json['group'] == null ? null : Ref.fromJson(json['group']),
  );

  final String id;
  final Ref host;
  final bool hostAdmitted;
  final String location;
  final String area;
  final Meeting slot;
  final int capacity;
  final Ref? group;
}

/// A home to offer, as sent.
class HomeOfferDraft {
  const HomeOfferDraft({
    required this.location,
    required this.area,
    required this.slot,
    required this.capacity,
  });

  final String location;
  final String area;
  final Meeting slot;
  final int capacity;

  Map<String, Object?> toJson() => {
    'location': location,
    'area': area,
    'slot': slot.toJson(),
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

/// A home waiting for a leader, with the offers to lead that are free when it is.
class HomeWithLeaders {
  const HomeWithLeaders(this.home, this.leaderOfferIds);

  final HomeOffer home;
  final List<String> leaderOfferIds;
}

/// The ADMIN's view of the volunteers of their church.
class VolunteerBoard {
  const VolunteerBoard({required this.homes, required this.leaders});

  factory VolunteerBoard.fromJson(Map<String, Object?> json) => VolunteerBoard(
    homes: [
      for (final item in json['homes'] as List)
        HomeWithLeaders(
          HomeOffer.fromJson(
            Map<String, Object?>.from((item as Map)['home'] as Map),
          ),
          [for (final id in item['leader_offer_ids'] as List) id as String],
        ),
    ],
    leaders: [
      for (final item in json['leaders'] as List)
        LeaderOffer.fromJson(Map<String, Object?>.from(item as Map)),
    ],
  );

  final List<HomeWithLeaders> homes;
  final List<LeaderOffer> leaders;
}
