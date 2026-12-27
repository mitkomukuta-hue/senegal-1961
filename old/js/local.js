'use strict';
/* ============================================================
   local.js — упрощённый локальный ведущий (запасной режим,
   когда ИИ недоступен). Возвращает ответ в том же формате,
   что и ИИ-ведущий.
   ============================================================ */

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const chance = p => Math.random() < p;

/* события: fx — истинные сдвиги метрик; log — что реально произошло; msg — что может дойти до Сарра */
const LOCAL_EVENTS = [
  { s: 'порт возобновил разгрузку', fx: { stability: 2, treasury: 1 }, log: 'Часть диспетчеров порта вернулась на службу; разгрузка идёт под армейской охраной.',
    msg: { from: 'Диспетчерская порта', channel: 'телеграмма', text: 'Порт возобновил разгрузку: вернулись диспетчеры и часть грузчиков. Склады опечатаны армейскими постами.', rel: 'из первых рук', p: 0.8 } },
  { s: 'рынки Дакара открылись', fx: { support: 1, stability: 1 }, log: 'Рынки открылись; очереди у складов, но без беспорядков.',
    msg: { from: 'Патрули Дакара', channel: 'устно', text: 'Рынки открылись, очереди у складов длинные, но порядок сохранён.', rel: 'донесение патрулей', p: 0.85 } },
  { s: 'задержка выплат вызвала ропот в казармах', fx: { army: -3, stability: -2 }, log: 'В двух казармах разговоры о неуплаченном жалованье; офицеры сдерживают людей.',
    msg: { from: 'Диалло', channel: 'устно', text: 'В двух казармах ропот из-за жалованья. Пока держим, но дальше без денег будет труднее.', rel: 'из первых рук', p: 0.7 },
    alt: { from: 'Адъютант штаба', channel: 'слух', text: 'Говорят, в казармах на плато солдаты собираются на сходку. Подробностей нет.', rel: 'слух', p: 1 } },
  { s: 'цены на рис выросли', fx: { support: -2 }, log: 'Торговцы придерживают рис; цена выросла на пятнадцать процентов.',
    msg: { from: 'Секретариат', channel: 'записка', text: 'Рис подорожал примерно на пятую часть; в предместьях ропот, но без выступлений.', rel: 'со слов торговцев', p: 0.75 } },
  { s: 'ливни размыли дороги на юго-востоке', fx: { army: -1 }, log: 'Дожди размыли дороги Тамбакунда — Кедугу; обе стороны застряли.', enemyMove: -1,
    msg: { from: 'Конате, Тамбакунда', channel: 'радио', text: 'Ливни размыли лесные дороги. Подвоз встал и у нас, и, судя по всему, у них.', rel: 'из первых рук', p: 0.9 } },
  { s: 'Дьенг ведёт переговоры с вождями Салематы', fx: {}, enemyGrow: 5, log: 'Дьенг раздал деньги трём вождям Салематы и договорился о сборе налога зерном.',
    msg: { from: 'Агент в Салемате', channel: 'слух', text: 'Говорят, в Салемате появился человек с деньгами. Вожди стали разговорчивее. Имя не названо.', rel: 'слух', p: 0.35 } },
  { s: 'Диа разослал письма вождям', fx: {}, enemyGrow: 4, log: 'Диа разослал вождям письма с обещанием освобождения от налогов и земли.',
    msg: { from: 'Радиоперехват', channel: 'перехват', text: 'Перехвачена часть передачи из Кедугу: упоминаются «вожди» и «налоги». Расшифровка неполная.', rel: 'перехват, неполный', p: 0.4 } },
  { s: 'L\'Unité провела закрытое совещание', fx: { stability: -1 }, lunite: 5, log: 'Люди L\'Unité собрались у Ндура без Сарра и спорили, чего требовать от Сарра; Ндур и Сей разошлись без решения.',
    msg: { from: 'Мариам Н’Дяй', channel: 'устно', text: 'У Ндура собирались без нас. О чём говорили — точно не знаю. Сам он вышел мрачным.', rel: 'со слов', p: 0.6 } },
  { s: 'найден ещё один бежавший чиновник', fx: { stability: -1 }, log: 'Бывший министр транспорта обнаружен за границей и объявил о непризнании переворота.',
    msg: { from: 'МИД (остатки)', channel: 'телеграмма', text: 'Бывший министр транспорта объявился за границей и не признаёт новую власть.', rel: 'телеграмма посольства', p: 0.7 } },
  { s: 'иностранный посланник просит приёма', fx: {}, log: 'Леруа и посланник Мали запросили приём одновременно, не зная об этом друг о друге.',
    msg: { from: 'Секретариат', channel: 'записка', text: 'Посланники Франции и Мали просят приёма. Каждый — «в удобное для вас время».', rel: 'из первых рук', p: 0.85 } },
  { s: 'перебои на железной дороге', fx: { stability: -2, treasury: -1 }, log: 'Часть вагонов угнана неизвестными; движение на Тамбакунду с перебоями.',
    msg: { from: 'Дорожный диспетчер, Тиес', channel: 'телеграмма', text: 'Движение на восток с перебоями; пропали несколько вагонов. Кто виноват — неясно.', rel: 'не проверено', p: 0.75 } },
  { s: 'в Дакаре появились листовки с призывом к «второй ночи»', fx: { stability: -3, support: -1 }, log: 'Листовки напечатаны в типографии, связанной с окружением Леруа и молодёжным крылом, — следы смешались.',
    msg: { from: 'Патрули Дакара', channel: 'устно', text: 'На стенах листовки с призывом к «второй ночи». Автора не нашли.', rel: 'донесение патрулей', p: 0.8 } },
  { s: 'добровольные комитеты порядка в кварталах', fx: { stability: 2, support: 1 }, log: 'Фатума Сей организовала кварталы; комитеты помогают патрулям и заодно набирают сторонников.',
    msg: { from: 'Фатума Сей', channel: 'устно', text: 'Кварталы организовали комитеты порядка. Люди хотят помогать — дайте им дело, а не только лозунги.', rel: 'из первых рук', p: 0.7 } },
  { s: 'армия восстанавливается', fx: { army: 3 }, log: 'Части получили горячую пищу и сон; дезертирство прекратилось.',
    msg: { from: 'Диалло', channel: 'устно', text: 'Люди выспались, горячая пища налажена. Дезертирства нет. Но к маршу пока не готовы.', rel: 'из первых рук', p: 0.8 } },
  { s: 'торговые дома Каолака предлагают кредит под условия', fx: { treasury: 2 }, log: 'Торговые дома Каолака готовы дать краткий кредит в обмен на гарантии по порту и франку.',
    msg: { from: 'Префект Каолака', channel: 'телеграмма', text: 'Торговые дома готовы обсудить кредит. Условия обещают назвать при личной встрече.', rel: 'со слов', p: 0.6 } }
];

/* реакция на приказы по ключевым словам */
const LOCAL_ORDER_RULES = [
  { re: /курьер|ячейк|явк|крот|свернуть|через Ндура|через Старших|через сеть/i, label: 'отданы распоряжения по сети', fx: {}, net: true },
  { re: /перегруппир|отдых|передышк|восстанов\w*\s+арм/i, label: 'армии даны отдых и перегруппировка', fx: { army: 4 }, enemyGrow: 1 },
  { re: /наступ|атак|штурм|удар/i, label: 'начата атака на юго-востоке', fx: { army: -3 }, attack: true },
  { re: /переговор|парламент|письм|принять\s+посл/i, label: 'начаты переговоры с Диа', fx: { stability: 1 }, enemyGrow: 2, talks: true },
  { re: /налог|казн|заём|займ|кредит|жалован/i, label: 'приняты меры по казне', fx: { treasury: 3 } },
  { re: /министер|чиновник|назначить|вернуть/i, label: 'начато восстановление министерств', fx: { stability: 2, treasury: -1 } },
  { re: /съезд|панафрик|монрови|касабланк/i, label: 'начата работа по межафриканской линии', fx: {}, lunite: 3 },
  { re: /L.?Unit|Унит|Старш|Большой совет|Ндур|Секу Ба|сеть|Сей/i, label: 'приняты меры по линии с L\'Unité', fx: { stability: 1 }, lunite: -2 },
  { re: /разведк|Камар/i, label: 'усилена разведка', fx: {}, intel: true },
  { re: /Тамбакунд|Конате|гарнизон|усил|удержи/i, label: 'усилена оборона Тамбакунды', fx: { army: 1 }, enemyGrow: -2, defend: true }
];


function localAdvance(step, newClock) {
  const W = S.world_truth, K = S.player_known;
  const scale = { hour: 0.3, day: 1, week: 2.5, month: 6, year: 18 }[step];
  const n = { hour: 1, day: 2, week: 3, month: 4, year: 6 }[step];
  const orders = S.pending.map(o => o.text).join(' ; ');
  const dMetrics = { treasury: 0, support: 0, stability: 0, army: 0 };
  const dispatches = [], hidden = [], shownS = [];
  let enemyGrow = Math.round(rnd(0.5, 2) * Math.sqrt(scale));
  let netOrder = false;
  let luniteHeat = 0, attack = false, defend = false, intel = false, talks = false;
  const doneLabels = [];

  for (const rule of LOCAL_ORDER_RULES) {
    if (rule.re.test(orders)) {
      doneLabels.push(rule.label);
      for (const k in rule.fx) dMetrics[k] += rule.fx[k] * Math.min(scale, 3);
      if (rule.enemyGrow) enemyGrow += rule.enemyGrow;
      if (rule.lunite) luniteHeat += rule.lunite;
      if (rule.attack) attack = true;
      if (rule.defend) defend = true;
      if (rule.intel) intel = true;
      if (rule.talks) talks = true;
      if (rule.net) netOrder = true;
    }
  }

  const pool = LOCAL_EVENTS.slice();
  const chosen = [];
  for (let i = 0; i < n && pool.length; i++) chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);

  for (const ev of chosen) {
    for (const k in ev.fx) dMetrics[k] += ev.fx[k] * Math.min(scale, 4) * rnd(0.6, 1.2);
    if (ev.enemyGrow) enemyGrow += ev.enemyGrow;
    if (ev.lunite) luniteHeat += ev.lunite;
    const reach = (intel ? 0.25 : 0) + ev.msg.p;
    if (chance(reach)) {
      const m = (ev.alt && chance(0.4)) ? ev.alt : ev.msg;
      dispatches.push({ from: m.from, channel: m.channel, text: m.text, reliability: m.rel });
      shownS.push(ev.s);
    } else hidden.push(ev.log);
    if (ev.log && !hidden.includes(ev.log)) hidden.push(ev.log);
  }

  /* противник и фронт */
  const E = W.enemy;
  let pyr = clamp((E.pyramid_level || 12) + enemyGrow * Math.min(scale, 6) * 0.08, 0, 100);   /* основной рост и убыль сил противника — в war.js */
  const truth_patch = { enemy: { pyramid_level: Math.round(pyr) } };
  /* фронт: локальные операции по участкам (front_ops), а не сдвиг всей линии.
     Сила удара учитывает реки и переправы на векторе удара (FrontModel.attackCost). */
  let frontNote = '', moved = false, frontOp = null;
  const dayN = Math.max(1, STEP_HOURS[step] / 24);
  const seT = null;   /* фронт двигает war.js по карте контроля; здесь только приказы и события */
  const gov = (at, km) => {   /* точка в km км от линии в сторону правительства (линия se: противник справа) */
    const P = FrontModel.lineKm(seT, 1.5), q = FrontModel.toKm(at); let k = 1, bd = 1e9;
    P.forEach((x, i) => { const d = Math.hypot(x[0] - q[0], x[1] - q[1]); if (d < bd) { bd = d; k = i; } });
    const a = P[Math.max(0, k - 2)], b = P[Math.min(P.length - 1, k + 2)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    return { at: FrontModel.toLL(P[k]), to: FrontModel.toLL([P[k][0] + n[0] * km, P[k][1] + n[1] * km]) };
  };
  if (seT && typeof FrontModel !== 'undefined' && FrontModel.cfg()) {
    if (attack) {
      const readiness = W.metrics.army;
      const v = gov([-12.36, 12.88], -rnd(5, 9) * Math.min(1.6, Math.sqrt(dayN)));
      const cost = FrontModel.attackCost(v.at, v.to, { date: newClock });
      const pWin = (readiness >= 55 ? 0.62 : 0.32) * cost.strength;
      const via = cost.crossings.length ? ' Переход через ' + cost.crossings.map(c => 'р. ' + c.river + (c.via ? ' (' + c.via.name + ')' : ' вброд')).join(', ') + ' стоил сил.' : '';
      if (chance(pWin)) {
        frontOp = { line: 'se', op: 'push', at: v.at, to: v.to, width_km: 10, profile: 'tongue', breach: true };
        frontNote = 'Наступление у Мако вклинилось в оборону противника.' + via;
        dMetrics.army -= 2 + Math.round(cost.penalty * 2); moved = true; pyr = clamp(pyr - 4, 0, 100);
      } else {
        const back = gov([-12.36, 12.88], rnd(2, 4));
        frontOp = { line: 'se', op: 'push', at: back.at, to: back.to, width_km: 8, profile: 'broad' };
        frontNote = 'Наступление у Мако захлебнулось' + (cost.forced ? ' на реке' : '') + '; части отошли с потерями.' + via;
        dMetrics.army -= 5 + Math.round(cost.penalty * 2); dMetrics.support -= 2; moved = true;
      }
    }
    /* за длинный шаг — несколько местных операций обеих сторон, по участкам; глубина растёт с длиной шага, но каждая операция проверяется местностью и реками */
    const nOps = { hour: 0, day: chance(0.3) ? 1 : 0, week: 1, month: 2 + (chance(0.5) ? 1 : 0), year: 6 + Math.floor(Math.random() * 5) }[step] || 0;
    const depthCap = { hour: 1, day: 1.2, week: 1.6, month: 2.4, year: 3.2 }[step] || 1.6;
    const ops = frontOp ? [frontOp] : [];
    for (let k = 0; k < nOps; k++) {
      const pEnemy = clamp(pyr / (pyr + W.metrics.army + 1) + (defend ? -0.2 : 0), 0.15, 0.85);
      const enemyMoves = chance(pEnemy);
      if (!enemyMoves && attack) continue;
      if (step === 'day' && !enemyMoves) continue;
      const P = seT.points, i = 1 + Math.floor(Math.random() * (P.length - 2));
      const km = rnd(5, 13) * Math.min(depthCap, Math.sqrt(dayN));
      const v = gov(P[i], enemyMoves ? km : -km);
      const cost = FrontModel.attackCost(v.at, v.to, { date: newClock });
      const place = P[i][0] > -12.6 ? 'Мако' : 'Ниоколо';
      if (chance(0.3 + 0.6 * cost.strength)) {
        ops.push({ line: 'se', op: 'push', at: v.at, to: v.to, width_km: rnd(7, 14), profile: chance(0.5) ? 'tongue' : 'broad', breach: cost.strength > 0.65 });
        moved = true;
        if (enemyMoves) { frontNote = frontNote || ('Противник продвинулся на участке у ' + place + '.'); pyr = clamp(pyr + 1, 0, 100); }
        else { frontNote = frontNote || ('Наши части потеснили противника у ' + place + '.'); pyr = clamp(pyr - 2, 0, 100); dMetrics.army -= 1; }
      } else hidden.push((enemyMoves ? 'Противник' : 'Наши части') + ' попытались продвинуться у ' + place + (cost.crossings.length ? ' через ' + cost.crossings.map(c => 'р. ' + c.river).join(', ') : '') + ', но откатились.');
    }
    if (ops.length) frontOp = ops.length === 1 ? ops[0] : ops;
  }
  if (pyr > 60 && !E.council) {
    truth_patch.enemy.council = true;
    hidden.push('Диа созвал «совет юго-востока»: вожди Салематы и Кедугу признали его власть.');
    if (chance(0.5)) dispatches.push({ from: 'Радиоперехват', channel: 'перехват', text: 'Из Кедугу передан сигнал о сходе вождей. Подробности неизвестны.', reliability: 'перехват, неполный' });
  }
  if (talks) {
    if (chance(0.5)) {
      dispatches.push({ from: 'Конате, Тамбакунда', channel: 'радио', text: 'Парламентёр вернулся к своим. Ответа на ваши условия пока нет; на их стороне заметно оживление.', reliability: 'из первых рук' });
    } else {
      hidden.push('Диа использует переговоры, чтобы подтянуть людей к Салемате.');
    }
  }

  truth_patch.enemy.pyramid_level = Math.round(pyr);
  const out = {
    headline: moved ? (attack ? 'Бои на юго-востоке' : 'Противник выдвинулся') : (shownS.length ? 'День прошёл в заботах' : 'Тихий период'),
    dispatches,
    hidden_log_add: hidden,
    truth_patch,
    map_patch: { truth: moved ? { front_ops: [].concat(frontOp) } : {}, known: {} }
  };

  /* истинные метрики */
  const tm = {};
  for (const k in dMetrics) tm[k] = W.metrics[k] + Math.round(dMetrics[k] + rnd(-0.6, 0.6) * Math.sqrt(scale));
  if (step !== 'hour') tm.treasury = Math.max(0, tm.treasury - Math.round(scale * 0.8));
  mergeMetrics(W.metrics, tm);
  out.truth_metrics = null; // уже применено

  /* известное игроку: запаздывает и шумит */
  const km = {}, notes = {};
  for (const k in W.metrics) {
    const noise = (k === 'treasury' ? 3 : 4) * (intel ? 0.4 : 1);
    km[k] = chance(0.8) ? W.metrics[k] + Math.round(rnd(-noise, noise)) : K.metrics[k];
  }
  out.known_metrics = km;
  notes.treasury = 'по сводке Туре';
  out.known_metric_notes = notes;

  /* известная карта */
  if (moved && chance(0.65)) {
    out.map_patch.known = { front_ops: [].concat(frontOp), intel_note: 'Рубеж уточнён по донесениям Конате; данные неполны.' };
    if (!attack) {
      const fo = [].concat(frontOp)[0], p = fo.at, brg = Math.round(Math.atan2((fo.to[0] - p[0]) * 0.97, fo.to[1] - p[1]) * 180 / Math.PI);
      out.map_patch.known.intel_arcs = [{ id: 'enemy_push', from: [p[0] + (p[0] - fo.to[0]) * 0.6, p[1] + (p[1] - fo.to[1]) * 0.6], bearing_deg: (brg + 360) % 360, spread_deg: 50, range_km: 22, conf: 0.5, label: 'вероятное направление нажима', report: 'Радио Тамбакунды' }];
    }
    dispatches.push({ from: 'Штаб Тамбакунды', channel: 'радио', text: frontNote, reliability: 'не проверено' });
  } else if (moved) {
    hidden.push(frontNote + ' (штаб об этом не знает)');
  }

  /* итог */
  const parts = [];
  if (doneLabels.length) parts.push('Приказы: ' + doneLabels.join('; ') + '.');
  if (shownS.length) parts.push('Донесения: ' + shownS.join('; ') + '.');
  if (!shownS.length && !doneLabels.length) parts.push('Существенных донесений нет. Связь работает плохо, и это тоже сведения.');
  const mf = S.mech && S.mech.fronts;
  if (mf && mf.ops) {
    parts.unshift('Фронт: операций ' + mf.ops + ' (наших удачных ' + mf.won + ', удачных у противника ' + mf.lost + ', сорвано ' + mf.failed + '); у противника ≈' + mf.share_enemy + '% территории.');
    out.headline = mf.km2_gov > mf.km2_enemy * 1.5 ? 'Наши части продвинулись' : mf.km2_enemy > mf.km2_gov * 1.5 ? 'Противник потеснил наши части' : 'Бои без решающего перелома';
  }
  if (mf && mf.ended === 'gov') out.headline = 'Война на юго-востоке окончена';
  const nw = (S.mech && S.mech.news) || [];
  if (nw.length) parts.push('В мире: ' + nw.slice(0, 4).join(' ') + (nw.length > 4 ? ' И ещё ' + (nw.length - 4) + ' в ленте новостей.' : ''));
  out.summary = fmtDT(S.clock) + ' → ' + fmtDT(newClock) + '. ' + parts.join(' ');
  /* сеть L'Unité: трение и следы на карте */
  const KU = S.player_known.map.unite || {}, TU = S.world_truth.map.unite || {};
  if (luniteHeat >= 3) {
    const inf = (KU.influence || {}).inf_elders_dk;
    const up = inf ? Math.min(1, (inf.intensity || 0.5) + 0.1) : 0.6;
    out.map_patch.truth.unite = { influence: [{ id: 'inf_elders_dk', intensity: up }] };
    if (chance(0.6)) {
      out.map_patch.known.unite = { influence: [{ id: 'inf_elders_dk', intensity: up, conf: 0.55 }] };
      out.map_patch.known.friction = [{ id: 'elders_' + S.turn, name: 'У Ндура собирались без Сарра', lon: -17.445, lat: 14.69, radius_km: 4, conf: 0.6, note: 'О чём договорились — неизвестно. В кварталах заметили людей Ндура.' }];
    }
  }
  if (netOrder) {
    if (chance(0.35)) {
      out.hidden_log_add.push('Распоряжение Сарра по сети дошло до Ндура раньше, чем до исполнителей.');
      out.map_patch.truth.unite = Object.assign(out.map_patch.truth.unite || {}, { cells: [{ id: 'dk_secr', risk: Math.min(1, ((TU.cells || {}).dk_secr || {}).risk + 0.1 || 0.8) }] });
    } else if (chance(0.5)) {
      out.dispatches.push({ from: 'Мариам Н’Дяй', channel: 'устно', text: 'Курьеры ушли. Ответов пока нет — сеть отвечает медленно.', reliability: 'из первых рук' });
    }
  }
  /* север: бои в Ферло продолжаются; Сен-Луи не меняет владельца без штурма */
  if (step !== 'hour' && chance(0.6)) {
    const z = ((S.player_known.map.political || {}).zones || {}).ferlo;
    const n = 1 + Math.floor(Math.random() * 3);
    out.map_patch.truth.zones = (out.map_patch.truth.zones || []).concat([{ id: 'ferlo', clashes: n + 1 }]);
    out.map_patch.known.zones = (out.map_patch.known.zones || []).concat([{ id: 'ferlo', clashes: n, conf: 0.55, source: 'дружины в Ферло', delay_h: chance(0.5) ? 24 : 0 }]);
    if (z && chance(0.5)) dispatches.push({ from: 'Дружины в Ферло', channel: 'радио', text: 'В песках к востоку снова бой. Связи с очагом по-прежнему нет; со слов пастухов, держатся.', reliability: 'со слов' });
  }
  /* входящие инициативы извне */
  const POOL = [
    { id: 'fr_credit', from: 'FRA', origin: [2.35, 37.6], kind: 'economic', title: 'Франция: кредит торговых домов под условия', text: 'Торговые дома готовы продлить кредит, если правительство подтвердит франк КФА и соглашения о базах.' },
    { id: 'mrt_border', from: 'MRT', origin: [-15.978, 18.086], kind: 'diplomatic', title: 'Мавритания: протест из-за боёв у реки', text: 'Нуакшот протестует: отряды из Ферло переходят на правый берег.' },
    { id: 'gin_envoy', from: 'GIN', origin: [-13.712, 9.509], kind: 'diplomatic', title: 'Гвинея: предложение посредничества', text: 'Конакри предлагает посредничество с юго-востоком — и интересуется, к какой группе примкнёт Дакар.' },
    { id: 'mli_rail', from: 'MLI', origin: [-8.003, 12.639], kind: 'economic', title: 'Мали: зондаж о железной дороге', text: 'Бамако неофициально спрашивает, готов ли Дакар обсуждать открытие дороги.' }
  ];
  const have = ((S.player_known.map.political || {}).initiatives) || {};
  const fresh = POOL.filter(p => !have[p.id]);
  if (step !== 'hour' && fresh.length && chance(0.3)) {
    const p = pick(fresh), it = Object.assign({ status: 'new', conf: 0.7 }, p);
    out.map_patch.truth.initiatives = [it]; out.map_patch.known.initiatives = [it];
    dispatches.push({ from: 'МИД', channel: 'телеграмма', text: p.title + '. ' + p.text, reliability: 'из первых рук' });
  }
  /* якорь: убийство главы L'Unité — тайно в момент события, до Сарра доходит курьером Мариам не раньше чем через 12 часов */
  const HA = S.hidden_world && S.hidden_world.lunite.assassination && S.hidden_world.lunite.assassination.chosen;
  if (HA && !HA.done && Date.parse(HA.at) <= Date.parse(newClock)) {
    out.world_patch = { assassination: { done: true, detail: 'локальный режим: ветка ' + HA.branch + (HA.service ? ' · ' + HA.service : '') } };
    out.hidden_log_add = (out.hidden_log_add || []).concat(['Глава L\'Unité убит (' + HA.branch + ').']);
  }
  if (HA && (HA.done || (out.world_patch && out.world_patch.assassination)) && !HA.told && Date.parse(newClock) >= Date.parse(HA.at) + 12 * 3600e3) {
    HA.told = true;
    if (S.world_truth.npcs.sekou_ba) S.world_truth.npcs.sekou_ba.alive = false;   /* в списке людей он числится живым, пока Сарр не узнал */
    dispatches.push({ from: 'Мариам Н’Дяй', channel: 'курьер', text: 'Курьер из Марселя: Старик мёртв. Как и от чьей руки — не говорят. Собирается Большой совет; просят вас ничего не предпринимать до их слова.', reliability: 'из первых рук, без подробностей' });
  }
  /* подсказка штаба: что сейчас ждёт решения, а не общее «Что прикажете?» */
  const openC = (K.courses || []).filter(c => /не запущен|не определ|без договор/.test(c.status || '')).slice(0, 2).map(c => c.title);
  /* итог по каждому приказу из очереди */
  out.orders_status = S.pending.map(o => { const r = LOCAL_ORDER_RULES.find(x => x.re.test(o.text)); return r ? { status: 'выполнен', note: r.label } : { status: 'принят', note: 'заметных последствий пока нет' }; });
  out.prompt = talks ? 'Парламентёр ждёт ответа на ваши условия.' : openC.length ? 'Ждут вашего решения: ' + openC.join('; ') + '.' : 'Срочных решений нет: можно ждать или отдать приказ.';
  if (!dispatches.length) dispatches.push({ from: 'Секретариат', channel: 'записка', text: 'Новых сообщений нет.', reliability: 'из первых рук' });
  return out;
}

/* ---------- локальный диалог ---------- */
/* локальный режим (без ИИ): отвечает тот, к кому обратились, и опирается на то, что штабу известно сейчас */
function localChat(text, toId) {
  const raw = String(text || '').trim(), t = raw.toLowerCase();
  const K = S.player_known, M = K.metrics || S.world_truth.metrics || {};
  const N = (S.world_truth && S.world_truth.npcs) || {};
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const isQuestion = /\?\s*$/.test(raw) || /^(что|как|кто|где|когда|почему|зачем|сколько|какие|какой|каков|есть ли|доложите|доклад|скажите|расскажите|объясните|оцените)/i.test(raw);
  const sh = typeof frontShare === 'function' ? frontShare() : null;
  const mf = (S.mech && S.mech.fronts) || null;
  const news = (S.news || []).slice(-3).map(n => n.text);
  const asses = ((K.enemy && K.enemy.assessments) || []).slice(0, 3).map(x => x.k.toLowerCase() + ': ' + x.v);
  const lastSum = [...S.chat].reverse().find(m => m.kind === 'sum');
  const front = () => sh == null ? 'Линию фронта уточняем.' : sh < 0.005 ? 'Сплошного фронта больше нет; держим гарнизоны и дороги.' : 'Противник держит около ' + Math.round(sh * 100) + '% территории страны' + (mf && mf.ops ? '; за последний ход операций — ' + mf.ops + ', удачных у нас — ' + (mf.won || 0) + ', у противника — ' + (mf.lost || 0) : '') + '.';
  /* темы: на что опирается ответ */
  const topics = [
    [/арми|войск|фронт|наступ|оборон|солдат|потер|гарнизон|сен-?луи|линия/, () => 'Армия — ' + Math.round(M.army) + ' из 100 по готовности. ' + front() + (M.army < 40 ? ' Людей не хватает; без пополнения наступать не советую.' : M.army > 65 ? ' Силы есть, но без вашего приказа на наступление ведём только местные бои.' : ' Держимся; для наступления нужен ваш приказ и время на сосредоточение.')],
    [/казн|финанс|деньг|жалован|бюджет|налог|кредит|франк/, () => 'В казне около ' + Math.round(M.treasury) + ' млн франков КФА. ' + (M.treasury < 10 ? 'Это на несколько недель жалованья; нужны кредит или урезание расходов.' : M.treasury < 30 ? 'Хватает на текущие выплаты, на новую кампанию — нет.' : 'Запас есть, но его съест любая крупная операция.')],
    [/порядок|стабильн|полици|город|улиц|беспоряд|народ|поддержк|настроен/, () => 'Поддержка — ' + Math.round(M.support) + ', порядок — ' + Math.round(M.stability) + ' из 100. ' + (M.stability < 35 ? 'В городах неспокойно, полиция работает через раз.' : M.stability < 60 ? 'В городах тихо, но до первого повода.' : 'В городах спокойно.')],
    [/развед|враг|против|фал|дьенг|гайе|юго-?восток|кедугу/, () => (asses.length ? 'Что у нас есть: ' + asses.join('; ') + '. ' : '') + front() + ' Агентуры за линией мало — многое из этого оценки, а не факты.'],
    [/мир|сосед|франц|мали|гвине|мавритан|новост|за границ|оон|аддис/, () => news.length ? 'Из последнего: ' + news.join(' ') : 'Из-за границы ничего существенного не приходило.'],
    [/обстановк|что нового|как дела|доклад|сводк|итог/, () => (lastSum ? (lastSum.headline ? lastSum.headline + '. ' : '') : '') + front() + ' Казна — ' + Math.round(M.treasury) + ' млн, армия — ' + Math.round(M.army) + ', порядок — ' + Math.round(M.stability) + '.']
  ];
  const hits = topics.filter(x => x[0].test(t)).map(x => x[1]());
  let who = toId && N[toId] ? N[toId] : null;
  /* без адресата отвечает тот, чья это тема */
  if (!who) {
    const by = [[/арми|войск|фронт|наступ|оборон|гарнизон|сен-?луи/, 'diallo'], [/казн|финанс|деньг|жалован|бюджет|кредит/, 'toure'], [/развед|враг|фал|дьенг|юго-?восток/, 'kamara'], [/l.?unit|унит|старш|ба\b|сеть/, 'mariam']];
    const f = by.find(x => x[0].test(t)); who = N[f ? f[1] : 'mariam'] || null;
  }
  const name = who ? who.name + (who.role ? ', ' + String(who.role).split(',')[0] : '') : 'Штаб';
  const replies = [];
  const queued = [];
  if (isQuestion) {
    const body = hits.length ? hits.slice(0, 2).join(' ') : pick(['Твёрдых сведений об этом у меня нет. Запрошу и доложу к следующему докладу.', 'Сейчас не скажу точно — не хочу гадать. Узнаю у своих людей.', 'Этим я не занимаюсь напрямую; могу спросить тех, кто знает, но ответ будет не сегодня.']);
    replies.push({ who: name, text: body });
  } else if (raw.length > 8) {
    queued.push({ text: raw.slice(0, 200) });
    const ack = pick(['Есть. Записал в приказы: «' + raw.slice(0, 90) + (raw.length > 90 ? '…' : '') + '». Начнём при следующем ходе.', 'Понял вас. Приказ в очереди; исполнение доложу.', 'Будет сделано, насколько хватит людей. Приказ записан.']);
    replies.push({ who: name, text: ack + (hits.length ? ' ' + hits[0] : '') });
  } else replies.push({ who: name, text: pick(['Слушаю вас.', 'Я здесь. Что нужно?', 'Говорите, господин Сарр.']) });
  return { replies: replies.slice(0, 2), queued_orders: queued, hidden_log_add: [] };
}
