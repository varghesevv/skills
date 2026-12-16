import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/providers.dart';
import 'auth_widgets.dart';

class WelcomeScreen extends ConsumerWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = ref.watch(appTextProvider);
    // The installation's purpose and mission statement (initial.json), else the app's words.
    final config = ref.watch(appConfigProvider).value;
    final terms = ref.watch(termsProvider);
    final purpose = config?.purpose;
    final mission = config?.missionStatement;
    final title = purpose != null && terms != null
        ? terms.apply(purpose)
        : text('landing.title');
    final blurb = mission != null && terms != null
        ? terms.apply(mission)
        : text('landing.lead');
    return AuthPage(
      title: text('app.name'),
      showBack: false,
      children: [
        Text(title, style: Theme.of(context).textTheme.headlineSmall),
        Text(blurb),
        Text(
          text('app.forGroups'),
          style: const TextStyle(fontWeight: FontWeight.w600),
        ),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  text('landing.member.title'),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 4),
                Text(text('landing.member.text')),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    FilledButton(
                      key: const Key('member-join'),
                      onPressed: () => context.push('/sign-up'),
                      child: Text(text('member.signUp.title')),
                    ),
                    OutlinedButton(
                      key: const Key('member-sign-in'),
                      onPressed: () => context.push('/sign-in'),
                      child: Text(text('member.signIn.title')),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
