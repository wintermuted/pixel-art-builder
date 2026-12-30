import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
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

/** The condition for a manual run on main, the only run that builds for the old address. */
const manual = "github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'";

/** Returns the names and conditions of a job's steps, in order. */
const steps = (text) =>
  text
    .split('\n      - ')
    .slice(1)
    .map((step) => ({
      name: /^name: (.+)$/m.exec(step)?.[1] ?? /^run: (.+)$/m.exec(step)?.[1],
      condition: /^ {8}if: (.+)$/m.exec(step)?.[1],
      // Each line of a `run: |` block, without its indent, ending in a newline as bash reads it.
      script: /^ {8}run: \|\n((?: {10}.*(?:\n|$))+)/m
        .exec(step)?.[1]
        .replace(/^ {10}/gm, '')
        .replace(/\n?$/, '\n'),
    }));

/** Returns the step of a job with a name. */
const step = (text, name) => {
  const found = steps(text).find((candidate) => candidate.name === name);
  assert.ok(found, `the job has a "${name}" step`);
  return found;
};

/** Whether bash is here to run the steps' scripts, as it is on CI's runners. */
const hasBash = spawnSync('bash', ['-c', 'true']).status === 0;

/**
 * Writes `files` into a new folder, then runs `script` there under `bash -e`, as Actions does,
 * and returns its exit status, its output and the folder.
 */
function runScript(t, script, files = {}, env = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'pixel-art-builder-ci-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, file)), { recursive: true });
    writeFileSync(join(folder, file), text);
  }
  const result = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script], {
    cwd: folder,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  return { status: result.status, output: result.stdout + result.stderr, folder };
}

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

// Only a manual run on main builds the old GitHub Pages address's last release, which tells people
// the app has moved (corpo's hosting runbook, step 4), and a release without the notice must never
// reach it. Pushes deploy to Cloudflare, so the new address never shows the notice.
/** The settings a manual run gives the check, with a fixed stop date. */
const moved = { MOVED_TO: address, MOVED_STOP_DATE: '2027-03-30' };

/** Returns the files of a build with the notice, whose script quotes its strings with `quote`. */
function release(quote) {
  const value = (text) => `${quote}${text}${quote}`;
  return {
    'dist/pixel-art-builder/index.html': `<head><meta property="og:url" content="${address}"><link rel="canonical" href="${address}"></head>`,
    'dist/pixel-art-builder/assets/index-abc.js': `var a={to:${value(address)},stopDate:${value('2027-03-30')}};`,
  };
}

test('only a manual run on main turns the moved notice on, and checks the build has it', () => {
  const quality = steps(job('quality'));
  const names = quality.map(({ name }) => name);
  const order = [
    'Turn on the moved notice',
    'npm run build',
    'Check the build has the moved notice',
  ];
  const positions = order.map((name) => names.indexOf(name));
  assert.deepEqual(
    positions,
    positions.filter((position) => position >= 0).toSorted((a, b) => a - b),
  );
  assert.equal(step(job('quality'), 'Turn on the moved notice').condition, manual);
  assert.equal(step(job('quality'), 'Check the build has the moved notice').condition, manual);
  const browser = steps(job('browser')).map(({ name }) => name);
  assert.equal(step(job('browser'), 'Turn on the moved notice').condition, manual);
  assert.ok(browser.indexOf('Turn on the moved notice') < browser.indexOf('Page scans'));
  for (const id of jobIds().filter((id) => !['quality', 'browser'].includes(id)))
    assert.doesNotMatch(job(id), /MOVED_/, id);
  assert.equal(
    step(job('quality'), 'Turn on the moved notice').script,
    step(job('browser'), 'Turn on the moved notice').script,
  );
});

test('the notice says the old address stops 90 days after the run', { skip: !hasBash }, (t) => {
  const { script } = step(job('quality'), 'Turn on the moved notice');
  const { status, output, folder } = runScript(t, script, {}, { GITHUB_ENV: 'github-env' });
  assert.equal(status, 0, output);
  const day = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  assert.equal(
    readFileSync(join(folder, 'github-env'), 'utf8'),
    `MOVED_TO=${address}\nMOVED_STOP_DATE=${day}\n`,
  );
});

test('the check passes a build that has the notice, in any quotes', { skip: !hasBash }, (t) => {
  const { script } = step(job('quality'), 'Check the build has the moved notice');
  for (const quote of ['"', "'", '`']) {
    const { status, output } = runScript(t, script, release(quote), moved);
    assert.equal(status, 0, output);
    assert.ok(
      output.includes(
        `The notice links to ${address} and says the old address stops on 2027-03-30.`,
      ),
      output,
    );
  }
});

test(
  'the check fails a build without the notice, or without the new address as its canonical URL',
  { skip: !hasBash },
  (t) => {
    const { script } = step(job('quality'), 'Check the build has the moved notice');
    const bundle = 'dist/pixel-art-builder/assets/index-abc.js';
    const page = 'dist/pixel-art-builder/index.html';
    const cases = [
      [{ [bundle]: 'var a="Pixel Art Builder";' }, `don't have the moved notice's "${address}"`],
      [{ [bundle]: `var b={to:"${address}"};` }, `don't have the moved notice's "2027-03-30"`],
      [
        { [bundle]: `var b={to:"${address}x",stopDate:"2027-03-30"};` },
        `don't have the moved notice's "${address}"`,
      ],
      [
        { [page]: `<meta property="og:url" content="${address}">` },
        `index.html doesn't have <link rel="canonical" href="${address}">`,
      ],
      [
        { [page]: `<link rel="canonical" href="${address}">` },
        `index.html doesn't have <meta property="og:url" content="${address}">`,
      ],
    ];
    for (const [change, error] of cases) {
      const { status, output } = runScript(t, script, { ...release('"'), ...change }, moved);
      assert.equal(status, 1, output);
      assert.ok(output.includes(`::error::`) && output.includes(error), output);
    }
  },
);
