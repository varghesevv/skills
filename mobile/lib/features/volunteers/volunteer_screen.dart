import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_exception.dart';
import '../../core/auth/person_me.dart';
import '../../core/meeting.dart';
import '../../core/providers.dart';
import '../../core/session/session_controller.dart';
import '../../core/strings/app_text.dart';
import '../../shared/widgets/message_banner.dart';
import 'data/volunteer_models.dart';
import 'home_fields.dart';

String _problem(AppText text, Object error) {
  if (error is ApiException && error.code == 'home_in_use') {
    return text('volunteer.error.inUse');
  }
  return text.error(error);
}

/// Offer to lead a home group, or offer your home for one; the church's ADMIN pairs leaders with
/// homes (docs/verification.md, "Volunteers"; decision D-57).
class VolunteerScreen extends ConsumerStatefulWidget {
  const VolunteerScreen({super.key});

  @override
  ConsumerState<VolunteerScreen> createState() => _VolunteerScreenState();
}

class _VolunteerScreenState extends ConsumerState<VolunteerScreen> {
  MyVolunteering? _mine;
  Object? _error;
  bool _loading = true;
  String? _notice;
  String? _failure;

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
      final mine = await ref.read(volunteerRepositoryProvider).mine();
      if (mounted) setState(() => _mine = mine);
    } catch (error) {
      if (mounted) setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  /// After an answer: the message, a fresh list, and who they are (their host status may change).
  Future<void> _done(String message) async {
    setState(() {
      _notice = message;
      _failure = null;
    });
    await _load();
    await ref.read(sessionProvider.notifier).refreshPerson();
  }

  void _failed(String message) => setState(() {
    _failure = message;
    _notice = null;
  });

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final person = ref.watch(personProvider);
    final status = person?.status;
    final member =
        status == PersonStatus.searcher || status == PersonStatus.provider;
    final pending = status == PersonStatus.pending;
    final mine = _mine;
    final title = Theme.of(context).textTheme.titleMedium;

    /// One tab's list: the shared messages, then that tab's own part.
    Widget tab(List<Widget> Function(MyVolunteering mine) part) =>
        RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            children: [
              if (_notice != null)
                MessageBanner(_notice!, kind: BannerKind.success),
              if (_failure != null) MessageBanner(_failure!),
              if (_error != null) ...[
                MessageBanner(text.error(_error!)),
                FilledButton(
                  key: const Key('retry'),
                  onPressed: _load,
                  child: Text(text('common.retry')),
                ),
              ],
              if (_loading && mine == null && _error == null)
                Center(
                  child: Semantics(
                    label: text('config.loading'),
                    child: const CircularProgressIndicator(),
                  ),
                ),
              if (mine != null) ...part(mine),
            ],
          ),
        );

    // An applicant can only offer a home, so theirs opens on Home.
    return DefaultTabController(
      length: 2,
      initialIndex: pending ? 1 : 0,
      child: Scaffold(
        appBar: AppBar(
          title: Text(text('volunteer.title')),
          bottom: TabBar(
            tabs: [
              Tab(key: const Key('tab-lead'), text: text('volunteer.tab.lead')),
              Tab(key: const Key('tab-home'), text: text('volunteer.tab.home')),
            ],
          ),
        ),
        body: SafeArea(
          child: TabBarView(
            children: [
              tab(
                (mine) => [
                  Semantics(
                    header: true,
                    child: Text(text('volunteer.lead.title'), style: title),
                  ),
                  if (member)
                    _LeaderForm(
                      key: ValueKey(mine.leaderOffer?.id ?? 'none'),
                      offer: mine.leaderOffer,
                      onDone: _done,
                      onFailed: _failed,
                    )
                  else
                    Text(
                      pending
                          ? text('volunteer.lead.pending')
                          : text('volunteer.lead.leader'),
                    ),
                ],
              ),
              tab(
                (mine) => [
                  Semantics(
                    header: true,
                    child: Text(text('volunteer.home.title'), style: title),
                  ),
                  if (!member && !pending)
                    Text(text('volunteer.home.leader'))
                  else ...[
                    Text(text('volunteer.home.text')),
                    for (final home in mine.homeOffers)
                      _HomeTile(
                        key: Key('home-${home.id}'),
                        home: home,
                        pending: pending,
                        onDone: _done,
                        onFailed: _failed,
                      ),
                    const SizedBox(height: 16),
                    _HomeForm(onDone: _done, onFailed: _failed),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LeaderForm extends ConsumerStatefulWidget {
  const _LeaderForm({
    super.key,
    required this.offer,
    required this.onDone,
    required this.onFailed,
  });

  final LeaderOffer? offer;
  final Future<void> Function(String message) onDone;
  final void Function(String message) onFailed;

  @override
  ConsumerState<_LeaderForm> createState() => _LeaderFormState();
}

class _LeaderFormState extends ConsumerState<_LeaderForm> {
  /// The weekdays a leader may offer; one start and finish time for all of them.
  static const _weekdays = [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
  ];

  final Set<String> _days = {};
  final _starts = TextEditingController();
  final _ends = TextEditingController();
  final _area = TextEditingController();
  final _km = TextEditingController(text: '10');
  String? _timeProblem;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    final offer = widget.offer;
    if (offer != null) {
      _days.addAll(offer.availability.map((m) => m.day));
      if (offer.availability.isNotEmpty) {
        _starts.text = clock(offer.availability.first.starts);
        _ends.text = clock(offer.availability.first.ends);
      }
      _area.text = offer.area;
      _km.text = '${offer.travelKm}';
    }
  }

  @override
  void dispose() {
    _starts.dispose();
    _ends.dispose();
    _area.dispose();
    _km.dispose();
    super.dispose();
  }

  int? get _distance {
    final km = int.tryParse(_km.text.trim());
    return km != null && km >= 1 && km <= 100 ? km : null;
  }

  Future<void> _offer() async {
    // One weekly time for each day ticked, in the order of the week.
    final checked = [
      for (final day in _weekdays.where(_days.contains))
        checkMeeting(day, _starts.text, _ends.text),
    ];
    setState(() {
      _timeProblem = checked.isEmpty
          ? 'volunteer.lead.timeNeeded'
          : checked.first.problem;
    });
    final km = _distance;
    if (_timeProblem != null || km == null) return;
    final text = ref.read(appTextProvider);
    setState(() => _busy = true);
    try {
      await ref
          .read(volunteerRepositoryProvider)
          .offerToLead(
            [for (final c in checked) c.meeting!],
            _area.text.trim(),
            km,
          );
      await widget.onDone(
        widget.offer == null
            ? text('volunteer.lead.made')
            : text('volunteer.lead.changed'),
      );
    } catch (error) {
      widget.onFailed(_problem(text, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _withdraw() async {
    final text = ref.read(appTextProvider);
    setState(() => _busy = true);
    try {
      await ref.read(volunteerRepositoryProvider).withdrawLeaderOffer();
      await widget.onDone(text('volunteer.lead.withdrawn'));
    } catch (error) {
      widget.onFailed(_problem(text, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final offer = widget.offer;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          offer == null
              ? text('volunteer.lead.text')
              : text('volunteer.lead.open'),
        ),
        const SizedBox(height: 8),
        Text(
          text('volunteer.lead.when'),
          style: Theme.of(context).textTheme.titleSmall,
        ),
        for (final day in _weekdays)
          CheckboxListTile(
            key: Key('free-$day'),
            contentPadding: EdgeInsets.zero,
            dense: true,
            controlAffinity: ListTileControlAffinity.leading,
            value: _days.contains(day),
            title: Text(text('meeting.day.$day')),
            onChanged: (on) =>
                setState(() => on == true ? _days.add(day) : _days.remove(day)),
          ),
        TextField(
          key: const Key('free-starts'),
          controller: _starts,
          maxLength: 5,
          keyboardType: TextInputType.datetime,
          decoration: InputDecoration(
            labelText: text('meeting.starts'),
            helperText: text('meeting.clockHint'),
          ),
          onChanged: (_) => setState(() {}),
        ),
        TextField(
          key: const Key('free-ends'),
          controller: _ends,
          maxLength: 5,
          keyboardType: TextInputType.datetime,
          decoration: InputDecoration(
            labelText: text('meeting.ends'),
            helperText: text('meeting.clockHint'),
            errorText: _timeProblem == null ? null : text(_timeProblem!),
            errorMaxLines: 3,
          ),
          onChanged: (_) => setState(() {}),
        ),
        TextField(
          key: const Key('leader-area'),
          controller: _area,
          maxLength: 120,
          decoration: InputDecoration(
            labelText: text('volunteer.lead.area'),
            helperText: text('volunteer.lead.areaHint'),
            helperMaxLines: 3,
          ),
          onChanged: (_) => setState(() {}),
        ),
        TextField(
          key: const Key('travel-km'),
          controller: _km,
          maxLength: 3,
          keyboardType: TextInputType.number,
          decoration: InputDecoration(
            labelText: text('volunteer.lead.km'),
            errorText: _distance == null
                ? text('volunteer.lead.kmError')
                : null,
          ),
          onChanged: (_) => setState(() {}),
        ),
        Wrap(
          spacing: 8,
          children: [
            FilledButton(
              key: const Key('offer-to-lead'),
              onPressed: _busy || _area.text.trim().length < 2 ? null : _offer,
              child: Text(
                offer == null
                    ? text('volunteer.lead.offer')
                    : text('volunteer.lead.change'),
              ),
            ),
            if (offer != null)
              OutlinedButton(
                key: const Key('withdraw-leader-offer'),
                onPressed: _busy ? null : _withdraw,
                child: Text(text('volunteer.lead.withdraw')),
              ),
          ],
        ),
      ],
    );
  }
}

class _HomeTile extends ConsumerStatefulWidget {
  const _HomeTile({
    super.key,
    required this.home,
    required this.pending,
    required this.onDone,
    required this.onFailed,
  });

  final HomeOffer home;
  final bool pending;
  final Future<void> Function(String message) onDone;
  final void Function(String message) onFailed;

  @override
  ConsumerState<_HomeTile> createState() => _HomeTileState();
}

class _HomeTileState extends ConsumerState<_HomeTile> {
  bool _busy = false;

  Future<void> _withdraw() async {
    final text = ref.read(appTextProvider);
    final inUse = widget.home.group != null;
    setState(() => _busy = true);
    try {
      await ref.read(volunteerRepositoryProvider).withdrawHome(widget.home.id);
      await widget.onDone(
        inUse
            ? text('volunteer.home.stopped')
            : text('volunteer.home.withdrawn'),
      );
    } catch (error) {
      widget.onFailed(_problem(text, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final home = widget.home;
    final group = home.group;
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
                home.slot.describe(text),
                text('volunteer.home.holds', {'n': '${home.capacity}'}),
              ].join(' · '),
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 4),
            Text(
              group != null
                  ? text('volunteer.home.inUse', {'group': group.name})
                  : widget.pending
                  ? text('volunteer.home.waitsAdmitted')
                  : text('volunteer.home.waits'),
            ),
            Wrap(
              spacing: 8,
              children: [
                TextButton(
                  onPressed: () =>
                      ref.read(webLauncherProvider)(mapAddress(home.location)),
                  child: Text(text('volunteer.home.map')),
                ),
                OutlinedButton(
                  key: Key('withdraw-home-${home.id}'),
                  onPressed: _busy ? null : _withdraw,
                  child: Text(
                    group != null
                        ? text('volunteer.home.stop')
                        : text('volunteer.home.withdraw'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _HomeForm extends ConsumerStatefulWidget {
  const _HomeForm({required this.onDone, required this.onFailed});

  final Future<void> Function(String message) onDone;
  final void Function(String message) onFailed;

  @override
  ConsumerState<_HomeForm> createState() => _HomeFormState();
}

class _HomeFormState extends ConsumerState<_HomeForm> {
  final _home = HomeFields();
  bool _busy = false;

  @override
  void dispose() {
    _home.dispose();
    super.dispose();
  }

  Future<void> _offer() async {
    final home = _home.check();
    setState(() {});
    if (home == null) return;
    final text = ref.read(appTextProvider);
    setState(() => _busy = true);
    try {
      await ref.read(volunteerRepositoryProvider).offerHome(home);
      setState(_home.clear);
      await widget.onDone(text('volunteer.home.made'));
    } catch (error) {
      widget.onFailed(_problem(text, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            text('volunteer.home.add'),
            style: Theme.of(context).textTheme.titleSmall,
          ),
        ),
        ..._home.build(context, text, onChanged: () => setState(() {})),
        FilledButton(
          key: const Key('offer-home'),
          onPressed: _busy || !_home.filled ? null : _offer,
          child: Text(text('volunteer.home.offer')),
        ),
      ],
    );
  }
}
