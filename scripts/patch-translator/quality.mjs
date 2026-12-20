// Preserve balance values, their order, percentages and before/after arrows.
const values = text => (text.replace(/(\d)\s+%/g, '$1%').match(/\d+(?:[.,]\d+)?%?|>>|→/g) || [])
  .map(value => value.replace(',', '.').replace('→', '>>')).join('|');

const months = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
function normalizeDates(en, ru) {
  // 12/24 may legitimately become “24 декабря” or “24.12”, but a changed day must still fail.
  for (const [source, month, day] of en.matchAll(/\b(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])\b/g)) {
    const words = Number(day) + ' ' + months[Number(month) - 1];
    const digits = day.padStart(2, '0') + '.' + month.padStart(2, '0');
    const date = new RegExp('(?<!\\d)(?:' + words + '|' + digits.replace('.', '\\.') + ')(?!\\d)');
    ru = ru.replace(date, source);
  }
  return ru;
}

export function validTranslation(en, ru) {
  return typeof ru === 'string' && /[а-яё]/i.test(ru) && !/[а-яё][a-z]|[a-z][а-яё]|<[^>]*>|\.\.\.\.|(.)\1{8}/i.test(ru)
    && values(en) === values(normalizeDates(en, ru)) && ru.length <= en.length * 4 + 30;
}
