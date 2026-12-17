import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/errors/error_messages.dart';
import '../../../core/pin.dart';
import '../../../core/providers.dart';
import '../../../core/validation/validators.dart';
import '../../../shared/widgets/app_text_field.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/maps.dart';
import '../../../shared/widgets/message_banner.dart';
import '../../person/person_router_paths.dart';
import '../data/freelancer_profile.dart';
import '../data/label.dart';
import '../freelancer_providers.dart';
import '../labels/labels_screen.dart';

const aboutMax = 500;

/// A provider's whole page, as on the web: her details and where she works, then her skills,
/// About me and her timings, each with its own Save, and a way to her availability.
class FreelancerProfileScreen extends ConsumerWidget {
  const FreelancerProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = ref.watch(appTextProvider);
    final profile = ref.watch(freelancerProfileProvider);
    final catalog = ref.watch(labelCatalogProvider);
    return Scaffold(
      appBar: AppBar(title: Text(text('profile.title'))),
      body: SafeArea(
        child: AsyncView<FreelancerProfile>(
          value: profile,
          onRetry: () => ref.invalidate(freelancerProfileProvider),
          builder: (me) => AsyncView<List<Label>>(
            value: catalog,
            onRetry: () => ref.invalidate(labelCatalogProvider),
            builder: (labels) =>
                _ProfilePage(key: ValueKey(me.id), profile: me, labels: labels),
          ),
        ),
      ),
    );
  }
}

class _ProfilePage extends ConsumerWidget {
  const _ProfilePage({super.key, required this.profile, required this.labels});

  final FreelancerProfile profile;
  final List<Label> labels;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = ref.watch(appTextProvider);
    final heading = Theme.of(context).textTheme.titleLarge;
    Widget title(String key) => Padding(
      padding: const EdgeInsets.only(top: 24, bottom: 12),
      child: Semantics(header: true, child: Text(text(key), style: heading)),
    );
    return ListView(
      padding: const EdgeInsets.all(16),
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      children: [
        _DetailsForm(profile: profile, labels: labels),
        title('labels.title'),
        LabelsForm(
          profile: profile,
          labels: labels,
          kinds: const ['skill'],
          saveKey: const Key('skills-save'),
        ),
        title('profile.about'),
        _AboutForm(profile: profile),
        const SizedBox(height: 24),
        LabelsForm(
          profile: profile,
          labels: labels,
          kinds: const ['timing'],
          saveKey: const Key('timings-save'),
        ),
        Card(
          child: ListTile(
            key: const Key('open-availability'),
            leading: const Icon(Icons.event_busy_outlined),
            title: Text(text('profile.availabilityLink')),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(personAvailability),
          ),
        ),
      ],
    );
  }
}

/// Her details, the languages she speaks and where she works, saved together.
class _DetailsForm extends ConsumerStatefulWidget {
  const _DetailsForm({required this.profile, required this.labels});

  final FreelancerProfile profile;
  final List<Label> labels;

  @override
  ConsumerState<_DetailsForm> createState() => _DetailsFormState();
}

class _DetailsFormState extends ConsumerState<_DetailsForm> {
  late final _name = TextEditingController();
  late final _mobile = TextEditingController();
  late final _language = TextEditingController();
  late final _rate = TextEditingController();
  late final _radius = TextEditingController();
  late final _address = TextEditingController();
  final _addressFocus = FocusNode();
  late bool _negotiable;
  late Set<String> _spoken;
  Pin? _pin;

  /// Bumped when the pin is moved from outside the map, so the map centres on it.
  int _placedTimes = 0;

  /// The address last looked up, so leaving the box unchanged does not look it up again.
  String _placed = '';
  bool _notFound = false;
  Map<String, String> _errors = const {}; // field -> shown message
  String? _formError;
  bool _busy = false;
  bool _saved = false;

  List<Label> get _languages => [
    for (final l in widget.labels)
      if (l.type == 'language') l,
  ];

  @override
  void initState() {
    super.initState();
    _fill(widget.profile);
    _addressFocus.addListener(() {
      if (!_addressFocus.hasFocus) _placeAddress();
    });
  }

  void _fill(FreelancerProfile p) {
    _name.text = p.fullName ?? '';
    _mobile.text = p.mobileNumber;
    _language.text = p.primaryLanguage ?? '';
    final rate = p.ratePerHour;
    // 45.0 is shown as 45, 45.5 as 45.5.
    _rate.text = rate == null
        ? ''
        : (rate == rate.roundToDouble()
              ? rate.toInt().toString()
              : rate.toString());
    _radius.text = p.travelRadiusKm?.toString() ?? '';
    _address.text = p.businessAddress ?? '';
    _placed = _address.text.trim();
    _negotiable = p.isRateNegotiable;
    _spoken = {
      for (final item in p.labels)
        if (item.label.type == 'language') item.label.id,
    };
    _pin = p.pin;
  }

  @override
  void dispose() {
    for (final c in [_name, _mobile, _language, _rate, _radius, _address]) {
      c.dispose();
    }
    _addressFocus.dispose();
    super.dispose();
  }

  void _edited() {
    if (_saved) setState(() => _saved = false);
  }

  /// Puts the pin where the business address is, when she has typed a new one.
  Future<void> _placeAddress() async {
    final address = _address.text.trim();
    if (address.length < 3 || address == _placed) return;
    _placed = address;
    try {
      final found = await ref
          .read(freelancerRepositoryProvider)
          .findPlace(address);
      if (!mounted) return;
      setState(() {
        _notFound = found == null;
        if (found != null) {
          _pin = found;
          _placedTimes++;
          _saved = false;
        }
      });
    } catch (_) {
      // The lookup is a help only: she can still tap the map.
      if (mounted) setState(() => _notFound = true);
    }
  }

  String get _whatsappDigits => _mobile.text.replaceAll(RegExp(r'\D'), '');

  Future<void> _save() async {
    final text = ref.read(appTextProvider);
    // The server saves every rate in the one currency of Skills.
    final currency = ref.read(appConfigProvider).value?.currency ?? 'AED';
    final failed = validateFreelancerProfile(
      fullNameValue: _name.text,
      mobileNumber: _mobile.text,
      nationality: widget.profile.nationality ?? '',
      primaryLanguage: _language.text,
      ratePerHour: _rate.text,
      travelRadiusKm: _radius.text,
      address: _address.text,
    );
    setState(() {
      _errors = {for (final e in failed.entries) e.key: text(e.value)};
      _formError = null;
      _saved = false;
    });
    if (failed.isNotEmpty) return;
    String? orNull(String v) => v.trim().isEmpty ? null : v.trim();
    final rateText = _rate.text.trim();
    final update = FreelancerProfileUpdate(
      fullName: _name.text.trim(),
      mobileNumber: normaliseMobile(_mobile.text),
      // Neither is asked here any more; they go back as they were.
      whatsappAvailability: widget.profile.whatsappAvailability,
      nationality: widget.profile.nationality,
      primaryLanguage: orNull(_language.text),
      ratePerHour: rateText.isEmpty ? null : double.parse(rateText),
      rateCurrency: rateText.isEmpty ? null : currency,
      isRateNegotiable: _negotiable,
      place: ProfilePlace(
        pin: _pin,
        travelRadiusKm: _radius.text.trim().isEmpty
            ? null
            : int.parse(_radius.text.trim()),
        businessAddress: orNull(_address.text),
      ),
    );
    setState(() => _busy = true);
    try {
      final repository = ref.read(freelancerRepositoryProvider);
      final updated = await repository.updateProfile(update);
      // Saving labels replaces them all, so her skills and timings go along unchanged.
      final active = {for (final label in widget.labels) label.id};
      await repository.replaceLabels([
        for (final item in updated.labels)
          if (item.label.type != 'language' && active.contains(item.label.id))
            LabelSelection(
              labelId: item.label.id,
              levelId: item.level != null && active.contains(item.level!.id)
                  ? item.level!.id
                  : null,
            ),
        for (final language in _languages)
          if (_spoken.contains(language.id))
            LabelSelection(labelId: language.id, levelId: null),
      ]);
      if (!mounted) return;
      setState(() {
        _fill(updated);
        _spoken = {
          for (final language in _languages)
            if (_spoken.contains(language.id)) language.id,
        };
        _saved = true;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _errors = serverFieldErrors(error);
        _formError = ref.read(appTextProvider).error(error);
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final theme = Theme.of(context);
    Widget gap(Widget child) =>
        Padding(padding: const EdgeInsets.only(bottom: 16), child: child);
    final digits = _whatsappDigits;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            gap(
              AppTextField(
                label: text('field.fullName'),
                controller: _name,
                error: _errors['full_name'],
                autofillHints: const [AutofillHints.name],
                enabled: !_busy,
                onChanged: _edited,
              ),
            ),
            gap(
              AppTextField(
                label: text('field.mobile'),
                placeholder: text('field.mobilePlaceholder'),
                controller: _mobile,
                error: _errors['mobile_number'],
                keyboardType: TextInputType.phone,
                autofillHints: const [AutofillHints.telephoneNumber],
                enabled: !_busy,
                onChanged: () => setState(() => _saved = false),
                suffix: digits.length >= 7
                    ? IconButton(
                        key: const Key('whatsapp-link'),
                        tooltip: text('profile.whatsappLink'),
                        icon: const _WhatsAppIcon(),
                        onPressed: () => ref.read(webLauncherProvider)(
                          Uri.parse('https://wa.me/$digits'),
                        ),
                      )
                    : null,
              ),
            ),
            gap(
              AppTextField(
                label: text('profile.language'),
                controller: _language,
                error: _errors['primary_language'],
                enabled: !_busy,
                onChanged: _edited,
              ),
            ),
            if (_languages.isNotEmpty)
              gap(
                Semantics(
                  container: true,
                  label: text('labels.language'),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        text('labels.language'),
                        style: theme.textTheme.labelLarge,
                      ),
                      Wrap(
                        spacing: 8,
                        children: [
                          for (final language in _languages)
                            FilterChip(
                              key: Key('language-${language.id}'),
                              label: Text(language.name),
                              selected: _spoken.contains(language.id),
                              onSelected: _busy
                                  ? null
                                  : (on) => setState(() {
                                      _saved = false;
                                      on
                                          ? _spoken.add(language.id)
                                          : _spoken.remove(language.id);
                                    }),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            gap(
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: AppTextField(
                      label: text('profile.rate'),
                      controller: _rate,
                      error: _errors['rate_per_hour'],
                      keyboardType: const TextInputType.numberWithOptions(
                        decimal: true,
                      ),
                      enabled: !_busy,
                      onChanged: _edited,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: CheckboxListTile(
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                      value: _negotiable,
                      onChanged: _busy
                          ? null
                          : (v) {
                              _edited();
                              setState(() => _negotiable = v ?? false);
                            },
                      title: Text(text('profile.negotiable')),
                    ),
                  ),
                ],
              ),
            ),
            gap(
              AppTextField(
                label: text('profile.radius'),
                controller: _radius,
                error: _errors['travel_radius_km'],
                keyboardType: TextInputType.number,
                enabled: !_busy,
                onChanged: _edited,
                suffix: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: Align(
                    widthFactor: 1,
                    child: Text(text('profile.radiusUnit')),
                  ),
                ),
              ),
            ),
            gap(
              AppTextField(
                label: text('profile.businessAddress'),
                placeholder: text('profile.businessAddressPlaceholder'),
                controller: _address,
                focusNode: _addressFocus,
                error:
                    _errors['business_address'] ??
                    (_notFound ? text('profile.addressNotFound') : null),
                maxLength: 300,
                enabled: !_busy,
                onChanged: () => setState(() {
                  _saved = false;
                  _notFound = false;
                }),
                onSubmitted: _placeAddress,
              ),
            ),
            gap(
              KeyedSubtree(
                key: ValueKey(_placedTimes),
                child: PinMap(
                  key: const Key('profile-pin'),
                  label: text('profile.pin'),
                  pin: _pin,
                  kind: 'provider',
                  onChanged: (dropped) => setState(() {
                    _saved = false;
                    _pin = dropped;
                  }),
                ),
              ),
            ),
            gap(Text(text('profile.pinHint'))),
            // Next to the button that was just pressed, so the result is seen on a long form.
            if (_formError != null) gap(MessageBanner(_formError!)),
            if (_saved)
              gap(
                MessageBanner(text('common.saved'), kind: BannerKind.success),
              ),
            FilledButton(
              key: const Key('profile-save'),
              onPressed: _busy ? null : _save,
              child: Text(_busy ? text('common.saving') : text('common.save')),
            ),
          ],
        ),
      ),
    );
  }
}

/// Her own words about herself, which searchers see (D-62). Saved on its own: the rest of her
/// details go back as they were last saved, and the place is left out, so it is kept.
class _AboutForm extends ConsumerStatefulWidget {
  const _AboutForm({required this.profile});

  final FreelancerProfile profile;

  @override
  ConsumerState<_AboutForm> createState() => _AboutFormState();
}

class _AboutFormState extends ConsumerState<_AboutForm> {
  late final _about = TextEditingController(text: widget.profile.aboutMe);
  String? _formError;
  bool _busy = false;
  bool _saved = false;

  @override
  void dispose() {
    _about.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final p = ref.read(freelancerProfileProvider).value ?? widget.profile;
    setState(() {
      _busy = true;
      _formError = null;
      _saved = false;
    });
    try {
      await ref
          .read(freelancerRepositoryProvider)
          .updateProfile(
            FreelancerProfileUpdate(
              fullName: p.fullName ?? '',
              mobileNumber: p.mobileNumber,
              whatsappAvailability: p.whatsappAvailability,
              nationality: p.nationality,
              primaryLanguage: p.primaryLanguage,
              ratePerHour: p.ratePerHour,
              rateCurrency: p.rateCurrency,
              isRateNegotiable: p.isRateNegotiable,
              aboutMe: _about.text,
            ),
          );
      if (mounted) setState(() => _saved = true);
    } catch (error) {
      if (mounted) {
        setState(() => _formError = ref.read(appTextProvider).error(error));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AppTextField(
              key: const Key('about-me'),
              label: text('profile.about'),
              controller: _about,
              maxLength: aboutMax,
              lines: 5,
              enabled: !_busy,
              onChanged: () => setState(() => _saved = false),
            ),
            Padding(
              padding: const EdgeInsets.only(top: 4, bottom: 12),
              child: Text(
                text('profile.aboutCount', {
                  'count': '${_about.text.length}',
                  'max': '$aboutMax',
                }),
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ),
            if (_formError != null) ...[
              MessageBanner(_formError!),
              const SizedBox(height: 12),
            ],
            if (_saved) ...[
              MessageBanner(text('common.saved'), kind: BannerKind.success),
              const SizedBox(height: 12),
            ],
            FilledButton(
              key: const Key('about-save'),
              onPressed: _busy ? null : _save,
              child: Text(_busy ? text('common.saving') : text('common.save')),
            ),
          ],
        ),
      ),
    );
  }
}

/// The WhatsApp mark: a green speech bubble with a handset.
class _WhatsAppIcon extends StatelessWidget {
  const _WhatsAppIcon();

  @override
  Widget build(BuildContext context) => const SizedBox(
    width: 28,
    height: 28,
    child: DecoratedBox(
      decoration: BoxDecoration(
        color: Color(0xFF25D366),
        shape: BoxShape.circle,
      ),
      child: Icon(Icons.phone, color: Colors.white, size: 16),
    ),
  );
}
