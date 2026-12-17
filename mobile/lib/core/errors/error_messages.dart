import '../api/api_exception.dart';
import '../terminology/terms.dart';

/// A message safe to show a person, chosen from the error code. Same texts as the web
/// (`frontend/src/shared/errors.ts` and `i18n`). Never includes anything the person typed or
/// the server's own message. [terms] resolves `{organisation}` style words.
String messageFor(Object error, Terms terms) {
  if (error is ApiException) {
    final text = _byCode(error);
    if (text != null) return terms.apply(text);
  }
  return _generic;
}

const _generic = 'Something went wrong. Please try again.';

int _minutes(ApiException error) =>
    ((error.retryAfterSeconds ?? 60) / 60).ceil().clamp(1, 1 << 30);

String? _byCode(ApiException e) {
  switch (e.code) {
    case 'invalid_credentials':
      return 'Invalid email or password.';
    case 'organisation_pending':
      return 'This {organisation} is still waiting for admin approval.';
    case 'organisation_rejected':
      return 'This {organisation} was not approved.';
    case 'too_many_attempts':
      return 'Too many failed attempts. Try again in ${_minutes(e)} minute(s).';
    case 'reveal_limit_reached':
      return 'You have revealed many numbers recently. Try again in ${_minutes(e)} minute(s).';
    case 'cannot_rate_self':
      return 'You cannot rate yourself.';
    case 'own_number':
      return 'This is your own number.';
    case 'account_exists':
      return 'An account with these details already exists. Try logging in instead.';
    case 'group_full':
      return 'This {homegroup} is full.';
    case 'not_waiting':
      return 'Someone else placed this person a moment ago, or they chose a {homegroup} themselves.';
    case 'not_placed':
      return 'This person is not in a {homegroup} yet. A leader places them first.';
    case 'invalid_choice':
      return 'That {homegroup} is not available. Please choose another one.';
    case 'account_revoked':
      return 'This account has no access.';
    case 'not_pending':
      return 'Your application has already been decided.';
    case 'invalid_password':
      return 'The password is not correct.';
    case 'rate_limited':
      return 'Too many requests. Please try again in ${_minutes(e)} minute(s).';
    case 'email_taken':
      return 'An account with this email already exists.';
    case 'invalid_reset_token':
      return 'This reset link is invalid or has expired. Request a new one.';
    case 'network_error':
      return 'Cannot reach the server. Check your connection and try again.';
    case 'service_unavailable':
      return 'The service is temporarily unavailable. Please try again soon.';
    case 'validation_error':
      return 'Please correct the highlighted fields.';
    case 'unavailability_overlaps':
      return 'This period overlaps one you already have.';
    case 'label_exists':
      return 'This skill is already in the list.';
    case 'already_suggested':
      return 'This skill has already been suggested.';
    case 'one_skill':
      return 'Choose one skill.';
    case 'pin_required':
      return 'Put your pin on the map on your profile first. Everyone who offers a skill has one.';
    case 'unknown_label':
    case 'invalid_level':
    case 'duplicate_label':
    case 'level_not_selectable':
      return 'One of the selected labels is no longer available. Go back and try again.';
    case 'not_found':
      return 'That item no longer exists. Go back and try again.';
    case 'vouch_not_pending':
      return 'This vouch was already decided. Go back and try again.';
    case 'organisation_not_approved':
      return 'Your {organisation} must be approved by an admin first.';
    case 'already_vouched':
      return 'You already vouch for this {freelancer}.';
    case 'already_rated':
      return 'You already rated this {freelancer}. Open your rating to change it.';
    case 'forbidden':
      return 'You are not allowed to do this.';
    case 'availability_range':
      return 'Give both dates, with the start before the end.';
    case 'chat_blocked':
      return 'You cannot write to this person.';
    case 'chat_closed':
      return 'This person can no longer be written to.';
    case 'chat_rate_limited':
      return 'You are sending messages too fast. Wait a moment and try again.';
    case 'chat_new_conversation_limit':
      return 'You have started many conversations today. Try again tomorrow.';
    case 'chat_message_empty':
      return 'Write something to send.';
    case 'chat_message_too_long':
      return 'This message is too long.';
    case 'chat_message_invalid':
      return 'This message cannot be sent.';
    case 'chat_not_allowed':
      return 'You are not allowed to do this in this conversation.';
    case 'cannot_message_self':
      return 'You cannot write to yourself.';
    case 'report_error':
    case 'report_window':
      return 'The report could not run for these dates. Check the date range.';
  }
  return null;
}

/// Field-level messages from a `validation_error` answer, keyed by API field name. The server
/// texts describe the rule only and never include what the person typed.
Map<String, String> serverFieldErrors(Object error) {
  if (error is! ApiException || error.code != 'validation_error') {
    return const {};
  }
  final fields = error.details['fields'];
  if (fields is! List) return const {};
  final result = <String, String>{};
  for (final item in fields) {
    if (item is Map && item['field'] is String && item['message'] is String) {
      result.putIfAbsent(
        item['field'] as String,
        () => item['message'] as String,
      );
    }
  }
  return result;
}
