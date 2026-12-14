/// One label of the catalogue (`GET /labels`): a skill, language, timing or skill level.
class Label {
  const Label({
    required this.id,
    required this.name,
    required this.type,
    required this.isActive,
  });

  factory Label.fromJson(Map<String, Object?> json) => Label(
    id: json['id'] as String,
    name: json['label_name'] as String,
    type: json['label_type'] as String,
    isActive: (json['is_active'] as bool?) ?? true,
  );

  final String id;
  final String name;
  final String type; // skill | language | timing | skill_level
  final bool isActive;
}

/// A label the freelancer has chosen, with the level for a skill.
class ProfileLabel {
  const ProfileLabel({required this.label, required this.level});

  factory ProfileLabel.fromJson(Map<String, Object?> json) => ProfileLabel(
    label: Label.fromJson(Map<String, Object?>.from(json['label'] as Map)),
    level: json['level'] == null
        ? null
        : Label.fromJson(Map<String, Object?>.from(json['level'] as Map)),
  );

  final Label label;
  final Label? level;
}

/// One entry of `PUT /freelancers/me/labels`. A level only goes with a skill.
class LabelSelection {
  const LabelSelection({required this.labelId, this.levelId});

  final String labelId;
  final String? levelId;

  Map<String, Object?> toJson() => {
    'label_id': labelId,
    'level_label_id': levelId,
  };
}

const _levelOrder = ['standard', 'high', 'expert'];

/// Standard, High, Expert first, in that order; any other level after them, by name. Port of
/// `sortLevels` in the web app, so both show the same order.
List<Label> sortLevels(List<Label> levels) {
  int rank(Label label) {
    final known = _levelOrder.indexOf(label.name.toLowerCase());
    return known == -1 ? _levelOrder.length : known;
  }

  final sorted = [...levels];
  sorted.sort((a, b) {
    final byRank = rank(a).compareTo(rank(b));
    return byRank != 0
        ? byRank
        : a.name.toLowerCase().compareTo(b.name.toLowerCase());
  });
  return sorted;
}

/// A skill a provider suggested, waiting for the OWNER (D-63).
class SkillSuggestion {
  const SkillSuggestion({required this.id, required this.name});

  factory SkillSuggestion.fromJson(Map<String, Object?> json) =>
      SkillSuggestion(id: json['id']! as String, name: json['name']! as String);

  final String id;
  final String name;
}
