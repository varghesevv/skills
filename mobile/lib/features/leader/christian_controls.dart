import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers.dart';
import '../../shared/widgets/message_banner.dart';
import 'admit_controls.dart';
import 'data/leader_models.dart';
import 'leader_problem.dart';

/// For a searcher not marked Christian: the leader ticks every provider condition, such as a
/// credible testimony, and marks them as a Christian, who may then vouch and lead (D-67).
/// Nothing shows when Skills was set up without provider conditions.
class ChristianControls extends ConsumerStatefulWidget {
  const ChristianControls({
    super.key,
    required this.id,
    required this.name,
    required this.onDone,
  });

  final String id;
  final String name;
  final void Function(String message, Outcome outcome) onDone;

  @override
  ConsumerState<ChristianControls> createState() => _ChristianControlsState();
}

class _ChristianControlsState extends ConsumerState<ChristianControls> {
  bool _busy = false;
  String? _error;
  final _ticked = <String>{};

  Future<void> _mark(List<String> conditions) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final result = await ref
          .read(leaderRepositoryProvider)
          .markChristian(widget.id, conditions);
      if (!mounted) return;
      widget.onDone(
        ref.read(appTextProvider)('leader.christian.done', {
          'name': widget.name,
        }),
        Admitted(result),
      );
    } catch (error) {
      if (mounted) {
        setState(
          () => _error = leaderProblem(ref.read(appTextProvider), error),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final name = {'name': widget.name};
    final conditions = [
      for (final c
          in ref.watch(verificationConditionsProvider).value ??
              const <Condition>[])
        if (c.appliesTo == 'provider') c.wording,
    ];
    if (conditions.isEmpty) return const SizedBox.shrink();
    final allTicked = conditions.every(_ticked.contains);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            text('leader.christian.title'),
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
        Text(text('leader.christian.text', name)),
        if (_error != null) MessageBanner(_error!),
        Text(text('leader.christian.legend', name)),
        for (final (index, wording) in conditions.indexed)
          CheckboxListTile(
            key: Key('christian-condition-${widget.id}-$index'),
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            title: Text(wording),
            value: _ticked.contains(wording),
            onChanged: _busy
                ? null
                : (checked) => setState(
                    () => checked == true
                        ? _ticked.add(wording)
                        : _ticked.remove(wording),
                  ),
          ),
        FilledButton(
          key: Key('mark-christian-${widget.id}'),
          onPressed: _busy || !allTicked ? null : () => _mark(conditions),
          child: Text(text('leader.christian.submit', name)),
        ),
      ],
    );
  }
}
