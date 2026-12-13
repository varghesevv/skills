import '../../core/strings/app_text.dart';
import 'data/person_repository.dart';

/// "3 places left", "1 place left" or "No limit" (docs/verification.md, "Home group leaders",
/// step 6).
String placesLeft(AppText text, int? places) {
  if (places == null) return text('groups.noLimit');
  return places == 1
      ? text('groups.placeLeft')
      : text('groups.placesLeft', {'count': '$places'});
}

/// The group's name, with the places left when it has a limit.
String groupLabel(AppText text, HomeGroupSummary group) =>
    group.placesLeft == null
    ? group.name
    : '${group.name} · ${placesLeft(text, group.placesLeft)}';
