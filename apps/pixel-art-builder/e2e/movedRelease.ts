// The old GitHub Pages address's last release, which tells people the app has moved (corpo's
// hosting runbook, step 4). playwright.moved.config.ts builds it as CI's manual run on main does,
// and e2e/moved-notice.e2e.ts checks it.

/** The old address the release is built for, as `SITE_URL`. Its path is the server's base path. */
export const OLD_ADDRESS = 'https://wintermuted.github.io/pixel-art-builder/';

/** `MOVED_TO` and `MOVED_STOP_DATE`, as CI sets them, with a fixed stop date. */
export const MOVED = { to: 'https://pixel-art-builder.jnyeholt.io/', stopDate: '2027-03-30' };
