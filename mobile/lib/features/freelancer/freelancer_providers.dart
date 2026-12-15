import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers.dart';
import 'data/freelancer_profile.dart';
import 'data/freelancer_repository.dart';
import 'data/label.dart';
import 'data/unavailability.dart';

final freelancerRepositoryProvider = Provider<FreelancerRepository>(
  (ref) => FreelancerRepository(ref.watch(apiClientProvider)),
);

/// The profile, loaded when the screen opens and dropped when it closes, so a person who logs in
/// as someone else never sees the previous profile.
final freelancerProfileProvider = FutureProvider.autoDispose<FreelancerProfile>(
  (ref) => ref.watch(freelancerRepositoryProvider).profile(),
);

/// The active labels a freelancer can choose from.
final labelCatalogProvider = FutureProvider.autoDispose<List<Label>>(
  (ref) => ref.watch(freelancerRepositoryProvider).labelCatalog(),
);

/// The skills I suggested that still wait for the OWNER (D-63).
final mySuggestionsProvider = FutureProvider.autoDispose<List<SkillSuggestion>>(
  (ref) => ref.watch(freelancerRepositoryProvider).mySuggestions(),
);

/// The freelancer's unavailable periods, oldest first.
final unavailabilityProvider = FutureProvider.autoDispose<List<Unavailability>>(
  (ref) async {
    final periods = await ref
        .watch(freelancerRepositoryProvider)
        .unavailability();
    return [...periods]..sort((a, b) => a.from.compareTo(b.from));
  },
);
