/// A point on the map: where a home, a leader or a group is (decision D-59). Seen only by the
/// people who may see the address it stands for (docs/verification.md).
class Pin {
  const Pin(this.lat, this.lng);

  static Pin? fromJson(Object? json) {
    if (json == null) return null;
    final map = Map<String, Object?>.from(json as Map);
    return Pin((map['lat'] as num).toDouble(), (map['lng'] as num).toDouble());
  }

  final double lat;
  final double lng;

  Map<String, Object?> toJson() => {'lat': lat, 'lng': lng};

  @override
  bool operator ==(Object other) =>
      other is Pin && other.lat == lat && other.lng == lng;

  @override
  int get hashCode => Object.hash(lat, lng);
}

/// The outline of a community, as rings of (lng, lat) pairs: the first ring of each polygon is its
/// edge, any others are holes.
class CommunityOutline {
  const CommunityOutline(this.name, this.polygons);

  factory CommunityOutline.fromJson(Map<String, Object?> json) =>
      CommunityOutline(json['name'] as String, [
        for (final polygon in json['polygons'] as List)
          [
            for (final ring in polygon as List)
              [
                for (final point in ring as List)
                  Pin(
                    ((point as List)[1] as num).toDouble(),
                    (point[0] as num).toDouble(),
                  ),
              ],
          ],
      ]);

  final String name;
  final List<List<List<Pin>>> polygons;
}
