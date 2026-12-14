import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth/person_me.dart';
import '../../core/providers.dart';
import '../../core/strings/app_text.dart';
import '../../core/session/session_controller.dart';
import '../chat/chat_paths.dart';
import '../chat/chat_providers.dart';
import '../chat/live/chat_live.dart';
import '../chat/push/push_registration.dart';
import '../groups/group_pin_panel.dart';
import '../leader/leader_paths.dart';
import 'applicant_home.dart';
import 'person_providers.dart';
import 'provider_upgrade.dart';
import 'leads.dart';
import 'leave_account.dart';
import 'person_router_paths.dart';
import 'vouch_paste_dialog.dart';

/// What a person sees after signing in depends on their status, read from the server.
class PersonHomeScreen extends ConsumerWidget {
  const PersonHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final person = ref.watch(personProvider);
    final text = ref.watch(appTextProvider);
    if (person == null) return const SizedBox.shrink();
    if (person.status != PersonStatus.revoked) {
      // A new notification usually means somebody changed something about this person (a
      // leader admitted or declined them): ask who they are again, so the page shows it.
      ref.listen(notificationsProvider, (previous, next) {
        final before = previous?.value?.unreadCount;
        final now = next.value?.unreadCount;
        if (before != null && now != null && now > before) {
          ref.read(sessionProvider.notifier).refreshPerson();
        }
      });
    }
    // Chat is live while a member who may chat has the app open.
    if (person.status.isSearcher) {
      ref.watch(chatLiveProvider);
      ref.watch(pushLiveProvider);
    }
    final (title, body) = switch (person.status) {
      PersonStatus.pending => (
        text('applicant.title'),
        ApplicantHome(person: person),
      ),
      PersonStatus.revoked => (text('revoked.title'), _Revoked(text: text)),
      _ => (text('nav.home'), _Member(person: person, text: text)),
    };
    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        actions: [
          if (person.status != PersonStatus.revoked) const _Bell(),
          IconButton(
            key: const Key('log-out'),
            tooltip: text('nav.logOut'),
            icon: const Icon(Icons.logout),
            onPressed: () async {
              // Both are read before waiting: this page may be gone when the wait ends. Stop
              // notifications for this phone first, as afterwards there is no session to ask with.
              final push = ref.read(pushRegistrationProvider);
              final session = ref.read(sessionProvider.notifier);
              await push.unregister();
              await session.logout();
            },
          ),
        ],
      ),
      body: SafeArea(child: body),
    );
  }
}

/// The bell in the top bar: a count of what is new, asked for again every minute while open.
class _Bell extends ConsumerWidget {
  const _Bell();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = ref.watch(appTextProvider);
    final unread = ref.watch(notificationsProvider).value?.unreadCount ?? 0;
    return IconButton(
      key: const Key('notifications'),
      tooltip: unread > 0
          ? text('notifications.unreadCount', {'count': '$unread'})
          : text('notifications.title'),
      icon: Badge(
        isLabelVisible: unread > 0,
        label: Text('$unread'),
        child: const Icon(Icons.notifications_outlined),
      ),
      onPressed: () => context.push(personNotifications),
    );
  }
}

/// The way into the messages, with how many are unread.
class _MessagesTile extends ConsumerWidget {
  const _MessagesTile();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = ref.watch(appTextProvider);
    final unread = ref.watch(unreadMessagesProvider).value ?? 0;
    return ListTile(
      key: const Key('messages'),
      contentPadding: EdgeInsets.zero,
      title: Text(
        unread > 0
            ? '${text('chat.title')} (${text('chat.unreadBadge', {'count': '$unread'})})'
            : text('chat.title'),
      ),
      trailing: Badge(
        isLabelVisible: unread > 0,
        label: Text('$unread'),
        child: const Icon(Icons.chevron_right),
      ),
      onTap: () => context.push(chatList),
    );
  }
}

class _Revoked extends StatelessWidget {
  const _Revoked({required this.text});

  final AppText text;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(16),
    children: [
      Text(
        text('revoked.title'),
        style: Theme.of(context).textTheme.titleLarge,
      ),
      const SizedBox(height: 8),
      Text(text('revoked.text')),
    ],
  );
}

/// Admitted people: the screens for each status arrive in later steps of the roadmap.
class _Member extends ConsumerWidget {
  const _Member({required this.person, required this.text});

  final PersonMe person;
  final AppText text;

  @override
  Widget build(BuildContext context, WidgetRef ref) => RefreshIndicator(
    onRefresh: () => ref.read(sessionProvider.notifier).refreshPerson(),
    child: ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          text('member.welcome', {'name': person.fullName}),
          style: Theme.of(context).textTheme.titleLarge,
        ),
        const SizedBox(height: 8),
        Text(
          text('member.yourStatus', {
            'status': text('status.${person.status.name}'),
          }),
        ),
        // Hosting sits beside the status, never in it (decision D-57).
        if (person.hostStatus != 'none')
          Text(
            text('host.status.${person.hostStatus}'),
            key: const Key('host-status'),
          ),
        Text([person.church.name, ?person.homeGroup?.name].join(', ')),
        const SizedBox(height: 8),
        // A member sees where their group meets; its leader sees it on My group (D-59).
        if (person.homeGroup case final group? when !leadsOwnGroup(person))
          GroupPinPanel(groupId: group.id),
        if (person.status.isLeader) ...[
          ListTile(
            key: const Key('leader-applicants'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('leader.nav.applicants')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(leaderApplicants),
          ),
          ListTile(
            key: const Key('leader-members'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('leader.nav.members')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(leaderMembers),
          ),
          if (leadsOwnGroup(person))
            ListTile(
              key: const Key('leader-placements'),
              contentPadding: EdgeInsets.zero,
              title: Text(text('placements.nav')),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => context.push(leaderPlacements),
            ),
          if (person.status == PersonStatus.admin ||
              person.status == PersonStatus.owner)
            ListTile(
              key: const Key('admin-groups'),
              contentPadding: EdgeInsets.zero,
              title: Text(text('admin.nav.groups')),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => context.push(adminGroups),
            ),
          if (person.status == PersonStatus.admin ||
              person.status == PersonStatus.owner)
            ListTile(
              key: const Key('admin-volunteers'),
              contentPadding: EdgeInsets.zero,
              title: Text(text('volunteers.nav')),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => context.push(adminVolunteers),
            ),
          if (leadsOwnGroup(person))
            ListTile(
              key: const Key('leader-group'),
              contentPadding: EdgeInsets.zero,
              title: Text(text('myGroup.nav')),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => context.push(leaderGroup),
            ),
          ListTile(
            key: const Key('leader-invitations'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('invitations.nav')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(leaderInvitations),
          ),
          ListTile(
            key: const Key('leader-flagged'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('leader.nav.flagged')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(leaderFlagged),
          ),
          ListTile(
            key: const Key('leader-revoked'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('leader.nav.revoked')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(leaderRevoked),
          ),
        ],
        if (person.status.isSearcher)
          ListTile(
            key: const Key('provider-search'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('search.title')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(personSearch),
          ),
        if (person.status.isSearcher) const _MessagesTile(),
        if (person.status.isSearcher)
          ListTile(
            key: const Key('ratings-given'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('given.title')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(personRatingsGiven),
          ),
        if (person.status.isProvider) ...[
          ListTile(
            key: const Key('provider-profile'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('nav.profile')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(personProfile),
          ),
          ListTile(
            key: const Key('provider-skills'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('nav.labels')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(personSkills),
          ),
          ListTile(
            key: const Key('provider-availability'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('nav.availability')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(personAvailability),
          ),
          ListTile(
            key: const Key('provider-ratings'),
            contentPadding: EdgeInsets.zero,
            title: Text(text('nav.ratings')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(personRatings),
          ),
        ],
        ListTile(
          key: const Key('volunteer'),
          contentPadding: EdgeInsets.zero,
          title: Text(text('volunteer.link')),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => context.push(personVolunteer),
        ),
        ListTile(
          key: const Key('moves'),
          contentPadding: EdgeInsets.zero,
          title: Text(text('moves.link')),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => context.push(personMoves),
        ),
        ListTile(
          key: const Key('vouch-for-someone'),
          contentPadding: EdgeInsets.zero,
          title: Text(text('vouch.paste.open')),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => askForVouchLink(context),
        ),
        ListTile(
          key: const Key('vouches-given'),
          contentPadding: EdgeInsets.zero,
          title: Text(text('vouch.given.link')),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => context.push(personVouches),
        ),
        ProviderUpgrade(person: person),
        const SizedBox(height: 16),
        ListTile(
          key: const Key('account'),
          contentPadding: EdgeInsets.zero,
          title: Text(text('account.link')),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => context.push(personAccount),
        ),
        ListTile(
          key: const Key('settings'),
          contentPadding: EdgeInsets.zero,
          title: Text(text('settings.title')),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => context.push(personSettings),
        ),
        const LeaveAccount(),
      ],
    ),
  );
}
