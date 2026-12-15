import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api/api_client.dart';
import 'auth/auth_repository.dart';
import 'auth/token_store.dart';
import '../features/groups/data/group_repository.dart';
import '../features/volunteers/data/volunteer_repository.dart';
import '../features/leader/data/leader_models.dart';
import '../features/leader/data/leader_repository.dart';
import '../features/person/data/person_repository.dart';
import 'env.dart';
import 'terminology/app_config.dart';
import 'strings/app_text.dart';
import 'terminology/terms.dart';

/// Counts the times the server rejected the refresh token (the session is over). The session
/// controller listens to it and returns to the login screen.
class SessionExpiry extends Notifier<int> {
  @override
  int build() => 0;

  void signal() => state++;
}

/// Counts the times the server refused a call because of the person's status. The session
/// controller listens to it and asks who the person is again.
class AccessDenied extends Notifier<int> {
  @override
  int build() => 0;

  void signal() => state++;
}

final accessDeniedProvider = NotifierProvider<AccessDenied, int>(
  AccessDenied.new,
);

final sessionExpiredProvider = NotifierProvider<SessionExpiry, int>(
  SessionExpiry.new,
);

/// The running app's version (`X.Y.Z`); empty in debug and test runs. Overridden in tests.
final appVersionProvider = Provider<String>((ref) => Env.appVersion);

/// The address of the privacy statement, or empty when the build has none. A provider so tests
/// can set it.
final privacyUrlProvider = Provider<String>((ref) {
  final url = Env.privacyUrl;
  return Env.isPrivacyAddress(url) ? url : '';
});

/// Opens a web address in the phone's browser; false when nothing could open it. A provider so
/// tests can replace it.
final webLauncherProvider = Provider<Future<bool> Function(Uri address)>((ref) {
  return (address) => launchUrl(address, mode: LaunchMode.externalApplication);
});

final tokenStoreProvider = Provider<TokenStore>((ref) => SecureTokenStore());

final dioProvider = Provider<Dio>((ref) {
  return Dio(
    BaseOptions(
      baseUrl: Env.apiBaseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 30),
    ),
  );
});

final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(
    dio: ref.watch(dioProvider),
    tokens: ref.watch(tokenStoreProvider),
    appVersion: Env.appVersion,
    onSessionExpired: () => ref.read(sessionExpiredProvider.notifier).signal(),
    onAccessDenied: () => ref.read(accessDeniedProvider.notifier).signal(),
  );
});

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return AuthRepository(
    ref.watch(apiClientProvider),
    ref.watch(tokenStoreProvider),
  );
});

final personRepositoryProvider = Provider<PersonRepository>((ref) {
  return PersonRepository(ref.watch(apiClientProvider));
});

final leaderRepositoryProvider = Provider<LeaderRepository>((ref) {
  return LeaderRepository(ref.watch(apiClientProvider));
});

/// The verification conditions, fixed once Skills is set up: read once per session.
final verificationConditionsProvider = FutureProvider<List<Condition>>((ref) {
  return ref.watch(leaderRepositoryProvider).conditions();
});

final groupRepositoryProvider = Provider<GroupRepository>((ref) {
  return GroupRepository(ref.watch(apiClientProvider));
});

final volunteerRepositoryProvider = Provider<VolunteerRepository>((ref) {
  return VolunteerRepository(ref.watch(apiClientProvider));
});

final appConfigRepositoryProvider = Provider<AppConfigRepository>((ref) {
  return AppConfigRepository(ref.watch(apiClientProvider));
});

/// The installation's words and app versions. Screens wait for it (or show "try again")
/// before they show any role word: there is no built-in copy of the words.
final appConfigProvider = FutureProvider<AppConfig>((ref) {
  return ref.watch(appConfigRepositoryProvider).fetch();
});

/// The words, once the app config has loaded.
final termsProvider = Provider<Terms?>((ref) {
  return ref
      .watch(appConfigProvider)
      .whenOrNull(data: (config) => config.terms);
});

/// Texts with the role words filled in. Only valid once the app config has loaded; the config
/// gate keeps every screen behind that.
final appTextProvider = Provider<AppText>((ref) {
  final terms = ref.watch(termsProvider);
  if (terms == null) throw StateError('Role words are not loaded yet');
  return AppText(terms);
});
