// From the repo root, after git add: node .github/check-public-tree.mjs
// Inspect the index, including generated files, without printing matches or parsing Git history.
import { spawnSync } from 'node:child_process';

function git(args, noMatchOK = false) {
  const result = spawnSync('git', args, {
    encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, env: { ...process.env, LC_ALL: 'C' },
  });
  if (result.error || (result.status !== 0 && !(noMatchOK && result.status === 1))) {
    throw new Error('Git check failed');
  }
  return result.stdout;
}

// Public verification files (including IndexNow) are intentional. Match credential
// formats and literal assignments, not arbitrary IDs, hashes or environment references.
const patterns = [
  '-----BEGIN ([A-Z0-9]+ )*PRIVATE KEY-----',
  '(gh[pousr]_|github_pat_)[a-zA-Z0-9_]{30,}',
  '[0-9]{6,12}:[a-zA-Z0-9_-]{30,}',
  '(^|[^a-zA-Z0-9])(sk-|y0_|xox[baprs]-|AIza)[a-zA-Z0-9_-]{25,}',
  '(AKIA|ASIA)[A-Z0-9]{16}',
  '(glpat-|npm_|pypi-|ya29[.]|[rs]k_live_|whsec_)[a-zA-Z0-9_.-]{18,}',
  '[?&](access_token|auth_token|token|api_key|password|secret)=[a-zA-Z0-9+/_.%=-]{10,}',
  'eyJ[a-zA-Z0-9_-]{10,}\\.eyJ[a-zA-Z0-9_-]{10,}\\.[a-zA-Z0-9_-]{10,}',
  `(Bearer|OAuth|Authorization["']?[[:space:]]*[:=][[:space:]]*["'\`]?Basic)[[:space:]]+[a-zA-Z0-9_.+/=-]{16,}`,
  '(https?|postgres(ql)?|mysql|redis|mongodb(\\+srv)?)://[^/@:[:space:]]+:[^/@[:space:]$]{3,}@',
  `(password|passwd|secret|token|api[_-]?key|access[_-]?key|patch_translate_key|_authToken)["']?[[:space:]]*[:=][[:space:]]*["'\`][^"'\`$[:space:]]{6,}["'\`]`,
  '^[[:space:]]*(export +)?([a-z0-9]+_)*(password|passwd|secret|token|api_key|patch_translate_key)[[:space:]]*[:=][[:space:]]*[a-z0-9_+/-]{8,}[[:space:]]*$',
];

// Prices and Rising rows come straight from the public API. Stop new fields
// (including nested account data) before they reach the published snapshot.
const publicFields = {
  checkedAt: true, source: true,
  prices: [{
    category: true, category_name: true, unit: true,
    prices: [{ type: true, type_name: true, price: true, unit: true }],
  }],
  rising: [{ stage: true, login: true, party: true }],
  reviewStats: { count: true, rating: true, satisfaction: true },
  reviews: [{
    id: true, rating: true, text: true, messageLink: true, boostType: true,
    rankFrom: true, rankTo: true, hero: true, duration: true, booster: true, published: true,
  }],
};

function onlyPublicFields(value, fields) {
  if (fields === true) return value === null || typeof value !== 'object';
  if (Array.isArray(fields)) return Array.isArray(value) && value.every(row => onlyPublicFields(row, fields[0]));
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(key => Object.hasOwn(fields, key) && onlyPublicFields(value[key], fields[key]));
}

try {
  const count = paths => paths.split('\0').length - 1;
  // Use only the staged root rules. Developer-specific ignore files must not change the result.
  const rules = git(['show', ':.gitignore']).split(/\r?\n/).filter(line => line && !line.startsWith('#'));
  const ignored = count(git(['-c', 'core.ignoreCase=true', 'ls-files', '-ci', '-z',
    ...rules.map(rule => '--exclude=' + rule)]));
  const matches = count(git(['grep', '--cached', '--no-textconv', '-I', '-i', '-E', '-l', '-z',
    ...patterns.flatMap(pattern => ['-e', pattern]), '--'], true));
  const snapshot = JSON.parse(git(['show', ':content/public-data.json']));
  const safe = onlyPublicFields(snapshot, publicFields);
  console.log('Ignored paths tracked: %d. Files with possible credentials: %d. Public snapshot fields: %s.',
    ignored, matches, safe ? 'OK' : 'unexpected');
  if (ignored || matches || !safe) process.exitCode = 1;
} catch {
  // Git and JSON errors can contain private text. Fail closed, without echoing the error.
  console.error('Cannot verify the Git index or content/public-data.json. Publication stopped.');
  process.exitCode = 1;
}
