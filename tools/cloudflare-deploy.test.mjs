import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

// The Cloudflare token can replace any Worker in the account, so corpo's hosting runbook keeps it
// away from untrusted code: only the deploy job reads it, only on pushes to main, and that job runs
// nothing but Wrangler on the site CI assembled.
// https://github.com/wintermuted/corpo/blob/main/hosting/README.md#rules-for-the-cloudflare-token

const root = resolve(import.meta.dirname, '..');
const directory = join(root, '.github', 'workflows');
const workflows = readdirSync(directory)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => ({
    name,
    text: readFileSync(join(directory, name), 'utf8').replaceAll('\r', ''),
  }));
const ci = workflows.find(({ name }) => name === 'ci.yml').text;
const wrangler = readFileSync(join(root, 'wrangler.jsonc'), 'utf8');

/** Returns a job's lines from ci.yml, up to the next job or the comment above it. */
const job = (id) => {
  const start = ci.indexOf(`\n  ${id}:\n`);
  assert.ok(start >= 0, `ci.yml has a ${id} job`);
  const next = ci.slice(start + 1).search(/\n {2}\S/);
  return next < 0 ? ci.slice(start) : ci.slice(start, start + 1 + next);
};

/** Returns the ids of ci.yml's jobs, in order. */
const jobIds = () =>
  [...ci.slice(ci.indexOf('\njobs:\n')).matchAll(/^ {2}([\w-]+):$/gm)].map(([, id]) => id);

/** The Worker's address, from the custom domain in wrangler.jsonc. */
const address = `https://${/"pattern": "([^"]+)", "custom_domain": true/.exec(wrangler)[1]}/`;

/** The folder the Worker serves, from `assets.directory` in wrangler.jsonc, such as `site`. */
const assets = /"directory": "\.\/([^"]+)"/.exec(wrangler)[1];

test('only the cloudflare job reads the Cloudflare token or its environment', () => {
  const cloudflare = job('cloudflare');
  for (const { name, text } of workflows) {
    const outside = name === 'ci.yml' ? text.replace(cloudflare, '') : text;
    assert.doesNotMatch(outside, /CLOUDFLARE_API_TOKEN|(name|environment): cloudflare\b/, name);
  }
  assert.match(cloudflare, /\n {6}name: cloudflare\n/);
  assert.match(cloudflare, /CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CLOUDFLARE_API_TOKEN \}\}/);
});

test('the cloudflare job deploys only pushes to main, and runs only Wrangler', () => {
  const cloudflare = job('cloudflare');
  assert.match(
    cloudflare,
    /\n {4}if: .*github\.event_name == 'push' && github\.ref == 'refs\/heads\/main' \}\}\n/,
  );
  assert.deepEqual(
    [...cloudflare.matchAll(/uses: ([^@\s]+)@/g)].map(([, action]) => action),
    ['actions/checkout', 'actions/setup-node', 'actions/download-artifact'],
  );
  assert.match(
    cloudflare,
    /sparse-checkout: \|\n {12}wrangler\.jsonc\n {12}package-lock\.json\n {12}\.nvmrc\n/,
  );
  assert.match(cloudflare, /persist-credentials: false/);
  assert.doesNotMatch(cloudflare, /npm (ci|install|run|test)|\bnx\b|scripts\/|tools\//);
  assert.match(cloudflare, /npx --yes "wrangler@\$version" deploy\n/);
  assert.match(cloudflare, /\n {6}cancel-in-progress: false\n {6}queue: max\n/);
  const steps = cloudflare.slice(cloudflare.indexOf('current=true')).split('\n      - ').slice(1);
  assert.equal(steps.length, 4);
  for (const step of steps) assert.match(step, /if: steps\.current\.outputs\.current == 'true'/);
});

test('the build, the deploy and its health check use the address in wrangler.jsonc', () => {
  assert.equal(address, 'https://pixel-art-builder.jnyeholt.io/');
  assert.ok(
    job('quality').includes(`SITE_URL: \${{ steps.pages.outputs.base_url || '${address}' }}\n`),
  );
  assert.ok(job('cloudflare').includes(`\n      url: ${address}\n`));
  const health = job('cloudflare-health');
  assert.ok(health.includes(`url="${address}$1"`));
  assert.ok(health.includes(`check "" 200 'property="og:url" content="${address}"'`));
  assert.match(health, /-L "\$url" \|\| true\)"/);
  assert.doesNotMatch(health, /environment:|secrets\./);
});

test('the deploy downloads the site artifact into the folder the Worker serves', () => {
  assert.match(job('site'), /\n {10}name: site\n {10}path: site\n/);
  assert.match(job('cloudflare'), new RegExp(`\n {10}name: site\n {10}path: ${assets} `));
});

test('GitHub Pages deploys only from a manual run on main', () => {
  const manual = "github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'";
  assert.ok(job('pages').includes(`&& ${manual} }}\n`));
  assert.ok(job('quality').includes(`if: ${manual}\n        uses: actions/configure-pages@`));
  assert.ok(job('site').includes(`if: ${manual}\n        uses: actions/upload-pages-artifact@`));
  for (const { name, text } of workflows) {
    const outside = name === 'ci.yml' ? text.replace(job('pages'), '') : text;
    assert.doesNotMatch(outside, /actions\/deploy-pages|pages: write/, name);
  }
});

test('CI needs every other job, so the required check covers the deploys', () => {
  const needs = /\n {4}needs: \[([^\]]+)\]/
    .exec(job('ci'))[1]
    .split(',')
    .map((id) => id.trim());
  assert.deepEqual(
    needs.toSorted(),
    jobIds()
      .filter((id) => id !== 'ci')
      .toSorted(),
  );
});
