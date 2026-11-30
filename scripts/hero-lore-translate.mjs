// Russian for the full hero stories: content/hero-lore/ru.json, the same paragraphs as content/hero-lore/en.json.
// Usage:
//   node scripts/hero-lore-translate.mjs                 -> lists the heroes whose story is not translated yet
//   node scripts/hero-lore-translate.mjs --apply <file>  -> merges {"<slug>": {"quote": "...", "paragraphs": ["...", ...]}}
//   node scripts/hero-lore-translate.mjs --llm [--limit N] -> translates missing stories through an OpenAI-compatible chat
//                                         API (PATCH_TRANSLATE_URL, PATCH_TRANSLATE_KEY, PATCH_TRANSLATE_MODEL); without them
//                                         it only reports. A translation must keep the paragraph count of the original.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EN = path.join(root, 'content/hero-lore/en.json');
const RU = path.join(root, 'content/hero-lore/ru.json');
const args = process.argv.slice(2);
const en = JSON.parse(readFileSync(EN, 'utf8')).stories;
const ruData = existsSync(RU) ? JSON.parse(readFileSync(RU, 'utf8')) : { note: 'Russian translation of content/hero-lore/en.json, paragraph by paragraph.', stories: {} };
const heroes = JSON.parse(readFileSync(path.join(root, 'content/heroes.json'), 'utf8')).heroes;
const nameRu = Object.fromEntries(heroes.map(hero => [hero.slug, hero.ru]));
// The Russian client's own line for the hero is usually the official translation of the story's quote.
const academy = JSON.parse(readFileSync(path.join(root, 'content/heroes-academy.json'), 'utf8'));
const officialLine = Object.fromEntries(Object.entries(academy.heroes || academy).map(([key, hero]) => [hero.slug || key, hero.story?.ru || '']));

// Every paragraph is Russian, except a pause the original has too ("...").
const valid = (slug, story) => story && Array.isArray(story.paragraphs) && story.paragraphs.length === en[slug]?.paragraphs.length && story.paragraphs.every((text, index) => typeof text === 'string' && (/[А-Яа-яЁё]/.test(text) || !/[A-Za-z]/.test(en[slug].paragraphs[index])));
function save(add) {
  let added = 0;
  for (const [slug, story] of Object.entries(add)) {
    if (!en[slug]) { console.warn(`  ${slug}: no English story`); continue; }
    if (!valid(slug, story)) { console.warn(`  ${slug}: paragraphs do not match the original (${story?.paragraphs?.length} vs ${en[slug].paragraphs.length})`); continue; }
    ruData.stories[slug] = { quote: String(story.quote || '').trim(), paragraphs: story.paragraphs.map(text => text.trim()) };
    added++;
  }
  ruData.stories = Object.fromEntries(Object.entries(ruData.stories).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(RU, JSON.stringify(ruData, null, 1) + '\n');
  return added;
}

const at = args.indexOf('--apply');
if (at >= 0) {
  console.log(`Added ${save(JSON.parse(readFileSync(path.resolve(args[at + 1]), 'utf8')))} stories.`);
  process.exit(0);
}

const missing = Object.keys(en).filter(slug => !valid(slug, ruData.stories[slug]));
console.log(`Stories: ${Object.keys(en).length}, translated: ${Object.keys(en).length - missing.length}, missing: ${missing.length}.`);

if (args.includes('--llm') && missing.length) {
  const { PATCH_TRANSLATE_URL: url, PATCH_TRANSLATE_KEY: key, PATCH_TRANSLATE_MODEL: model } = process.env;
  if (!url || !key || !model) { console.log('No translation service configured; the short official story stays until a translation is added.'); process.exit(0); }
  const limitAt = args.indexOf('--limit');
  const limit = limitAt >= 0 ? Number(args[limitAt + 1]) : 10;
  // Place names as the Russian game client writes them, and the heroes' Russian names, so machine translations match the
  // stories translated by hand.
  const glossary = 'Moniyan Empire = Монийская империя; Eruditio = Эрудитио; Cadia Riverlands = Речная долина Кадиа; Land of Dawn = Земли Рассвета; Abyss = Бездна; Northern Vale = Северная долина; Moonlit Forest = Лунный лес; Shadow Swamp = Теневое болото; Agelta Drylands = Засушливые земли Агельты; Lumina City = город Люмина; Castle Aberleen = замок Аберлин; House Paxley = дом Пэксли; Scarlet Shadow = Алая Тень; Frozen Sea = Замёрзшее море; Vonetis Sea = море Вонетис; Land of Despair = Земли Отчаяния; Barren Lands = Бесплодные земли; Spire of Knowledge = Шпиль Знаний; Monastery of Light = Монастырь Света; Laboratory 1718 = Лаборатория 1718; Twilight Orb = Сумеречная сфера; Great Dragon = Великий Дракон; Dragon Altar = Алтарь Дракона; Los Pecados = Лос-Пекадос; God of Darkness = Бог Тьмы; Lord of Light = Владыка Света; Endless War = Бесконечная война.';
  const heroNames = heroes.map(hero => `${hero.en} = ${hero.ru}`).join('; ');
  const system = `You translate the official lore of Mobile Legends: Bang Bang heroes into literary Russian for a Russian fan site. Keep the meaning and the paragraph structure exactly: one output paragraph per input paragraph, a paragraph without words (such as "...") stays as it is. Natural Russian prose with Russian quotation marks «», no notes. Use these names: ${glossary} Heroes: ${heroNames}. When officialQuote says the same as quote, use officialQuote word for word. Answer with JSON {"quote": "...", "paragraphs": ["...", ...]}.`;
  const done = {};
  for (const slug of missing.slice(0, limit)) {
    const story = en[slug];
    const response = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, temperature: 0.3, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify({ hero: nameRu[slug] || slug, quote: story.quote, officialQuote: officialLine[slug] || '', paragraphs: story.paragraphs }) }] })
    }).catch(error => ({ ok: false, statusText: error.message }));
    if (!response.ok) { console.warn(`  ${slug}: ${response.status || ''} ${response.statusText}`); break; }
    try {
      const json = await response.json();
      done[slug] = JSON.parse(String(json.choices?.[0]?.message?.content || '{}').replace(/^```(?:json)?|```$/g, ''));
    } catch (error) { console.warn(`  ${slug}: ${error.message}`); }
  }
  console.log(`Machine translation added ${save(done)} stories.`);
}
