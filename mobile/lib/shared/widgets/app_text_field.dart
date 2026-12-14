import 'package:flutter/material.dart';

/// A labelled text field with an optional hint and error message. The label is always visible
/// (also to screen readers); phone keyboards and autofill follow the field's meaning.
class AppTextField extends StatelessWidget {
  const AppTextField({
    super.key,
    required this.label,
    required this.controller,
    this.error,
    this.hint,
    this.placeholder,
    this.keyboardType,
    this.autofillHints,
    this.textInputAction = TextInputAction.next,
    this.onSubmitted,
    this.obscure = false,
    this.suffix,
    this.enabled = true,
    this.onChanged,
    this.focusNode,
    this.capitalization = TextCapitalization.none,
    this.maxLength,
    this.lines = 1,
  });

  final String label;
  final TextEditingController controller;
  final String? error;
  final String? hint;

  /// Ghost text inside an empty box, such as an example value.
  final String? placeholder;
  final TextInputType? keyboardType;
  final Iterable<String>? autofillHints;
  final TextInputAction textInputAction;
  final VoidCallback? onSubmitted;
  final bool obscure;
  final Widget? suffix;
  final bool enabled;
  final VoidCallback? onChanged;
  final FocusNode? focusNode;
  final TextCapitalization capitalization;
  final int? maxLength;

  /// More than 1: a box for a few lines of text, such as an introduction.
  final int lines;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      focusNode: focusNode,
      enabled: enabled,
      textCapitalization: capitalization,
      maxLength: maxLength,
      minLines: lines,
      maxLines: lines == 1 ? 1 : null,
      onChanged: onChanged == null ? null : (_) => onChanged!(),
      obscureText: obscure,
      keyboardType: lines > 1 ? TextInputType.multiline : keyboardType,
      autofillHints: autofillHints,
      textInputAction: lines > 1 ? TextInputAction.newline : textInputAction,
      autocorrect: false,
      enableSuggestions: !obscure,
      onSubmitted: onSubmitted == null ? null : (_) => onSubmitted!(),
      decoration: InputDecoration(
        labelText: label,
        helperText: hint,
        hintText: placeholder,
        helperMaxLines: 3,
        errorText: error,
        errorMaxLines: 3,
        counterText: '',
        suffixIcon: suffix,
        border: const OutlineInputBorder(),
      ),
    );
  }
}
