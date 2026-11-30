# Словарь сленга MLBB (/glossary/)

Данные: `content/glossary.json`, собираются скриптом `glossary_data.py` в этой папке
(`python -I content/news/research/glossary/glossary_data.py content/glossary.json`). Страница — `scripts/glossary-page.mjs`,
поиск — `js/glossary.js`, стили — `styles/glossary.css`.

Русский и английский наборы разные: у каждого термина есть поля `ru` и/или `en`. Только русские — прозвища и
сленг русского сообщества (мурчалка, лужа, отцепа, ферма, СС, колить, драй, ПТС, роза). Только английские —
сленг SEA (hyper, utility, TB, NF, joki/pilot, UBE, affinity).

## Как собран (01.12.2026)

1. Подсказки Яндекса и Google: «что значит/что такое … в млбб», «сленг млбб», «mlbb … meaning», перебор по буквам
   (около 900 подсказок). Отсюда список того, что ищут: поук, фидить, свап, роза, реп, колить, кор, паб, КДА, АДК,
   ПТС, ФП, мурчалка, смайт, антихил, ММР, маньяк, бурст, АОЕ, КД; EN — snowball, hyper, confidant, MM, CC, MLM, TB,
   joki, pilot, dark system, advanced server, UBE.
2. Русские словари: esports.ru «Словарь сленга и терминов для новичков», donatov.blog «Полный словарь терминов»,
   donatov.blog «Свап», mobilegamesworld.ru «Сленг Mobile Legends» (с комментариями игроков), cyber.sports.ru.
3. Расшифровки роликов: DVACHE «Как понимать сленг Mobile Legends» (b3q1YEaF7Ao), Бойчик «Всё о сленге» ч. 1
   (alLTlyDzY8c) и ч. 2 с турнирным игроком imaniti (sccgsT8GmtU).
4. Английские: VCGamers (65 терминов), adobo Magazine, axis.co.id, mojok.co, says.com, ONE Esports (UBE, Nice One Baby).
5. Факты сверены с данными сайта: патч-ноты 2.2.16 (черепаха, башни, огоньки), `content/items.json` (эффекты
   предметов), `/items/roam-blessings.html`, `/guides/mythic-placement.html`, пороги мифических рангов.

Не взяты, потому что значение не подтверждено: «книга», «зелёнка», «сер», «жрут» (прозвища предметов из ролика),
«софить», «лорить», «вазон» (источники расходятся), gas, kumar, tzy, charisma.
