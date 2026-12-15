import 'strings/app_text.dart';

/// When a home group meets: one day of the week, from a start to a finish time the same day.
/// Everyone choosing a group sees it.
class Meeting {
  const Meeting({required this.day, required this.starts, required this.ends});

  factory Meeting.fromJson(Map<String, Object?> json) => Meeting(
    day: json['day'] as String,
    starts: json['starts'] as String,
    ends: json['ends'] as String,
  );

  /// A meeting from the API, or null when the group has none yet.
  static Meeting? maybe(Object? json) =>
      json is Map ? Meeting.fromJson(Map<String, Object?>.from(json)) : null;

  static const days = [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
  ];

  final String day;
  final String starts; // "19:30" or "19:30:00"
  final String ends;

  Map<String, Object?> toJson() => {'day': day, 'starts': starts, 'ends': ends};

  /// "Thursdays, 19:30 to 21:30".
  String describe(AppText text) => text('meeting.when', {
    'days': text('meeting.days.$day'),
    'starts': clock(starts),
    'ends': clock(ends),
  });
}

/// "19:30" from "19:30:00".
String clock(String time) => time.length >= 5 ? time.substring(0, 5) : time;

final _clock = RegExp(r'^([01]\d|2[0-3]):[0-5]\d$');

/// The meeting a form holds, or the key of the text that says what is missing or wrong.
({Meeting? meeting, String? problem}) checkMeeting(
  String? day,
  String starts,
  String ends,
) {
  final from = starts.trim();
  final until = ends.trim();
  if (day == null || from.isEmpty || until.isEmpty) {
    return (meeting: null, problem: 'meeting.needed');
  }
  if (!_clock.hasMatch(from) || !_clock.hasMatch(until)) {
    return (meeting: null, problem: 'meeting.clock');
  }
  if (until.compareTo(from) <= 0) {
    return (meeting: null, problem: 'meeting.endsFirst');
  }
  return (meeting: Meeting(day: day, starts: from, ends: until), problem: null);
}
