import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth/person_me.dart';
import '../../core/providers.dart';
import '../../shared/widgets/message_banner.dart';
import 'person_router_paths.dart';
import 'vouch_share.dart';

/// A person waiting to be admitted: what happens next, and their vouch link. Where they applied,
/// the vouches so far, changing their choice and leaving are on My account.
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
        const Divider(height: 32),
        // The vouch link is the last part of the page; what it is for sits above Copy.
        VouchShare(
          inline: true,
          between: [
            Text(text('applicant.vouchesHelp')),
            TextButton(
              key: const Key('change-choice'),
              onPressed: () => context.push(personAccount),
              child: Text(text('applicant.change.where')),
            ),
            const SizedBox(height: 8),
          ],
        ),
      ],
    );
  }
}
