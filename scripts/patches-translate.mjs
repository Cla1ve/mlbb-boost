// Russian for the patch notes: lists what content/patches/ru.json still lacks and, when a translation service is
// configured, fills it in.
// Usage:
//   node scripts/patches-translate.mjs                 -> prints the count per patch, writes content/patches/missing.json
//   node scripts/patches-translate.mjs --apply <file>  -> merges a {"English": "Русский"} file into the memory
//   node scripts/patches-translate.mjs --llm           -> translates the missing pieces through an OpenAI-compatible
//                                                        chat API: PATCH_TRANSLATE_URL (…/v1/chat/completions),
//                                                        PATCH_TRANSLATE_KEY, PATCH_TRANSLATE_MODEL. Without them it
//                                                        only reports and exits successfully.
// The pages render a piece without a translation in English, so a new patch is published at once and becomes Russian
// as soon as the memory has its lines.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchModel } from './patch-model.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => JSON.parse(readFileSync(path.join(root, file), 'utf8'));
const memoryFile = path.join(root, 'content/patches/ru.json');
const args = process.argv.slice(2);

function load() {
  return patchModel(root, {
    heroes: read('content/heroes.json').heroes,
    academy: read('content/heroes-academy.json').heroes,
    items: read('content/items.json').items,
    names: read('content/mlbb-names-ru.json')
  });
}

function saveMemory(add) {
  const data = existsSync(memoryFile) ? JSON.parse(readFileSync(memoryFile, 'utf8')) : { note: '', text: {} };
  let added = 0;
  for (const [en, ru] of Object.entries(add)) {
    // An empty answer or the English line sent back unchanged is not a translation.
    if (typeof ru !== 'string' || !ru.trim() || (ru.trim() === en && /[A-Za-z]{4,}/.test(en))) continue;
    if (data.text[en] !== ru) { data.text[en] = ru.trim(); added++; }
  }
  data.text = Object.fromEntries(Object.entries(data.text).sort(([a], [b]) => a.localeCompare(b, 'en')));
  writeFileSync(memoryFile, JSON.stringify(data, null, 1) + '\n');
  return added;
}

const at = args.indexOf('--apply');
if (at >= 0) {
  const added = saveMemory(JSON.parse(readFileSync(path.resolve(args[at + 1]), 'utf8')));
  console.log(`Added or changed ${added} translations.`);
  process.exit(0);
}

const model = load();
const report = {};
const pieces = new Set();
for (const patch of model.published) {
  const list = model.missing(patch);
  if (list.length) report[patch.id] = list.length;
  for (const piece of list) pieces.add(piece);
}
console.log(`Patches with untranslated pieces: ${Object.keys(report).length} of ${model.published.length}; pieces: ${pieces.size}.`);
for (const [id, count] of Object.entries(report)) console.log(`  ${id}: ${count}`);
writeFileSync(path.join(root, 'content/patches/missing.json'), JSON.stringify([...pieces], null, 1) + '\n');

if (args.includes('--llm') && pieces.size) {
  const { PATCH_TRANSLATE_URL: url, PATCH_TRANSLATE_KEY: key, PATCH_TRANSLATE_MODEL: model_ } = process.env;
  if (!url || !key || !model_) { console.log('No translation service configured; the new lines stay in English until translated.'); process.exit(0); }
  const system = [
    'You translate Mobile Legends: Bang Bang patch notes from English into Russian for a Russian fan site.',
    'Use the wording of the official Russian game client: ОЗ (HP), мана, физическая атака, магическая сила, физическая/магическая защита, скорость передвижения, скорость атаки, базовая атака, перезарядка, пассивный навык, ультимейт, урон, щит, контроль, миньоны, лесные монстры, Черепаха, Лорд, башня, линия золота, линия опыта, средняя линия, лес, роум.',
    'Keep numbers, percentages, units and punctuation of values exactly as given; write decimals with a comma (9,5) and "с" for seconds.',
    'Hero, skill, item and mode names in square brackets or quotes stay as given unless an official Russian name is obvious.',
    'Write natural, short Russian like a game patch note, no explanations.',
    'Answer with one JSON object mapping every input string to its Russian translation and nothing else.'
  ].join(' ');
  const list = [...pieces];
  const result = {};
  for (let i = 0; i < list.length; i += 40) {
    const batch = list.slice(i, i + 40);
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: model_, temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(Object.fromEntries(batch.map(text => [text, '']))) }] })
    }).catch(error => ({ ok: false, statusText: error.message }));
    if (!response.ok) { console.warn(`Translation request failed: ${response.status || ''} ${response.statusText}`); break; }
    const json = await response.json();
    try {
      const text = json.choices?.[0]?.message?.content || '{}';
      Object.assign(result, JSON.parse(text.replace(/^```(?:json)?|```$/g, '')));
    } catch (error) { console.warn(`Could not read a translation batch: ${error.message}`); }
  }
  const added = saveMemory(Object.fromEntries(Object.entries(result).filter(([en]) => pieces.has(en))));
  console.log(`Machine translation added ${added} lines.`);
}
