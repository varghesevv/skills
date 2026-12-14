import 'package:flutter/material.dart';

import '../../core/meeting.dart';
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

/// The fields of one weekly time: a day, and a start and finish on the 24-hour clock.
class SlotFields {
  SlotFields();

  String? day;
  final starts = TextEditingController();
  final ends = TextEditingController();
  String? problem;

  ({Meeting? meeting, String? problem}) check() =>
      checkMeeting(day, starts.text, ends.text);

  void clear() {
    day = null;
    starts.clear();
    ends.clear();
    problem = null;
  }

  void dispose() {
    starts.dispose();
    ends.dispose();
  }

  List<Widget> build(
    AppText text, {
    required String prefix,
    required int generation,
    required VoidCallback onChanged,
  }) => [
    DropdownButtonFormField<String>(
      key: Key('$prefix-day-$generation'),
      initialValue: day,
      decoration: InputDecoration(labelText: text('meeting.day')),
      hint: Text(text('meeting.chooseDay')),
      items: [
        for (final d in Meeting.days)
          DropdownMenuItem(value: d, child: Text(text('meeting.day.$d'))),
      ],
      onChanged: (value) {
        day = value;
        onChanged();
      },
    ),
    TextField(
      key: Key('$prefix-starts'),
      controller: starts,
      maxLength: 5,
      keyboardType: TextInputType.datetime,
      decoration: InputDecoration(
        labelText: text('meeting.starts'),
        helperText: text('meeting.clockHint'),
      ),
      onChanged: (_) => onChanged(),
    ),
    TextField(
      key: Key('$prefix-ends'),
      controller: ends,
      maxLength: 5,
      keyboardType: TextInputType.datetime,
      decoration: InputDecoration(
        labelText: text('meeting.ends'),
        helperText: text('meeting.clockHint'),
        errorText: problem == null ? null : text(problem!),
        errorMaxLines: 3,
      ),
      onChanged: (_) => onChanged(),
    ),
  ];
}

/// The fields of a home offer, also asked when joining (decision D-57).
class HomeFields {
  HomeFields();

  final location = TextEditingController();
  final area = TextEditingController();
  final slot = SlotFields();
  // 10 is offered; the host may change it (1 to 1000).
  final capacity = TextEditingController(text: '10');
  int generation = 0; // a new key clears the day after an answer

  bool get capacityValid {
    final holds = int.tryParse(capacity.text.trim());
    return holds != null && holds >= 1 && holds <= 1000;
  }

  bool get filled =>
      location.text.trim().isNotEmpty &&
      area.text.trim().length >= 2 &&
      capacityValid;

  /// The home to send, or null when the time is missing or wrong (its problem is then shown).
  HomeOfferDraft? check() {
    final when = slot.check();
    slot.problem = when.problem;
    final meeting = when.meeting;
    if (meeting == null || !filled) return null;
    return HomeOfferDraft(
      location: location.text.trim(),
      area: area.text.trim(),
      slot: meeting,
      capacity: int.parse(capacity.text.trim()),
    );
  }

  void clear() {
    location.clear();
    area.clear();
    capacity.text = '10';
    slot.clear();
    generation++;
  }

  void dispose() {
    location.dispose();
    area.dispose();
    capacity.dispose();
    slot.dispose();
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
    Text(
      text('volunteer.home.when'),
      style: Theme.of(context).textTheme.titleSmall,
    ),
    ...slot.build(
      text,
      prefix: 'home',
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
