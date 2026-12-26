// Daily snapshot of the tier list (tier and meta score of every hero), so the hub can show who moved up or down.
// Runs in the daily workflow after the statistics refresh; the site build only reads content/tier-history.json.
// One snapshot per statistics date (MOONTON's update time), the last 120 days are kept.
//   node scripts/tier-history.mjs            add or replace today's snapshot from the current data
//   node scripts/tier-history.mjs --backfill rebuild past snapshots from the git history of the data files
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rateHeroes, TIER_MODEL } from './hero-pages.mjs';

const root = path.resolve(import.meta.dirname, '..');
const OUT = path.join(root, 'content/tier-history.json');
const KEEP_DAYS = 120;

// The snapshot stores the tiers as shown (with the margin against the previous snapshot) and the lane tiers.
export function snapshot(heroesFile, proMeta, previous = null) {
  const heroes = heroesFile.heroes.map(hero => ({ ...hero, pro: proMeta?.heroes?.[hero.slug] }));
  heroes.proGames = proMeta?.games || 0;
  heroes.previousTiers = previous?.tiers || null;
  const date = String(heroesFile.recentUpdated || heroesFile.updated).slice(0, 10);
  return { date, model: TIER_MODEL, tiers: Object.fromEntries(rateHeroes(heroes).map(hero => [hero.slug, [hero.tier, hero.score, hero.laneTiers]])) };
}
const before = (history, date) => history.snapshots.filter(item => item.date < date).at(-1) || null;

function merge(history, snap) {
  const snapshots = history.snapshots.filter(item => item.date !== snap.date);
  snapshots.push(snap);
  snapshots.sort((a, b) => a.date.localeCompare(b.date));
  const oldest = new Date(Date.parse(snapshots.at(-1).date) - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  return { snapshots: snapshots.filter(item => item.date >= oldest) };
}

const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const atCommit = (commit, file) => { try { return JSON.parse(execFileSync('git', ['show', `${commit}:${file}`], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] })); } catch { return null; } };

async function main() {
  let history = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => ({ snapshots: [] }));
  if (process.argv.includes('--backfill')) {
    // The last commit of every day that touched the hero statistics.
    const lines = git(['log', '--since=9 days ago', '--format=%H %cI', '--', 'content/heroes.json']).trim().split('\n').filter(Boolean);
    const byDay = new Map();
    for (const line of lines) { const [hash, stamp] = line.split(' '); const day = stamp.slice(0, 10); if (!byDay.has(day)) byDay.set(day, hash); }
    for (const hash of byDay.values()) {
      const heroesFile = atCommit(hash, 'content/heroes.json');
      const proMeta = atCommit(hash, 'content/pro-meta.json');
      // Before 24.11.2026 there were no tournament data: those tiers are not comparable with today's.
      if (!heroesFile?.heroes?.length || !proMeta) continue;
      const date = String(heroesFile.recentUpdated || heroesFile.updated).slice(0, 10);
      history = merge(history, snapshot(heroesFile, proMeta, before(history, date)));
    }
  }
  const heroesFile = JSON.parse(await readFile(path.join(root, 'content/heroes.json'), 'utf8'));
  const proMeta = await readFile(path.join(root, 'content/pro-meta.json'), 'utf8').then(JSON.parse).catch(() => null);
  history = merge(history, snapshot(heroesFile, proMeta, before(history, String(heroesFile.recentUpdated || heroesFile.updated).slice(0, 10))));
  await writeFile(OUT, JSON.stringify(history) + '\n');
  console.log(`tier-history: ${history.snapshots.length} snapshots, last ${history.snapshots.at(-1).date}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
