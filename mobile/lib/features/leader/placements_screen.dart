import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/format.dart';
import '../../core/providers.dart';
import '../../shared/widgets/message_banner.dart';
import 'data/leader_models.dart';

/// People in the church who joined without choosing a group. Every leader of a group sees them;
/// the first to take someone into their group wins, and they then appear among its applicants.
class PlacementsScreen extends ConsumerStatefulWidget {
  const PlacementsScreen({super.key});

  @override
  ConsumerState<PlacementsScreen> createState() => _PlacementsScreenState();
}

class _PlacementsScreenState extends ConsumerState<PlacementsScreen> {
  List<PlacementRow> _items = const [];
  int _total = 0;
  bool _loading = true;
  bool _busy = false;
  Object? _error;
  String? _problem; // a refused take, in words
  String? _done;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool more = false}) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await ref
          .read(leaderRepositoryProvider)
          .placements(offset: more ? _items.length : 0);
      if (!mounted) return;
      setState(() {
        _items = more ? [..._items, ...page.items] : page.items;
        _total = page.total;
      });
    } catch (error) {
      if (mounted) setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _take(PlacementRow row) async {
    final text = ref.read(appTextProvider);
    setState(() {
      _busy = true;
      _done = null;
      _problem = null;
    });
    try {
      await ref.read(leaderRepositoryProvider).takeIntoMyGroup(row.id);
      if (!mounted) return;
      setState(() => _done = text('placements.taken', {'name': row.fullName}));
    } catch (error) {
      if (mounted) setState(() => _problem = text.error(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    return Scaffold(
      appBar: AppBar(title: Text(text('placements.title'))),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => _load(),
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            children: [
              Text(text('placements.lead')),
              const SizedBox(height: 8),
              if (_done != null)
                MessageBanner(_done!, kind: BannerKind.success),
              if (_problem != null) MessageBanner(_problem!),
              if (_error != null) ...[
                MessageBanner(text.error(_error!)),
                FilledButton(
                  key: const Key('retry'),
                  onPressed: () => _load(),
                  child: Text(text('common.retry')),
                ),
              ],
              if (_loading && _items.isEmpty && _error == null)
                const Center(child: CircularProgressIndicator()),
              if (!_loading && _error == null && _items.isEmpty)
                Text(text('placements.none')),
              for (final row in _items)
                Card(
                  margin: const EdgeInsets.symmetric(vertical: 8),
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Semantics(
                          header: true,
                          child: Text(
                            row.fullName,
                            style: Theme.of(context).textTheme.titleMedium,
                          ),
                        ),
                        Text(
                          [
                            text('placements.area', {'area': row.area}),
                            text('leader.applicant.goal', {
                              'goal': text(
                                'vouch.page.goal.${row.requestedStatus ?? 'searcher'}',
                              ),
                            }),
                            text('leader.applicant.applied', {
                              'date': formatDay(row.createdAt),
                            }),
                          ].join(' · '),
                        ),
                        if (row.introduction case final introduction?)
                          Semantics(
                            label: text('leader.introduction', {
                              'name': row.fullName,
                            }),
                            child: Padding(
                              key: Key('introduction-${row.id}'),
                              padding: const EdgeInsets.symmetric(vertical: 8),
                              child: Text(
                                introduction,
                                style: const TextStyle(
                                  fontStyle: FontStyle.italic,
                                ),
                              ),
                            ),
                          ),
                        FilledButton(
                          key: Key('take-${row.id}'),
                          onPressed: _busy ? null : () => _take(row),
                          child: Text(
                            text('placements.take', {'name': row.fullName}),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              if (_items.length < _total && _error == null)
                TextButton(
                  key: const Key('show-more'),
                  onPressed: _loading ? null : () => _load(more: true),
                  child: Text(text('leader.more')),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
