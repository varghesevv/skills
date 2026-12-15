import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/pin.dart';
import '../../core/providers.dart';
import '../../shared/widgets/maps.dart';
import 'data/person_repository.dart';

/// The outlines of a set of communities. Keyed by the names, sorted and joined, so each set is
/// fetched once; outlines change only when the map data is rebuilt.
final communityOutlinesProvider = FutureProvider.autoDispose
    .family<List<CommunityOutline>, String>((ref, names) {
      return ref
          .watch(volunteerRepositoryProvider)
          .communityOutlines(names.split('|'));
    });

/// Where the groups meet, for people choosing one: each community with a group is shaded and
/// says how many meet there. It never shows a pin (D-59). Shows nothing when no group has one.
class GroupsMap extends ConsumerWidget {
  const GroupsMap({super.key, required this.groups});

  final List<HomeGroupSummary> groups;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = ref.watch(appTextProvider);
    final counts = <String, int>{};
    for (final group in groups) {
      if (group.community case final community?) {
        counts[community] = (counts[community] ?? 0) + 1;
      }
    }
    if (counts.isEmpty) return const SizedBox.shrink();
    final names = (counts.keys.toList()..sort()).join('|');
    final outlines = ref.watch(communityOutlinesProvider(names)).value;
    if (outlines == null || outlines.isEmpty) return const SizedBox.shrink();
    return Padding(
      key: const Key('groups-map'),
      padding: const EdgeInsets.only(bottom: 16),
      child: CommunityMap(
        label: text('map.groups'),
        shades: [
          for (final outline in outlines)
            Shade(
              outline,
              counts[outline.name] == 1
                  ? text('map.groupsIn.one', {'community': outline.name})
                  : text('map.groupsIn.other', {
                      'n': '${counts[outline.name]}',
                      'community': outline.name,
                    }),
            ),
        ],
      ),
    );
  }
}
