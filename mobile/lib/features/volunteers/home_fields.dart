import 'package:flutter/material.dart';

import '../../core/pin.dart';
import '../../core/strings/app_text.dart';
import '../../shared/widgets/maps.dart';
import 'data/volunteer_models.dart';

/// The address Google Maps opens for a home: the link itself when one was given.
Uri mapAddress(String location) {
  final text = location.trim();
  if (text.startsWith('https://') || text.startsWith('http://')) {
    return Uri.parse(text);
  }
  return Uri.https('www.google.com', '/maps/search/', {
    'api': '1',
    'query': text,
  });
}

/// Every half hour from one hour to another, both included: "18:00", "18:30", ...
List<String> halfHours(int from, int to) => [
  for (var minutes = from * 60; minutes <= to * 60; minutes += 30)
    '${(minutes ~/ 60).toString().padLeft(2, '0')}:${minutes % 60 == 0 ? '00' : '30'}',
];

/// Monday to Friday tick boxes, then one start and finish, each a half-hour list of evening
/// times: when a leader or a home is free (decisions D-57, D-58).
class WeekdayTimes {
  /// [opens] and [closes], when given, are the times shown before any is chosen.
  WeekdayTimes({this.opens, this.closes}) : starts = opens, ends = closes;

  final String? opens;
  final String? closes;

  static const weekdays = [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
  ];
  static final startTimes = halfHours(18, 21);
  static final endTimes = halfHours(19, 22);

  final Set<String> days = {};
  String? starts;
  String? ends;
  String? problem;

  /// The days ticked, in the order of the week.
  List<String> get ticked => weekdays.where(days.contains).toList();

  /// Sets [problem] and answers whether the days and times can be sent.
  bool check() {
    final from = starts;
    final until = ends;
    problem = ticked.isEmpty || from == null || until == null
        ? 'volunteer.timeNeeded'
        : until.compareTo(from) <= 0
        ? 'meeting.endsFirst'
        : null;
    return problem == null;
  }

  void clear() {
    days.clear();
    starts = opens;
    ends = closes;
    problem = null;
  }

  /// Shows a time already offered, keeping it even when it is not on the half-hour lists.
  void show(Iterable<String> offered, String from, String until) {
    days
      ..clear()
      ..addAll(offered);
    starts = from;
    ends = until;
  }

  List<Widget> build(
    BuildContext context,
    AppText text, {
    required String prefix,
    required String legend,
    String? hint,
    required int generation,
    required VoidCallback onChanged,
    String? startsLabel,
    String? endsLabel,
    List<Widget> after = const [],
    bool boxed = false,
  }) {
    List<DropdownMenuItem<String>> items(List<String> times, String? chosen) =>
        [
          for (final time in {...times, ?chosen}.toList()..sort())
            DropdownMenuItem(value: time, child: Text(time)),
        ];
    final dayBoxes = [
      for (final day in weekdays)
        CheckboxListTile(
          key: Key('$prefix-$day'),
          contentPadding: EdgeInsets.zero,
          dense: true,
          controlAffinity: ListTileControlAffinity.leading,
          value: days.contains(day),
          title: Text(text('meeting.day.$day')),
          onChanged: (on) {
            on == true ? days.add(day) : days.remove(day);
            onChanged();
          },
        ),
    ];
    final times = [
      DropdownButtonFormField<String>(
        key: Key('$prefix-starts-$generation'),
        isExpanded: true,
        initialValue: starts,
        decoration: InputDecoration(
          labelText: startsLabel ?? text('meeting.starts'),
        ),
        hint: Text(text('meeting.chooseTime')),
        items: items(startTimes, starts),
        onChanged: (value) {
          starts = value;
          onChanged();
        },
      ),
      DropdownButtonFormField<String>(
        key: Key('$prefix-ends-$generation'),
        isExpanded: true,
        initialValue: ends,
        decoration: InputDecoration(
          labelText: endsLabel ?? text('meeting.ends'),
          errorText: problem == null ? null : text(problem!),
          errorMaxLines: 3,
        ),
        hint: Text(text('meeting.chooseTime')),
        items: items(endTimes, ends),
        onChanged: (value) {
          ends = value;
          onChanged();
        },
      ),
      ...after,
    ];
    final title = Text(legend, style: Theme.of(context).textTheme.titleSmall);
    final hintText = hint == null
        ? null
        : Text(hint, style: Theme.of(context).textTheme.bodySmall);
    if (!boxed) {
      return [title, ?hintText, ...dayBoxes, ...times];
    }
    // As on the web: one panel, the days beside the times, each in its own box.
    final scheme = Theme.of(context).colorScheme;
    // Material, not a coloured box, so the tick boxes still show their ink.
    Widget panel(
      Color color,
      double radius,
      EdgeInsets padding,
      Widget child,
    ) => Material(
      color: color,
      shape: RoundedRectangleBorder(
        side: BorderSide(color: scheme.outlineVariant),
        borderRadius: BorderRadius.circular(radius),
      ),
      child: Padding(padding: padding, child: child),
    );
    Widget box(List<Widget> children) => panel(
      scheme.surface,
      8,
      const EdgeInsets.all(8),
      Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: children,
      ),
    );
    return [
      Padding(
        key: Key('$prefix-when'),
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: panel(
          scheme.surfaceContainerLow,
          12,
          const EdgeInsets.all(12),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              title,
              ?hintText,
              const SizedBox(height: 8),
              // Side by side where they fit; on a narrow screen or with large text, the days
              // above the times.
              LayoutBuilder(
                builder: (context, room) =>
                    room.maxWidth / MediaQuery.textScalerOf(context).scale(1) <
                        330
                    ? Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          box(dayBoxes),
                          const SizedBox(height: 8),
                          box(times),
                        ],
                      )
                    : Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(child: box(dayBoxes)),
                          const SizedBox(width: 8),
                          Expanded(child: box(times)),
                        ],
                      ),
              ),
            ],
          ),
        ),
      ),
    ];
  }
}

/// A number with a − and a + button either side; the number can also be typed.
class Counter extends StatelessWidget {
  const Counter({
    super.key,
    required this.name,
    required this.label,
    required this.controller,
    required this.min,
    required this.max,
    required this.onChanged,
    required this.text,
    this.error,
  });

  final AppText text;
  final String name;
  final String label;
  final TextEditingController controller;
  final int min;
  final int max;
  final VoidCallback onChanged;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final now = int.tryParse(controller.text.trim());
    void step(int by) {
      controller.text = ((now ?? min) + by).clamp(min, max).toString();
      onChanged();
    }

    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: Theme.of(context).textTheme.labelLarge),
          const SizedBox(height: 4),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              IconButton.outlined(
                key: Key('$name-less'),
                tooltip: text('common.less', {'what': label}),
                onPressed: now != null && now <= min ? null : () => step(-1),
                icon: const Icon(Icons.remove),
              ),
              SizedBox(
                // Wider with larger text, so the number still fits.
                width: MediaQuery.textScalerOf(context).scale(56),
                child: Semantics(
                  label: label,
                  child: TextField(
                    key: Key(name),
                    controller: controller,
                    textAlign: TextAlign.center,
                    maxLength: 4,
                    keyboardType: TextInputType.number,
                    decoration: InputDecoration(counterText: '', isDense: true),
                    onChanged: (_) => onChanged(),
                  ),
                ),
              ),
              IconButton.outlined(
                key: Key('$name-more'),
                tooltip: text('common.more', {'what': label}),
                onPressed: now != null && now >= max ? null : () => step(1),
                icon: const Icon(Icons.add),
              ),
            ],
          ),
          if (error != null)
            Text(
              error!,
              style: TextStyle(color: Theme.of(context).colorScheme.error),
            ),
        ],
      ),
    );
  }
}

/// Fills in an area from a dropped pin: the community it falls in, unless the person typed their
/// own area (an empty one, or one the last pin filled in, is replaced). Only the latest pin counts.
class AreaFromPin {
  AreaFromPin(this.lookUp);

  /// The community a pin falls in, or null (the person then types their area).
  final Future<String?> Function(Pin pin) lookUp;

  /// The area the last pin filled in.
  String filled = '';
  int _asked = 0;

  void drop(Pin pin, TextEditingController area, VoidCallback onChanged) {
    if (area.text.trim().isNotEmpty && area.text != filled) return;
    final ask = ++_asked;
    lookUp(pin).then((community) {
      if (community == null || ask != _asked) return;
      filled = community;
      area.text = community;
      onChanged();
    }, onError: (_) {});
  }
}

/// The fields of a home offer, also asked when joining (decision D-57).
class HomeFields {
  HomeFields(Future<String?> Function(Pin pin) lookUp)
    : named = AreaFromPin(lookUp);

  final AreaFromPin named;

  /// The home on the map (optional, D-59).
  Pin? pin;

  final location = TextEditingController();
  final area = TextEditingController();
  // Offered unless the host changes them.
  final when = WeekdayTimes(opens: '20:00', closes: '22:00');
  // 10 is offered; the host may change it (1 to 1000).
  final capacity = TextEditingController(text: '10');
  int generation = 0; // a new key clears the times after an answer

  bool get capacityValid {
    final holds = int.tryParse(capacity.text.trim());
    return holds != null && holds >= 1 && holds <= 1000;
  }

  bool get filled =>
      location.text.trim().isNotEmpty &&
      area.text.trim().length >= 2 &&
      capacityValid;

  /// The home to send, or null when the days or times are missing or wrong (the problem is then
  /// shown).
  HomeOfferDraft? check() {
    if (!when.check() || !filled) return null;
    return HomeOfferDraft(
      location: location.text.trim(),
      area: area.text.trim(),
      days: when.ticked,
      starts: when.starts!,
      ends: when.ends!,
      capacity: int.parse(capacity.text.trim()),
      pin: pin,
    );
  }

  void clear() {
    location.clear();
    area.clear();
    capacity.text = '10';
    pin = null;
    named.filled = '';
    when.clear();
    generation++;
  }

  void dispose() {
    location.dispose();
    area.dispose();
    capacity.dispose();
  }

  List<Widget> build(
    BuildContext context,
    AppText text, {
    required VoidCallback onChanged,
  }) => [
    TextField(
      key: const Key('home-location'),
      controller: location,
      maxLength: 500,
      keyboardType: TextInputType.streetAddress,
      decoration: InputDecoration(
        labelText: text('volunteer.home.location'),
        helperText: text('volunteer.home.locationHint'),
        helperMaxLines: 4,
      ),
      onChanged: (_) => onChanged(),
    ),
    Text(
      text('volunteer.home.pinHint'),
      style: Theme.of(context).textTheme.bodySmall,
    ),
    const SizedBox(height: 4),
    PinMap(
      key: const Key('home-pin'),
      label: text('volunteer.home.pin'),
      pin: pin,
      onChanged: (dropped) {
        pin = dropped;
        onChanged();
        named.drop(dropped, area, onChanged);
      },
    ),
    const SizedBox(height: 12),
    TextField(
      key: const Key('home-area'),
      controller: area,
      maxLength: 120,
      decoration: InputDecoration(
        labelText: text('volunteer.home.area'),
        helperText: area.text.isNotEmpty && area.text == named.filled
            ? text('volunteer.home.areaFromPin')
            : text('volunteer.home.areaHint'),
        helperMaxLines: 4,
      ),
      onChanged: (_) => onChanged(),
    ),
    ...when.build(
      context,
      text,
      prefix: 'home',
      legend: text('volunteer.home.when'),
      hint: text('volunteer.home.whenHint'),
      generation: generation,
      onChanged: onChanged,
      startsLabel: text('volunteer.home.earliest'),
      endsLabel: text('volunteer.home.latest'),
      boxed: true,
      after: [
        Counter(
          name: 'home-capacity',
          label: text('volunteer.home.capacity'),
          controller: capacity,
          min: 1,
          max: 1000,
          error: capacityValid ? null : text('volunteer.home.capacityError'),
          onChanged: onChanged,
          text: text,
        ),
      ],
    ),
  ];
}
