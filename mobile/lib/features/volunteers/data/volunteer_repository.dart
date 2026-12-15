import '../../../core/api/api_client.dart';
import '../../../core/api/parse.dart';
import '../../../core/meeting.dart';
import '../../../core/pin.dart';
import 'volunteer_models.dart';

/// Volunteering to lead or to host, and the ADMIN pairing them (decision D-57).
class VolunteerRepository {
  VolunteerRepository(this._api);

  final ApiClient _api;

  Future<MyVolunteering> mine() async => parseResponse(
    await _api.get('/me/volunteering'),
    MyVolunteering.fromJson,
  );

  /// A SEARCHER or PROVIDER offers to lead, or changes their offer.
  Future<void> offerToLead(
    List<Meeting> availability,
    String area,
    int travelKm, [
    Pin? pin,
  ]) async {
    await _api.put(
      '/me/leader-offer',
      body: {
        'availability': [for (final slot in availability) slot.toJson()],
        'area': area,
        'travel_km': travelKm,
        'pin': pin?.toJson(),
      },
    );
  }

  Future<void> withdrawLeaderOffer() async {
    await _api.delete('/me/leader-offer');
  }

  Future<void> offerHome(HomeOfferDraft home) async {
    await _api.post('/me/home-offers', body: home.toJson());
  }

  /// Withdraws a home, or stops hosting the group that meets there.
  Future<void> withdrawHome(String id) async {
    await _api.delete('/me/home-offers/$id');
  }

  /// The community a pin falls in, or null where none is known (D-59). Anyone may ask.
  Future<String?> communityAt(Pin pin) async {
    final found = await _api.get(
      '/communities/at',
      query: {'lat': '${pin.lat}', 'lng': '${pin.lng}'},
      auth: false,
    );
    return parseResponse(found, (json) => json['community'] as String?);
  }

  /// The outlines of the named communities, for shading them on a map.
  Future<List<CommunityOutline>> communityOutlines(
    Iterable<String> names,
  ) async {
    if (names.isEmpty) return const [];
    final found = await _api.get(
      '/communities/outlines',
      query: {'name': names.toList()},
      auth: false,
    );
    return parseResponse(
      found,
      (json) => [
        for (final item in json['items'] as List)
          CommunityOutline.fromJson(Map<String, Object?>.from(item as Map)),
      ],
    );
  }

  /// The ADMIN's homes waiting for a leader, and the offers to lead.
  Future<VolunteerBoard> board() async =>
      parseResponse(await _api.get('/volunteers'), VolunteerBoard.fromJson);

  /// Starts a group in the home, led by the volunteer. Throws `ApiException` (`offer_closed`,
  /// `leader_unavailable`, `host_not_admitted`, `not_free`, `group_name_taken`). Answers the new
  /// group's name.
  Future<String> pair(
    String leaderOfferId,
    String homeOfferId,
    String day,
    String groupName,
  ) async => parseResponse(
    await _api.post(
      '/volunteers/pair',
      body: {
        'leader_offer_id': leaderOfferId,
        'home_offer_id': homeOfferId,
        'day': day,
        'group_name': groupName,
      },
    ),
    (json) => (json['group'] as Map)['name'] as String,
  );
}
