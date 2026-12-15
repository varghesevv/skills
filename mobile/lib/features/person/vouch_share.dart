import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/env.dart';
import '../../core/format.dart';
import '../../core/providers.dart';
import '../../shared/widgets/async_view.dart';
import 'data/vouching_models.dart';
import 'person_providers.dart';

/// For an applicant: their one vouch link to copy, and the vouches received so far.
class VouchShare extends ConsumerWidget {
  const VouchShare({super.key, this.inline = false, this.between = const []});

  /// On an applicant's home: just the link, as the last lines of the page.
  final bool inline;

  /// Shown between the link and the Copy button.
  final List<Widget> between;

  @override
  Widget build(BuildContext context, WidgetRef ref) => inline
      ? _ShareLink(showTitle: false, between: between)
      : const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [_ShareLink(), Divider(height: 32), VouchesReceived()],
        );
}

class _ShareLink extends ConsumerStatefulWidget {
  const _ShareLink({this.showTitle = true, this.between = const []});

  final bool showTitle;
  final List<Widget> between;

  @override
  ConsumerState<_ShareLink> createState() => _ShareLinkState();
}

class _ShareLinkState extends ConsumerState<_ShareLink> {
  bool _copied = false;

  Future<void> _copy(String url) async {
    await Clipboard.setData(ClipboardData(text: url));
    if (mounted) setState(() => _copied = true);
  }

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(appTextProvider);
    final link = ref.watch(vouchLinkProvider);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (widget.showTitle) ...[
          Semantics(
            header: true,
            child: Text(
              text('vouch.share.title'),
              style: Theme.of(context).textTheme.titleMedium,
            ),
          ),
          const SizedBox(height: 8),
        ],
        InlineAsyncView<VouchLink>(
          value: link,
          onRetry: () => ref.invalidate(vouchLinkProvider),
          builder: (link) {
            final url = vouchLinkFor(link.token, apiBase: Env.apiBaseUrl);
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Semantics(
                  label: text('vouch.share.label'),
                  child: SelectableText(url, key: const Key('vouch-link')),
                ),
                const SizedBox(height: 8),
                ...widget.between,
                FilledButton.icon(
                  key: const Key('copy-vouch-link'),
                  onPressed: () => _copy(url),
                  icon: const Icon(Icons.copy),
                  label: Text(
                    _copied
                        ? text('vouch.share.copied')
                        : text('vouch.share.copy'),
                  ),
                ),
              ],
            );
          },
        ),
        // Without the link, what sits around it still shows.
        if (!link.hasValue) ...[const SizedBox(height: 8), ...widget.between],
      ],
    );
  }
}

/// The vouches an applicant has received, marking those that do not count now.
class VouchesReceived extends ConsumerWidget {
  const VouchesReceived({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = ref.watch(appTextProvider);
    final received = ref.watch(vouchesReceivedProvider);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            text('vouch.received.title'),
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
        const SizedBox(height: 8),
        InlineAsyncView<List<VouchReceived>>(
          value: received,
          onRetry: () => ref.invalidate(vouchesReceivedProvider),
          builder: (items) => items.isEmpty
              ? Text(text('vouch.received.none'))
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (final vouch in items)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Text(
                          [
                            text('vouch.received.from', {
                              'name': vouch.voucherName,
                              'church': vouch.churchName,
                            }),
                            formatPeriodTime(vouch.createdAt),
                            if (!vouch.live) text('vouch.received.notCounting'),
                          ].join(' · '),
                        ),
                      ),
                  ],
                ),
        ),
      ],
    );
  }
}
