// Text that may stay English in the pseudo-locales, which pseudo-locale.e2e.ts and
// moved-notice.e2e.ts allow on every view.

/** The text that may stay English on every view. */
export const ALLOWED_TEXT: RegExp[] = [
  // Color codes follow the swatch names in their tooltips.
  /#[0-9a-f]{6}\b/i,
  // Shortcut key names stay as typed in every language (`isKeyboardKey` in i18n/config.ts).
  // The en-Arab text wraps them in bidirectional control characters (U+202A to U+202E), and
  // both pseudo-locales isolate them as interpolated values (U+2066 to U+2069).
  /\([\u202A-\u202E\u2066-\u2069]*(?:Ctrl\+)?(?:Shift\+)?[A-Z][\u202A-\u202E\u2066-\u2069]*\)/,
];
