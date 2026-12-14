import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/pin.dart';
import '../../core/providers.dart';
import '../../shared/widgets/maps.dart';
import '../../shared/widgets/message_banner.dart';
import 'data/group_repository.dart';

/// Where a group meets, on the map. Its members see the pin; only its leader moves or removes it
/// (decision D-59). Shows nothing until it has loaded, and nothing for a member when there is no
/// pin.
class GroupPinPanel extends ConsumerStatefulWidget {
  const GroupPinPanel({super.key, required this.groupId});

  final String groupId;

  @override
  ConsumerState<GroupPinPanel> createState() => _GroupPinPanelState();
}

class _GroupPinPanelState extends ConsumerState<GroupPinPanel> {
  GroupPinView? _view;
  String? _error;
  bool _saved = false;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final view = await ref.read(groupRepositoryProvider).pin(widget.groupId);
      if (mounted) setState(() => _view = view);
    } catch (_) {
      /* the rest of the page still works without the map */
    }
  }

  Future<void> _save(Pin? pin) async {
    final text = ref.read(appTextProvider);
    setState(() {
      _busy = true;
      _error = null;
      _saved = false;
    });
    try {
      final view = await ref
          .read(groupRepositoryProvider)
          .savePin(widget.groupId, pin);
      if (mounted) {
        setState(() {
          _view = view;
          _saved = true;
        });
      }
    } catch (error) {
      if (mounted) setState(() => _error = text.error(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final view = _view;
    if (view == null || (view.pin == null && !view.canEdit)) {
      return const SizedBox.shrink();
    }
    return Padding(
      key: const Key('group-pin'),
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            header: true,
            child: Text(
              text('group.pin'),
              style: Theme.of(context).textTheme.titleMedium,
            ),
          ),
          if (view.canEdit)
            Text(
              text('group.pinHint'),
              style: Theme.of(context).textTheme.bodySmall,
            ),
          const SizedBox(height: 8),
          PinMap(
            label: text('group.pin'),
            pin: view.pin,
            kind: 'group',
            onChanged: view.canEdit && !_busy ? _save : null,
          ),
          if (view.community case final community?)
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Text(text('group.community', {'community': community})),
            ),
          if (_saved)
            MessageBanner(text('group.pinSaved'), kind: BannerKind.success),
          if (_error != null) MessageBanner(_error!),
          if (view.canEdit && view.pin != null)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton(
                key: const Key('group-pin-clear'),
                onPressed: _busy ? null : () => _save(null),
                child: Text(text('group.pinClear')),
              ),
            ),
        ],
      ),
    );
  }
}
