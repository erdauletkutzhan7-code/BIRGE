(function () {
  'use strict';

  const L = window.BIRGE || window;
  const {
    createDefaultState,
    evaluateState,
    optimizeSchedule,
    applyPlanToState,
    createApprovalRecord,
    checkApprovalStatus,
    localizedText,
    normalizeStatus,
    minutes
  } = L;
  const { t } = window.BIRGE_I18N;

  const STORAGE_KEY = 'birge_mvp_state_v2';

  let store = loadStore();
  let currentEval = null;
  let baselineEval = null;
  let currentOpt = null;
  let currentApprovalStatus = null;
  let toastTimer = null;
  const STORY = {
    ru: {
      eyebrow: 'Для педагогов, которые проводят групповые занятия детей',
      title: 'Найдите барьеры участия детей до начала мероприятия.',
      lead: 'BIRGE сверяет программу, залы и ресурсы с обязательными условиями каждого участника, показывает, что мешает, и выдаёт план действий и печатный план для команды. Никого не исключаем ради удобного расписания.',
      proofTitle: 'План, который можно проверить',
      proofText: 'Детерминированная оптимизация ограничений. Без чат-бота, каталога и выдуманных рекомендаций. Решение остаётся за организатором.',
      start: 'Запустить демо · до 90 секунд', explore: 'Методология, ограничения и пилот',
      steps: ['Исходные барьеры', 'Расчёт', 'Применение', 'Утверждение', 'Закрытие зала', 'Новый план'],
      detail: [
        'Посмотрите на исходные барьеры. Ни одно обязательное условие участника нельзя убрать ради удобного расписания.',
        'Запустите тот же движок, который используется во всей рабочей панели.',
        'Сравните изменения времени, залов и ресурсов. Примените рассчитанный вариант.',
        'Утвердите доступный план после проверки условий организатором.',
        'Закройте зал, который используется в утверждённом плане. Утверждение станет недействительным.',
        'Проверьте обновлённые варианты и оставшиеся барьеры. Перепроверьте площадку перед новым утверждением.'
      ],
      buttons: ['Рассчитать варианты', 'Показать варианты', 'Применить план', 'Утвердить план', 'Закрыть используемый зал', 'Показать нехватку ресурса'],
      resources: 'Ресурсы и условия', why: 'Почему нужно изменение', noPlan: 'Допустимый план пока не найден. Проверьте блокирующие условия ниже.',
      closureOutcome: 'Закрытие зала отменило прежнее утверждение. Оптимизатор нашёл новый допустимый план; примените его и проверьте условия перед повторным утверждением.',
      shortageOutcome: 'Обязательный ресурс недоступен. Допустимого плана нет: исключать участника или снимать его требование нельзя. Восстановите ресурс либо обеспечьте проверенный эквивалент.',
      resetGuide: 'Начать демо заново', shortageButton: 'Недоступен обязательный ресурс',
      feasibleCount: 'Допустимых планов', shortageTitle: 'Нехватка ресурса',
      family: 'Для семьи: требования участия остаются обязательными; статус подтверждает организатор после проверки на месте.'
    },
    kk: {
      eyebrow: 'Балалардың топтық сабақтарын өткізетін педагогтарға',
      title: 'Балалардың қатысуына кедергілерді іс-шара басталмай тұрып табыңыз.',
      lead: 'BIRGE бағдарламаны, залдар мен ресурстарды әр қатысушының міндетті шарттарымен салыстырады, не кедергі келтіретінін көрсетеді және командаға іс-қимыл жоспары мен басып шығаруға арналған жоспар береді. Ыңғайлы кесте үшін ешкім шеттетілмейді.',
      proofTitle: 'Тексеруге болатын жоспар',
      proofText: 'Шектеулерге негізделген детерминдік оңтайландыру. Чат-бот та, каталог та емес. Соңғы шешімді ұйымдастырушы қабылдайды.',
      start: 'Демоны бастау · 90 секундқа дейін', explore: 'Әдістеме, шектеулер және пилот',
      steps: ['Бастапқы кедергілер', 'Есептеу', 'Қолдану', 'Бекіту', 'Залды жабу', 'Жаңа жоспар'],
      detail: [
        'Бастапқы кедергілерді қараңыз. Ыңғайлы кесте үшін қатысушының міндетті талабын алып тастауға болмайды.',
        'Жұмыс панеліндегі есептеу жүйесін іске қосыңыз.',
        'Уақыт, зал және ресурс өзгерістерін салыстырып, есептелген нұсқаны қолданыңыз.',
        'Ұйымдастырушы жағдайды тексерген соң қолжетімді жоспарды бекітіңіз.',
        'Бекітілген жоспарда қолданылған залды жабыңыз. Бұрынғы бекіту күшін жоғалтады.',
        'Жаңартылған нұсқалар мен қалған кедергілерді қараңыз. Қайта бекітпес бұрын орынды тексеріңіз.'
      ],
      buttons: ['Нұсқаларды есептеу', 'Нұсқаларды көрсету', 'Жоспарды қолдану', 'Жоспарды бекіту', 'Қолданылатын залды жабу', 'Ресурс тапшылығын көрсету'],
      resources: 'Ресурстар мен шарттар', why: 'Өзгеріс не үшін қажет', noPlan: 'Қолжетімді жоспар әзірше жоқ. Төмендегі кедергілерді тексеріңіз.',
      closureOutcome: 'Залдың жабылуы бұрынғы бекітуді жойды. Оңтайландыру жүйесі жаңа қолжетімді жоспар тапты; қайта бекітпес бұрын шарттарды тексеріңіз.',
      shortageOutcome: 'Міндетті ресурс қолжетімсіз. Қолжетімді жоспар жоқ: қатысушыны алып тастауға немесе талабын жоюға болмайды. Ресурсты қалпына келтіріңіз не тексерілген балама беріңіз.',
      resetGuide: 'Демоны қайта бастау', shortageButton: 'Міндетті ресурс қолжетімсіз',
      feasibleCount: 'Қолжетімді жоспарлар', shortageTitle: 'Ресурс тапшылығы',
      family: 'Отбасы үшін: қатысу талаптары міндетті болып қалады; ұйымдастырушы жағдайды орында тексерген соң мәртебені растайды.'
    }
  };

  const ABOUT = {
 "ru": {
  "title": "Методология, данные и пилот",
  "lead": "Что именно считает BIRGE, где его границы и как проверить пользу в реальной школе.",
  "method": [
   "Как считает BIRGE",
   [
    "Правила, а не прогноз: каждый барьер — проверка конкретного условия (вход, санузел, эвакуация, безбарьерный путь, шум, ресурсы, перерывы, вместимость, порядок встреч).",
    "Оптимизатор ищет сдвиги времени и смену залов. Требования участников он не снимает и никого не исключает.",
    "Утверждение фиксирует снимок плана. Любое изменение данных автоматически снимает утверждение."
   ]
  ],
  "limits": [
   "Ограничения",
   [
    "BIRGE не гарантирует доступность: статус «Подтверждён» ставит организатор после проверки на месте.",
    "Потребность пользователей пока не подтверждена интервью — это гипотеза, которую проверит пилот.",
    "Результаты демо получены на синтетических данных."
   ]
  ],
  "data": [
   "Данные",
   [
    "Только обезличенные профили условий участия — без имён, диагнозов и медицинских сведений.",
    "Всё хранится локально в этом браузере (localStorage). Сервера и аналитики нет."
   ]
  ],
  "pilot": [
   "Предлагаемый пилот",
   [
    "Подготовка: 2–3 педагога школы или детского центра описывают одно реальное групповое занятие обезличенными профилями.",
    "Проверка: барьеры, найденные BIRGE заранее, сравниваются с тем, что команда заметила на самом занятии.",
    "Измерения: время подготовки плана, число найденных и пропущенных барьеров, понятность чек-листа (опрос педагогов).",
    "Решение по итогам: продолжить, доработать или остановить. Партнёры пилота пока не определены."
   ]
  ]
 },
 "kk": {
  "title": "Әдістеме, деректер және пилот",
  "lead": "BIRGE нені есептейді, оның шектеулері қандай және пайдасын нақты мектепте қалай тексеруге болады.",
  "method": [
   "BIRGE қалай есептейді",
   [
    "Ережелер, болжам емес: әр кедергі — нақты шартты тексеру (кіреберіс, дәретхана, эвакуация, кедергісіз жол, шу, ресурстар, үзілістер, сыйымдылық, кездесулер реті).",
    "Оңтайландырғыш уақытты жылжытуды және залды ауыстыруды іздейді. Қатысушылардың талаптарын алып тастамайды және ешкімді шеттетпейді.",
    "Бекіту жоспардың суретін сақтайды. Деректердегі кез келген өзгеріс бекітуді автоматты түрде жояды."
   ]
  ],
  "limits": [
   "Шектеулер",
   [
    "BIRGE қолжетімділікке кепілдік бермейді: «Расталды» мәртебесін ұйымдастырушы орында тексергеннен кейін қояды.",
    "Пайдаланушылардың қажеттілігі әлі сұхбаттармен расталмаған — бұл пилотта тексерілетін болжам.",
    "Демо нәтижелері синтетикалық деректерде алынған."
   ]
  ],
  "data": [
   "Деректер",
   [
    "Тек қатысу шарттарының иесіздендірілген профильдері — аты-жөнсіз, диагнозсыз және медициналық мәліметсіз.",
    "Барлығы осы браузерде жергілікті сақталады (localStorage). Сервер мен аналитика жоқ."
   ]
  ],
  "pilot": [
   "Ұсынылатын пилот",
   [
    "Дайындық: мектептің немесе балалар орталығының 2–3 педагогы бір нақты топтық сабақты иесіздендірілген профильдермен сипаттайды.",
    "Тексеру: BIRGE алдын ала тапқан кедергілер команданың сабақ кезінде байқағандарымен салыстырылады.",
    "Өлшеу: жоспарды дайындау уақыты, табылған және өткізіп алынған кедергілер саны, чек-парақтың түсініктілігі (педагогтар сауалнамасы).",
    "Нәтиже бойынша шешім: жалғастыру, жетілдіру немесе тоқтату. Пилот серіктестері әлі анықталмаған."
   ]
  ]
 }
};

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createInitialStore() {
    const def = createDefaultState();
    return {
      lang: 'ru',
      activeTab: 'overview',
      timelineView: 'after',
      selectedSessionId: def.sessions[0] ? def.sessions[0].id : null,
      state: def,
      baselineSessions: deepClone(def.sessions),
      approvalRecord: null,
      guideStep: -1,
      demoScenario: null,
      demoClosureRoomId: null
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialStore();
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.state || !Array.isArray(parsed.state.sessions)) {
        return createInitialStore();
      }
      if (!Array.isArray(parsed.baselineSessions)) {
        parsed.baselineSessions = deepClone(parsed.state.sessions);
      }
      parsed.lang = parsed.lang === 'kk' ? 'kk' : 'ru';
      parsed.activeTab = ['overview', 'schedule', 'venues', 'participants'].includes(parsed.activeTab)
        ? parsed.activeTab
        : 'overview';
      parsed.timelineView = parsed.timelineView === 'before' ? 'before' : 'after';
      return parsed;
    } catch (_e) {
      return createInitialStore();
    }
  }

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (_e) {
      // Ignore storage quota errors in private mode
    }
  }

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function txt(val) {
    let text = localizedText(val, store.lang);
    if (store.lang === 'kk' && val && typeof val === 'object') {
      // Barrier messages may contain embedded names from the engine's Russian text.
      for (const item of [...store.state.sessions, ...store.state.rooms, ...store.state.resources]) {
        const ru = localizedText(item.title || item.name, 'ru');
        const kk = localizedText(item.title || item.name, 'kk');
        if (ru && kk && ru !== kk) text = text.replaceAll(ru, kk);
      }
    }
    return text;
  }

  function showToast(msg) {
    const sr = document.getElementById('toast-region');
    const vis = document.getElementById('toast-visual');
    if (sr) sr.textContent = msg;
    if (vis) {
      vis.textContent = msg;
      vis.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        vis.hidden = true;
      }, 2600);
    }
  }

  function recalculate() {
    const baselineState = {
      ...store.state,
      sessions: store.baselineSessions
    };
    baselineEval = evaluateState(baselineState);
    currentEval = evaluateState(store.state);
    currentOpt = optimizeSchedule(store.state);
    currentApprovalStatus = checkApprovalStatus(store.approvalRecord, store.state, currentEval);
  }

  function commitAndRender(options) {
    const opts = options || {};
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    const activeId = active && active.id ? active.id : null;
    saveStore();
    recalculate();
    renderGlobalChrome();
    if (opts.renderActivePanel !== false) {
      renderActiveTabPanel();
    } else if (store.activeTab === 'overview') {
      renderOverview();
    }
    if (activeId && typeof document !== 'undefined') {
      const nextEl = document.getElementById(activeId);
      if (nextEl && typeof nextEl.focus === 'function') {
        nextEl.focus();
      }
    }
  }

  function statusBadgeClass(st) {
    const n = normalizeStatus(st);
    if (n === 'confirmed') return 'badge-ok';
    if (n === 'unavailable') return 'badge-bad';
    return 'badge-warn';
  }

  function statusText(st) {
    const n = normalizeStatus(st);
    if (n === 'confirmed') return t(store.lang, 'statusConfirmed');
    if (n === 'unavailable') return t(store.lang, 'statusUnavailable');
    return t(store.lang, 'statusUnconfirmed');
  }

  function categoryLabel(cat) {
    const map = {
      venue: 'categoryVenue',
      room: 'categoryRoom',
      time: 'categoryTime',
      resource: 'categoryResource',
      dependency: 'categoryDependency',
      capacity: 'categoryCapacity'
    };
    return t(store.lang, map[cat] || 'categoryVenue');
  }

  // --- Organizer outputs: blank event, action plan from real barriers, printable plan ---
  function createBlankState() {
    return {
      version: 2,
      event: {
        title: { ru: t('ru', 'newEventDefaultTitle'), kk: t('kk', 'newEventDefaultTitle') },
        date: new Date().toISOString().slice(0, 10),
        defaultBufferMin: 10,
        entranceStatus: 'unconfirmed',
        restroomStatus: 'unconfirmed',
        evacuationStatus: 'unconfirmed'
      },
      rooms: [],
      resources: [],
      participants: [],
      sessions: []
    };
  }

  const ACTION_TAB = { venue: 'venues', room: 'venues', resource: 'venues', capacity: 'venues', time: 'schedule', dependency: 'schedule' };

  function nameOf(list, id, field) {
    const item = list.find((x) => x.id === id);
    return item ? txt(item[field]) : id;
  }

  function buildActionPlan() {
    const st = store.state;
    const setup = [];
    if (!st.sessions.length) setup.push({ key: 'setupSessions', tab: 'schedule' });
    if (!st.rooms.length) setup.push({ key: 'setupRooms', tab: 'venues' });
    if (!st.participants.length) setup.push({ key: 'setupParticipants', tab: 'participants' });

    let planAction = null;
    if (currentEval.barrierCount > 0 && currentOpt && currentOpt.feasible) {
      currentOpt.plans.forEach((plan) => {
        const after = evaluateState(applyPlanToState(st, plan)).barrierCount;
        if (after < currentEval.barrierCount && (!planAction || after < planAction.after)) planAction = { plan, after };
      });
    }

    const groups = new Map();
    currentEval.barriers.forEach((b) => {
      const fix = txt(b.remediation);
      const key = b.category + '|' + fix;
      if (!groups.has(key)) groups.set(key, { category: b.category, fix, messages: new Set(), participants: new Set(), sessions: new Set() });
      const g = groups.get(key);
      g.messages.add(txt(b.message));
      (b.participantIds || []).forEach((id) => g.participants.add(id));
      (b.sessionIds || []).forEach((id) => g.sessions.add(id));
    });
    const items = [...groups.values()].sort(
      (a, b) => b.participants.size - a.participants.size || (b.category === 'venue') - (a.category === 'venue')
    );
    return { setup, planAction, items };
  }

  function renderActionPlan() {
    const lang = store.lang;
    const ap = buildActionPlan();
    const goto = (tab) => `<button type="button" class="btn btn-secondary btn-sm" data-goto-tab="${tab}">${esc(t(lang, 'actionGoTo'))}</button>`;
    const rows = [];
    ap.setup.forEach((s) => rows.push(`<li class="action-item"><div><span class="badge badge-warn">${esc(t(lang, 'actionSetupBadge'))}</span><p class="action-fix">${esc(t(lang, s.key))}</p></div>${goto(s.tab)}</li>`));
    if (ap.planAction) {
      rows.push(`<li class="action-item action-item-plan"><div><span class="badge badge-ok">${esc(t(lang, 'actionOptimizerBadge'))}</span>
        <p class="action-fix">${esc(t(lang, 'actionApplyPlan'))} «${esc(txt(ap.planAction.plan.title))}»: ${currentEval.barrierCount} → ${ap.planAction.after} ${esc(t(lang, 'metricBarriers').toLowerCase())}</p></div>
        <button type="button" class="btn btn-primary btn-sm" data-apply-plan="${esc(ap.planAction.plan.id)}">${esc(t(lang, 'planApplyBtn'))}</button></li>`);
    }
    ap.items.forEach((g) => {
      const sessions = [...g.sessions].map((id) => nameOf(store.state.sessions, id, 'title')).join(', ');
      rows.push(`<li class="action-item"><div>
        <span class="badge badge-bad">${esc(categoryLabel(g.category))}</span>
        ${g.participants.size ? `<span class="badge badge-navy">${esc(t(lang, 'actionAffects'))}: ${g.participants.size}</span>` : ''}
        <p class="action-fix">${esc(g.fix)}</p>
        <p class="action-why">${esc([...g.messages].join(' '))}${sessions ? ` · ${esc(sessions)}` : ''}</p>
      </div>${goto(ACTION_TAB[g.category] || 'schedule')}</li>`);
    });
    const body = rows.length
      ? `<ol class="action-list">${rows.join('')}</ol>`
      : `<div class="all-clear-card"><p style="margin:0;">✓ ${esc(t(lang, currentApprovalStatus.status === 'approved' ? 'actionDoneApproved' : 'actionDoneApprove'))}</p></div>`;
    return `<div class="panel" id="action-plan">
      <div class="panel-header"><div><h2 class="panel-title">${esc(t(lang, 'actionPlanTitle'))}</h2>
      <p class="panel-sub">${esc(t(lang, 'actionPlanSub'))}</p></div></div>${body}</div>`;
  }

  function buildPrintPlan() {
    const lang = store.lang;
    const st = store.state;
    const ev = st.event;
    const appr = currentApprovalStatus;
    const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString(lang === 'kk' ? 'kk-KZ' : 'ru-RU') : '');
    let apprText = t(lang, 'statusNotApproved') + ' — ' + t(lang, 'printDraftNote');
    if (appr.status === 'approved') apprText = `${t(lang, 'statusApproved')}: ${fmtDate(appr.approvedAt)} · ${txt(appr.planTitle)}`;
    else if (appr.status === 'invalidated') apprText = `${t(lang, 'statusInvalidated')} (${t(lang, 'printChanges')}: ${appr.changes.length}) — ${t(lang, 'printReapprove')}`;
    const sorted = st.sessions.slice().sort((a, b) => (minutes(a.start) || 0) - (minutes(b.start) || 0));
    const sessionRows = sorted.map((s) => {
      const status = currentEval.sessionStatuses.find((x) => x.id === s.id);
      const count = st.participants.filter((p) => (p.sessionIds || []).includes(s.id)).length;
      return `<tr><td>${esc(s.start)}–${esc(s.end)}</td><td>${esc(txt(s.title))}</td><td>${esc(nameOf(st.rooms, s.roomId, 'name'))}</td>
        <td>${esc((s.resourceIds || []).map((id) => nameOf(st.resources, id, 'name')).join(', ') || '—')}</td><td>${count}</td>
        <td>${esc(status && status.ok ? t(lang, 'okBadge') : t(lang, 'blockedBadge'))}</td></tr>`;
    }).join('');
    const resRows = st.resources.map((r) => `<tr><td>${esc(txt(r.name))}</td><td>${esc(statusText(r.status))}</td><td>${esc(r.quantity)}</td>
      <td>${esc(st.sessions.filter((s) => (s.resourceIds || []).includes(r.id)).map((s) => txt(s.title)).join(', ') || '—')}</td></tr>`).join('');
    const roomRows = st.rooms.map((r) => `<tr><td>${esc(txt(r.name))}</td><td>${esc(r.capacity)}</td><td>${esc(statusText(r.stepFreePath))}</td></tr>`).join('');
    const ap = buildActionPlan();
    const actions = ap.items.map((g) => `<li><span class="print-box" aria-hidden="true">☐</span> ${esc(g.fix)}</li>`).join('');
    const empty = (cols) => `<tr><td colspan="${cols}">—</td></tr>`;
    return `
      ${store.isCustom ? '' : `<p class="print-demo">${esc(t(lang, 'printDemoLabel'))}</p>`}
      <h1>${esc(txt(ev.title))}</h1>
      <p>${esc(t(lang, 'eventDateLabel'))}: <strong>${esc(ev.date)}</strong> · ${esc(t(lang, 'printGenerated'))}: ${esc(fmtDate(new Date().toISOString()))}</p>
      <p class="print-approval print-${esc(appr.status)}"><strong>${esc(apprText)}</strong></p>
      <p>${esc(t(lang, 'metricBarriers'))}: <strong>${currentEval.barrierCount}</strong> · ${esc(t(lang, 'metricAccommodated'))}: <strong>${currentEval.accommodatedParticipants} / ${currentEval.totalParticipants}</strong> · ${esc(t(lang, 'metricExcluded'))}: <strong>0</strong></p>
      <h2>${esc(t(lang, 'printSchedule'))}</h2>
      <table><thead><tr><th>${esc(t(lang, 'printTime'))}</th><th>${esc(t(lang, 'printSession'))}</th><th>${esc(t(lang, 'printRoom'))}</th><th>${esc(t(lang, 'printResources'))}</th><th>${esc(t(lang, 'printProfiles'))}</th><th>${esc(t(lang, 'printStatus'))}</th></tr></thead><tbody>${sessionRows || empty(6)}</tbody></table>
      <h2>${esc(t(lang, 'printResources'))}</h2>
      <table><thead><tr><th>${esc(t(lang, 'printName'))}</th><th>${esc(t(lang, 'printStatus'))}</th><th>${esc(t(lang, 'printQty'))}</th><th>${esc(t(lang, 'printUsedIn'))}</th></tr></thead><tbody>${resRows || empty(4)}</tbody></table>
      <h2>${esc(t(lang, 'printVenue'))}</h2>
      <ul>
        <li>${esc(t(lang, 'printEntrance'))}: ${esc(statusText(ev.entranceStatus))}</li>
        <li>${esc(t(lang, 'printRestroom'))}: ${esc(statusText(ev.restroomStatus))}</li>
        <li>${esc(t(lang, 'printEvacuation'))}: ${esc(statusText(ev.evacuationStatus))}</li>
      </ul>
      <table><thead><tr><th>${esc(t(lang, 'printRoom'))}</th><th>${esc(t(lang, 'printCapacity'))}</th><th>${esc(t(lang, 'printStepFree'))}</th></tr></thead><tbody>${roomRows || empty(3)}</tbody></table>
      <h2>${esc(t(lang, 'actionPlanTitle'))}</h2>
      ${actions ? `<ol>${actions}</ol>` : `<p>${esc(t(lang, 'printNoActions'))}</p>`}
      <p class="print-foot">${esc(t(lang, 'privacyBanner'))}</p>`;
  }

  function renderGlobalChrome() {
    const lang = store.lang;
    const story = STORY[lang];
    ['eyebrow', 'title', 'lead', 'proofTitle', 'proofText'].forEach((key) => {
      const ids = { eyebrow: 'hero-eyebrow', title: 'hero-title', lead: 'hero-lead', proofTitle: 'hero-proof-title', proofText: 'hero-proof-text' };
      document.getElementById(ids[key]).textContent = story[key];
    });
    document.getElementById('guide-start').textContent = story.start;
    document.getElementById('hero-explore').textContent = story.explore;
    ['entryNewTitle', 'entryNewText', 'entryDemoTitle', 'entryDemoText'].forEach((key) => {
      document.getElementById(key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())).textContent = t(lang, key);
    });
    document.getElementById('hero-new-event').textContent = t(lang, 'entryNewBtn');
    document.getElementById('hero-steps').innerHTML = [1, 2, 3]
      .map((n) => `<li><span class="step-num">0${n}</span><strong>${esc(t(lang, 'howStep' + n))}</strong><p>${esc(t(lang, 'howStep' + n + 'Text'))}</p></li>`)
      .join('');
    renderGuide();
    renderAbout();
    const modeBadge = document.getElementById('mode-badge');
    modeBadge.textContent = t(lang, store.isCustom ? 'modeCustom' : 'modeDemo');
    modeBadge.className = 'mode-badge ' + (store.isCustom ? 'mode-custom' : 'mode-demo');
    document.documentElement.lang = lang;
    document.title = t(lang, 'appTitle');

    const skip = document.getElementById('skip-link');
    if (skip) skip.textContent = t(lang, 'skipToMain');

    const sub = document.getElementById('brand-sub');
    if (sub) sub.textContent = t(lang, 'brandSub');

    const resetBtn = document.getElementById('reset-demo-btn');
    if (resetBtn) resetBtn.textContent = t(lang, 'resetDemo');
    const newEventBtn = document.getElementById('new-event-btn');
    if (newEventBtn) newEventBtn.textContent = t(lang, 'newEventBtn');

    const privacy = document.getElementById('privacy-text');
    if (privacy) privacy.textContent = t(lang, 'privacyBanner');

    const ruBtn = document.getElementById('lang-ru');
    const kkBtn = document.getElementById('lang-kk');
    if (ruBtn && kkBtn) {
      ruBtn.setAttribute('aria-pressed', String(lang === 'ru'));
      kkBtn.setAttribute('aria-pressed', String(lang === 'kk'));
    }

    // Header approval pill
    const pill = document.getElementById('header-approval-pill');
    if (pill && currentApprovalStatus) {
      if (currentApprovalStatus.status === 'approved') {
        pill.className = 'header-pill ok';
        pill.innerHTML = `<span aria-hidden="true">✓</span><span>${esc(t(lang, 'statusApproved'))}</span>`;
      } else if (currentApprovalStatus.status === 'invalidated') {
        pill.className = 'header-pill bad';
        pill.innerHTML = `<span aria-hidden="true">⚠</span><span>${esc(t(lang, 'statusInvalidated'))}</span>`;
      } else {
        pill.className = 'header-pill warn';
        pill.innerHTML = `<span aria-hidden="true">•</span><span>${esc(t(lang, 'statusNotApproved'))}</span>`;
      }
    }

    // Tab labels & selection
    const tabMap = {
      overview: 'tabOverview',
      schedule: 'tabSchedule',
      venues: 'tabVenues',
      participants: 'tabParticipants'
    };
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const id = btn.dataset.tab;
      btn.textContent = t(lang, tabMap[id]);
      const isSelected = store.activeTab === id;
      btn.setAttribute('aria-selected', String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
      const panel = document.getElementById(`panel-${id}`);
      if (panel) panel.hidden = !isSelected;
    });

    // KPI Strip
    const kpiStrip = document.getElementById('kpi-strip');
    if (kpiStrip && currentEval) {
      const readyBadge = currentEval.isApprovable
        ? `<span class="badge badge-ok">${esc(t(lang, 'kpiReadyBadge'))}</span>`
        : `<span class="badge badge-warn">${esc(t(lang, 'kpiNeedsWorkBadge'))}</span>`;

      let approvalMain = t(lang, 'statusNotApproved');
      let approvalSub = currentEval.isApprovable ? t(lang, 'kpiReadyBadge') : t(lang, 'kpiNeedsWorkBadge');
      let approvalBadgeClass = 'badge-warn';

      if (currentApprovalStatus.status === 'approved') {
        approvalMain = t(lang, 'statusApproved');
        const dt = currentApprovalStatus.approvedAt
          ? new Date(currentApprovalStatus.approvedAt).toLocaleTimeString(lang === 'kk' ? 'kk-KZ' : 'ru-RU', {
              hour: '2-digit',
              minute: '2-digit'
            })
          : '';
        approvalSub = `${t(lang, 'kpiApprovedAt')} ${dt}`;
        approvalBadgeClass = 'badge-ok';
      } else if (currentApprovalStatus.status === 'invalidated') {
        approvalMain = t(lang, 'statusInvalidated');
        approvalSub = t(lang, 'kpiNeedReview');
        approvalBadgeClass = 'badge-bad';
      }

      kpiStrip.innerHTML = `
        <article class="kpi-card">
          <p class="kpi-label">${esc(t(lang, 'kpiReadiness'))}</p>
          <p class="kpi-value">${currentEval.readinessScore}%</p>
          <p class="kpi-foot">${readyBadge}</p>
        </article>
        <article class="kpi-card">
          <p class="kpi-label">${esc(t(lang, 'kpiInclusion'))}</p>
          <p class="kpi-value">${currentEval.accommodatedParticipants} / ${currentEval.totalParticipants}</p>
          <p class="kpi-foot"><span class="badge badge-navy">${esc(t(lang, 'kpiExcludedZero'))}</span></p>
        </article>
        <article class="kpi-card">
          <p class="kpi-label">${esc(t(lang, 'kpiBarriers'))}</p>
          <p class="kpi-value">${currentEval.barrierCount}</p>
          <p class="kpi-foot">${
            currentEval.barrierCount === 0
              ? `<span class="badge badge-ok">${esc(t(lang, 'okBadge'))}</span>`
              : `<span class="badge badge-bad">${esc(t(lang, 'blockedBadge'))}</span>`
          }</p>
        </article>
        <article class="kpi-card">
          <p class="kpi-label">${esc(t(lang, 'kpiApproval'))}</p>
          <p class="kpi-value" style="font-size:1.15rem">${esc(approvalMain)}</p>
          <p class="kpi-foot"><span class="badge ${approvalBadgeClass}">${esc(approvalSub)}</span></p>
        </article>
      `;
    }

    // Invalidation Alert Banner
    const invRegion = document.getElementById('invalidation-region');
    if (invRegion) {
      if (currentApprovalStatus && currentApprovalStatus.status === 'invalidated') {
        const changeItems =
          currentApprovalStatus.changes && currentApprovalStatus.changes.length > 0
            ? `<ul>${currentApprovalStatus.changes
                .map((c) => `<li>${esc(txt(c.message))}</li>`)
                .join('')}</ul>`
            : '';
        invRegion.innerHTML = `
          <div class="invalidation-alert" role="alert">
            <h2>⚠ ${esc(t(lang, 'invalidatedTitle'))}</h2>
            <p>${esc(t(lang, 'invalidatedLead'))}</p>
            ${changeItems}
          </div>
        `;
      } else {
        invRegion.innerHTML = '';
      }
    }
  }

  function renderAbout() {
    const a = ABOUT[store.lang];
    const list = (items, tag) => `<${tag}>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>`;
    const col = (key, tag) => `<div class="about-col"><h3>${esc(a[key][0])}</h3>${list(a[key][1], tag || 'ul')}</div>`;
    document.getElementById('about').innerHTML = `
      <div class="about-head"><p class="eyebrow">BIRGE · ${esc(t(store.lang, 'aboutEyebrow'))}</p><h2 id="about-title">${esc(a.title)}</h2><p>${esc(a.lead)}</p></div>
      <div class="about-grid">
        ${col('method')}${col('limits')}
        <div class="about-col">${col('data').replace(/^<div class="about-col">|<\/div>$/g, '')}
          <div class="data-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="export-data-btn">${esc(t(store.lang, 'exportData'))}</button>
            <label class="btn btn-secondary btn-sm file-btn">${esc(t(store.lang, 'importData'))}<input type="file" id="import-data-input" accept="application/json,.json" /></label>
            <button type="button" class="btn btn-danger-outline btn-sm" id="delete-data-btn">${esc(t(store.lang, 'deleteData'))}</button>
          </div>
        </div>
        ${col('pilot', 'ol')}
      </div>`;
  }

  function renderGuide() {
    const guide = document.getElementById('demo-guide');
    const step = store.guideStep;
    if (step < 0) { guide.hidden = true; return; }
    guide.hidden = false;
    const s = STORY[store.lang];
    const outcome = store.demoScenario === 'closure' && currentOpt.feasible && currentApprovalStatus.status === 'invalidated'
      ? s.closureOutcome : store.demoScenario === 'shortage' && !currentOpt.feasible ? s.shortageOutcome : '';
    guide.innerHTML = `<div class="guide-top"><span class="eyebrow">${esc(t(store.lang, 'judgeDemo'))}</span><span>${Math.min(step + 1, 6)} / 6</span></div>
      <div class="guide-progress" aria-label="${esc(s.steps[step])}">${s.steps.map((label, i) => `<span class="${i <= step ? 'done' : ''}" title="${esc(label)}"></span>`).join('')}</div>
      <h2 id="guide-title">${esc(store.demoScenario === 'shortage' ? s.shortageTitle : s.steps[step])}</h2><p>${esc(s.detail[step])}</p>
      ${outcome ? `<p class="guide-outcome" role="status">${esc(outcome)} <strong>${esc(s.feasibleCount)}: ${currentOpt.plans.length}</strong></p>` : ''}
      <button type="button" class="btn btn-primary" id="guide-next">${esc(store.demoScenario === 'shortage' ? s.resetGuide : s.buttons[step])}</button>
      <p class="guide-family">${esc(s.family)}</p>`;
  }

  function computeMinGap(sessions) {
    const participants = store.state.participants || [];
    const gaps = [];
    for (const p of participants) {
      const list = sessions
        .filter((s) => (p.sessionIds || []).includes(s.id))
        .map((s) => ({ start: minutes(s.start), end: minutes(s.end) }))
        .filter((x) => Number.isFinite(x.start) && Number.isFinite(x.end))
        .sort((a, b) => a.start - b.start);
      for (let i = 0; i < list.length - 1; i++) {
        gaps.push(list[i + 1].start - list[i].end);
      }
    }
    return gaps.length ? Math.min(...gaps) : Number(store.state.event.defaultBufferMin) || 0;
  }

  function renderInclusionChart() {
    const lang = store.lang;
    const b = baselineEval;
    const a = currentEval;
    const maxBarriers = Math.max(1, b.barrierCount, a.barrierCount);
    const maxParts = Math.max(1, b.totalParticipants);

    const rows = [
      {
        label: t(lang, 'metricBarriers'),
        beforeVal: b.barrierCount,
        afterVal: a.barrierCount,
        beforePct: Math.round((b.barrierCount / maxBarriers) * 100),
        afterPct: Math.round((a.barrierCount / maxBarriers) * 100),
        beforeColor: '#dc2626',
        afterColor: a.barrierCount === 0 ? '#047857' : '#d97706'
      },
      {
        label: t(lang, 'metricAccommodated'),
        beforeVal: b.accommodatedParticipants,
        afterVal: a.accommodatedParticipants,
        beforePct: Math.round((b.accommodatedParticipants / maxParts) * 100),
        afterPct: Math.round((a.accommodatedParticipants / maxParts) * 100),
        beforeColor: '#64748b',
        afterColor: '#047857'
      },
      {
        label: t(lang, 'metricReadiness') + ' (%)',
        beforeVal: b.readinessScore,
        afterVal: a.readinessScore,
        beforePct: b.readinessScore,
        afterPct: a.readinessScore,
        beforeColor: '#64748b',
        afterColor: '#0f233c'
      }
    ];

    const yStep = 64;
    const svgHeight = rows.length * yStep + 26;
    const barsSvg = rows
      .map((r, idx) => {
        const y = idx * yStep + 14;
        const w1 = Math.max(4, Math.round((r.beforePct / 100) * 230));
        const w2 = Math.max(4, Math.round((r.afterPct / 100) * 230));
        return `
          <text x="4" y="${y + 12}" font-size="12" font-weight="700" fill="#0f172a">${esc(r.label)}</text>
          <text x="4" y="${y + 30}" font-size="11" fill="#475569">${lang === 'kk' ? 'Дейін' : 'До'}</text>
          <rect x="64" y="${y + 20}" width="${w1}" height="13" rx="4" fill="${r.beforeColor}" />
          <text x="${70 + w1}" y="${y + 31}" font-size="11" font-weight="700" fill="#0f172a">${r.beforeVal}</text>
          <text x="4" y="${y + 49}" font-size="11" fill="#065f46" font-weight="700">${lang === 'kk' ? 'Кейін' : 'После'}</text>
          <rect x="64" y="${y + 39}" width="${w2}" height="13" rx="4" fill="${r.afterColor}" />
          <text x="${70 + w2}" y="${y + 50}" font-size="11" font-weight="700" fill="#065f46">${r.afterVal}</text>
        `;
      })
      .join('');

    return `
      <svg class="chart-svg" viewBox="0 0 360 ${svgHeight}" role="img" aria-label="${esc(t(lang, 'chartInclusionTitle'))}">
        <title>${esc(t(lang, 'chartInclusionTitle'))}</title>
        ${barsSvg}
      </svg>
    `;
  }

  function renderReadinessChart() {
    const lang = store.lang;
    const items = [
      ...store.state.rooms.map((r) => ({
        name: txt(r.name),
        status: normalizeStatus(r.stepFreePath),
        meta: `${store.state.sessions.filter((s) => s.roomId === r.id).length} ${lang === 'kk' ? 'кезд.' : 'встр.'}`
      })),
      ...store.state.resources.map((res) => ({
        name: txt(res.name),
        status: normalizeStatus(res.status),
        meta: res.exclusive ? (lang === 'kk' ? 'экскл.' : 'экскл.') : `x${res.quantity}`
      }))
    ];

    const rowH = 30;
    const svgHeight = Math.max(120, items.length * rowH + 14);
    const svgRows = items
      .map((item, idx) => {
        const y = idx * rowH + 8;
        const fill =
          item.status === 'confirmed' ? '#047857' : item.status === 'unavailable' ? '#dc2626' : '#d97706';
        const pctWidth = item.status === 'confirmed' ? 120 : item.status === 'unconfirmed' ? 60 : 24;
        const label = item.name.length > 26 ? item.name.slice(0, 25) + '…' : item.name;
        return `
          <text x="4" y="${y + 16}" font-size="11.5" font-weight="600" fill="#0f172a">${esc(label)}</text>
          <rect x="195" y="${y + 5}" width="120" height="14" rx="4" fill="#e2e8f0" />
          <rect x="195" y="${y + 5}" width="${pctWidth}" height="14" rx="4" fill="${fill}" />
          <text x="322" y="${y + 16}" font-size="11" font-weight="700" fill="#334155">${esc(item.meta)}</text>
        `;
      })
      .join('');

    return `
      <svg class="chart-svg" viewBox="0 0 380 ${svgHeight}" role="img" aria-label="${esc(t(lang, 'chartReadinessTitle'))}">
        <title>${esc(t(lang, 'chartReadinessTitle'))}</title>
        ${svgRows}
      </svg>
    `;
  }

  function movedFrom(id) {
    const b = store.baselineSessions.find((x) => x.id === id);
    const c = store.state.sessions.find((x) => x.id === id);
    return b && c && (b.start !== c.start || b.end !== c.end || b.roomId !== c.roomId) ? b : null;
  }

  function renderTimeline() {
    const lang = store.lang;
    const sessions = store.timelineView === 'before' ? store.baselineSessions : store.state.sessions;
    const evalForView = store.timelineView === 'before' ? baselineEval : currentEval;

    const validTimes = (store.timelineView === 'after' ? sessions.concat(store.baselineSessions) : sessions)
      .map((s) => ({ start: minutes(s.start), end: minutes(s.end) }))
      .filter((x) => Number.isFinite(x.start) && Number.isFinite(x.end) && x.end > x.start);

    let minMin = 9 * 60;
    let maxMin = 13 * 60;
    if (validTimes.length > 0) {
      minMin = Math.floor(Math.min(...validTimes.map((x) => x.start)) / 60) * 60;
      maxMin = Math.ceil(Math.max(...validTimes.map((x) => x.end)) / 60) * 60;
      if (maxMin - minMin < 120) maxMin = minMin + 120;
    }
    const span = maxMin - minMin;

    const hours = [];
    for (let m = minMin; m < maxMin; m += 60) {
      const leftPct = ((m - minMin) / span) * 100;
      hours.push(
        `<div class="timeline-hour-tick" style="left:${leftPct.toFixed(2)}%">${String(m / 60).padStart(2, '0')}:00</div>`
      );
    }

    const rowsHtml = store.state.rooms
      .map((room) => {
        const roomSessions = sessions.filter((s) => s.roomId === room.id);
        const ghostsHtml = store.timelineView === 'after'
          ? store.baselineSessions
              .filter((b) => b.roomId === room.id && movedFrom(b.id))
              .map((b) => {
                const st = minutes(b.start);
                const en = minutes(b.end);
                if (!Number.isFinite(st) || !Number.isFinite(en) || en <= st) return '';
                return `<span class="timeline-ghost" aria-hidden="true" style="left:${(((st - minMin) / span) * 100).toFixed(2)}%; width:${Math.max(8, ((en - st) / span) * 100).toFixed(2)}%">${esc(b.start)}</span>`;
              })
              .join('')
          : '';
        const blocksHtml = roomSessions
          .map((s) => {
            const st = minutes(s.start);
            const en = minutes(s.end);
            if (!Number.isFinite(st) || !Number.isFinite(en) || en <= st) return '';
            const left = ((st - minMin) / span) * 100;
            const width = Math.max(8, ((en - st) / span) * 100);
            const sStat = evalForView.sessionStatuses.find((x) => x.id === s.id);
            const hasBarrier = sStat && sStat.barrierCount > 0;
            const selected = store.selectedSessionId === s.id;
            const prev = store.timelineView === 'after' ? movedFrom(s.id) : null;
            return `
              <button
                type="button"
                class="timeline-block ${hasBarrier ? 'blocked' : ''} ${selected ? 'selected' : ''} ${prev ? 'moved' : ''}"
                data-select-session="${esc(s.id)}"
                style="left:${left.toFixed(2)}%; width:${width.toFixed(2)}%"
                aria-pressed="${selected}"
              >
                <span class="timeline-block-time">${esc(s.start)}–${esc(s.end)}</span>
                <span class="timeline-block-title">${esc(txt(s.title))}</span>
                ${prev ? `<span class="timeline-block-prev">${esc(t(lang, 'wasLabel'))} ${esc(prev.start)}${prev.roomId !== s.roomId ? ' · ' + esc(nameOf(store.state.rooms, prev.roomId, 'name')) : ''}</span>` : ''}
              </button>
            `;
          })
          .join('');

        return `
          <div class="timeline-row">
            <div class="timeline-room-cell">
              <span class="timeline-room-name">${esc(txt(room.name))}</span>
              <span class="badge ${statusBadgeClass(room.stepFreePath)}">${esc(statusText(room.stepFreePath))}</span>
            </div>
            <div class="timeline-track">${ghostsHtml}${blocksHtml}</div>
          </div>
        `;
      })
      .join('');

    const selected = sessions.find((s) => s.id === store.selectedSessionId) || sessions[0];
    let inspectorHtml = '';
    if (selected) {
      const room = store.state.rooms.find((r) => r.id === selected.roomId);
      const attendees = store.state.participants.filter((p) => (p.sessionIds || []).includes(selected.id));
      const resNames = (selected.resourceIds || [])
        .map((rid) => {
          const r = store.state.resources.find((x) => x.id === rid);
          return r ? txt(r.name) : rid;
        })
        .join(', ');
      const depNames = (selected.dependsOn || [])
        .map((did) => {
          const d = sessions.find((x) => x.id === did);
          return d ? txt(d.title) : did;
        })
        .join(', ');
      const sBarriers = evalForView.barriers.filter((b) => b.sessionIds.includes(selected.id));

      inspectorHtml = `
        <div class="session-inspector" id="session-inspector">
          <strong>${esc(t(lang, 'selectedSessionDetails'))}: ${esc(txt(selected.title))}</strong>
          (${esc(selected.start)}–${esc(selected.end)} · ${esc(room ? txt(room.name) : selected.roomId)})
          <div style="margin-top:0.4rem">
            <span><strong>${esc(t(lang, 'attendeesLabel'))}:</strong> ${
        attendees.length ? esc(attendees.map((p) => txt(p.alias)).join(', ')) : esc(t(lang, 'noneLabel'))
      }</span><br />
            <span><strong>${esc(t(lang, 'sessionResourcesLabel'))}</strong> ${
        resNames ? esc(resNames) : esc(t(lang, 'noneLabel'))
      }</span> ·
            <span><strong>${esc(t(lang, 'depsLabel'))}:</strong> ${
        depNames ? esc(depNames) : esc(t(lang, 'noneLabel'))
      }</span>
          </div>
          ${
            sBarriers.length > 0
              ? `<p style="margin:0.4rem 0 0; color:#991b1b; font-weight:600">${esc(
                  sBarriers.map((b) => txt(b.message)).join(' | ')
                )}</p>`
              : `<p style="margin:0.4rem 0 0; color:#065f46; font-weight:600">✓ ${esc(t(lang, 'okBadge'))}</p>`
          }
        </div>
      `;
    }

    return `
      <div class="panel panel-centerpiece">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">${esc(t(lang, 'timelineTitle'))}</h2>
            <p class="panel-sub">${esc(t(lang, 'timelineHint'))}</p>
          </div>
          <div class="action-group">
            <button type="button" class="btn btn-sm ${
              store.timelineView === 'before' ? 'btn-navy' : 'btn-secondary'
            }" aria-pressed="${store.timelineView === 'before'}" data-timeline-view="before">${esc(t(lang, 'timelineViewBefore'))}</button>
            <button type="button" class="btn btn-sm ${
              store.timelineView === 'after' ? 'btn-navy' : 'btn-secondary'
            }" aria-pressed="${store.timelineView === 'after'}" data-timeline-view="after">${esc(t(lang, 'timelineViewAfter'))}</button>
          </div>
        </div>
        <div class="timeline-wrap">
          <div class="timeline-grid">
            <div class="timeline-axis">
              <div class="timeline-axis-label">${esc(t(lang, 'roomsTitle'))}</div>
              <div class="timeline-hours">${hours.join('')}</div>
            </div>
            ${rowsHtml}
          </div>
        </div>
        ${store.timelineView === 'after' && store.state.sessions.some((x) => movedFrom(x.id)) ? `<p class="timeline-legend"><span class="legend-ghost" aria-hidden="true"></span>${esc(t(lang, 'timelineGhostLegend'))}</p>` : ''}
        ${inspectorHtml}
      </div>
    `;
  }

  function renderOverview() {
    const lang = store.lang;
    const panel = document.getElementById('panel-overview');
    if (!panel) return;

    const beforeMinGap = computeMinGap(store.baselineSessions);
    const afterMinGap = computeMinGap(store.state.sessions);

    // Alternative Plans HTML
    let plansBody = '';
    if (currentOpt && currentOpt.feasible && currentOpt.plans.length > 0) {
      plansBody = `<div class="plans-grid">${currentOpt.plans
        .map((plan) => {
          const isApplied = store.state.appliedPlanId === plan.id && currentEval.isApprovable;
          const d = plan.diffFromBaseline;
          const changed = plan.sessions.filter((s) => {
            const old = store.baselineSessions.find((x) => x.id === s.id);
            return old && (old.roomId !== s.roomId || old.start !== s.start || old.end !== s.end);
          });
          const rationale = changed.map((s) => {
            const old = store.baselineSessions.find((x) => x.id === s.id);
            const room = store.state.rooms.find((r) => r.id === s.roomId);
            return `<li><strong>${esc(txt(s.title))}</strong>: ${esc(old.start)}–${esc(old.end)} → ${esc(s.start)}–${esc(s.end)} · ${esc(room ? txt(room.name) : s.roomId)}</li>`;
          }).join('');
          const previewItems = plan.sessions
            .map((s) => {
              const room = store.state.rooms.find((r) => r.id === s.roomId);
              return `<li><span>${esc(txt(s.title))}</span><strong>${esc(s.start)}–${esc(s.end)} · ${esc(
                room ? txt(room.name) : s.roomId
              )}</strong></li>`;
            })
            .join('');

          return `
            <article class="plan-card ${isApplied ? 'applied' : ''}">
              <div>
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem; margin-bottom:0.35rem;">
                  <h3>${esc(txt(plan.title))}</h3>
                  ${
                    isApplied
                      ? `<span class="badge badge-ok">✓ ${esc(t(lang, 'planAppliedBadge'))}</span>`
                      : `<span class="badge badge-navy">100% · 0 ${esc(t(lang, 'metricBarriers').toLowerCase())}</span>`
                  }
                </div>
                <p class="plan-desc">${esc(txt(plan.subtitle))}</p>
              </div>
              <div class="plan-stats">
                <div class="plan-stat">${esc(t(lang, 'planDiffShifts'))}: <strong>${d.timeShifts}</strong></div>
                <div class="plan-stat">${esc(t(lang, 'planDiffTotalMin'))}: <strong>${d.totalShiftMin} ${esc(t(lang, 'minUnit'))}</strong></div>
                <div class="plan-stat">${esc(t(lang, 'planDiffRooms'))}: <strong>${d.roomChanges}</strong></div>
                <div class="plan-stat">${esc(t(lang, 'planDiffMinGap'))} / ${esc(t(lang, 'planDiffAvgGap'))}: <strong>${d.minTransitionAchieved}/${d.avgTransitionAchieved} ${esc(t(lang, 'minUnit'))}</strong></div>
              </div>
              ${rationale ? `<div class="plan-reason"><strong>${esc(STORY[lang].why)}</strong><ul>${rationale}</ul><p>${esc(t(lang, 'plansSubtitle'))}</p></div>` : ''}
              <p class="resource-note">${esc(STORY[lang].resources)}: ${esc(store.state.resources.filter((r) => r.status === 'confirmed').map((r) => txt(r.name)).join(' · '))}</p>
              <ul class="plan-preview-list">${previewItems}</ul>
              <button
                type="button"
                class="btn ${isApplied ? 'btn-secondary' : 'btn-primary'}"
                data-apply-plan="${esc(plan.id)}"
              >
                ${esc(isApplied ? t(lang, 'planAppliedBadge') : t(lang, 'planApplyBtn'))}
              </button>
            </article>
          `;
        })
        .join('')}</div>`;
    } else {
      const reasons = (currentOpt && currentOpt.blockingReasons) || currentEval.barriers;
      plansBody = `
        <div class="barrier-card">
          <h3 style="margin:0 0 0.35rem; color:#991b1b;">${esc(t(lang, 'noPlansTitle'))}</h3>
          <p style="margin:0 0 0.6rem;">${esc(t(lang, 'noPlansLead'))}</p>
          <ul style="margin:0; padding-left:1.2rem;">
            ${reasons.map((b) => `<li><strong>${esc(txt(b.message))}</strong> — ${esc(txt(b.remediation))}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    // Barriers explanation HTML
    const barriersHtml =
      currentEval.barriers.length === 0
        ? `
          <div class="all-clear-card">
            <h3 style="margin:0 0 0.25rem;">✓ ${esc(t(lang, 'allClearTitle'))}</h3>
            <p style="margin:0;">${esc(t(lang, 'allClearLead'))}</p>
          </div>
        `
        : `<div class="barrier-list">${currentEval.barriers
            .map((b) => {
              const affectedNames = b.participantIds
                .map((pid) => {
                  const p = store.state.participants.find((x) => x.id === pid);
                  return p ? txt(p.alias) : pid;
                })
                .join(', ');
              return `
                <article class="barrier-card">
                  <div class="barrier-card-head">
                    <span class="badge badge-bad">${esc(categoryLabel(b.category))}</span>
                    ${affectedNames ? `<span class="badge badge-navy">${esc(affectedNames)}</span>` : ''}
                  </div>
                  <p class="barrier-msg">${esc(txt(b.message))}</p>
                  <p class="barrier-fix"><strong>${esc(t(lang, 'remediationLabel'))}</strong> ${esc(txt(b.remediation))}</p>
                </article>
              `;
            })
            .join('')}</div>`;

    panel.innerHTML = `
      <div class="onboarding-strip" role="region" aria-label="BIRGE">
        <p class="onboarding-problem">${esc(t(lang, 'onboardingProblem'))}</p>
        <div class="onboarding-steps">
          <span>${esc(t(lang, 'onboardingStep1'))}</span>
          <span>${esc(t(lang, 'onboardingStep2'))}</span>
          <span>${esc(t(lang, 'onboardingStep3'))}</span>
        </div>
      </div>

      <div class="action-toolbar">
        <div class="action-group">
          <button type="button" class="btn btn-navy" id="btn-recalc">${esc(t(lang, 'recalcBtn'))}</button>
          <button type="button" class="btn btn-primary" id="btn-approve" ${
            currentEval.isApprovable && store.state.sessions.length ? '' : 'disabled'
          }>${esc(t(lang, 'approveBtn'))}</button>
          <button type="button" class="btn btn-secondary" id="btn-print-plan">${esc(t(lang, 'printPlanBtn'))}</button>
          <button type="button" class="btn btn-secondary" id="btn-save-baseline">${esc(
            t(lang, 'saveBaselineBtn')
          )}</button>
        </div>
        <div class="action-group">
          <span class="badge badge-navy">${esc(txt(store.state.event.title))} · ${esc(store.state.event.date)}</span>
        </div>
      </div>

      <div class="sim-strip" role="group" aria-label="${esc(t(lang, 'simTitle'))}" ${store.isCustom ? 'hidden' : ''}>
        <span class="sim-label">${esc(t(lang, 'simTitle'))}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-sim="resource-shortage">${esc(STORY[lang].shortageButton)}</button>
        <button type="button" class="btn btn-secondary btn-sm" data-sim="break-restroom">${esc(
          t(lang, 'simBreakRestroom')
        )}</button>
        <button type="button" class="btn btn-secondary btn-sm" data-sim="break-roomc">${esc(
          t(lang, 'simBreakRoomC')
        )}</button>
        <button type="button" class="btn btn-secondary btn-sm" data-sim="break-time">${esc(
          t(lang, 'simBreakTime')
        )}</button>
        <button type="button" class="btn btn-secondary btn-sm" data-sim="restore-venue">${esc(
          t(lang, 'simRestoreVenue')
        )}</button>
      </div>

      ${renderActionPlan()}

      ${renderTimeline()}

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">${esc(t(lang, 'beforeAfterTitle'))}</h2>
        </div>
        <div class="compare-grid">
          <div class="compare-box">
            <h3>
              <span>${esc(t(lang, 'beforeLabel'))}</span>
              <span class="badge ${baselineEval.barrierCount ? 'badge-bad' : 'badge-ok'}">${
      baselineEval.barrierCount
    } ${esc(t(lang, 'metricBarriers').toLowerCase())}</span>
            </h3>
            <div class="metric-list">
              <div class="metric-item"><span>${esc(t(lang, 'metricBarriers'))}</span><strong>${
      baselineEval.barrierCount
    }</strong></div>
              <div class="metric-item"><span>${esc(t(lang, 'metricAccommodated'))}</span><strong>${
      baselineEval.accommodatedParticipants
    } / ${baselineEval.totalParticipants}</strong></div>
              <div class="metric-item"><span>${esc(t(lang, 'metricReadiness'))}</span><strong>${
      baselineEval.readinessScore
    }%</strong></div>
              <div class="metric-item"><span>${esc(t(lang, 'metricMinGap'))}</span><strong>${beforeMinGap} ${esc(
      t(lang, 'minUnit')
    )}</strong></div>
            </div>
          </div>

          <div class="compare-box after">
            <h3>
              <span>${esc(t(lang, 'afterLabel'))}</span>
              <span class="badge ${currentEval.barrierCount ? 'badge-warn' : 'badge-ok'}">${
      currentEval.barrierCount
    } ${esc(t(lang, 'metricBarriers').toLowerCase())}</span>
            </h3>
            <div class="metric-list">
              <div class="metric-item"><span>${esc(t(lang, 'metricBarriers'))}</span><strong>${
      currentEval.barrierCount
    }</strong></div>
              <div class="metric-item"><span>${esc(t(lang, 'metricAccommodated'))}</span><strong>${
      currentEval.accommodatedParticipants
    } / ${currentEval.totalParticipants}</strong></div>
              <div class="metric-item"><span>${esc(t(lang, 'metricExcluded'))}</span><strong>0</strong></div>
              <div class="metric-item"><span>${esc(t(lang, 'metricMinGap'))}</span><strong>${afterMinGap} ${esc(
      t(lang, 'minUnit')
    )}</strong></div>
            </div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">${esc(t(lang, 'plansTitle'))}</h2>
            <p class="panel-sub">${esc(t(lang, 'plansSubtitle'))}</p>
          </div>
        </div>
        ${plansBody}
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">${esc(t(lang, 'chartsTitle'))}</h2>
        </div>
        <div class="charts-grid">
          <div class="chart-card">
            <h3>${esc(t(lang, 'chartInclusionTitle'))}</h3>
            ${renderInclusionChart()}
          </div>
          <div class="chart-card">
            <h3>${esc(t(lang, 'chartReadinessTitle'))}</h3>
            ${renderReadinessChart()}
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">${esc(t(lang, 'barriersTitle'))} (${currentEval.barrierCount})</h2>
        </div>
        ${barriersHtml}
      </div>
    `;
  }

  function statusSelectOptions(selectedVal) {
    const lang = store.lang;
    const norm = normalizeStatus(selectedVal);
    return `
      <option value="confirmed" ${norm === 'confirmed' ? 'selected' : ''}>${esc(t(lang, 'statusConfirmed'))}</option>
      <option value="unconfirmed" ${norm === 'unconfirmed' ? 'selected' : ''}>${esc(t(lang, 'statusUnconfirmed'))}</option>
      <option value="unavailable" ${norm === 'unavailable' ? 'selected' : ''}>${esc(t(lang, 'statusUnavailable'))}</option>
    `;
  }

  function renderScheduleTab() {
    const lang = store.lang;
    const panel = document.getElementById('panel-schedule');
    if (!panel) return;
    const ev = store.state.event;

    const sessionsHtml = store.state.sessions
      .map((s) => {
        const sStat = currentEval.sessionStatuses.find((x) => x.id === s.id);
        const roomOptions = store.state.rooms
          .map(
            (r) =>
              `<option value="${esc(r.id)}" ${s.roomId === r.id ? 'selected' : ''}>${esc(txt(r.name))}</option>`
          )
          .join('');

        const depChecks = store.state.sessions
          .filter((other) => other.id !== s.id)
          .map(
            (other) => `
              <label class="chip-check">
                <input type="checkbox" data-session-dep="${esc(s.id)}" value="${esc(other.id)}" ${
              (s.dependsOn || []).includes(other.id) ? 'checked' : ''
            } />
                <span>${esc(txt(other.title))}</span>
              </label>
            `
          )
          .join('');

        const resChecks = store.state.resources
          .map(
            (res) => `
              <label class="chip-check">
                <input type="checkbox" data-session-res="${esc(s.id)}" value="${esc(res.id)}" ${
              (s.resourceIds || []).includes(res.id) ? 'checked' : ''
            } />
                <span>${esc(txt(res.name))}</span>
              </label>
            `
          )
          .join('');

        return `
          <article class="editor-card">
            <div class="editor-card-head">
              <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                <strong>${esc(txt(s.title))}</strong>
                <span class="badge ${sStat && sStat.ok ? 'badge-ok' : 'badge-bad'}">${
          sStat && sStat.ok ? esc(t(lang, 'okBadge')) : `${sStat ? sStat.barrierCount : 0} ${esc(t(lang, 'metricBarriers').toLowerCase())}`
        }</span>
              </div>
              <button type="button" class="btn btn-danger-outline btn-sm" data-delete-session="${esc(s.id)}" ${
          store.state.sessions.length <= 1 ? 'disabled' : ''
        }>${esc(t(lang, 'deleteBtn'))}</button>
            </div>
            <div class="form-grid">
              <div class="field">
                <label for="s-title-${esc(s.id)}">${esc(t(lang, 'sessionTitleLabel'))}</label>
                <input id="s-title-${esc(s.id)}" type="text" data-session-field="title" data-session-id="${esc(
          s.id
        )}" value="${esc(txt(s.title))}" />
              </div>
              <div class="field">
                <label for="s-start-${esc(s.id)}">${esc(t(lang, 'sessionStartLabel'))}</label>
                <input id="s-start-${esc(s.id)}" type="time" data-session-field="start" data-session-id="${esc(
          s.id
        )}" value="${esc(s.start)}" />
              </div>
              <div class="field">
                <label for="s-end-${esc(s.id)}">${esc(t(lang, 'sessionEndLabel'))}</label>
                <input id="s-end-${esc(s.id)}" type="time" data-session-field="end" data-session-id="${esc(
          s.id
        )}" value="${esc(s.end)}" />
              </div>
              <div class="field">
                <label for="s-room-${esc(s.id)}">${esc(t(lang, 'sessionRoomLabel'))}</label>
                <select id="s-room-${esc(s.id)}" data-session-field="roomId" data-session-id="${esc(s.id)}">
                  ${roomOptions}
                </select>
              </div>
              <div class="field">
                <label for="s-head-${esc(s.id)}">${esc(t(lang, 'sessionHeadcountLabel'))}</label>
                <input id="s-head-${esc(s.id)}" type="number" min="1" max="200" data-session-field="expectedHeadcount" data-session-id="${esc(
          s.id
        )}" value="${esc(s.expectedHeadcount)}" />
              </div>
            </div>
            <div style="margin-top:0.75rem">
              <strong style="font-size:0.84rem">${esc(t(lang, 'sessionDepsLabel'))}</strong>
              <div class="chip-checks">${depChecks || `<span>${esc(t(lang, 'noneLabel'))}</span>`}</div>
            </div>
            <div style="margin-top:0.75rem">
              <strong style="font-size:0.84rem">${esc(t(lang, 'sessionResourcesLabel'))}</strong>
              <div class="chip-checks">${resChecks}</div>
            </div>
          </article>
        `;
      })
      .join('');

    panel.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">${esc(t(lang, 'eventSettingsTitle'))}</h2>
            <p class="panel-sub">${esc(t(lang, 'unknownNote'))}</p>
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="ev-title">${esc(t(lang, 'eventNameLabel'))}</label>
            <input id="ev-title" type="text" data-event-field="title" value="${esc(txt(ev.title))}" />
          </div>
          <div class="field">
            <label for="ev-date">${esc(t(lang, 'eventDateLabel'))}</label>
            <input id="ev-date" type="date" data-event-field="date" value="${esc(ev.date)}" />
          </div>
          <div class="field">
            <label for="ev-buffer">${esc(t(lang, 'eventBufferLabel'))}</label>
            <input id="ev-buffer" type="number" min="0" max="120" data-event-field="defaultBufferMin" value="${esc(
              ev.defaultBufferMin
            )}" />
          </div>
          <div class="field">
            <label for="ev-entrance">${esc(t(lang, 'entranceStatusLabel'))}</label>
            <select id="ev-entrance" data-event-field="entranceStatus">${statusSelectOptions(ev.entranceStatus)}</select>
          </div>
          <div class="field">
            <label for="ev-restroom">${esc(t(lang, 'restroomStatusLabel'))}</label>
            <select id="ev-restroom" data-event-field="restroomStatus">${statusSelectOptions(ev.restroomStatus)}</select>
          </div>
          <div class="field">
            <label for="ev-evacuation">${esc(t(lang, 'evacuationStatusLabel'))}</label>
            <select id="ev-evacuation" data-event-field="evacuationStatus">${statusSelectOptions(
              ev.evacuationStatus
            )}</select>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">${esc(t(lang, 'sessionsListTitle'))}</h2>
          <button type="button" class="btn btn-primary btn-sm" id="add-session-btn">+ ${esc(
            t(lang, 'addSessionBtn')
          )}</button>
        </div>
        <div class="editor-cards">${sessionsHtml}</div>
      </div>
    `;
  }

  function renderVenuesTab() {
    const lang = store.lang;
    const panel = document.getElementById('panel-venues');
    if (!panel) return;

    const roomsHtml = store.state.rooms
      .map(
        (r) => `
          <article class="editor-card">
            <div class="editor-card-head">
              <strong>${esc(txt(r.name))}</strong>
              <span class="badge ${statusBadgeClass(r.stepFreePath)}">${esc(statusText(r.stepFreePath))}</span>
            </div>
            <div class="form-grid">
              <div class="field">
                <label for="r-name-${esc(r.id)}">${esc(t(lang, 'roomNameLabel'))}</label>
                <input id="r-name-${esc(r.id)}" type="text" data-room-field="name" data-room-id="${esc(
          r.id
        )}" value="${esc(txt(r.name))}" />
              </div>
              <div class="field">
                <label for="r-path-${esc(r.id)}">${esc(t(lang, 'roomPathLabel'))}</label>
                <select id="r-path-${esc(r.id)}" data-room-field="stepFreePath" data-room-id="${esc(r.id)}">
                  ${statusSelectOptions(r.stepFreePath)}
                </select>
              </div>
              <div class="field">
                <label for="r-noise-${esc(r.id)}">${esc(t(lang, 'roomNoiseLabel'))}</label>
                <select id="r-noise-${esc(r.id)}" data-room-field="noiseLevel" data-room-id="${esc(r.id)}">
                  <option value="low" ${r.noiseLevel === 'low' ? 'selected' : ''}>${esc(t(lang, 'noiseLow'))}</option>
                  <option value="medium" ${r.noiseLevel === 'medium' ? 'selected' : ''}>${esc(
          t(lang, 'noiseMedium')
        )}</option>
                  <option value="high" ${r.noiseLevel === 'high' ? 'selected' : ''}>${esc(t(lang, 'noiseHigh'))}</option>
                </select>
              </div>
              <div class="field">
                <label for="r-cap-${esc(r.id)}">${esc(t(lang, 'roomCapLabel'))}</label>
                <input id="r-cap-${esc(r.id)}" type="number" min="1" max="200" data-room-field="capacity" data-room-id="${esc(
          r.id
        )}" value="${esc(r.capacity)}" />
              </div>
            </div>
            <div style="margin-top:0.65rem">
              <label class="chip-check">
                <input type="checkbox" data-room-field="nearRestroom" data-room-id="${esc(r.id)}" ${
          r.nearRestroom ? 'checked' : ''
        } />
                <span>${esc(t(lang, 'roomNearRestroom'))}</span>
              </label>
            </div>
          </article>
        `
      )
      .join('');

    const resHtml = store.state.resources
      .map(
        (res) => `
          <article class="editor-card">
            <div class="editor-card-head">
              <strong>${esc(txt(res.name))}</strong>
              <span class="badge ${statusBadgeClass(res.status)}">${esc(statusText(res.status))}</span>
            </div>
            <div class="form-grid">
              <div class="field">
                <label for="res-name-${esc(res.id)}">${esc(t(lang, 'resNameLabel'))}</label>
                <input id="res-name-${esc(res.id)}" type="text" data-res-field="name" data-res-id="${esc(
          res.id
        )}" value="${esc(txt(res.name))}" />
              </div>
              <div class="field">
                <label for="res-status-${esc(res.id)}">${esc(t(lang, 'resStatusLabel'))}</label>
                <select id="res-status-${esc(res.id)}" data-res-field="status" data-res-id="${esc(res.id)}">
                  ${statusSelectOptions(res.status)}
                </select>
              </div>
              <div class="field">
                <label for="res-qty-${esc(res.id)}">${esc(t(lang, 'resQtyLabel'))}</label>
                <input id="res-qty-${esc(res.id)}" type="number" min="1" max="50" data-res-field="quantity" data-res-id="${esc(
          res.id
        )}" value="${esc(res.quantity)}" />
              </div>
            </div>
            <div style="margin-top:0.65rem">
              <label class="chip-check">
                <input type="checkbox" data-res-field="exclusive" data-res-id="${esc(res.id)}" ${
          res.exclusive ? 'checked' : ''
        } />
                <span>${esc(t(lang, 'resExclusive'))}</span>
              </label>
            </div>
          </article>
        `
      )
      .join('');

    panel.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">${esc(t(lang, 'roomsTitle'))}</h2>
            <p class="panel-sub">${esc(t(lang, 'unknownNote'))}</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="add-room-btn">+ ${esc(t(lang, 'addRoomBtn'))}</button>
        </div>
        <div class="editor-cards">${roomsHtml}</div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">${esc(t(lang, 'resourcesTitle'))}</h2>
          <button type="button" class="btn btn-primary btn-sm" id="add-resource-btn">+ ${esc(
            t(lang, 'addResourceBtn')
          )}</button>
        </div>
        <div class="editor-cards">${resHtml}</div>
      </div>
    `;
  }

  function renderParticipantsTab() {
    const lang = store.lang;
    const panel = document.getElementById('panel-participants');
    if (!panel) return;

    const cardsHtml = store.state.participants
      .map((p) => {
        const pStat = currentEval.participantStatuses.find((x) => x.id === p.id);
        const req = p.requirements || {};

        const sessionChecks = store.state.sessions
          .map(
            (s) => `
              <label class="chip-check">
                <input type="checkbox" data-p-session="${esc(p.id)}" value="${esc(s.id)}" ${
              (p.sessionIds || []).includes(s.id) ? 'checked' : ''
            } />
                <span>${esc(txt(s.title))}</span>
              </label>
            `
          )
          .join('');

        const reqResChecks = store.state.resources
          .map(
            (res) => `
              <label class="chip-check">
                <input type="checkbox" data-p-reqres="${esc(p.id)}" value="${esc(res.id)}" ${
              (req.requiredResources || []).includes(res.id) ? 'checked' : ''
            } />
                <span>${esc(txt(res.name))}</span>
              </label>
            `
          )
          .join('');

        return `
          <article class="editor-card">
            <div class="editor-card-head">
              <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                <strong>${esc(txt(p.alias))}</strong>
                <span class="badge ${pStat && pStat.accommodated ? 'badge-ok' : 'badge-bad'}">${
          pStat && pStat.accommodated ? esc(t(lang, 'okBadge')) : `${pStat ? pStat.barrierCount : 0} ${esc(t(lang, 'metricBarriers').toLowerCase())}`
        }</span>
              </div>
              <button type="button" class="btn btn-danger-outline btn-sm" data-delete-participant="${esc(p.id)}" ${
          store.state.participants.length <= 1 ? 'disabled' : ''
        }>${esc(t(lang, 'deleteBtn'))}</button>
            </div>

            <div class="form-grid">
              <div class="field">
                <label for="p-alias-${esc(p.id)}">${esc(t(lang, 'pAliasLabel'))}</label>
                <input id="p-alias-${esc(p.id)}" type="text" data-p-field="alias" data-p-id="${esc(
          p.id
        )}" value="${esc(txt(p.alias))}" />
              </div>
              <div class="field">
                <label for="p-size-${esc(p.id)}">${esc(t(lang, 'pGroupSizeLabel'))}</label>
                <input id="p-size-${esc(p.id)}" type="number" min="1" max="10" data-p-field="groupSize" data-p-id="${esc(
          p.id
        )}" value="${esc(p.groupSize || 1)}" />
              </div>
              <div class="field">
                <label for="p-gap-${esc(p.id)}">${esc(t(lang, 'pMinGapLabel'))}</label>
                <input id="p-gap-${esc(p.id)}" type="number" min="0" max="120" data-p-req="minTransitionMin" data-p-id="${esc(
          p.id
        )}" value="${esc(req.minTransitionMin || 0)}" />
              </div>
            </div>

            <div style="margin-top:0.75rem">
              <strong style="font-size:0.84rem">${esc(t(lang, 'pMandatoryLabel'))}</strong>
              <div class="chip-checks">
                <label class="chip-check"><input type="checkbox" data-p-req="stepFreePath" data-p-id="${esc(p.id)}" ${
          req.stepFreePath ? 'checked' : ''
        } /><span>${esc(t(lang, 'reqStepFree'))}</span></label>
                <label class="chip-check"><input type="checkbox" data-p-req="accessibleRestroom" data-p-id="${esc(
                  p.id
                )}" ${req.accessibleRestroom ? 'checked' : ''} /><span>${esc(t(lang, 'reqRestroom'))}</span></label>
                <label class="chip-check"><input type="checkbox" data-p-req="accessibleEntrance" data-p-id="${esc(
                  p.id
                )}" ${req.accessibleEntrance ? 'checked' : ''} /><span>${esc(t(lang, 'reqEntrance'))}</span></label>
                <label class="chip-check"><input type="checkbox" data-p-req="lowNoise" data-p-id="${esc(p.id)}" ${
          req.lowNoise ? 'checked' : ''
        } /><span>${esc(t(lang, 'reqLowNoise'))}</span></label>
              </div>
            </div>

            <div style="margin-top:0.75rem">
              <strong style="font-size:0.84rem">${esc(t(lang, 'pSessionsLabel'))}</strong>
              <div class="chip-checks">${sessionChecks}</div>
            </div>

            <div style="margin-top:0.75rem">
              <strong style="font-size:0.84rem">${esc(t(lang, 'pReqResourcesLabel'))}</strong>
              <div class="chip-checks">${reqResChecks}</div>
            </div>
          </article>
        `;
      })
      .join('');

    panel.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">${esc(t(lang, 'participantsTitle'))}</h2>
            <p class="panel-sub">${esc(t(lang, 'participantsHint'))}</p>
            <p class="privacy-note" role="note">${esc(t(lang, 'participantsPrivacy'))}</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="add-participant-btn">+ ${esc(
            t(lang, 'addParticipantBtn')
          )}</button>
        </div>
        <div class="editor-cards">${cardsHtml}</div>
      </div>
    `;
  }

  function renderActiveTabPanel() {
    if (store.activeTab === 'overview') renderOverview();
    else if (store.activeTab === 'schedule') renderScheduleTab();
    else if (store.activeTab === 'venues') renderVenuesTab();
    else if (store.activeTab === 'participants') renderParticipantsTab();
  }

  function setLocalizedField(existing, newValue) {
    if (existing && typeof existing === 'object') {
      return { ...existing, [store.lang]: newValue };
    }
    return { ru: newValue, kk: newValue };
  }

  function handleSimulation(simType) {
    if (simType === 'resource-shortage') {
      const resource = store.state.resources.find((r) => r.id === 'res_fm');
      if (resource) resource.status = 'unavailable';
      store.demoScenario = 'shortage';
      store.guideStep = 5;
    } else if (simType === 'break-restroom') {
      store.state.event.restroomStatus = 'unavailable';
    } else if (simType === 'break-roomc') {
      const roomC = store.state.rooms.find((r) => r.id === 'room_c');
      if (roomC) roomC.stepFreePath = 'unconfirmed';
    } else if (simType === 'break-time') {
      const s2 = store.state.sessions.find((s) => s.id === 's2');
      if (s2) {
        s2.start = '10:50';
        s2.end = '11:30';
      }
    } else if (simType === 'restore-venue') {
      store.state.event.entranceStatus = 'confirmed';
      store.state.event.restroomStatus = 'confirmed';
      store.state.event.evacuationStatus = 'confirmed';
      store.state.rooms.forEach((r) => {
        if (r.id === 'room_a' || r.id === 'room_c') r.stepFreePath = 'confirmed';
      });
      store.state.resources.forEach((res) => {
        res.status = 'confirmed';
      });
    }
    commitAndRender();
    showToast(t(store.lang, 'recalcDoneToast'));
  }

  // Event delegation
  function setupEvents() {
    document.getElementById('guide-start').addEventListener('click', () => {
      const lang = store.lang;
      store = createInitialStore();
      store.lang = lang;
      store.guideStep = 0;
      commitAndRender();
      document.getElementById('demo-guide').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.getElementById('lang-ru').addEventListener('click', () => {
      store.lang = 'ru';
      commitAndRender();
    });

    document.getElementById('lang-kk').addEventListener('click', () => {
      store.lang = 'kk';
      commitAndRender();
    });

    document.getElementById('reset-demo-btn').addEventListener('click', () => {
      const prevLang = store.lang;
      store = createInitialStore();
      store.lang = prevLang;
      commitAndRender();
      showToast(t(store.lang, 'resetToast'));
    });

    const startNewEvent = () => {
      if (!window.confirm(t(store.lang, 'newEventConfirm'))) return;
      const prevLang = store.lang;
      store = createInitialStore();
      store.lang = prevLang;
      store.state = createBlankState();
      store.isCustom = true;
      store.baselineSessions = [];
      store.selectedSessionId = null;
      store.activeTab = 'schedule';
      commitAndRender();
      showToast(t(store.lang, 'newEventToast'));
      document.getElementById('tabs-nav').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    document.getElementById('new-event-btn').addEventListener('click', startNewEvent);
    const about = document.getElementById('about');
    about.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.id === 'export-data-btn') {
        const data = { app: 'BIRGE', version: 2, exportedAt: new Date().toISOString(), state: store.state, baselineSessions: store.baselineSessions };
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'birge-' + (store.state.event.date || 'event') + '.json';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else if (btn.id === 'delete-data-btn') {
        if (!window.confirm(t(store.lang, 'deleteConfirm'))) return;
        const prevLang = store.lang;
        try { localStorage.removeItem(STORAGE_KEY); } catch (_e) { /* storage unavailable */ }
        store = createInitialStore();
        store.lang = prevLang;
        commitAndRender();
        showToast(t(store.lang, 'deletedToast'));
      }
    });
    about.addEventListener('change', (e) => {
      if (e.target.id !== 'import-data-input' || !e.target.files[0]) return;
      const input = e.target;
      input.files[0].text().then((raw) => {
        const data = JSON.parse(raw);
        const st = data && data.state;
        const ok = st && st.event && typeof st.event === 'object' && ['sessions', 'rooms', 'resources', 'participants'].every((k) => Array.isArray(st[k]));
        if (!ok) throw new Error('invalid');
        const prevLang = store.lang;
        store = createInitialStore();
        store.lang = prevLang;
        store.state = st;
        store.baselineSessions = Array.isArray(data.baselineSessions) ? data.baselineSessions : deepClone(st.sessions);
        store.selectedSessionId = st.sessions[0] ? st.sessions[0].id : null;
        store.isCustom = true;
        commitAndRender();
        showToast(t(store.lang, 'importedToast'));
      }).catch(() => showToast(t(store.lang, 'importError'))).finally(() => { input.value = ''; });
    });
    document.getElementById('hero-new-event').addEventListener('click', startNewEvent);

    // Accessible Tabs (click + arrow keys)
    const tabNav = document.getElementById('tabs-nav');
    tabNav.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      store.activeTab = btn.dataset.tab;
      commitAndRender();
    });

    tabNav.addEventListener('keydown', (e) => {
      const tabs = Array.from(tabNav.querySelectorAll('.tab-btn'));
      const idx = tabs.indexOf(document.activeElement);
      if (idx === -1) return;
      let nextIdx = idx;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      else return;
      e.preventDefault();
      tabs[nextIdx].focus();
      store.activeTab = tabs[nextIdx].dataset.tab;
      commitAndRender();
    });

    // Main click delegation
    document.getElementById('main-content').addEventListener('click', (e) => {
      const target = e.target.closest('button');
      if (!target) return;

      if (target.id === 'guide-next') {
        const step = store.guideStep;
        if (step === 0) { store.guideStep = 1; commitAndRender(); }
        else if (step === 1) { recalculate(); store.guideStep = 2; commitAndRender(); document.querySelector('.plans-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        else if (step === 2) {
          const choice = currentOpt && currentOpt.plans.map((plan) => {
            const applied = applyPlanToState(store.state, plan);
            const room = applied.rooms.find((r) => applied.sessions.some((s) => s.roomId === r.id) && r.id !== 'room_c' && r.stepFreePath === 'confirmed' && (() => {
              const closed = deepClone(applied);
              closed.rooms.find((x) => x.id === r.id).stepFreePath = 'unavailable';
              return optimizeSchedule(closed).feasible;
            })());
            return room ? { plan, roomId: room.id } : null;
          }).find(Boolean);
          if (choice) { store.state = applyPlanToState(store.state, choice.plan); store.demoClosureRoomId = choice.roomId; store.guideStep = 3; commitAndRender(); }
          else { showToast(STORY[store.lang].noPlan); document.querySelector('.barrier-list')?.scrollIntoView({ behavior: 'smooth' }); }
        } else if (step === 3) {
          if (currentEval.isApprovable) { store.approvalRecord = createApprovalRecord(store.state, currentEval, store.state.appliedPlanTitle || { ru: 'Проверенная программа', kk: 'Тексерілген бағдарлама' }); store.guideStep = 4; commitAndRender(); }
        } else if (step === 4) {
          const usedRoomId = store.demoClosureRoomId;
          const room = store.state.rooms.find((r) => r.id === usedRoomId);
          if (room) room.stepFreePath = 'unavailable';
          store.demoScenario = 'closure';
          store.guideStep = 5;
          commitAndRender();
          document.getElementById('invalidation-region').scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (store.demoScenario !== 'shortage') {
          handleSimulation('resource-shortage');
        } else {
          const lang = store.lang;
          store = createInitialStore(); store.lang = lang; store.guideStep = 0; commitAndRender();
        }
        return;
      }

      if (target.id === 'btn-recalc') {
        commitAndRender();
        showToast(t(store.lang, 'recalcDoneToast'));
        return;
      }

      if (target.id === 'btn-approve') {
        if (currentEval && currentEval.isApprovable && store.state.sessions.length) {
          store.approvalRecord = createApprovalRecord(
            store.state,
            currentEval,
            store.state.appliedPlanTitle || { ru: 'Проверенная программа', kk: 'Тексерілген бағдарлама' }
          );
          commitAndRender();
          showToast(t(store.lang, 'approvedToast'));
        }
        return;
      }

      if (target.id === 'btn-print-plan') {
        const sheet = document.getElementById('print-plan');
        sheet.innerHTML = buildPrintPlan();
        window.print();
        return;
      }

      if (target.dataset.gotoTab) {
        store.activeTab = target.dataset.gotoTab;
        commitAndRender();
        document.getElementById('tabs-nav').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      if (target.id === 'btn-save-baseline') {
        store.baselineSessions = deepClone(store.state.sessions);
        commitAndRender();
        return;
      }

      if (target.dataset.sim) {
        handleSimulation(target.dataset.sim);
        return;
      }

      if (target.dataset.applyPlan) {
        const plan = currentOpt && currentOpt.plans.find((p) => p.id === target.dataset.applyPlan);
        if (plan) {
          store.state = applyPlanToState(store.state, plan);
          store.timelineView = 'after';
          commitAndRender();
          showToast(t(store.lang, 'appliedToast'));
        }
        return;
      }

      if (target.dataset.timelineView) {
        store.timelineView = target.dataset.timelineView;
        commitAndRender();
        return;
      }

      if (target.dataset.selectSession) {
        store.selectedSessionId = target.dataset.selectSession;
        renderOverview();
        return;
      }

      if (target.id === 'add-session-btn') {
        const idx = store.state.sessions.length + 1;
        const id = 's_' + Date.now().toString(36);
        store.state.sessions.push({
          id,
          title: { ru: `${idx}. Новая встреча`, kk: `${idx}. Жаңа кездесу` },
          start: '12:00',
          end: '12:40',
          roomId: store.state.rooms[0] ? store.state.rooms[0].id : 'room_a',
          resourceIds: [],
          dependsOn: [],
          expectedHeadcount: 10
        });
        commitAndRender();
        return;
      }

      if (target.dataset.deleteSession) {
        const delId = target.dataset.deleteSession;
        store.state.sessions = store.state.sessions.filter((s) => s.id !== delId);
        store.state.sessions.forEach((s) => {
          s.dependsOn = (s.dependsOn || []).filter((d) => d !== delId);
        });
        store.state.participants.forEach((p) => {
          p.sessionIds = (p.sessionIds || []).filter((sid) => sid !== delId);
        });
        commitAndRender();
        return;
      }

      if (target.id === 'add-room-btn') {
        const idx = store.state.rooms.length + 1;
        store.state.rooms.push({
          id: 'room_' + Date.now().toString(36),
          name: { ru: `Зал ${idx}`, kk: `${idx}-зал` },
          stepFreePath: 'unconfirmed',
          noiseLevel: 'low',
          capacity: 15,
          nearRestroom: false
        });
        commitAndRender();
        return;
      }

      if (target.id === 'add-resource-btn') {
        const idx = store.state.resources.length + 1;
        store.state.resources.push({
          id: 'res_' + Date.now().toString(36),
          name: { ru: `Ресурс ${idx}`, kk: `${idx}-ресурс` },
          status: 'unconfirmed',
          exclusive: false,
          quantity: 1
        });
        commitAndRender();
        return;
      }

      if (target.id === 'add-participant-btn') {
        const idx = store.state.participants.length + 1;
        store.state.participants.push({
          id: 'p_' + Date.now().toString(36),
          alias: { ru: `Профиль ${idx} · Новые условия`, kk: `${idx}-профиль · Жаңа шарттар` },
          groupSize: 1,
          sessionIds: store.state.sessions.slice(0, 1).map((s) => s.id),
          requirements: {
            stepFreePath: true,
            accessibleRestroom: true,
            accessibleEntrance: true,
            lowNoise: false,
            minTransitionMin: 10,
            requiredResources: []
          }
        });
        commitAndRender();
        return;
      }

      if (target.dataset.deleteParticipant) {
        const delId = target.dataset.deleteParticipant;
        store.state.participants = store.state.participants.filter((p) => p.id !== delId);
        commitAndRender();
      }
    });

    // Form change delegation (recalculates & invalidates immediately)
    document.getElementById('main-content').addEventListener('change', (e) => {
      const el = e.target;

      if (el.dataset.eventField) {
        const f = el.dataset.eventField;
        if (f === 'title') store.state.event.title = setLocalizedField(store.state.event.title, el.value);
        else if (f === 'defaultBufferMin') store.state.event.defaultBufferMin = el.value === '' ? '' : Number(el.value);
        else store.state.event[f] = el.value;
        commitAndRender({ renderActivePanel: false });
        return;
      }

      if (el.dataset.sessionField) {
        const s = store.state.sessions.find((x) => x.id === el.dataset.sessionId);
        if (!s) return;
        const f = el.dataset.sessionField;
        if (f === 'title') s.title = setLocalizedField(s.title, el.value);
        else if (f === 'expectedHeadcount') s.expectedHeadcount = Number(el.value) || 1;
        else s[f] = el.value;
        commitAndRender();
        return;
      }

      if (el.dataset.sessionDep) {
        const s = store.state.sessions.find((x) => x.id === el.dataset.sessionDep);
        if (!s) return;
        const val = el.value;
        s.dependsOn = el.checked
          ? Array.from(new Set([...(s.dependsOn || []), val]))
          : (s.dependsOn || []).filter((x) => x !== val);
        commitAndRender();
        return;
      }

      if (el.dataset.sessionRes) {
        const s = store.state.sessions.find((x) => x.id === el.dataset.sessionRes);
        if (!s) return;
        const val = el.value;
        s.resourceIds = el.checked
          ? Array.from(new Set([...(s.resourceIds || []), val]))
          : (s.resourceIds || []).filter((x) => x !== val);
        commitAndRender();
        return;
      }

      if (el.dataset.roomField) {
        const r = store.state.rooms.find((x) => x.id === el.dataset.roomId);
        if (!r) return;
        const f = el.dataset.roomField;
        if (f === 'name') r.name = setLocalizedField(r.name, el.value);
        else if (f === 'capacity') r.capacity = Number(el.value) || 0;
        else if (f === 'nearRestroom') r.nearRestroom = el.checked;
        else r[f] = el.value;
        commitAndRender();
        return;
      }

      if (el.dataset.resField) {
        const r = store.state.resources.find((x) => x.id === el.dataset.resId);
        if (!r) return;
        const f = el.dataset.resField;
        if (f === 'name') r.name = setLocalizedField(r.name, el.value);
        else if (f === 'quantity') r.quantity = Number(el.value) || 1;
        else if (f === 'exclusive') r.exclusive = el.checked;
        else r[f] = el.value;
        commitAndRender();
        return;
      }

      if (el.dataset.pField) {
        const p = store.state.participants.find((x) => x.id === el.dataset.pId);
        if (!p) return;
        const f = el.dataset.pField;
        if (f === 'alias') p.alias = setLocalizedField(p.alias, el.value);
        else if (f === 'groupSize') p.groupSize = Number(el.value) || 1;
        commitAndRender();
        return;
      }

      if (el.dataset.pReq) {
        const p = store.state.participants.find((x) => x.id === el.dataset.pId);
        if (!p) return;
        const f = el.dataset.pReq;
        if (f === 'minTransitionMin') p.requirements.minTransitionMin = Number(el.value) || 0;
        else p.requirements[f] = el.checked;
        commitAndRender();
        return;
      }

      if (el.dataset.pSession) {
        const p = store.state.participants.find((x) => x.id === el.dataset.pSession);
        if (!p) return;
        const val = el.value;
        p.sessionIds = el.checked
          ? Array.from(new Set([...(p.sessionIds || []), val]))
          : (p.sessionIds || []).filter((x) => x !== val);
        commitAndRender();
        return;
      }

      if (el.dataset.pReqres) {
        const p = store.state.participants.find((x) => x.id === el.dataset.pReqres);
        if (!p) return;
        const val = el.value;
        const list = p.requirements.requiredResources || [];
        p.requirements.requiredResources = el.checked
          ? Array.from(new Set([...list, val]))
          : list.filter((x) => x !== val);
        commitAndRender();
      }
    });
  }

  // Init
  recalculate();
  renderGlobalChrome();
  renderActiveTabPanel();
  setupEvents();
})();
