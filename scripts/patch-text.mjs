// Patch note text: parsing an entry body into blocks and putting it into Russian.
// A body from the source looks like this:
//   Designer note sentence(s).
//   [Skill 2 — Contract: Explosion] (↑)
//   Cooldown: 12-9.5s >> 8s at all levels
//   New Effect: Gains 30 Movement Speed while the Ultimate is active.
// Numbers, units and scaling words are translated by rules (the wording follows the official Russian skill texts:
// "общей физической атаки", "дополнительной физической атаки", "макс. ОЗ"); skill, item, spell and talent names
// come from the site's own data; everything else (sentences, attribute names) from the translation memory
// content/patches/ru.json, keyed by the exact English text. A line without a translation keeps its English text and is
// reported by scripts/patches-translate.mjs.

export const TYPES = {
  buff: { ru: 'Бафф', en: 'Buff', plural: ['Усилены', 'Buffed'], mark: '▲' },
  nerf: { ru: 'Нерф', en: 'Nerf', plural: ['Ослаблены', 'Nerfed'], mark: '▼' },
  adjust: { ru: 'Изменён', en: 'Adjusted', plural: ['Изменены', 'Adjusted'], mark: '◆' },
  rework: { ru: 'Ревамп', en: 'Revamp', plural: ['Ревамп', 'Revamped'], mark: '✦' },
  new: { ru: 'Новинка', en: 'New', plural: ['Новое', 'New'], mark: '✦' },
  fix: { ru: 'Исправление', en: 'Fix', plural: ['Исправления', 'Fixes'], mark: '•' },
  removed: { ru: 'Убрано', en: 'Removed', plural: ['Убрано', 'Removed'], mark: '•' },
  info: { ru: '', en: '', plural: ['', ''], mark: '' }
};

const DIRECTION = { '↑': 'buff', '↓': 'nerf', '~': 'adjust', '～': 'adjust', '↕': 'adjust', 'NEW': 'new', 'New': 'new', 'Revamped': 'new' };

const clean = text => String(text ?? '').replace(/ /g, ' ').replace(/[ \t]+/g, ' ').trim();

// One body -> { note: [text], groups: [{ label, dir, items: [{ kind: 'row', attr, from, to } | { kind: 'text', text }] }] }
export function parseBody(body) {
  const note = [];
  const groups = [];
  let group = null;
  for (const raw of String(body || '').split('\n')) {
    const line = clean(raw);
    if (!line) continue;
    const head = /^\[([^\]]{1,80})\](?:\s*\((↑|↓|~|～|↕|NEW|New|Revamped)\))?$/.exec(line);
    if (head) {
      group = { label: clean(head[1]), dir: DIRECTION[head[2]] || null, items: [] };
      groups.push(group);
      continue;
    }
    const items = splitRows(line);
    if (!group) {
      // Rows before any heading belong to an unnamed group; plain sentences there are the designer note.
      if (items.every(item => item.kind === 'text') && !groups.length) { note.push(line); continue; }
      group = { label: '', dir: null, items: [] };
      groups.push(group);
    }
    group.items.push(...items);
  }
  return { note, groups };
}

// "Attr: A >> B" (several on one line are joined with "; ") becomes rows; a sentence with an arrow inside stays text.
function splitRows(line) {
  if (!line.includes('>>')) return [{ kind: 'text', text: line }];
  const parts = line.split(/;\s+(?=[^;]{1,90}:\s[^;]*>>)/);
  const rows = parts.map(part => {
    const match = /^([^:]{1,90}?):\s+(.+?)\s*>>\s*(.+)$/.exec(part);
    if (!match || /[.!?]\s/.test(match[1]) || match[1].split(' ').length > 12) return null;
    return { kind: 'row', attr: clean(match[1]), from: clean(match[2]), to: clean(match[3]).replace(/[.;]$/, '') };
  });
  if (rows.every(Boolean)) return rows;
  return [{ kind: 'text', text: line }];
}

// ---------- Russian ----------

// Scaling words inside values, longest first. Wording as in the official Russian skill texts.
const VALUE_WORDS = [
  [/\bTotal Physical Attack\b/gi, 'общей физической атаки'],
  [/\bExtra Physical Attack\b/gi, 'дополнительной физической атаки'],
  [/\bBonus Physical Attack\b/gi, 'дополнительной физической атаки'],
  [/\bPhysical Attack\b/gi, 'физической атаки'],
  [/\bTotal Magic Power\b/gi, 'общей магической силы'],
  [/\bExtra Magic Power\b/gi, 'дополнительной магической силы'],
  [/\bMagic Power\b/gi, 'магической силы'],
  [/\bTotal Physical Defense\b/gi, 'общей физической защиты'],
  [/\bExtra Physical Defense\b/gi, 'дополнительной физической защиты'],
  [/\bPhysical Defense\b/gi, 'физической защиты'],
  [/\bTotal Magic Defense\b/gi, 'общей магической защиты'],
  [/\bMagic Defense\b/gi, 'магической защиты'],
  [/\bTotal Mana\b/gi, 'общей маны'],
  [/\bExtra Max HP\b/gi, 'доп. макс. ОЗ'],
  [/\bTarget'?s Max HP\b/gi, 'макс. ОЗ цели'],
  [/\bTarget'?s Lost HP\b/gi, 'потерянного ОЗ цели'],
  [/\bTarget'?s Current HP\b/gi, 'текущего ОЗ цели'],
  [/\bMax HP\b/gi, 'макс. ОЗ'],
  [/\bExtra HP\b/gi, 'доп. ОЗ'],
  [/\bTotal HP\b/gi, 'общего запаса ОЗ'],
  [/\bLost HP\b/gi, 'потерянного ОЗ'],
  [/\bCurrent HP\b/gi, 'текущего ОЗ'],
  [/\bExtra Attack Speed\b/gi, 'доп. скорости атаки'],
  [/\bAttack Speed\b/gi, 'скорости атаки'],
  [/\bMovement Speed\b/gi, 'скорости передвижения'],
  [/\bCrit Chance\b/gi, 'шанса крита'],
  [/\bHero Level\b/gi, 'ур. героя'],
  [/\bper level\b/gi, 'за уровень'],
  [/\bat all levels\b/gi, 'на всех уровнях'],
  [/\bat levels?\b/gi, 'на уровне'],
  [/\bper stack\b/gi, 'за заряд'],
  [/\bper second\b/gi, 'в секунду'],
  [/\bstacks?\b/gi, 'зар.'],
  [/\bmins?\b|\bminutes?\b/gi, 'мин'],
  [/\bseconds?\b|\bsecs?\b/gi, 'с'],
  [/\bunits?\b/gi, 'ед.'],
  [/\bHP\b/g, 'ОЗ'],
  [/\bMana\b/g, 'маны'],
  [/\bGold\b/g, 'золота'],
  [/\bEXP\b/g, 'опыта'],
  [/\bNone\b|\bNo\b/g, 'нет'],
  [/\bYes\b/g, 'да'],
  [/\bRemoved\b/g, 'убрано']
];

export function ruNumber(text) {
  return String(text)
    .replace(/(\d),(\d{3})(?!\d)/g, '$1 $2')       // 1,000 -> 1 000
    .replace(/(\d)\.(\d)/g, '$1,$2')                    // 9.5 -> 9,5
    .replace(/(\d)\s?-\s?(?=\d)/g, '$1–')               // 12-9.5 -> 12–9,5
    .replace(/(\d)%\s?[-–]\s?(\d+(?:,\d+)?)%/g, '$1–$2%')       // 30%-55% -> 30–55%
    .replace(/(\d)\s?s\b/g, '$1 с')                     // 8s -> 8 с
    .replace(/(\d)\s?ms\b/g, '$1 мс')
    .replace(/\s?\*\s?/g, ' × ')
    .replace(/\(\s?\+\s?/g, '(+')
    .replace(/(\d)x\b/g, '$1×');
}

export function ruValue(text, memory) {
  const value = clean(text);
  if (memory?.[value]) return memory[value];
  let out = value;
  for (const [pattern, ru] of VALUE_WORDS) out = out.replace(pattern, ru);
  out = ruNumber(out);
  // Whatever English words are left need a human translation.
  return /[A-Za-z]{3,}/.test(out.replace(/ОЗ|ед\./g, '')) ? null : out;
}

const ORDINAL = n => `${n}-й навык`;

// The heading of a group: a skill slot, an item passive, the attributes.
export function ruLabel(label, ctx = {}) {
  const raw = clean(label).replace(/Skilll/gi, 'Skill');
  if (!raw) return { text: '', slot: null };
  const [slotPart, ...rest] = raw.split(/\s+[—–-]\s+/);
  const nameEn = rest.join(' — ');
  const skills = ctx.skills; // { ru: [...], en: [...] } from heroes-academy
  const findName = index => (skills?.ru?.[index]?.name || '').trim();
  let slot = null, text = null;
  let m;
  if (/^passive$/i.test(slotPart)) { slot = 0; text = 'Пассивный'; }
  else if (/^(ultimate|ult)$/i.test(slotPart)) { slot = skills?.ru?.length ? skills.ru.length - 1 : 'ult'; text = 'Ультимейт'; }
  else if ((m = /^skill\s*(\d)$/i.exec(slotPart))) { slot = Number(m[1]); text = ORDINAL(m[1]); }
  else if ((m = /^skill\s*(\d)\s*(?:&|and|,)\s*(?:skill\s*)?(\d)$/i.exec(slotPart))) { text = `${m[1]}-й и ${m[2]}-й навыки`; }
  else if (/^attributes?$/i.test(slotPart) || /^base attributes?$/i.test(slotPart)) { text = 'Характеристики'; }
  else if ((m = /^unique passive$/i.exec(slotPart)) && nameEn) {
    const ru = ctx.effectRu?.[nameEn];
    return { text: ru ? `Уникальный пассивный эффект «${ru}»` : null, slot: null, en: raw };
  } else if (/^unique passive$/i.test(slotPart)) { text = 'Уникальный пассивный эффект'; }
  else if (/^unique active$/i.test(slotPart)) { text = 'Уникальный активный эффект'; }
  else if (/^passive\s*\(/i.test(slotPart)) { text = 'Пассивный'; slot = 0; }
  if (text == null) {
    const ru = ctx.memory?.[raw];
    return { text: ru || null, slot: null, en: raw };
  }
  // Name: the site's official Russian name for this slot when the English one matches or is absent.
  let name = '';
  if (typeof slot === 'number' && skills?.ru?.length) {
    const wanted = nameEn.toLowerCase().replace(/\s+v2$/i, '');
    const byName = wanted ? (skills.en || []).findIndex(skill => skill.name.toLowerCase() === wanted) : -1;
    if (byName >= 0) { slot = byName; name = findName(byName); }
    else if (!nameEn || slot < skills.ru.length) name = findName(slot);
    if (nameEn && !name) name = ctx.memory?.[nameEn] || '';
  } else if (nameEn) name = ctx.memory?.[nameEn] || '';
  // A skill name the site has no Russian for yet (a hero only on the test server): shown in English, reported as missing.
  const needs = nameEn && !name ? nameEn : null;
  return { text: name ? `${text} · ${name}` : text, slot: typeof slot === 'number' ? slot : null, name, en: raw, needs };
}

// Sentence-level translation: exact memory hit, then a few mechanical prefixes.
const PREFIX = [
  [/^New Effect:\s*/i, 'Новый эффект: '],
  [/^Removed Effect:\s*/i, 'Убран эффект: '],
  [/^Effect Adjustment:\s*/i, 'Изменение эффекта: '],
  [/^Adjusted Effect:\s*/i, 'Изменение эффекта: '],
  [/^Bug Fix:\s*/i, 'Исправление: '],
  [/^Fixed:\s*/i, 'Исправлено: ']
];

export function ruText(text, memory) {
  const line = clean(text);
  if (memory?.[line]) return memory[line];
  for (const [pattern, ru] of PREFIX) {
    if (pattern.test(line)) {
      const rest = line.replace(pattern, '');
      const hit = memory?.[rest];
      return hit ? ru + hit : null;
    }
  }
  // A bare number change sentence without words left to translate.
  const mechanical = ruValue(line, null);
  return mechanical && mechanical !== line ? mechanical : (/[A-Za-z]{3,}/.test(line) ? null : line);
}

// Every English piece of a body that the memory must hold for a complete Russian rendering.
export function segmentsOf(entry, ctx = {}) {
  const out = [];
  const { note, groups } = parseBody(entry.body);
  for (const line of note) if (ruText(line, ctx.memory) == null) out.push(stripPrefix(line));
  for (const group of groups) {
    if (group.label) { const label = ruLabel(group.label, ctx); if (label.text == null) out.push(label.en); else if (label.needs) out.push(label.needs); }
    for (const item of group.items) {
      if (item.kind === 'row') {
        if (!ctx.memory?.[item.attr]) out.push(item.attr);
        for (const value of [item.from, item.to]) if (ruValue(value, ctx.memory) == null) out.push(clean(value));
      } else if (ruText(item.text, ctx.memory) == null) out.push(stripPrefix(item.text));
    }
  }
  return out;
}

function stripPrefix(line) {
  const text = clean(line);
  for (const [pattern] of PREFIX) if (pattern.test(text)) return text.replace(pattern, '');
  return text;
}
