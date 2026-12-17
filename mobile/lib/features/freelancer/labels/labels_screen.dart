import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/providers.dart';
import '../../../core/strings/app_text.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/message_banner.dart';
import '../data/freelancer_profile.dart';
import '../data/label.dart';
import '../freelancer_providers.dart';

const _groups = [
  ('skill', 'labels.skill'),
  ('language', 'labels.language'),
  ('timing', 'labels.timing'),
];
const allLabelKinds = ['skill', 'language', 'timing'];

/// Choose skills (with a level), languages and timings: the screen of a searcher who has asked
/// to offer their skills. A provider chooses them on their profile, a panel for each kind.
class FreelancerLabelsScreen extends ConsumerWidget {
  const FreelancerLabelsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = ref.watch(appTextProvider);
    final profile = ref.watch(freelancerProfileProvider);
    final catalog = ref.watch(labelCatalogProvider);
    return Scaffold(
      appBar: AppBar(title: Text(text('labels.title'))),
      body: SafeArea(
        child: AsyncView<FreelancerProfile>(
          value: profile,
          onRetry: () => ref.invalidate(freelancerProfileProvider),
          builder: (me) => AsyncView<List<Label>>(
            value: catalog,
            onRetry: () => ref.invalidate(labelCatalogProvider),
            builder: (labels) => ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Text(text('labels.lead')),
                const SizedBox(height: 16),
                LabelsForm(key: ValueKey(me.id), profile: me, labels: labels),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The ticks of some kinds of label, with their own Save. Saving replaces every label, so the
/// kinds not shown here go back as they were last saved.
class LabelsForm extends ConsumerStatefulWidget {
  const LabelsForm({
    super.key,
    required this.profile,
    required this.labels,
    this.kinds = allLabelKinds,
    this.saveKey = const Key('labels-save'),
  });

  final FreelancerProfile profile;
  final List<Label> labels;
  final List<String> kinds;
  final Key saveKey;

  @override
  ConsumerState<LabelsForm> createState() => _LabelsFormState();
}

class _LabelsFormState extends ConsumerState<LabelsForm> {
  /// label id -> chosen level id (or null)
  late final Map<String, String?> _selection;
  String? _formError;
  bool _busy = false;
  bool _saved = false;

  /// Standard, High, Expert first: every skill has one, the first until another is chosen.
  late final List<Label> _levels = sortLevels([
    for (final l in widget.labels)
      if (l.type == 'skill_level') l,
  ]);

  String? get _firstLevel => _levels.isEmpty ? null : _levels.first.id;

  /// One level for the provider's skill (D-64): the one most of their saved skills have.
  late String? _level;

  bool _shown(String? type) => widget.kinds.contains(type);

  bool _isSkill(String id) =>
      widget.labels.any((l) => l.id == id && l.type == 'skill');

  @override
  void initState() {
    super.initState();
    // A label an admin has since switched off cannot be saved again, so it is dropped here.
    final active = {for (final label in widget.labels) label.id};
    _selection = {
      for (final item in widget.profile.labels)
        if (active.contains(item.label.id) && _shown(item.label.type))
          // A level belongs to a skill only; a skill without one starts at the first level.
          item.label.id: item.label.type == 'skill'
              ? (item.level != null && active.contains(item.level!.id)
                    ? item.level!.id
                    : _firstLevel)
              : null,
    };
    final counts = <String, int>{};
    for (final entry in _selection.entries) {
      if (_isSkill(entry.key) && entry.value != null) {
        counts[entry.value!] = (counts[entry.value!] ?? 0) + 1;
      }
    }
    _level = _firstLevel;
    var most = 0;
    for (final level in _levels) {
      if ((counts[level.id] ?? 0) > most) {
        _level = level.id;
        most = counts[level.id]!;
      }
    }
  }

  void _toggle(String id, bool checked) => setState(() {
    _saved = false;
    // A provider offers one skill (D-64): ticking a skill unticks any other.
    if (checked && _isSkill(id)) {
      _selection.removeWhere((key, _) => _isSkill(key));
    }
    if (checked) {
      _selection[id] = _isSkill(id) ? _level : null;
    } else {
      _selection.remove(id);
    }
  });

  void _setLevel(String? level) => setState(() {
    _saved = false;
    _level = (level == null || level.isEmpty) ? null : level;
  });

  Future<void> _save() async {
    setState(() {
      _busy = true;
      _formError = null;
      _saved = false;
    });
    try {
      // The kinds saved from other panels go back as they were last saved.
      final current =
          ref.read(freelancerProfileProvider).value ?? widget.profile;
      final active = {for (final label in widget.labels) label.id};
      // In the catalogue's order, so the request is the same for the same choice.
      final selection = [
        for (final label in widget.labels)
          if (_selection.containsKey(label.id))
            LabelSelection(
              labelId: label.id,
              // Every skill is saved at the one level chosen below the skills.
              levelId: label.type == 'skill' ? _level : _selection[label.id],
            ),
        for (final item in current.labels)
          if (!_shown(item.label.type) && active.contains(item.label.id))
            LabelSelection(
              labelId: item.label.id,
              levelId: item.level != null && active.contains(item.level!.id)
                  ? item.level!.id
                  : null,
            ),
      ];
      await ref.read(freelancerRepositoryProvider).replaceLabels(selection);
      ref.invalidate(freelancerProfileProvider);
      if (mounted) setState(() => _saved = true);
    } catch (error) {
      if (mounted) {
        setState(() => _formError = ref.read(appTextProvider).error(error));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (type, titleKey) in _groups)
          if (_shown(type)) _group(text, theme, type, titleKey, _levels),
        // Next to the button that was just pressed, so the result is seen on a long list.
        if (_formError != null) ...[
          MessageBanner(_formError!),
          const SizedBox(height: 16),
        ],
        if (_saved) ...[
          MessageBanner(text('common.saved'), kind: BannerKind.success),
          const SizedBox(height: 16),
        ],
        FilledButton(
          key: widget.saveKey,
          onPressed: _busy ? null : _save,
          child: Text(_busy ? text('common.saving') : text('common.save')),
        ),
      ],
    );
  }

  Widget _group(
    AppText text,
    ThemeData theme,
    String type,
    String titleKey,
    List<Label> levels,
  ) {
    final items = [
      for (final l in widget.labels)
        if (l.type == type) l,
    ];
    final count = items.where((l) => _selection.containsKey(l.id)).length;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Semantics(
                header: true,
                child: Text(
                  '${text(titleKey)} (${text('labels.selected', {'count': '$count'})})',
                  style: theme.textTheme.titleMedium,
                ),
              ),
              if (items.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: Text(text('labels.empty')),
                ),
              if (type == 'skill') ...[
                // Everyone who offers a skill has a pin (S118, D-68); the map is on the profile.
                if (widget.kinds.length == 1 && widget.profile.pin == null)
                  Padding(
                    key: const Key('labels-pin-first'),
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Text(text('labels.pinFirst')),
                  ),
                ..._skills(text, theme, items),
                const SizedBox(height: 8),
                const SuggestSkill(),
                if (levels.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: DropdownButtonFormField<String>(
                      key: const Key('skill-level'),
                      initialValue: _level,
                      isExpanded: true,
                      decoration: InputDecoration(
                        labelText: text('labels.skillLevel'),
                        border: const OutlineInputBorder(),
                      ),
                      items: [
                        for (final level in levels)
                          DropdownMenuItem(
                            value: level.id,
                            child: Text(level.name),
                          ),
                      ],
                      onChanged: _busy ? null : _setLevel,
                    ),
                  ),
              ] else
                for (final label in items) _tick(label, label.name),
            ],
          ),
        ),
      ),
    );
  }

  Widget _tick(Label label, String title) => CheckboxListTile(
    key: Key('label-${label.id}'),
    contentPadding: EdgeInsets.zero,
    controlAffinity: ListTileControlAffinity.leading,
    value: _selection.containsKey(label.id),
    onChanged: _busy ? null : (v) => _toggle(label.id, v ?? false),
    title: Text(title),
  );

  /// The single skills first, then each group ("Real estate: Renting") under its name. A group
  /// of four or more (IT) is a panel that opens and closes, open when one of its skills is ticked.
  List<Widget> _skills(AppText text, ThemeData theme, List<Label> items) {
    final singles = <Label>[];
    final groups = <String, List<Label>>{};
    for (final label in items) {
      final colon = label.name.indexOf(':');
      if (colon > 0) {
        groups
            .putIfAbsent(label.name.substring(0, colon).trim(), () => [])
            .add(label);
      } else {
        singles.add(label);
      }
    }
    String part(Label label) =>
        label.name.substring(label.name.indexOf(':') + 1).trim();
    final rows = groups.entries.where((g) => g.value.length < panelFrom);
    final panels = groups.entries.where((g) => g.value.length >= panelFrom);
    return [
      for (final label in singles) _tick(label, label.name),
      for (final group in rows) ...[
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Text(group.key, style: theme.textTheme.titleSmall),
        ),
        for (final label in group.value) _tick(label, part(label)),
      ],
      for (final group in panels)
        Builder(
          builder: (context) {
            final chosen = group.value
                .where((l) => _selection.containsKey(l.id))
                .length;
            return ExpansionTile(
              key: Key('skill-panel-${group.key}'),
              tilePadding: EdgeInsets.zero,
              initiallyExpanded: chosen > 0,
              title: Text(group.key, style: theme.textTheme.titleSmall),
              subtitle: Text(
                chosen > 0
                    ? text('labels.panelChosen', {
                        'chosen': '$chosen',
                        'count': '${group.value.length}',
                      })
                    : text('labels.panelCount', {
                        'count': '${group.value.length}',
                      }),
              ),
              children: [
                for (final label in group.value) _tick(label, part(label)),
              ],
            );
          },
        ),
    ];
  }
}

/// A group of this many skills or more opens and closes as a panel.
const panelFrom = 4;

/// A box to suggest a skill missing from the list, and the suggestions still waiting for the
/// OWNER, each of which can be withdrawn (D-63).
class SuggestSkill extends ConsumerStatefulWidget {
  const SuggestSkill({super.key});

  @override
  ConsumerState<SuggestSkill> createState() => _SuggestSkillState();
}

class _SuggestSkillState extends ConsumerState<SuggestSkill> {
  final _name = TextEditingController();
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final name = _name.text.trim();
    if (name.length < 2) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(freelancerRepositoryProvider).suggestSkill(name);
      _name.clear();
      ref.invalidate(mySuggestionsProvider);
    } catch (error) {
      if (mounted) {
        setState(() => _error = ref.read(appTextProvider).error(error));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _withdraw(String id) async {
    try {
      await ref.read(freelancerRepositoryProvider).withdrawSuggestion(id);
      ref.invalidate(mySuggestionsProvider);
    } catch (error) {
      if (mounted) {
        setState(() => _error = ref.read(appTextProvider).error(error));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final waiting =
        ref.watch(mySuggestionsProvider).value ?? const <SkillSuggestion>[];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: TextField(
                key: const Key('suggest-skill'),
                controller: _name,
                maxLength: 100,
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => _send(),
                onChanged: (_) => setState(() => _error = null),
                decoration: InputDecoration(
                  labelText: text('labels.suggest'),
                  hintText: text('labels.suggestPlaceholder'),
                  errorText: _error,
                  counterText: '',
                  border: const OutlineInputBorder(),
                ),
              ),
            ),
            const SizedBox(width: 8),
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: OutlinedButton(
                key: const Key('suggest-send'),
                onPressed: _busy || _name.text.trim().length < 2 ? null : _send,
                child: Text(text('labels.suggestButton')),
              ),
            ),
          ],
        ),
        if (waiting.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final suggestion in waiting)
                  InputChip(
                    key: Key('suggestion-${suggestion.id}'),
                    label: Text(
                      '${suggestion.name} (${text('labels.suggestWaiting')})',
                    ),
                    onDeleted: () => _withdraw(suggestion.id),
                    deleteButtonTooltipMessage: text('labels.suggestWithdraw', {
                      'name': suggestion.name,
                    }),
                  ),
              ],
            ),
          ),
      ],
    );
  }
}
