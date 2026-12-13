import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth/person_me.dart';
import '../../core/providers.dart';
import '../../shared/widgets/message_banner.dart';
import 'leave_account.dart';
import 'person_router_paths.dart';
import 'vouch_share.dart';

/// A person waiting to be admitted: where they applied, the vouches so far, and leaving. Changing
/// their choice is on My account.
class ApplicantHome extends ConsumerStatefulWidget {
  const ApplicantHome({super.key, required this.person});

  final PersonMe person;

  @override
  ConsumerState<ApplicantHome> createState() => _ApplicantHomeState();
}

class _ApplicantHomeState extends ConsumerState<ApplicantHome> {
  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final person = widget.person;
    final appliedFor = person.requestedStatus ?? 'searcher';
    Widget fact(String label, String? value) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Semantics(
        container: true,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: Theme.of(context).textTheme.labelMedium),
            Text(value ?? '', style: Theme.of(context).textTheme.bodyLarge),
          ],
        ),
      ),
    );
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(text('applicant.lead')),
        const SizedBox(height: 8),
        if (person.placementArea case final area?)
          MessageBanner(
            text('applicant.waiting', {'area': area}),
            kind: BannerKind.info,
          ),
        fact(text('applicant.church'), person.church.name),
        fact(
          text('applicant.group'),
          person.homeGroup?.name ?? text('applicant.group.waiting'),
        ),
        if (person.leaderName != null)
          fact(text('applicant.leader'), person.leaderName),
        fact(
          text('applicant.applyingFor'),
          text('applicant.applyingFor.$appliedFor'),
        ),
        fact(
          text('applicant.vouches'),
          person.vouchCount == 1
              ? text('applicant.vouchCount.one')
              : text('applicant.vouchCount', {'count': '${person.vouchCount}'}),
        ),
        Text(text('applicant.vouchesHelp')),
        const Divider(height: 32),
        const VouchShare(),
        const Divider(height: 32),
        TextButton(
          key: const Key('change-choice'),
          onPressed: () => context.push(personAccount),
          child: Text(text('applicant.change.where')),
        ),
        const Divider(height: 32),
        const LeaveAccount(),
      ],
    );
  }
}
