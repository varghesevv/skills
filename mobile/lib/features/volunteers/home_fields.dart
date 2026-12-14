import 'package:flutter/material.dart';

import '../../core/strings/app_text.dart';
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
  WeekdayTimes();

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
    starts = null;
    ends = null;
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
  }) {
    List<DropdownMenuItem<String>> items(List<String> times, String? chosen) =>
        [
          for (final time in {...times, ?chosen}.toList()..sort())
            DropdownMenuItem(value: time, child: Text(time)),
        ];
    return [
      Text(legend, style: Theme.of(context).textTheme.titleSmall),
      if (hint != null)
        Text(hint, style: Theme.of(context).textTheme.bodySmall),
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
      DropdownButtonFormField<String>(
        key: Key('$prefix-starts-$generation'),
        initialValue: starts,
        decoration: InputDecoration(labelText: text('meeting.starts')),
        hint: Text(text('meeting.chooseTime')),
        items: items(startTimes, starts),
        onChanged: (value) {
          starts = value;
          onChanged();
        },
      ),
      DropdownButtonFormField<String>(
        key: Key('$prefix-ends-$generation'),
        initialValue: ends,
        decoration: InputDecoration(
          labelText: text('meeting.ends'),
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
    ];
  }
}

/// The fields of a home offer, also asked when joining (decision D-57).
class HomeFields {
  HomeFields();

  final location = TextEditingController();
  final area = TextEditingController();
  final when = WeekdayTimes();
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
    );
  }

  void clear() {
    location.clear();
    area.clear();
    capacity.text = '10';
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
      keyboardType: TextInputType.url,
      decoration: InputDecoration(
        labelText: text('volunteer.home.location'),
        helperText: text('volunteer.home.locationHint'),
        helperMaxLines: 4,
      ),
      onChanged: (_) => onChanged(),
    ),
    TextField(
      key: const Key('home-area'),
      controller: area,
      maxLength: 120,
      decoration: InputDecoration(
        labelText: text('volunteer.home.area'),
        helperText: text('volunteer.home.areaHint'),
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
    ),
    TextField(
      key: const Key('home-capacity'),
      controller: capacity,
      maxLength: 4,
      keyboardType: TextInputType.number,
      decoration: InputDecoration(
        labelText: text('volunteer.home.capacity'),
        helperText: text('volunteer.home.capacityHint'),
        helperMaxLines: 3,
        errorText: capacityValid ? null : text('volunteer.home.capacityError'),
      ),
      onChanged: (_) => onChanged(),
    ),
  ];
}
