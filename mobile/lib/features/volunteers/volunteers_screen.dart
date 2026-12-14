import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_exception.dart';
import '../../core/providers.dart';
import '../../core/meeting.dart';
import '../../core/strings/app_text.dart';
import '../../shared/widgets/maps.dart';
import '../../shared/widgets/message_banner.dart';
import 'data/volunteer_models.dart';
import 'home_fields.dart';

String _problem(AppText text, Object error) {
  if (error is ApiException) {
    switch (error.code) {
      case 'offer_closed':
        return text('volunteers.error.closed');
      case 'leader_unavailable':
        return text('volunteers.error.leader');
      case 'host_not_admitted':
        return text('volunteers.error.host');
      case 'not_free':
        return text('volunteers.error.notFree');
      case 'group_name_taken':
        return text('volunteers.error.taken');
    }
  }
  return text.error(error);
}

String _travels(AppText text, LeaderOffer offer) =>
    text('volunteers.travels', {'area': offer.area, 'km': '${offer.travelKm}'});

/// Every open home, open leader and group with a pin, for the ADMIN's map (D-59).
List<Place> _places(VolunteerBoard board) => [
  for (final item in board.homes)
    if (item.home.pin case final pin?) Place('home', pin, item.home.area),
  for (final offer in board.leaders)
    if (offer.pin case final pin?) Place('leader', pin, offer.person.name),
  for (final group in board.groups) Place('group', group.pin, group.name),
];

/// The ADMIN pairs a volunteer leader with a volunteer home, starting a home group (the OWNER in
/// their own church; docs/verification.md, "Volunteers"; decision D-57).
class VolunteersScreen extends ConsumerStatefulWidget {
  const VolunteersScreen({super.key});

  @override
  ConsumerState<VolunteersScreen> createState() => _VolunteersScreenState();
}

class _VolunteersScreenState extends ConsumerState<VolunteersScreen> {
  VolunteerBoard? _board;
  Object? _error;
  bool _loading = true;
  String? _notice;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final board = await ref.read(volunteerRepositoryProvider).board();
      if (mounted) setState(() => _board = board);
    } catch (error) {
      if (mounted) setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final board = _board;
    final title = Theme.of(context).textTheme.titleMedium;
    final leaders = {
      for (final l in board?.leaders ?? <LeaderOffer>[]) l.id: l,
    };
    return Scaffold(
      appBar: AppBar(title: Text(text('volunteers.title'))),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            children: [
              Text(text('volunteers.lead')),
              const SizedBox(height: 8),
              if (_notice != null)
                MessageBanner(_notice!, kind: BannerKind.success),
              if (_error != null) ...[
                MessageBanner(text.error(_error!)),
                FilledButton(
                  key: const Key('retry'),
                  onPressed: _load,
                  child: Text(text('common.retry')),
                ),
              ],
              if (_loading && board == null && _error == null)
                Center(
                  child: Semantics(
                    label: text('config.loading'),
                    child: const CircularProgressIndicator(),
                  ),
                ),
              if (board != null) ...[
                if (_places(board) case final places
                    when places.isNotEmpty) ...[
                  PlacesMap(
                    key: const Key('volunteers-map'),
                    label: text('volunteers.map'),
                    places: places,
                    keyNames: {
                      for (final kind in ['home', 'leader', 'group'])
                        kind: text('map.key.$kind'),
                    },
                  ),
                  const SizedBox(height: 16),
                ],
                Semantics(
                  header: true,
                  child: Text(text('volunteers.homes'), style: title),
                ),
                if (board.homes.isEmpty) Text(text('volunteers.noHomes')),
                for (final item in board.homes)
                  _HomeCard(
                    key: Key('volunteer-home-${item.home.id}'),
                    home: item.home,
                    fitting: [
                      for (final match in item.leaders)
                        if (leaders[match.leaderOfferId] case final offer?)
                          for (final meeting in match.meetings)
                            (offer: offer, meeting: meeting, km: match.km),
                    ],
                    onPaired: (message) {
                      setState(() => _notice = message);
                      _load();
                    },
                  ),
                const SizedBox(height: 24),
                Semantics(
                  header: true,
                  child: Text(text('volunteers.leaders'), style: title),
                ),
                if (board.leaders.isEmpty) Text(text('volunteers.noLeaders')),
                for (final offer in board.leaders)
                  ListTile(
                    key: Key('volunteer-leader-${offer.id}'),
                    contentPadding: EdgeInsets.zero,
                    title: Text(
                      '${offer.person.name} · ${_travels(text, offer)}',
                    ),
                    subtitle: Text(
                      offer.availability
                          .map((m) => m.describe(text))
                          .join('; '),
                    ),
                  ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _HomeCard extends ConsumerStatefulWidget {
  const _HomeCard({
    super.key,
    required this.home,
    required this.fitting,
    required this.onPaired,
  });

  final HomeOffer home;

  /// Each leader free on one of the home's days while it is, with the meeting the group would
  /// start with that day (D-58).
  final List<({LeaderOffer offer, Meeting meeting, double? km})> fitting;
  final void Function(String message) onPaired;

  @override
  ConsumerState<_HomeCard> createState() => _HomeCardState();
}

String _key(({LeaderOffer offer, Meeting meeting, double? km}) fit) =>
    '${fit.offer.id}|${fit.meeting.day}';

class _HomeCardState extends ConsumerState<_HomeCard> {
  final _name = TextEditingController();
  String? _leader;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _pair() async {
    final fit = widget.fitting.firstWhere((f) => _key(f) == _leader);
    final leader = fit.offer;
    final text = ref.read(appTextProvider);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final group = await ref
          .read(volunteerRepositoryProvider)
          .pair(leader.id, widget.home.id, fit.meeting.day, _name.text.trim());
      widget.onPaired(
        text('volunteers.paired', {
          'group': group,
          'leader': leader.person.name,
          'host': widget.home.host.name,
        }),
      );
    } catch (error) {
      if (mounted) setState(() => _error = _problem(text, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final home = widget.home;
    return Card(
      margin: const EdgeInsets.only(top: 8),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              [
                home.area,
                home.describe(text),
                text('volunteer.home.holds', {'n': '${home.capacity}'}),
              ].join(' · '),
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            Row(
              children: [
                Expanded(
                  child: Text(
                    text('volunteers.host', {'name': home.host.name}),
                  ),
                ),
                TextButton(
                  onPressed: () =>
                      ref.read(webLauncherProvider)(mapAddress(home.location)),
                  child: Text(text('volunteer.home.map')),
                ),
              ],
            ),
            if (!home.hostAdmitted)
              Text(text('volunteers.hostPending'))
            else if (widget.fitting.isEmpty)
              Text(text('volunteers.nobodyFree'))
            else ...[
              if (_error != null) MessageBanner(_error!),
              DropdownButtonFormField<String>(
                key: Key('pair-leader-${home.id}'),
                isExpanded: true,
                initialValue: _leader,
                decoration: InputDecoration(
                  labelText: text('volunteers.leader'),
                  helperText: text('volunteers.leaderHint'),
                  helperMaxLines: 3,
                ),
                hint: Text(text('volunteers.chooseLeader')),
                items: [
                  for (final fit in widget.fitting)
                    DropdownMenuItem(
                      value: _key(fit),
                      child: Text(
                        [
                          fit.offer.person.name,
                          fit.meeting.describe(text),
                          _travels(text, fit.offer),
                          if (fit.km case final km?)
                            text('volunteers.away', {
                              // As the web writes it: 7, 1.2.
                              'km': km == km.roundToDouble()
                                  ? '${km.round()}'
                                  : '$km',
                            }),
                        ].join(' · '),
                      ),
                    ),
                ],
                onChanged: (id) => setState(() => _leader = id),
              ),
              TextField(
                key: Key('pair-name-${home.id}'),
                controller: _name,
                maxLength: 200,
                decoration: InputDecoration(
                  labelText: text('volunteers.groupName'),
                ),
                onChanged: (_) => setState(() {}),
              ),
              FilledButton(
                key: Key('pair-${home.id}'),
                onPressed:
                    _busy || _leader == null || _name.text.trim().length < 2
                    ? null
                    : _pair,
                child: Text(text('volunteers.start')),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
