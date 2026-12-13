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
    // The installation's own title and blurb (initial.json), else the app's words.
    final homepage = ref.watch(appConfigProvider).value?.homepage;
    final terms = ref.watch(termsProvider);
    final title = homepage != null && terms != null
        ? terms.apply(homepage.title)
        : text('landing.title');
    final blurb = homepage != null && terms != null
        ? terms.apply(homepage.blurb)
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
