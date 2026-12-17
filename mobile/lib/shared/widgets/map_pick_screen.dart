import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';

import '../../core/providers.dart';
import 'maps.dart' show showMapTiles;

/// A pin, and the radius around it when the screen asks for one.
class MapPick {
  const MapPick({required this.point, this.radiusKm});

  final LatLng point;
  final double? radiusKm;
}

/// What the screen returns: a new pick, or that the person removed the pin. Popping with nothing
/// (the back button) keeps what was there.
sealed class MapPickResult {
  const MapPickResult();
}

class MapPicked extends MapPickResult {
  const MapPicked(this.pick);
  final MapPick pick;
}

class MapCleared extends MapPickResult {
  const MapCleared();
}

/// Where the map opens when nothing is chosen yet: Dubai.
const defaultCentre = LatLng(25.2048, 55.2708);

/// Six decimals is about 10 cm, more than enough.
double roundCoord(double value) => (value * 1e6).roundToDouble() / 1e6;

/// A full-screen OpenStreetMap map: tap to drop the pin; with [withRadius], a slider
/// chooses one of [radiusChoicesKm] as the distance and the circle shows it.
class MapPickScreen extends ConsumerStatefulWidget {
  const MapPickScreen({
    super.key,
    required this.title,
    this.initial,
    this.withRadius = false,
    this.radiusLabelKey = 'map.within',
  });

  final String title;
  final MapPick? initial;
  final bool withRadius;

  /// The text above the slider, with {km}.
  final String radiusLabelKey;

  /// The distances a searcher can choose, in km (story S115), the same as on the web and the API.
  static const radiusChoicesKm = [5.0, 10.0, 25.0, 50.0, 100.0];
  static const defaultKm = 10.0;

  @override
  ConsumerState<MapPickScreen> createState() => _MapPickScreenState();
}

class _MapPickScreenState extends ConsumerState<MapPickScreen> {
  late LatLng? _point = widget.initial?.point;
  late double _km =
      MapPickScreen.radiusChoicesKm.contains(widget.initial?.radiusKm)
      ? widget.initial!.radiusKm!
      : MapPickScreen.defaultKm;

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final colours = Theme.of(context).colorScheme;
    final point = _point;
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title),
        actions: [
          if (widget.initial != null)
            TextButton(
              key: const Key('map-clear'),
              onPressed: () => Navigator.of(context).pop(const MapCleared()),
              child: Text(text('map.clear')),
            ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: FlutterMap(
              options: MapOptions(
                initialCenter: point ?? defaultCentre,
                initialZoom: point == null ? 10 : 12,
                onTap: (_, at) => setState(
                  () => _point = LatLng(
                    roundCoord(at.latitude),
                    roundCoord(at.longitude),
                  ),
                ),
              ),
              children: [
                if (showMapTiles)
                  TileLayer(
                    urlTemplate:
                        'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                    userAgentPackageName: 'com.example.skills',
                  ),
                if (point != null && widget.withRadius && _km > 0)
                  CircleLayer(
                    circles: [
                      CircleMarker(
                        point: point,
                        radius: _km * 1000,
                        useRadiusInMeter: true,
                        color: colours.primary.withValues(alpha: 0.12),
                        borderColor: colours.primary,
                        borderStrokeWidth: 1,
                      ),
                    ],
                  ),
                if (point != null)
                  MarkerLayer(
                    markers: [
                      Marker(
                        point: point,
                        width: 40,
                        height: 40,
                        alignment: Alignment.topCenter,
                        child: Icon(
                          Icons.location_pin,
                          size: 40,
                          color: colours.primary,
                        ),
                      ),
                    ],
                  ),
                SimpleAttributionLayer(
                  builder: (_) => const Text('© OpenStreetMap contributors'),
                ),
              ],
            ),
          ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    point == null ? text('map.tapToPin') : text('map.pinSet'),
                  ),
                  if (widget.withRadius) ...[
                    const SizedBox(height: 8),
                    Text(
                      text(widget.radiusLabelKey, {
                        'km': _km.round().toString(),
                      }),
                    ),
                    // A slider that stops only at the five distances.
                    Slider(
                      key: const Key('map-radius'),
                      value: MapPickScreen.radiusChoicesKm
                          .indexOf(_km)
                          .toDouble(),
                      max: MapPickScreen.radiusChoicesKm.length - 1.0,
                      divisions: MapPickScreen.radiusChoicesKm.length - 1,
                      label: '${_km.round()} km',
                      onChanged: (v) => setState(
                        () => _km = MapPickScreen.radiusChoicesKm[v.round()],
                      ),
                    ),
                  ],
                  FilledButton(
                    key: const Key('map-done'),
                    onPressed: point == null
                        ? null
                        : () => Navigator.of(context).pop(
                            MapPicked(
                              MapPick(
                                point: point,
                                radiusKm: widget.withRadius ? _km : null,
                              ),
                            ),
                          ),
                    child: Text(text('map.done')),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
