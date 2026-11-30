# Builds content/glossary.json: Mobile Legends slang for /glossary/ (Russian) and /en/glossary/ (English).
# Sources are listed in content/news/research/glossary/README.md. Run: python -I glossary_data.py <repo>/content/glossary.json
import json, sys

CATS = [
    ('roles', 'Роли и линии', 'Roles and lanes'),
    ('map', 'Карта и объекты', 'Map and objectives'),
    ('fight', 'Бой и тактика', 'Fights and tactics'),
    ('draft', 'Драфт и рейтинг', 'Draft and ranked'),
    ('items', 'Предметы и заклинания', 'Items and spells'),
    ('cc', 'Контроль и механики', 'Crowd control and mechanics'),
    ('chat', 'Чат и игроки', 'Chat and players'),
    ('account', 'Аккаунт и донат', 'Account and shop'),
    ('esports', 'Киберспорт', 'Esports'),
]

E = []
def e(id, cat, ru=None, en=None, icon=None, link=None):
    row = {'id': id, 'cat': cat}
    if icon: row['icon'] = icon
    if link: row['link'] = link
    for lang, v in (('ru', ru), ('en', en)):
        if v:
            term, alt, d, ex = (list(v) + [None])[:4]
            row[lang] = {'term': term, 'alt': alt, 'def': d}
            if ex: row[lang]['ex'] = ex
    E.append(row)

# ---------- Roles and lanes ----------
e('jungler', 'roles',
  ('Лесник', ['джанглер', 'лес', 'JG', 'jungle'], 'Игрок без линии, который фармит лесных монстров, забирает черепаху и лорда и приходит на помощь линиям. Ему обязательно нужно заклинание «Возмездие».', 'Лесник, черепаха через десять секунд, иду'),
  ('Jungler', ['JG', 'jungle', 'jungling'], 'The player without a lane who farms jungle monsters, secures Turtle and Lord and ganks the lanes. Always takes the Retribution spell.', 'jg turtle in 10, coming'),
  icon='lane:jungle', link='/heroes/best-jungle.html')
e('roam', 'roles',
  ('Роум', ['роумер', 'роумить', 'саппорт'], 'Герой без своей линии, обычно танк или поддержка. Ходит по карте, защищает союзников и даёт обзор. Золото получает за счёт благословения роума на ботинках: рядом с союзниками ему достаётся часть золота с крипов.', 'Роум, стой с голдом первые минуты'),
  ('Roam', ['roamer', 'roaming'], 'A hero without a lane, usually a tank or support, who walks the map, protects allies and gives vision. Roam boots let them earn part of the gold from creeps killed near allies.', 'roam stay gold early'),
  icon='lane:roam', link='/items/roam-blessings.html')
e('gold-lane', 'roles',
  ('Линия золота', ['голд', 'голд лайн', 'gold lane', 'голдлайнер'], 'Линия стрелка. За крипов здесь больше золота, поэтому стрелок быстрее собирает предметы и к концу матча становится главным уроном команды.'),
  ('Gold lane', ['gold laner', 'gold'], 'The marksman lane. Creeps give more gold here, so the marksman finishes items faster and becomes the main late-game damage.'),
  icon='lane:gold', link='/heroes/best-marksman.html')
e('exp-lane', 'roles',
  ('Линия опыта', ['экспа', 'экспа лайн', 'экспер', 'опыт', 'EXP lane'], 'Линия бойца. Герой здесь быстрее набирает уровни и часто первым начинает драку.', 'Экспа, свапнёмся, мне тяжело против Юин'),
  ('EXP lane', ['exp laner', 'exp', 'offlane'], 'The fighter lane. The hero levels up faster here and often starts the fights.'),
  icon='lane:exp', link='/heroes/best-fighter.html')
e('mid', 'roles',
  ('Мид', ['мидер', 'средняя линия', 'mid'], 'Центральная линия, обычно для мага. Мидер быстро чистит волну крипов и помогает соседним линиям и лесу.', 'Мид, после волны иди на ганг вниз'),
  ('Mid lane', ['mid laner', 'mid', 'midlaner'], 'The centre lane, usually for a mage. The mid laner clears waves fast and helps the side lanes and the jungle.'),
  icon='lane:mid', link='/heroes/best-mid.html')
e('top-bot', 'roles',
  ('Топ и бот', ['верх', 'низ', 'top', 'bot', 'лайн', 'лайны'], 'Верхняя и нижняя линии карты, лайн — любая линия. Какая из них станет линией золота, а какая опыта, зависит от стороны, за которую вы играете.'),
  ('Top, bot and lanes', ['top lane', 'bot lane', 'lane'], 'The upper and lower lanes of the map. Which one is the gold lane and which is the EXP lane depends on your side of the map.'))
e('adc', 'roles',
  ('АДК', ['ADC', 'адэка', 'АК'], 'Так по привычке из других MOBA зовут стрелка с линии золота. Дословно — герой, который наносит основной урон автоатаками.'),
  ('ADC', ['attack damage carry'], 'A habit from other MOBAs: the marksman on the gold lane, the hero who deals the main damage with basic attacks.'),
  icon='role:marksman', link='/heroes/best-marksman.html')
e('marksman', 'roles',
  ('Стрелок', ['ММ', 'MM', 'marksman'], 'Дальний герой с уроном от автоатак. Слаб в начале, силён в поздней игре.'),
  ('Marksman', ['MM'], 'A ranged hero who deals damage with basic attacks. Weak early, strong late.'),
  icon='role:marksman', link='/heroes/best-marksman.html')
e('tank', 'roles',
  ('Танк', ['tank', 'толстый'], 'Герой с большим запасом здоровья. Принимает урон на себя и начинает драки контролем.'),
  ('Tank', ['TB'], 'A hero with a lot of HP who takes damage for the team and starts fights with crowd control.'),
  icon='role:tank', link='/heroes/best-tank.html')
e('fighter', 'roles',
  ('Боец', ['файтер', 'fighter'], 'Герой ближнего боя с балансом урона и живучести. Обычно стоит на линии опыта.'),
  ('Fighter', [], 'A melee hero that balances damage and durability. Usually plays the EXP lane.'),
  icon='role:fighter', link='/heroes/best-fighter.html')
e('assassin', 'roles',
  ('Убийца', ['ассасин', 'assassin'], 'Быстрый герой с большим уроном по одной цели. Чаще всего играет в лесу.'),
  ('Assassin', [], 'A fast hero with high single-target damage. Usually plays in the jungle.'),
  icon='role:assassin', link='/heroes/best-assassin.html')
e('mage', 'roles',
  ('Маг', ['mage'], 'Наносит магический урон навыками, часто по площади. Обычно стоит на миде.'),
  ('Mage', [], 'Deals magic damage with skills, often in an area. Usually plays mid.'),
  icon='role:mage', link='/heroes/best-mage.html')
e('support', 'roles',
  ('Поддержка', ['саппорт', 'сап', 'support'], 'Лечит, даёт щиты и ускоряет союзников. Играет в роуме вместе с танками.'),
  ('Support', [], 'Heals, shields and speeds up allies. Plays the roam position alongside tanks.'),
  icon='role:support', link='/heroes/best-roam.html')
e('core', 'roles',
  ('Кор', ['core', 'кор-герой'], 'Главный источник урона, которому команда отдаёт ресурсы, — обычно лесник, иногда стрелок. «Играть от кора» значит защищать его и отдавать ему баффы.', 'Не забирай синий, он для кора'),
  ('Core', ['core hero'], 'The main damage source the team feeds resources to, usually the jungler, sometimes the marksman.', 'dont take blue, its for core'))
e('carry', 'roles',
  ('Керри', ['кэрри', 'керрить', 'тащить', 'carry'], 'Тот, кто вытаскивает матч на себе. «Керрить» — тащить игру.'),
  ('Carry', ['hard carry'], 'The player who wins the game for the team. To carry is to win it almost alone.'))
e('hyper', 'roles', None,
  ('Hyper', ['hyper carry'], 'The hero the team builds around, usually a jungler who takes both buffs. A term from SEA esports casting.'))
e('utility', 'roles', None,
  ('Utility', ['utility roam', 'utility mage'], 'A hero valued for control, vision or buffs rather than damage.'))
e('tb', 'roles', None,
  ('TB', ['tahan badan'], 'Indonesian "tahan badan", hold the body: a tank asked to soak damage for the team.'))
e('frontline', 'roles',
  ('Фронтлайн', ['фронт', 'передний ряд', 'frontline'], 'Герои первого ряда, которые принимают урон: танки и бойцы.'),
  ('Frontline', ['front line'], 'The heroes in front who take the damage: tanks and fighters.'))
e('backline', 'roles',
  ('Бэклайн', ['задняя линия', 'backline'], 'Дальние герои за спинами союзников: стрелок и маг. Их и надо защищать.'),
  ('Backline', ['back line'], 'The ranged heroes behind the team, the marksman and the mage. They are the ones to protect.'))
e('squishy', 'roles',
  ('Сквиш', ['тонкий', 'squishy'], 'Хрупкий герой, которого легко убить одним прокастом: стрелок, маг, убийца.'),
  ('Squishy', ['squishies'], 'A fragile hero that dies to one combo: marksman, mage or assassin.'))
e('main', 'roles',
  ('Мейн', ['мейнить', 'мейнер', 'main'], 'Герой, на котором вы играете чаще и лучше всего.', 'Покажи мейна, я подстроюсь'),
  ('Main', ['one-trick', 'maining'], 'The hero you play most and best.'))
e('flex', 'roles',
  ('Флекс', ['флекс-герой', 'flex'], 'Герой, которого ставят на разные линии: например, Машу в роум или на линию опыта.'),
  ('Flex', ['flex pick'], 'A hero who works in several lanes, so the enemy cannot tell your plan from the draft.'))
e('murchalka', 'roles',
  ('Мурчалка', [], 'Шутливое прозвище Ангелы и других поддержек, которые весь матч «сидят» на союзнике: ульта Ангелы буквально прикрепляет её к герою.'),
  None, icon='hero:angela', link='/heroes/angela.html')
e('gusion-nick', 'roles',
  ('Гусь', [], 'Прозвище Госсена: по-английски он Gusion.'),
  None, icon='hero:gusion', link='/heroes/gusion.html')

# ---------- Map and objectives ----------
e('turtle', 'map',
  ('Черепаха', ['turtle'], 'Монстр у реки в начале матча. С 42 сезона щит за неё не дают: на самой сильной вражеской линии появляется ваша черепаха, которая толкает линию и быстро лечит союзников рядом.', 'Колю черепаху, роум дай обзор'),
  ('Turtle', [], 'An early river monster. Since season 42 it gives no shield: an allied Turtle spawns on the enemy\'s strongest lane, pushes it and heals allies nearby.'),
  link='/patches/2-2-16.html')
e('lord', 'map',
  ('Лорд', ['lord', 'усиленный лорд'], 'Самый сильный нейтральный монстр. Убившая его команда получает Лорда в союзники: он идёт по линии и ломает башни. Позже в матче появляется усиленная версия.', 'Вайп, берём лорда'),
  ('Lord', ['enhanced lord', 'evolved lord'], 'The strongest neutral monster. The team that kills it gets the Lord as an ally that pushes a lane and breaks turrets. A stronger version appears later in the match.'))
e('buff', 'map',
  ('Бафф', ['баф', 'синий', 'красный', 'buff'], 'Временное усиление. Синий и красный баффы дают лесные монстры: синий помогает с маной и перезарядкой, красный усиливает атаки. В патчах баффом называют усиление героя.', 'Синий мой, красный отдай мидеру'),
  ('Buff', ['blue buff', 'red buff'], 'A temporary boost. The blue and red buffs come from jungle monsters: blue helps with mana and cooldowns, red powers up attacks. In patch notes a buff is a hero being made stronger.'),
  link='/patches/')
e('creeps', 'map',
  ('Крипы', ['миньоны', 'мобы', 'creeps'], 'Отряды, которые волнами идут по линиям, и лесные монстры. За них дают золото и опыт.'),
  ('Creeps', ['minions', 'mobs'], 'Minion waves that walk the lanes and jungle monsters. They give gold and experience.'))
e('wave', 'map',
  ('Волна', ['вейв', 'пачка крипов', 'клир', 'wave'], 'Группа крипов, которая идёт по линии. Клир — быстро зачистить волну.'),
  ('Wave', ['creep wave', 'clear'], 'A group of minions walking down a lane. To clear is to kill the wave fast.'))
e('tower', 'map',
  ('Башня', ['тавер', 'турель', 'Т1', 'Т2', 'Т3', 'tower'], 'На каждой линии по три башни: Т1 дальше всех от базы, Т3 у самой базы. С 42 сезона за каждую разрушенную башню вся команда получает заметно больше золота.', 'Т2 на боте падает, все туда'),
  ('Turret', ['tower', 'T1', 'T2', 'T3', 'golden turret'], 'Each lane has three turrets: T1 is the outer one, T3 sits by the base. Since season 42 every destroyed turret gives the whole team much more gold.'),
  link='/patches/2-2-16.html')
e('throne', 'map',
  ('Трон', ['база', 'фонтан', 'base'], 'Главное здание базы: разрушили трон — выиграли матч. Фонтан — место у трона, где герой возрождается и лечится.'),
  ('Base', ['throne', 'crystal', 'fountain'], 'The main building: destroy it and you win. The fountain next to it is where heroes respawn and heal.'))
e('bush', 'map',
  ('Куст', ['кусты', 'буш', 'bush'], 'Трава, в которой героя не видно, пока враг не зайдёт туда сам или не получит обзор.'),
  ('Bush', ['brush', 'grass'], 'Grass that hides a hero until an enemy walks in or gets vision of it.'))
e('vision', 'map',
  ('Обзор', ['вижн', 'vision'], 'Часть карты, которую видит команда. С 42 сезона на карте есть огоньки: подобрали — огонёк найдёт и подсветит невидимых врагов поблизости.'),
  ('Vision', ['revealing wisps'], 'The part of the map your team can see. Since season 42 Revealing Wisps on the map find and reveal hidden enemies nearby.'),
  link='/patches/2-2-16.html')
e('recall', 'map',
  ('Бэк', ['бэкнуться', 'бекаться', 'реколл', 'back', 'recall'], 'Вернуться на базу кнопкой возврата, чтобы вылечиться и купить предметы.', 'Бэкаюсь, прикройте мид'),
  ('Back', ['recall', 'b'], 'Return to base with the recall button to heal and buy items.'))
e('invade', 'map',
  ('Инвейд', ['инвейдить', 'invade'], 'Зайти во вражеский лес, чтобы украсть бафф или поймать лесника в начале матча.', 'Инвейд на красный, все вместе'),
  ('Invade', ['counter-jungle'], 'Enter the enemy jungle to steal a buff or catch their jungler early.'))
e('rotation', 'map',
  ('Ротация', ['ротейт', 'rotation'], 'Переход между линиями и лесом. У лесника ротация — порядок, в котором он берёт монстров: по ней видно, где ждать первый ганк.'),
  ('Rotation', ['rotate'], 'Moving between lanes and the jungle. A jungler\'s rotation is the order of camps, which tells you where the first gank will come.'))
e('objective', 'map',
  ('Объекты', ['обжективы', 'objective'], 'Черепаха, лорд и башни: всё, что приближает победу сильнее, чем убийства.'),
  ('Objectives', ['objective'], 'Turtle, Lord and turrets, the things that win games more than kills do.'))

# ---------- Fights and tactics ----------
e('gank', 'fight',
  ('Ганк', ['ганг', 'гангать', 'ганкать', 'gank'], 'Внезапное нападение на героя на линии, обычно силами лесника или роумера, чтобы убить его вдвоём или втроём.', 'Мид, ганк на топ через пять секунд'),
  ('Gank', ['ganking'], 'A surprise attack on a laning hero, usually by the jungler or roamer, to kill them two or three on one.', 'gank top in 5'))
e('push', 'fight',
  ('Пуш', ['пушить', 'push'], 'Толкать линию: зачищать крипов и ломать башни.'),
  ('Push', ['pushing'], 'Clear minions and destroy turrets on a lane.'))
e('split-push', 'fight',
  ('Сплит-пуш', ['сплитпуш', 'сплит', 'split push'], 'Один герой давит дальнюю линию, пока команда отвлекает врагов на другой стороне карты.'),
  ('Split push', ['split'], 'One hero pressures a far lane while the team keeps the enemies busy on the other side.'))
e('slow-push', 'fight',
  ('Слоу-пуш', ['slow push'], 'Копить волну крипов, не добивая её, чтобы большая пачка сама дошла до вражеской башни и в нужный момент отвлекла кого-то из врагов.'),
  ('Slow push', [], 'Let a big minion wave build up so it reaches the enemy turret on its own and pulls an enemy away at the right moment.'))
e('backdoor', 'fight',
  ('Бэкдор', ['backdoor'], 'Ломать башню или трон без своих крипов, пока враги заняты в другом месте.'),
  ('Backdoor', [], 'Hit a turret or the base without your minions while the enemies are busy elsewhere.'))
e('teamfight', 'fight',
  ('Тимфайт', ['файт', 'драка', 'teamfight'], 'Командная драка, в которой участвуют почти все герои.'),
  ('Teamfight', ['fight', 'tf'], 'A fight with most heroes of both teams.'))
e('engage', 'fight',
  ('Инициация', ['ини', 'инициировать', 'энгейдж', 'го', 'engage'], 'Начать драку: первым влететь во врагов, обычно танком с контролем.', 'Без ини не лезем, ждём Тигрила'),
  ('Engage', ['initiate', 'go'], 'Start a fight by jumping in first, usually with a tank\'s crowd control.'))
e('disengage', 'fight',
  ('Дизенгейдж', ['отход', 'отступить', 'disengage'], 'Выйти из драки, которую не выиграть, и не дать врагам себя догнать.'),
  ('Disengage', ['back off', 'retreat'], 'Leave a fight you cannot win and keep the enemies from catching you.'))
e('dive', 'fight',
  ('Дайв', ['дайвить', 'dive'], 'Залезть под вражескую башню, чтобы добить героя.'),
  ('Dive', ['tower dive'], 'Go under the enemy turret to finish off a hero.'))
e('poke', 'fight',
  ('Поук', ['поукать', 'поукер', 'харас', 'харасить', 'poke'], 'Бить врага с безопасной дистанции и понемногу снимать здоровье перед дракой. Известные поукеры — Лесли, Чан\'Э, Ив и Валир.', 'Не деремся сейчас, нас поукают'),
  ('Poke', ['harass', 'poker'], 'Chip away at enemy HP from a safe distance before the fight. Known poke heroes are Lesley, Chang\'e, Yve and Valir.'))
e('kite', 'fight',
  ('Кайт', ['кайтить', 'kite'], 'Атаковать и сразу отходить, не давая врагу подойти вплотную.'),
  ('Kite', ['kiting'], 'Attack and step back so the enemy never reaches you.'))
e('burst', 'fight',
  ('Бёрст', ['бурст', 'бурст-урон', 'бёрстовик', 'burst'], 'Много урона за пару секунд: один прокаст навыков — и тонкий враг мёртв. Бёрстовые герои — Вейл, Госсен, Сабер.'),
  ('Burst', ['burst damage', 'one-shot'], 'A lot of damage in a couple of seconds: one combo kills a squishy enemy. Burst heroes include Vale, Gusion and Saber.'))
e('dps', 'fight',
  ('ДПС', ['DPS', 'урон в секунду'], 'Урон в секунду. Так же называют героев, которые бьют долго и ровно, а не одним прокастом.'),
  ('DPS', ['damage per second'], 'Damage per second, also a hero who deals steady damage over time rather than in one combo.'))
e('dd', 'fight',
  ('ДД', ['дамагер', 'DD'], 'Тот, кто наносит основной урон команды.'), None)
e('aoe', 'fight',
  ('АОЕ', ['AoE', 'аое урон', 'массовый урон'], 'Урон или контроль по площади, а не по одной цели.'),
  ('AoE', ['area of effect'], 'Damage or crowd control that hits an area instead of one target.'))
e('focus', 'fight',
  ('Фокус', ['фокусить', 'таргет', 'focus'], 'Всей командой бить одну главную цель.', 'Фокус Лейлу, она без флика'),
  ('Focus', ['target', 'focus fire'], 'The whole team hits one priority target.', 'focus layla, no flicker'))
e('peel', 'fight',
  ('Пил', ['сейвить', 'защищать', 'peel'], 'Защищать своего стрелка или мага от врывающихся врагов: контролем, щитом или телом.'),
  ('Peel', ['save', 'protect'], 'Protect your marksman or mage from divers with crowd control, shields or your body.'))
e('zone', 'fight',
  ('Зонить', ['зонинг', 'zone'], 'Держать врага на расстоянии от союзника или объекта. Обычно этим занимается танк.'),
  ('Zone', ['zoning'], 'Keep an enemy away from an ally or an objective, usually as a tank.'))
e('bait', 'fight',
  ('Байт', ['байтить', 'бейт', 'bait'], 'Притвориться лёгкой целью, чтобы враг полез и попал под союзников.'),
  ('Bait', ['baiting'], 'Look like an easy target so the enemy walks into your team.'))
e('trade', 'fight',
  ('Трейд', ['трейдиться', 'размен', 'trade'], 'Обмен уроном с героем на линии. Выиграли трейд — сняли ему больше, чем он вам.'),
  ('Trade', ['trading'], 'An exchange of damage with the laning enemy. You win the trade if they lose more HP than you.'))
e('snowball', 'fight',
  ('Сноуболл', ['сноубол', 'snowball'], 'Преимущество растёт как снежный ком: ранние убийства дают золото, золото — новые убийства. Ещё так зовут героев, которым нужно закончить матч до поздней игры.'),
  ('Snowball', ['snowballing'], 'An early lead that keeps growing: kills give gold, gold gives more kills. Also a hero that must end the game before the late stage.'))
e('comeback', 'fight',
  ('Камбэк', ['comeback'], 'Победа после большого отставания по золоту.'),
  ('Comeback', [], 'Winning after falling far behind in gold.'))
e('throw', 'fight',
  ('Троу', ['слить', 'throw'], 'Проиграть выигранный матч из-за ошибки: полезли без нужды, отдали лорда.'),
  ('Throw', ['throwing'], 'Lose a won game with one mistake, like a needless fight or a lost Lord.'))
e('overextend', 'fight',
  ('Оверэкстенд', ['overextend'], 'Зайти слишком далеко без поддержки и обзора. Обычно это заканчивается смертью.'),
  ('Overextend', [], 'Push too far without vision or allies, which usually ends in a death.'))
e('wipe', 'fight',
  ('Вайп', ['wipe', 'wiped out'], 'Вся команда врага мертва. В этот момент берут лорда или ломают трон.'),
  ('Wipe', ['wiped out', 'team wipe'], 'The whole enemy team is dead, the moment to take the Lord or the base.'))
e('combo', 'fight',
  ('Комбо', ['прокаст', 'скилл-чейн', 'чейн', 'combo'], 'Последовательность навыков на максимум урона или контроля. Скилл-чейн — когда контроль подряд даёт вся команда.'),
  ('Combo', ['skill chain', 'chain CC'], 'A sequence of skills for maximum damage or control. A skill chain is the whole team stacking crowd control one after another.'))
e('ult', 'fight',
  ('Ульта', ['ульт', 'ультимейт', 'ult'], 'Четвёртый, самый сильный навык героя.', 'Подождите, ульта через пять секунд'),
  ('Ult', ['ultimate', 'SS', 'special skill'], 'A hero\'s fourth and strongest skill. Some players call it SS, special skill.', 'wait, ult in 5'))
e('cd', 'fight',
  ('КД', ['кулдаун', 'откат', 'в КД', 'CD'], 'Время перезарядки навыка. «Ульта в КД» значит, что навык сейчас не готов.', 'Не могу, флик в КД'),
  ('CD', ['cooldown', 'on cd'], 'A skill\'s recharge time. "Ult on CD" means it is not ready.'))
e('dry', 'fight',
  ('Драй', [], '«Я драй» — сейчас бесполезен в драке: мало здоровья или все навыки в перезарядке.'), None)
e('camp', 'fight',
  ('Кемпить', ['кемп', 'camp'], 'Сидеть в засаде в кустах или раз за разом ходить на одну и ту же линию.'),
  ('Camp', ['camping'], 'Wait in a bush or keep ganking the same lane again and again.'))
e('check', 'fight',
  ('Чек', ['чекнуть', 'фейсчек', 'check'], 'Проверить куст. Фейсчек — зайти туда самому без обзора и рискнуть попасть в засаду.'),
  ('Face-check', ['check'], 'Walk into a bush without vision and risk an ambush.'))
e('babysit', 'fight',
  ('Ситинг', ['бэбиситинг', 'даблайн', 'babysit'], 'Роумер весь матч стоит на линии с одним союзником, обычно стрелком, и защищает его фарм.'),
  ('Babysit', ['double lane', 'nice one baby'], 'The roamer stays with one ally, usually the marksman, to protect their farm.'))
e('follow', 'fight',
  ('Фоловить', ['фоллоу', 'follow'], 'Поддержать того, кто начал драку: зайти следом.'),
  ('Follow up', ['follow'], 'Join the fight right after your teammate engages.'))
e('contest', 'fight',
  ('Контест', ['контестить', 'contest'], 'Не отдать врагу черепаху или лорда без боя: прийти и помешать.'),
  ('Contest', [], 'Fight for a Turtle or Lord the enemy is taking instead of giving it up.'))
e('last-hit', 'fight',
  ('Ласт хит', ['добивание', 'last hit'], 'Последний удар по крипу или монстру: золото за него получает тот, кто добил.'),
  ('Last hit', [], 'The final blow on a minion or monster; it gives the gold.'))
e('freeze', 'fight',
  ('Крипстоп', ['фризить', 'холдить', 'freeze'], 'Держать волну крипов у своей башни, чтобы враг не мог спокойно фармить.'),
  ('Freeze', ['hold the wave'], 'Keep the minion wave near your turret so the enemy cannot farm safely.'))
e('smoke', 'fight',
  ('Смоук', ['smoke'], 'Скрытно пройти через кусты и слепые зоны, чтобы зайти врагу в спину.'),
  ('Smoke', [], 'Move unseen through bushes and blind spots to flank the enemy.'))
e('positioning', 'fight',
  ('Позиционка', ['позиционирование', 'positioning'], 'Где стоит герой в драке. Хорошая позиционка у стрелка — бить издалека и не попадать под контроль.'),
  ('Positioning', [], 'Where a hero stands in a fight. Good marksman positioning means dealing damage from range without being caught.'))
e('range', 'fight',
  ('Ренж', ['рейндж', 'range'], 'Дальность атаки героя или башни.'),
  ('Range', [], 'How far a hero or a turret can attack.'))
e('sustain', 'fight',
  ('Сустейн', ['sustain'], 'Живучесть за счёт лечения, вампиризма и щитов.'),
  ('Sustain', [], 'Staying alive through healing, lifesteal and shields.'))
e('macro', 'fight',
  ('Макро', ['макроигра', 'macro'], 'Решения на уровне всей карты: куда идти и когда брать объекты.'),
  ('Macro', ['macro play'], 'Map-wide decisions: where to go and when to take objectives.'))
e('micro', 'fight',
  ('Микро', ['микроигра', 'micro'], 'Как хорошо вы управляете героем: попадания навыками, уклонения, комбо.'),
  ('Micro', ['mechanics'], 'How well you control your hero: hitting skills, dodging, combos.'))
e('wincon', 'fight',
  ('Винкон', ['вин кондишн', 'win condition'], 'Как команда собирается выиграть с этими героями: в ранней игре, через сплит-пуш или от сильного стрелка в конце матча.'),
  ('Win condition', ['wincon'], 'How your draft plans to win: early fights, split push or a strong late-game marksman.'))
e('timing', 'fight',
  ('Тайминг', ['timing'], 'Удачный момент для действия: пока у врага в перезарядке ульта или пока лесник на другой стороне карты.'),
  ('Timing', [], 'The right moment to act, such as when the enemy ult is down or their jungler is on the other side.'))
e('early-game', 'fight',
  ('Ранняя игра', ['эрли', 'early game', 'мидгейм'], 'Первые минуты матча: фарм, первые ганки и черепахи. Мидгейм — середина, когда начинаются драки за объекты.'),
  ('Early game', ['mid game'], 'The first minutes: farm, first ganks and Turtles. The mid game is when fights over objectives start.'))
e('late-game', 'fight',
  ('Лейт', ['поздняя игра', 'глубокий лейт', 'late game'], 'Поздняя стадия матча: у всех полные предметы, а стрелки и маги наносят больше всего урона.'),
  ('Late game', ['late'], 'The late stage: everyone has full items and marksmen and mages hit hardest.'))
e('first-blood', 'fight',
  ('ФБ', ['первая кровь', 'first blood', 'FB'], 'Первое убийство в матче. Диктор объявляет его как First Blood.'),
  ('First Blood', ['FB'], 'The first kill of the match, announced by the narrator.'))
e('maniac', 'fight',
  ('Маньяк', ['Maniac', 'трипл', 'дабл'], 'Четыре убийства подряд одним героем за короткое время. Перед ним идут Double Kill и Triple Kill.'),
  ('Maniac', ['double kill', 'triple kill'], 'Four kills in quick succession by one hero, after Double Kill and Triple Kill.'))
e('savage', 'fight',
  ('Сэвидж', ['саваж', 'савидж', 'Savage'], 'Пять убийств подряд одним героем — вся вражеская команда. Самая громкая серия в матче.'),
  ('Savage', [], 'Five kills in quick succession by one hero, the whole enemy team.'))
e('streak', 'fight',
  ('Серия убийств', ['Killing Spree', 'Godlike', 'Legendary'], 'Объявления диктора за убийства без смертей: Killing Spree — 3, Mega Kill — 4, Unstoppable — 5, Monster Kill — 6, Godlike — 7, Legendary — 8.'),
  ('Kill streak', ['Killing Spree', 'Mega Kill', 'Unstoppable', 'Monster Kill', 'Godlike', 'Legendary'], 'Narrator calls for kills without dying: Killing Spree at 3, Mega Kill at 4, Unstoppable at 5, Monster Kill at 6, Godlike at 7 and Legendary at 8.'))
e('steal', 'fight',
  ('Стилить', ['стил', 'кил стил', 'KS'], 'Забрать чужое: добить героя, на которого работал союзник, или увести монстра.'),
  ('KS', ['kill steal', 'steal'], 'Taking a kill or a monster an ally worked for.'))
e('snipe', 'fight',
  ('Заснайпить', ['снайп', 'snipe'], 'Украсть лорда или черепаху «Возмездием» в последний момент.'),
  ('Snipe', ['retri steal'], 'Steal the Lord or Turtle with Retribution at the last moment.'))
e('feed', 'fight',
  ('Фидить', ['фид', 'фидер', 'кормить', 'feed'], 'Часто умирать и этим кормить врагов золотом и опытом.', 'Хватит фидить, стой у башни'),
  ('Feed', ['feeder', 'feeding'], 'Dying again and again and giving the enemy gold and experience.', 'stop feeding, stay at tower'))
e('frag', 'fight',
  ('Фраг', ['килл', 'kill'], 'Убийство вражеского героя.'),
  ('Kill', ['frag'], 'Defeating an enemy hero.'))
e('assist', 'fight',
  ('Ассист', ['assist'], 'Участие в убийстве без последнего удара.'),
  ('Assist', [], 'Helping with a kill without landing the last hit.'))
e('nf', 'fight', None,
  ('NF', ['no flicker'], 'The enemy has used Flicker, so they cannot escape: a call to go for the kill.'))

# ---------- Draft and ranked ----------
e('draft', 'draft',
  ('Драфт', ['пики и баны', 'draft'], 'Этап перед матчем, когда команды по очереди запрещают и выбирают героев. В рейтинге он начинается с ранга Эпик.'),
  ('Draft', ['draft pick', 'pick and ban'], 'The stage before the match where teams ban and pick heroes in turns. In ranked it starts at Epic.'),
  link='/news/mlbb-who-to-ban/')
e('pick', 'draft',
  ('Пик', ['пикать', 'пикнуть', 'pick'], 'Выбор героя.'),
  ('Pick', [], 'Choosing a hero.'))
e('ban', 'draft',
  ('Бан', ['банить', 'ban'], 'Запрет героя в драфте: его не сможет взять ни одна команда.'),
  ('Ban', [], 'Removing a hero in the draft so no one can pick it.'),
  link='/news/mlbb-who-to-ban/')
e('first-pick', 'draft',
  ('ФП', ['FP', 'первый пик', 'ласт пик', 'LP'], 'Первый пик — тот, кто выбирает героя первым. Ласт пик выбирает последним и может взять контрпик.'),
  ('First pick', ['FP', 'last pick'], 'The first player to pick. The last pick goes last and can counter-pick.'))
e('swap', 'draft',
  ('Свап', ['свапнуть', 'свич', 'swap'], 'Обмен местами в драфте, чтобы союзник выбрал героя раньше. В матче свапом зовут обмен линиями, например стрелка и бойца.', 'Свап? Мне нужен ранний пик'),
  ('Swap', ['switch'], 'Trade draft positions so an ally picks earlier. In game it means trading lanes, for example marksman and fighter.', 'swap? i need early pick'))
e('counter', 'draft',
  ('Контрпик', ['контр', 'контрить', 'counter'], 'Герой, который хорошо играет против конкретного вражеского героя.'),
  ('Counter', ['counter pick', 'counterpick'], 'A hero who does well against a specific enemy hero.'),
  link='/heroes/')
e('meta', 'draft',
  ('Мета', ['метовый', 'meta'], 'Герои и тактики, которые сейчас сильнее всего. Меняется с каждым патчем.'),
  ('Meta', ['meta hero'], 'The heroes and tactics that are strongest right now. It shifts with every patch.'),
  link='/heroes/')
e('tier-list', 'draft',
  ('Тир-лист', ['тир', 'tier list'], 'Рейтинг героев по силе, от S до D.'),
  ('Tier list', ['tier'], 'A ranking of heroes by strength, from S to D.'),
  link='/heroes/')
e('op', 'draft',
  ('Имба', ['ОП', 'OP', 'overpowered'], 'Слишком сильный герой или предмет.'),
  ('OP', ['overpowered', 'imba'], 'A hero or item that is too strong.'))
e('nerf', 'draft',
  ('Нерф', ['понерфили', 'nerf'], 'Ослабление героя или предмета в патче.'),
  ('Nerf', [], 'A patch change that makes a hero or item weaker.'),
  link='/patches/')
e('revamp', 'draft',
  ('Ревамп', ['переработка', 'revamp'], 'Полная переработка героя: новые навыки или новый облик по умолчанию.'),
  ('Revamp', ['rework'], 'A full rework of a hero: new skills or a new default look.'),
  link='/patches/')
e('patch', 'draft',
  ('Патч', ['обнова', 'patch'], 'Обновление игры с изменениями героев, предметов и карты.'),
  ('Patch', ['update'], 'A game update that changes heroes, items and the map.'),
  link='/patches/')
e('advanced-server', 'draft',
  ('Тестовый сервер', ['адванс', 'advanced server'], 'Отдельный клиент, где изменения проверяют до основного сервера.'),
  ('Advanced server', ['test server'], 'A separate client where changes are tested before the main server.'),
  link='/patches/test/')
e('stars', 'draft',
  ('Звёзды', ['звезда', 'stars'], 'Очки ранга: победа даёт звезду, поражение отнимает.'),
  ('Stars', [], 'Rank points: a win adds a star, a loss takes one.'),
  icon='rank:Legend', link='/news/mlbb-ranks-in-order/')
e('mythic', 'draft',
  ('Мифик', ['миф', 'мифический', 'Mythic'], 'Ранг после Легенды. Дальше по числу звёзд: Мифическая честь с 25, Мифическая слава с 50 и Мифический бессмертный со 100.'),
  ('Mythic', ['Mythical Honor', 'Mythical Glory', 'Mythical Immortal'], 'The rank after Legend. Then by stars: Mythical Honor from 25, Mythical Glory from 50 and Mythical Immortal from 100.'),
  icon='rank:Mythic', link='/news/mlbb-ranks-in-order/')
e('placement', 'draft',
  ('Калибровка', ['placement'], 'Первые 10 матчей на Мифике: победа даёт две звезды, поражение звёзд не снимает.'),
  ('Placement', ['placement matches'], 'The first 10 matches in Mythic: a win gives two stars and a loss takes none.'),
  icon='rank:Mythic', link='/guides/mythic-placement.html')
e('pts', 'draft',
  ('ПТС', ['пойнты', 'очки'], 'Старое название очков на мифических рангах. Сейчас там тоже считают звёзды.'), None)
e('mmr', 'draft',
  ('ММР', ['MMR', 'сила героя'], 'Скрытый рейтинг для подбора соперников. «ММР героя» в разговорах чаще всего значит его силу в таблице лидеров.'),
  ('MMR', ['hero power'], 'The hidden rating used for matchmaking. Hero MMR usually means the hero power shown on leaderboards.'),
  link='/boost/hero.html')
e('pub', 'draft',
  ('Паб', ['паблик', 'классика', 'pub'], 'Обычный матч без рейтинга.'),
  ('Classic', ['pub', 'normal'], 'A normal unranked match.'))
e('solo', 'draft',
  ('Соло', ['соло ранг', 'solo'], 'Играть рейтинг одному, без друзей.'),
  ('Solo queue', ['solo'], 'Playing ranked alone.'),
  link='/news/mlbb-rank-up-solo/')
e('party', 'draft',
  ('Фулка', ['фулл пати', 'пати', 'дуо', 'трио', 'party'], 'Пати — группа друзей в поиске, фулка — полная группа из пяти.'),
  ('Party', ['duo', 'trio', 'full party', '5-man'], 'A group of friends in the queue; a full party is five players.'),
  link='/guides/party-boost.html')
e('brawl', 'draft',
  ('РБ', ['режим боя', 'brawl'], 'Режим боя: аркадные матчи на одной линии.'),
  ('Brawl', [], 'An arcade mode played on a single lane.'))
e('custom', 'draft',
  ('Кастомка', ['custom'], 'Пользовательский матч в своей комнате.'),
  ('Custom', ['custom room'], 'A private match in your own room.'))
e('farm-opponents', 'draft',
  ('Ферма', [], 'Слабые соперники, на которых легко поднимать звёзды.'), None)
e('winrate', 'draft',
  ('Винрейт', ['ВР', 'WR', 'покажи ВР'], 'Процент побед на герое или аккаунте. «Покажи ВР» в драфте — просьба показать статистику героя.'),
  ('Win rate', ['WR'], 'The share of wins on a hero or account.'))
e('season', 'draft',
  ('Сезон', ['сброс', 'season'], 'Рейтинговый период. В конце сезона ранги сбрасываются вниз, а за итоговый ранг дают награды.'),
  ('Season', ['season reset'], 'A ranked period. At the end ranks drop down and you get rewards for your final rank.'),
  link='/news/mlbb-season-end-rank-reset/')
e('dark-system', 'draft',
  ('Тёмная система', ['dark system'], 'Так игроки называют подозрение, что после серии побед игра подбирает слабых союзников. MOONTON такую систему не подтверждала.'),
  ('Dark system', [], 'The players\' name for the belief that matchmaking gives you weaker teammates after a win streak. MOONTON has not confirmed it.'))
e('tilt', 'draft',
  ('Тильт', ['тильтануть', 'tilt'], 'Злость после поражений, из-за которой играешь ещё хуже.'),
  ('Tilt', ['tilted'], 'Frustration after losses that makes you play worse.'))

# ---------- Items and spells ----------
e('retribution', 'items',
  ('Смайт', ['возмездие', 'ретри', 'smite'], 'Заклинание лесника «Возмездие»: добивает монстров и помогает забрать лорда и черепаху.', 'Смайт готов, колю лорда'),
  ('Retri', ['Retribution', 'smite'], 'The jungler spell Retribution: it finishes monsters and secures the Lord and Turtle.', 'retri ready, lord'),
  icon='spell:20020', link='/items/retribution.html')
e('flicker', 'items',
  ('Флик', ['вспышка', 'flicker'], 'Заклинание «Вспышка»: мгновенный рывок на короткое расстояние.'),
  ('Flicker', ['flick'], 'A battle spell that instantly blinks you a short distance.'),
  icon='spell:20100')
e('flameshot', 'items',
  ('Флеймшот', ['огненный выстрел', 'flameshot'], 'Заклинание «Огненный выстрел»: дальний снаряд, который добивает врага или отталкивает его от вас.'),
  ('Flameshot', [], 'A long-range shot that finishes enemies or knocks them away.'),
  icon='spell:20140')
e('heal-spell', 'items',
  ('Лужа', ['исцеление'], 'Заклинание «Исцеление»: лечащая зона на земле, которая восстанавливает здоровье вам и союзникам рядом.'),
  ('Revitalize', ['heal'], 'A battle spell that creates a healing area for you and nearby allies.'),
  icon='spell:20050')
e('petrify', 'items',
  ('Отцепа', ['оцепенение', 'оцепа'], 'Заклинание «Оцепенение»: ненадолго обездвиживает врагов рядом с вами.'),
  ('Petrify', [], 'A battle spell that briefly turns nearby enemies to stone.'),
  icon='spell:20070')
e('inspire', 'items',
  ('Инспайр', ['вдохновение', 'inspire'], 'Заклинание «Вдохновение»: на несколько секунд сильно ускоряет атаки.'),
  ('Inspire', [], 'A battle spell that greatly speeds up attacks for a few seconds.'),
  icon='spell:20030')
e('purify', 'items',
  ('Очищ', ['очищение', 'purify'], 'Заклинание «Очищение»: снимает контроль и замедления. Подавление снять не может.'),
  ('Purify', [], 'A battle spell that removes crowd control and slows, except suppression.'),
  icon='spell:20080')
e('anti-heal', 'items',
  ('Антихил', ['anti heal'], 'Предметы, которые режут лечение и щиты врага. Танкам и бойцам — Господство льда, магам — Пылающий жезл, стрелкам и лесникам — Трезубец.', 'Соберите антихил, у них Эстес'),
  ('Anti-heal', ['antiheal'], 'Items that cut enemy healing and shields: Dominance Ice for tanks and fighters, Glowing Wand for mages, Sea Halberd for marksmen and junglers.', 'buy antiheal, they have estes'),
  icon='item:dominance-ice', link='/items/dominance-ice.html')
e('wind-of-nature', 'items',
  ('Антифиз', ['ветер природы'], '«Ветер природы»: на 2 секунды делает стрелка невосприимчивым к физическому урону.'),
  ('Wind of Nature', ['WoN'], 'Makes a marksman immune to physical damage for 2 seconds.'),
  icon='item:wind-of-nature', link='/items/wind-of-nature.html')
e('endless-battle', 'items',
  ('ББ', ['бесконечная битва'], 'Сокращение «Бесконечной битвы».'),
  ('EB', ['Endless Battle'], 'Short for Endless Battle.'),
  icon='item:endless-battle', link='/items/endless-battle.html')
e('heptaseas', 'items',
  ('КСМ', ['клинок семи морей'], 'Сокращение «Клинка семи морей», предмета для убийц и лесников.'),
  ('BotH', ['Blade of the Heptaseas', 'heptaseas'], 'Short for Blade of the Heptaseas, an item for assassins and junglers.'),
  icon='item:blade-of-the-heptaseas', link='/items/blade-of-the-heptaseas.html')
e('windtalker', 'items',
  ('ГСВ', ['говорящий с ветром'], 'Сокращение «Говорящего с ветром»: автоатаки время от времени бьют до трёх врагов магическим уроном.'),
  ('Windtalker', ['WT'], 'Every few seconds a basic attack hits up to three enemies with magic damage.'),
  icon='item:windtalker', link='/items/windtalker.html')
e('fleeting-time', 'items',
  ('Мимолётка', ['мимолетное время'], '«Мимолётное время»: убийство или помощь сокращают перезарядку ульты на 30%.'),
  None, icon='item:fleeting-time', link='/items/fleeting-time.html')
e('sky-piercer', 'items',
  ('Пронзайка', ['пронзающий небеса'], '«Пронзающий небеса»: мгновенно добивает героя с малым запасом здоровья. Порог растёт с каждым убийством.'),
  None, icon='item:sky-piercer', link='/items/sky-piercer.html')
e('meteor', 'items',
  ('Метеор', ['золотой метеор'], '«Золотой метеор»: даёт щит, когда здоровье падает ниже 30%. По-английски он Rose Gold Meteor.'),
  ('Rose Gold Meteor', ['RGM', 'meteor'], 'Gives a shield when HP drops below 30%.'),
  icon='item:rose-gold-meteor', link='/items/rose-gold-meteor.html')
e('crit', 'items',
  ('Криты', ['крит', 'критический урон', 'crit'], 'Критический урон. «Собрать криты» — взять предметы на шанс крита, например «Ярость берсерка».'),
  ('Crit', ['critical hit', 'crit build'], 'Critical damage. A crit build stacks crit chance items such as Berserker\'s Fury.'),
  icon='item:berserkers-fury', link='/items/berserkers-fury.html')
e('penetration', 'items',
  ('Пробитие', ['проникновение', 'пенетрация', 'pen'], 'Проникновение: часть защиты врага не учитывается. Так же зовут предметы на него, например «Злобный рык» или «Божественный меч».'),
  ('Penetration', ['pen'], 'Ignores part of the enemy\'s defense. Items like Malefic Roar and Divine Glaive give it.'),
  icon='item:malefic-roar', link='/items/malefic-roar.html')
e('build', 'items',
  ('Сборка', ['билд', 'build'], 'Набор предметов, эмблема и заклинание на матч.'),
  ('Build', [], 'The items, emblem and battle spell you take into a match.'),
  link='/news/mlbb-builds-2026/')
e('core-item', 'items',
  ('Кор-предмет', ['кор-итем', 'core item'], 'Предмет, без которого сборка героя не работает.'),
  ('Core item', [], 'The item a hero\'s build cannot work without.'))
e('blessing', 'items',
  ('Благословение', ['зачарование', 'blessing'], 'Улучшение ботинок у лесника и роумера. Лесник получает его вместе с «Возмездием», роумер — с ботинками роума.'),
  ('Blessing', ['jungle boots', 'roam boots'], 'The boots upgrade for junglers and roamers.'),
  link='/items/roam-blessings.html')
e('emblem', 'items',
  ('Эмблемы', ['таланты', 'emblem'], 'Набор бонусов и талантов, который выбирают до матча.'),
  ('Emblem', ['talents'], 'The set of bonuses and talents picked before the match.'),
  icon='emblem:20005', link='/news/mlbb-emblems/')
e('passive', 'items',
  ('Пассивка', ['пассив', 'passive'], 'Пассивный навык героя или предмета, который работает сам.'),
  ('Passive', [], 'A hero or item effect that works on its own.'))
e('stacks', 'items',
  ('Стаки', ['стакать', 'стак', 'stack'], 'Накопленные заряды навыка или предмета.'),
  ('Stacks', ['stack'], 'Charges built up by a skill or item.'))
e('lifesteal', 'items',
  ('Вампиризм', ['вамп', 'lifesteal'], 'Лечение от нанесённого урона. Вампиризм навыков работает от урона навыками.'),
  ('Lifesteal', ['spell vamp', 'hybrid lifesteal'], 'Healing from the damage you deal. Spell vamp works on skill damage.'))
e('adaptive', 'items',
  ('Адаптивная атака', ['адаптив', 'adaptive'], 'Атака, которая сама становится физической или магической — в зависимости от основного урона героя.'),
  ('Adaptive attack', ['adaptive'], 'An attack stat that turns into physical or magic, whichever is the hero\'s main damage.'))
e('true-damage', 'items',
  ('Чистый урон', ['true damage'], 'Урон, который защита не уменьшает.'),
  ('True damage', [], 'Damage that ignores defense.'))

# ---------- Crowd control and mechanics ----------
e('cc', 'cc',
  ('Контроль', ['CC', 'станы', 'контролить'], 'Всё, что мешает врагу двигаться или действовать: оглушение, замедление, подброс, немота.'),
  ('CC', ['crowd control', 'hard cc', 'soft cc'], 'Anything that stops an enemy from moving or acting: stun, slow, knock-up, silence.'))
e('stun', 'cc',
  ('Стан', ['оглушение', 'stun'], 'Герой не может двигаться, атаковать и применять навыки.'),
  ('Stun', [], 'The hero cannot move, attack or use skills.'))
e('silence', 'cc',
  ('Сайленс', ['немота', 'silence'], 'Нельзя применять навыки, автоатаки работают.'),
  ('Silence', [], 'No skills, basic attacks still work.'))
e('knock-up', 'cc',
  ('Подброс', ['knock-up', 'airborne'], 'Враг взлетает и на это время беспомощен.'),
  ('Knock-up', ['airborne'], 'The enemy is thrown into the air and helpless for that time.'))
e('suppression', 'cc',
  ('Подавление', ['suppression'], 'Самый жёсткий контроль: его не снимает даже «Очищение».'),
  ('Suppression', [], 'The hardest crowd control: even Purify cannot remove it.'))
e('slow', 'cc',
  ('Слоу', ['замедление', 'slow'], 'Герой двигается медленнее.'),
  ('Slow', [], 'The hero moves slower.'))
e('root', 'cc',
  ('Рут', ['обездвиживание', 'root'], 'Нельзя двигаться, но можно атаковать и применять навыки.'),
  ('Root', ['immobilize'], 'No movement, but attacks and skills still work.'))
e('taunt', 'cc',
  ('Таунт', ['таунтить', 'провокация', 'taunt'], 'Провокация заставляет врага атаковать вас. А в чате «таунтить» — раз за разом жать кнопку возврата перед врагом, чтобы подразнить его.'),
  ('Taunt', [], 'Forces the enemy to attack you. In chat it also means spamming recall in front of an enemy to mock them.'))
e('debuff', 'cc',
  ('Дебафф', ['дебаф', 'debuff'], 'Отрицательный эффект на герое: замедление, снижение защиты и тому подобное.'),
  ('Debuff', [], 'A negative effect on a hero, such as a slow or reduced defense.'))
e('hp', 'cc',
  ('ХП', ['ОЗ', 'хп', 'лоу хп', 'HP'], 'Очки здоровья. «Лоу хп» значит, что здоровья мало и героя можно добить.'),
  ('HP', ['low HP'], 'Health points. "Low HP" means the hero can be finished off.'))
e('mana', 'cc',
  ('Мана', ['MP', 'мана'], 'Ресурс для навыков у большинства героев.'),
  ('Mana', ['MP'], 'The resource most heroes spend on skills.'))
e('heal', 'cc',
  ('Хил', ['хилить', 'heal'], 'Лечение.'),
  ('Heal', ['healer'], 'Healing.'))

# ---------- Chat and players ----------
e('gg', 'chat',
  ('ГГ', ['GG', 'ГГ ВП', 'ВП', 'GGWP'], '«Хорошая игра». ГГ ВП — «хорошая игра, хорошо сыграно». После поражения иногда пишут с сарказмом.'),
  ('GG', ['GGWP', 'WP'], 'Good game. GGWP means good game, well played.'))
e('glhf', 'chat',
  ('ГЛ ХФ', ['GLHF'], '«Удачи и веселья», пишут перед матчем.'),
  ('GLHF', [], 'Good luck, have fun, said before the match.'))
e('ez', 'chat',
  ('Изи', ['EZ', 'ez'], '«Легко». После матча обычно звучит как насмешка.'),
  ('EZ', ['ez'], 'Easy. After a match it usually means mockery.'))
e('nt', 'chat',
  ('НТ', ['NT', 'nice try'], '«Хорошая попытка» — поддержать союзника после неудачи.'),
  ('NT', ['nice try'], 'Nice try, said to support a teammate.'))
e('noob', 'chat',
  ('Нуб', ['нубас', 'noob'], 'Новичок. Чаще звучит как оскорбление.'),
  ('Noob', ['newbie'], 'A beginner, usually as an insult.'))
e('toxic', 'chat',
  ('Токсик', ['токсичный', 'toxic'], 'Игрок, который оскорбляет союзников и мешает команде.'),
  ('Toxic', [], 'A player who insults teammates and ruins the game.'))
e('report', 'chat',
  ('Реп', ['репорт', '+реп', 'report'], 'Жалоба на игрока после матча. «+реп» — наоборот, похвала.', 'Реп лесника, весь матч фармил'),
  ('Report', [], 'A complaint about a player after the match.'))
e('afk', 'chat',
  ('АФК', ['AFK'], 'Игрок стоит на месте или вышел из матча.'),
  ('AFK', ['away from keyboard'], 'A player standing still or out of the match.'))
e('leave', 'chat',
  ('Ливнуть', ['лив', 'leave'], 'Выйти из матча до конца. За это игра наказывает.'),
  ('Leave', ['leaver'], 'Quit the match before it ends, which the game punishes.'))
e('surrender', 'chat',
  ('Сурить', ['сур', 'сдаться', 'surrender'], 'Голосовать за сдачу матча.'),
  ('Surrender', ['ff', 'sur'], 'Vote to give up the match.'))
e('diff', 'chat',
  ('Дифф', ['джангл дифф', 'diff'], '«Jungle diff», «мид дифф» — лесник или мидер одной команды сыграл намного лучше другого. Обычно звучит как упрёк своему.'),
  ('Diff', ['jungle diff', 'gap'], 'One player outplayed their counterpart, as in "jungle diff". Usually a jab at your own teammate.'))
e('ss', 'chat',
  ('СС', ['мисс', 'миссинг'], 'Враг пропал с линии. «СС мид» значит, что мидера не видно уже несколько секунд и он может идти на ганк.', 'СС мид, осторожно на топе'),
  ('MIA', ['missing', 'ss'], 'An enemy has left your lane and may be going for a gank.', 'mid mia, care top'))
e('call', 'chat',
  ('Колить', ['колл', 'колю', 'call'], 'Звать команду на действие: «колю лорда» — идём на лорда. От английского call.', 'Колю черепаху, все сюда'),
  ('Call', ['shotcall', 'shotcaller'], 'Calling the team to an action. A shotcaller is the player who makes the calls.'))
e('info', 'chat',
  ('Инфа', ['дать инфу', 'info'], 'Сообщить команде, где враги и что с объектами.'),
  ('Info', [], 'Telling the team where enemies are and what is happening with objectives.'))
e('team', 'chat',
  ('Тима', ['тиммейт', 'team'], 'Команда и союзник по команде.'),
  ('Teammate', ['team'], 'A player on your side.'))
e('impact', 'chat',
  ('Импакт', ['impact'], 'Насколько игрок повлиял на исход матча.'),
  ('Impact', [], 'How much a player affected the result.'))
e('kda', 'chat',
  ('КДА', ['KDA'], 'Убийства, смерти и помощь. По КДА грубо судят, как сыграл герой.'),
  ('KDA', [], 'Kills, deaths and assists, a rough measure of how a player did.'))
e('mvp', 'chat',
  ('МВП', ['MVP'], 'Лучший игрок матча по оценке игры.'),
  ('MVP', [], 'The best player of the match by the game\'s rating.'))
e('pro', 'chat',
  ('Про', ['проигрок', 'pro'], 'Профессиональный игрок или просто очень сильный.'),
  ('Pro', ['pro player'], 'A professional or a very strong player.'))
e('lucky', 'chat',
  ('Анлак', ['лаки', 'unlucky', 'lucky'], 'Невезение и везение: анлак — не повезло, лаки — повезло.'),
  ('Unlucky', ['lucky'], 'Bad and good luck.'))

# ---------- Account and shop ----------
e('diamonds', 'account',
  ('Алмазы', ['алмы', 'diamonds'], 'Платная валюта игры: на неё покупают облики, героев и попытки в событиях.'),
  ('Diamonds', ['dias'], 'The paid currency for skins, heroes and event draws.'))
e('bp', 'account',
  ('Боевые очки', ['БО', 'BP'], 'Бесплатная валюта за матчи и задания. На неё покупают героев.'),
  ('BP', ['battle points'], 'The free currency from matches and tasks, used to buy heroes.'))
e('skin', 'account',
  ('Скин', ['облик', 'skin'], 'Внешний вид героя. Меняет модель, эффекты навыков, иногда озвучку.'),
  ('Skin', [], 'A hero\'s look: model, skill effects and sometimes voice lines.'),
  link='/skins/')
e('collector', 'account',
  ('Коллектор', ['коллекционный', 'коллекционер', 'collector'], 'Облик из коллекционного розыгрыша. Обычно самый дорогой в своём месяце.'),
  ('Collector', ['collector skin'], 'A skin from the Collector draw, usually the most expensive of its month.'),
  link='/skins/collector.html')
e('legend-skin', 'account',
  ('Легендарка', ['легендарный скин', 'legend'], 'Облик высшего класса «Легенда» с новой моделью, эффектами и озвучкой.'),
  ('Legend skin', ['legend'], 'A top-class Legend skin with a new model, effects and voice.'),
  link='/skins/legend.html')
e('starlight', 'account',
  ('Старлайт', ['звёздный участник', 'SL', 'starlight'], 'Ежемесячный пропуск «Звёздный участник» с эксклюзивным обликом.'),
  ('Starlight', ['SL', 'Starlight member'], 'The monthly pass with an exclusive skin.'),
  link='/news/mlbb-starlight/')
e('rose', 'account',
  ('Роза', ['пара', 'партнёр'], 'Значок отношений «пара» у друга: красная роза у ника. Такая пара может быть только одна. С предметом «Золотой метеор» (Rose Gold Meteor) это не связано.'),
  None)
e('affinity', 'account', None,
  ('Affinity', ['intimacy', 'couple', 'confidant', 'bestie'], 'The friendship system: after enough games together you can set a relationship with a friend, such as couple (only one, marked with a rose), besties or confidants.'))
e('twink', 'account',
  ('Твинк', ['смурф', 'альт', 'smurf'], 'Второй аккаунт. Смурф — сильный игрок на низком ранге с нового аккаунта.'),
  ('Smurf', ['alt', 'second account'], 'A strong player on a new low-rank account; an alt is any second account.'))
e('boost', 'account',
  ('Буст', ['бустить', 'забустить', 'boost'], 'Помощь в поднятии ранга: опытный игрок играет с вами в пати или на вашем аккаунте.'),
  ('Boost', ['boosting'], 'Help with ranking up: an experienced player plays with you or on your account.'),
  link='/boost/mythic.html')
e('joki', 'account', None,
  ('Joki', ['pilot', 'jockey'], 'Indonesian slang for a paid rank boost where someone plays your account. In the Philippines that player is often called a pilot.'),
  link='/boost/mythic.html')
e('id', 'account',
  ('ID', ['айди', 'UID', 'сервер'], 'Номер аккаунта и сервер в скобках. Их спрашивают при пополнении и добавлении в друзья.'),
  ('UID', ['ID', 'server ID', 'zone ID'], 'Your account number and server in brackets, needed for top-ups and friend requests.'),
  link='/news/mlbb-server-region-id/')
e('bind', 'account',
  ('Привязка', ['бинд', 'привязать', 'bind'], 'Связать аккаунт с Moonton ID, Google, Apple или соцсетью, чтобы не потерять его.'),
  ('Bind', ['account binding'], 'Linking your account to Moonton ID, Google, Apple or a social network so you do not lose it.'),
  link='/news/mlbb-account-bind-recover/')
e('cn', 'account',
  ('Ник', ['ник нейм', 'никнейм', 'CN'], 'Имя в игре. Сменить его можно картой смены имени.'),
  ('Nickname', ['IGN', 'CN', 'change name'], 'Your in-game name; you change it with a rename card.'),
  link='/nickname-generator/')
e('redeem', 'account',
  ('Промокод', ['код', 'redeem'], 'Код на награды из официальных акций. Вводится на отдельной странице MOONTON.'),
  ('Redeem code', ['code'], 'A code for rewards from official events, entered on MOONTON\'s redeem page.'),
  link='/news/mlbb-redeem-codes-guide/')
e('top-up', 'account',
  ('Донат', ['задонатить', 'пополнить', 'top up'], 'Покупка алмазов за реальные деньги.'),
  ('Top-up', ['recharge'], 'Buying diamonds with real money.'))

# ---------- Esports ----------
e('mpl', 'esports',
  ('MPL', ['МПЛ'], 'Профессиональные лиги MLBB по странам: Индонезия, Филиппины, Малайзия и другие.'),
  ('MPL', ['MPL ID', 'MPL PH'], 'The national pro leagues: Indonesia, the Philippines, Malaysia and others.'),
  link='/m8/')
e('msc', 'esports',
  ('MSC', ['Mid Season Cup'], 'Международный турнир середины сезона. В 2026 году его выиграла Team Spirit.'),
  ('MSC', ['Mid Season Cup'], 'The mid-season international tournament. Team Spirit won it in 2026.'),
  link='/news/msc-2026-playoff-schedule/')
e('m-series', 'esports',
  ('M8', ['M-серия', 'чемпионат мира', 'M7'], 'Чемпионат мира по MLBB. M8 проходит с 17 декабря 2026 по 23 января 2027 года.'),
  ('M8', ['M-series', 'M World Championship'], 'The MLBB world championship. M8 runs from December 17, 2026 to January 23, 2027.'),
  link='/m8/')
e('mcc', 'esports',
  ('MCC', ['MLBB Continental Championships'], 'Континентальный турнир для СНГ и Европы. Через него Team Spirit, Aurevia Team и Team Yandex прошли на M8.'),
  ('MCC', ['MLBB Continental Championships'], 'The continental tournament for the CIS and Europe that sends teams to the M-series.'),
  link='/m8/')
e('scrim', 'esports',
  ('Скрим', ['скримы', 'scrim'], 'Тренировочный матч между командами.'),
  ('Scrim', ['scrims'], 'A practice match between teams.'))
e('bo', 'esports',
  ('BO3', ['BO5', 'бо3', 'best of'], 'Формат серии: BO3 — до двух побед, BO5 — до трёх.'),
  ('BO3', ['BO5', 'best of'], 'Series format: best of three or best of five games.'))
e('caster', 'esports',
  ('Кастер', ['caster'], 'Комментатор турнира.'),
  ('Caster', ['shoutcaster'], 'A tournament commentator.'))
e('ube', 'esports', None,
  ('UBE strat', ['Ultimate Bonding Experience'], 'Blacklist International\'s strategy of moving as one group of five around a sustain support. It won them M3.'))

data = {'updated': '2026-12-01', 'categories': [{'id': c, 'ru': r, 'en': n} for c, r, n in CATS], 'entries': E}
ids = [x['id'] for x in E]
assert len(ids) == len(set(ids)), 'duplicate ids'
json.dump(data, open(sys.argv[1], 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)
print('entries', len(E), 'ru', sum(1 for x in E if 'ru' in x), 'en', sum(1 for x in E if 'en' in x))
