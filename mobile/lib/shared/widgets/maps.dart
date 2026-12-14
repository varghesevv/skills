import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../../core/pin.dart';

/// Dubai, where a map opens when it has nothing to show yet.
const dubai = Pin(25.2048, 55.2708);

/// Tests draw no tiles: they would fetch them from the internet.
bool showMapTiles = !Platform.environment.containsKey('FLUTTER_TEST');

/// The colour of a home, a leader or a group on a map, as on the web.
Color pinColour(BuildContext context, String kind) => switch (kind) {
  'leader' => const Color(0xFFB45309),
  'group' => const Color(0xFF047857),
  _ => Theme.of(context).colorScheme.primary,
};

LatLng _at(Pin pin) => LatLng(pin.lat, pin.lng);

List<Widget> _base() => [
  if (showMapTiles)
    TileLayer(
      urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      userAgentPackageName: 'com.example.skills',
    ),
];

Widget _attribution() => const Align(
  alignment: Alignment.bottomRight,
  child: ColoredBox(
    color: Color(0xCCFFFFFF),
    child: Padding(
      padding: EdgeInsets.symmetric(horizontal: 4, vertical: 2),
      child: Text(
        '© OpenStreetMap contributors',
        style: TextStyle(fontSize: 10, color: Colors.black87),
      ),
    ),
  ),
);

Widget _frame(BuildContext context, String label, Widget map, double height) =>
    Semantics(
      label: label,
      container: true,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: Theme.of(context).colorScheme.surfaceContainerHigh,
          ),
          child: SizedBox(height: height, child: map),
        ),
      ),
    );

Widget _dot(Color colour, {double size = 22}) => Icon(
  Icons.location_on,
  color: colour,
  size: size,
  shadows: const [Shadow(color: Colors.white, blurRadius: 3)],
);

/// One pin: the person taps the map to put it there (or [readOnly] only shows it).
class PinMap extends StatelessWidget {
  const PinMap({
    super.key,
    required this.label,
    required this.pin,
    this.onChanged,
    this.kind = 'home',
    this.height = 220,
  });

  final String label;
  final Pin? pin;
  final String kind;
  final double height;

  /// Null shows the pin and lets nobody move it.
  final void Function(Pin pin)? onChanged;

  @override
  Widget build(BuildContext context) {
    final at = pin;
    return _frame(
      context,
      label,
      FlutterMap(
        // A new pin from outside (a saved one loaded) centres the map on it.
        key: ValueKey(onChanged == null ? at : null),
        options: MapOptions(
          initialCenter: _at(at ?? dubai),
          initialZoom: at == null ? 11 : 15,
          interactionOptions: const InteractionOptions(
            flags: InteractiveFlag.all & ~InteractiveFlag.rotate,
          ),
          onTap: onChanged == null
              ? null
              : (_, point) => onChanged!(Pin(point.latitude, point.longitude)),
        ),
        children: [
          ..._base(),
          if (at != null)
            MarkerLayer(
              markers: [
                Marker(
                  point: _at(at),
                  width: 36,
                  height: 36,
                  alignment: Alignment.topCenter,
                  child: _dot(pinColour(context, kind), size: 36),
                ),
              ],
            ),
          _attribution(),
        ],
      ),
      height,
    );
  }
}

/// A place on the ADMIN's map.
class Place {
  const Place(this.kind, this.pin, this.name);

  /// home, leader or group.
  final String kind;
  final Pin pin;
  final String name;
}

/// The ADMIN's map: open homes, open leaders and groups, each at its exact pin, with a key.
class PlacesMap extends StatelessWidget {
  const PlacesMap({
    super.key,
    required this.label,
    required this.places,
    required this.keyNames,
  });

  final String label;
  final List<Place> places;

  /// The words for each kind, for the key under the map.
  final Map<String, String> keyNames;

  @override
  Widget build(BuildContext context) {
    final points = [for (final place in places) _at(place.pin)];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _frame(
          context,
          label,
          FlutterMap(
            options: MapOptions(
              initialCenter: _at(dubai),
              initialZoom: 10,
              initialCameraFit: points.length > 1
                  ? CameraFit.coordinates(
                      coordinates: points,
                      padding: const EdgeInsets.all(32),
                      maxZoom: 14,
                    )
                  : null,
              interactionOptions: const InteractionOptions(
                flags: InteractiveFlag.all & ~InteractiveFlag.rotate,
              ),
            ),
            children: [
              ..._base(),
              MarkerLayer(
                markers: [
                  for (final place in places)
                    Marker(
                      point: _at(place.pin),
                      width: 28,
                      height: 28,
                      alignment: Alignment.topCenter,
                      child: Tooltip(
                        message: place.name,
                        child: _dot(pinColour(context, place.kind), size: 28),
                      ),
                    ),
                ],
              ),
              _attribution(),
            ],
          ),
          260,
        ),
        const SizedBox(height: 4),
        Wrap(
          spacing: 12,
          children: [
            for (final entry in keyNames.entries)
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _dot(pinColour(context, entry.key), size: 16),
                  const SizedBox(width: 2),
                  Text(entry.value),
                ],
              ),
          ],
        ),
      ],
    );
  }
}

/// A shaded community and what its label says.
class Shade {
  const Shade(this.outline, this.label);

  final CommunityOutline outline;
  final String label;
}

/// The map for choosing a group: each community with a group is shaded and labelled, and no pin
/// is ever shown, so nobody's home is pointed out (D-59).
class CommunityMap extends StatelessWidget {
  const CommunityMap({super.key, required this.label, required this.shades});

  final String label;
  final List<Shade> shades;

  @override
  Widget build(BuildContext context) {
    final accent = Theme.of(context).colorScheme.primary;
    final points = [
      for (final shade in shades)
        for (final polygon in shade.outline.polygons)
          for (final point in polygon.first) _at(point),
    ];
    return _frame(
      context,
      '$label. ${shades.map((s) => s.label).join('. ')}',
      FlutterMap(
        options: MapOptions(
          initialCenter: _at(dubai),
          initialZoom: 10,
          initialCameraFit: points.isEmpty
              ? null
              : CameraFit.coordinates(
                  coordinates: points,
                  padding: const EdgeInsets.all(40),
                  maxZoom: 14,
                ),
          interactionOptions: const InteractionOptions(
            flags: InteractiveFlag.all & ~InteractiveFlag.rotate,
          ),
        ),
        children: [
          ..._base(),
          PolygonLayer(
            polygons: [
              for (final shade in shades)
                for (final polygon in shade.outline.polygons)
                  Polygon(
                    points: [for (final p in polygon.first) _at(p)],
                    holePointsList: [
                      for (final hole in polygon.skip(1))
                        [for (final p in hole) _at(p)],
                    ],
                    color: accent.withValues(alpha: 0.3),
                    borderColor: accent,
                    borderStrokeWidth: 2,
                  ),
            ],
          ),
          MarkerLayer(
            markers: [
              for (final shade in shades)
                if (shade.outline.polygons.isNotEmpty)
                  Marker(
                    point: _middle(shade.outline.polygons.first.first),
                    width: 180,
                    height: 28,
                    alignment: Alignment.topCenter,
                    child: Center(
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(4),
                          boxShadow: const [
                            BoxShadow(color: Colors.black26, blurRadius: 2),
                          ],
                        ),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 2,
                          ),
                          child: Text(
                            shade.label,
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: Colors.black87,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ),
                    ),
                  ),
            ],
          ),
          _attribution(),
        ],
      ),
      260,
    );
  }
}

/// The middle of a ring's bounding box: where its label goes.
LatLng _middle(List<Pin> ring) {
  var south = 90.0, north = -90.0, west = 180.0, east = -180.0;
  for (final p in ring) {
    if (p.lat < south) south = p.lat;
    if (p.lat > north) north = p.lat;
    if (p.lng < west) west = p.lng;
    if (p.lng > east) east = p.lng;
  }
  return LatLng((south + north) / 2, (west + east) / 2);
}
