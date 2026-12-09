(function (root) {
  'use strict';

  // --- Legacy API preserved for existing tests & scripts ---
  function minutes(s) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s || '')) return NaN;
    const [h, m] = s.split(':').map(Number);
    return h * 60 + m;
  }

  function checkPlan(v) {
    const issues = [];
    const a = minutes(v.start1);
    const b = minutes(v.end1);
    const c = minutes(v.start2);
    const d = minutes(v.end2);
    const gap = Number(v.gap);

    if (
      ![a, b, c, d].every(Number.isFinite) ||
      String(v.gap).trim() === '' ||
      !Number.isInteger(gap) ||
      gap < 0 ||
      gap > 120
    ) {
      issues.push('Укажите корректное время и перерыв от 0 до 120 минут.');
      return issues;
    }
    if (a >= b || c >= d) {
      issues.push('Конец каждой встречи должен быть позже начала.');
    }
    if (!v.toilet) {
      issues.push('Доступный санузел не подтверждён: проверьте его на месте и сообщите семье результат до приглашения.');
    }
    for (const [num, room] of [
      [1, v.room1],
      [2, v.room2]
    ]) {
      if (!['hall', 'studio'].includes(room)) {
        issues.push(`Для встречи ${num} выбрано неизвестное помещение.`);
      } else if (!v[room]) {
        issues.push(
          `Для встречи ${num} не подтверждён доступный путь в помещение ${
            room === 'hall' ? 'Зал А' : 'Студия Б'
          }. Проверьте маршрут на месте или выберите проверенное помещение до сообщения семье.`
        );
      }
    }
    if (a < b && c < d) {
      if (Math.max(a, c) < Math.min(b, d)) {
        issues.push('Встречи пересекаются по времени. Измените начало или конец до публикации программы.');
      } else if (Math.max(a, c) - Math.min(b, d) < gap) {
        issues.push(
          `Перерыв между встречами меньше ${gap} минут. Сдвиньте вторую встречу или уменьшите программу после проверки реального времени перехода.`
        );
      }
    }
    return issues;
  }

  // --- BIRGE Deterministic Optimization & Verification Engine ---
  const VALID_STATUSES = ['confirmed', 'unconfirmed', 'unavailable'];
  const DAY_START_MIN = 8 * 60;
  const DAY_END_MIN = 21 * 60;

  function normalizeStatus(val) {
    if (val === 'confirmed') return 'confirmed';
    if (val === 'unavailable') return 'unavailable';
    return 'unconfirmed'; // Unknown, null, undefined, or unrecognized values are strictly unconfirmed
  }

  function formatMinutes(total) {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(total)));
    const h = String(Math.floor(clamped / 60)).padStart(2, '0');
    const m = String(clamped % 60).padStart(2, '0');
    return `${h}:${m}`;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function localizedText(val, lang) {
    if (val == null) return '';
    if (typeof val === 'string') return val;
    return val[lang] || val.ru || val.kk || '';
  }

  function createDefaultState() {
    return {
      version: 2,
      event: {
        title: {
          ru: 'Инклюзивный день науки и творчества',
          kk: 'Инклюзивті ғылым және шығармашылық күні'
        },
        date: '2026-12-12',
        defaultBufferMin: 10,
        entranceStatus: 'confirmed',
        restroomStatus: 'confirmed',
        evacuationStatus: 'confirmed'
      },
      rooms: [
        {
          id: 'room_a',
          name: { ru: 'Зал А · 1 этаж', kk: 'А залы · 1-қабат' },
          stepFreePath: 'confirmed',
          noiseLevel: 'medium',
          capacity: 20,
          nearRestroom: true
        },
        {
          id: 'room_b',
          name: { ru: 'Студия Б · 2 этаж', kk: 'Б студиясы · 2-қабат' },
          stepFreePath: 'unconfirmed',
          noiseLevel: 'low',
          capacity: 14,
          nearRestroom: false
        },
        {
          id: 'room_c',
          name: { ru: 'Тихий зал В · 1 этаж', kk: 'В тыныш залы · 1-қабат' },
          stepFreePath: 'confirmed',
          noiseLevel: 'low',
          capacity: 16,
          nearRestroom: true
        }
      ],
      resources: [
        {
          id: 'res_quiet',
          name: { ru: 'Тихая зона разгрузки', kk: 'Тыныш демалыс аймағы' },
          status: 'confirmed',
          exclusive: false,
          quantity: 2
        },
        {
          id: 'res_fm',
          name: { ru: 'FM-система и субтитры', kk: 'FM-жүйе және субтитрлер' },
          status: 'confirmed',
          exclusive: true,
          quantity: 1
        },
        {
          id: 'res_visual',
          name: { ru: 'Визуальное расписание', kk: 'Көрнекі кесте' },
          status: 'confirmed',
          exclusive: false,
          quantity: 3
        },
        {
          id: 'res_assistant',
          name: { ru: 'Сопровождающий тьютор', kk: 'Сүйемелдеуші тьютор' },
          status: 'confirmed',
          exclusive: true,
          quantity: 1
        }
      ],
      participants: [
        {
          id: 'p1',
          alias: {
            ru: 'Профиль А · Безбарьерный маршрут',
            kk: 'А профилі · Кедергісіз бағыт'
          },
          groupSize: 1,
          sessionIds: ['s1', 's2'],
          requirements: {
            stepFreePath: true,
            accessibleRestroom: true,
            accessibleEntrance: true,
            lowNoise: false,
            minTransitionMin: 15,
            requiredResources: []
          }
        },
        {
          id: 'p2',
          alias: {
            ru: 'Профиль Б · Сенсорный комфорт',
            kk: 'Б профилі · Сенсорлық жайлылық'
          },
          groupSize: 1,
          sessionIds: ['s1', 's3'],
          requirements: {
            stepFreePath: false,
            accessibleRestroom: true,
            accessibleEntrance: true,
            lowNoise: true,
            minTransitionMin: 15,
            requiredResources: ['res_quiet', 'res_visual']
          }
        },
        {
          id: 'p3',
          alias: {
            ru: 'Профиль В · Слуховая поддержка',
            kk: 'В профилі · Естуді қолдау'
          },
          groupSize: 1,
          sessionIds: ['s2', 's3'],
          requirements: {
            stepFreePath: false,
            accessibleRestroom: true,
            accessibleEntrance: false,
            lowNoise: false,
            minTransitionMin: 10,
            requiredResources: ['res_fm']
          }
        },
        {
          id: 'p4',
          alias: {
            ru: 'Профиль Г · Поддержка тьютора',
            kk: 'Г профилі · Тьютор қолдауы'
          },
          groupSize: 1,
          sessionIds: ['s1', 's2'],
          requirements: {
            stepFreePath: true,
            accessibleRestroom: true,
            accessibleEntrance: true,
            lowNoise: false,
            minTransitionMin: 15,
            requiredResources: ['res_assistant']
          }
        }
      ],
      sessions: [
        {
          id: 's1',
          title: {
            ru: '1. Открытие и командная игра',
            kk: '1. Ашылу және командалық ойын'
          },
          start: '10:00',
          end: '10:40',
          roomId: 'room_a',
          resourceIds: ['res_visual'],
          dependsOn: [],
          expectedHeadcount: 14,
          lockedTime: false,
          lockedRoom: false
        },
        {
          id: 's2',
          title: {
            ru: '2. Робототехника и конструирование',
            kk: '2. Робототехника және құрастыру'
          },
          start: '10:45',
          end: '11:25',
          roomId: 'room_b',
          resourceIds: ['res_fm', 'res_assistant'],
          dependsOn: ['s1'],
          expectedHeadcount: 12,
          lockedTime: false,
          lockedRoom: false
        },
        {
          id: 's3',
          title: {
            ru: '3. Творческая мастерская',
            kk: '3. Шығармашылық шеберхана'
          },
          start: '11:00',
          end: '11:40',
          roomId: 'room_c',
          resourceIds: ['res_quiet', 'res_fm'],
          dependsOn: ['s1'],
          expectedHeadcount: 12,
          lockedTime: false,
          lockedRoom: false
        }
      ]
    };
  }

  function detectDependencyCycle(sessions) {
    const byId = new Map(sessions.map((s) => [s.id, s]));
    const color = new Map(); // 0=unvisited, 1=visiting, 2=done
    const cycleNodes = [];

    function dfs(id) {
      color.set(id, 1);
      const s = byId.get(id);
      if (s && Array.isArray(s.dependsOn)) {
        for (const depId of s.dependsOn) {
          if (!byId.has(depId)) continue;
          const c = color.get(depId) || 0;
          if (c === 1) {
            cycleNodes.push(id, depId);
            return true;
          }
          if (c === 0 && dfs(depId)) return true;
        }
      }
      color.set(id, 2);
      return false;
    }

    for (const s of sessions) {
      if ((color.get(s.id) || 0) === 0) {
        if (dfs(s.id)) return cycleNodes;
      }
    }
    return null;
  }

  function topologicalOrder(sessions) {
    const byId = new Map(sessions.map((s) => [s.id, s]));
    const indeg = new Map(sessions.map((s) => [s.id, 0]));
    const adj = new Map(sessions.map((s) => [s.id, []]));

    for (const s of sessions) {
      for (const depId of s.dependsOn || []) {
        if (byId.has(depId) && depId !== s.id) {
          adj.get(depId).push(s.id);
          indeg.set(s.id, (indeg.get(s.id) || 0) + 1);
        }
      }
    }

    const queue = sessions
      .filter((s) => (indeg.get(s.id) || 0) === 0)
      .sort((a, b) => {
        const ma = minutes(a.start);
        const mb = minutes(b.start);
        if (Number.isFinite(ma) && Number.isFinite(mb) && ma !== mb) return ma - mb;
        return a.id.localeCompare(b.id);
      });

    const result = [];
    while (queue.length > 0) {
      const curr = queue.shift();
      result.push(curr);
      for (const nextId of adj.get(curr.id) || []) {
        indeg.set(nextId, indeg.get(nextId) - 1);
        if (indeg.get(nextId) === 0) {
          queue.push(byId.get(nextId));
          queue.sort((a, b) => {
            const ma = minutes(a.start);
            const mb = minutes(b.start);
            if (Number.isFinite(ma) && Number.isFinite(mb) && ma !== mb) return ma - mb;
            return a.id.localeCompare(b.id);
          });
        }
      }
    }
    return result.length === sessions.length ? result : null;
  }

  function statusLabel(status, lang) {
    const s = normalizeStatus(status);
    if (lang === 'kk') {
      if (s === 'confirmed') return 'Расталды';
      if (s === 'unavailable') return 'Қолжетімсіз';
      return 'Расталмаған';
    }
    if (s === 'confirmed') return 'Подтверждён';
    if (s === 'unavailable') return 'Недоступен';
    return 'Не подтверждён';
  }

  function makeBarrier(params) {
    return {
      id: params.id,
      code: params.code,
      category: params.category, // 'venue' | 'room' | 'time' | 'resource' | 'dependency' | 'capacity'
      severity: params.severity || 'blocking',
      participantIds: params.participantIds || [],
      sessionIds: params.sessionIds || [],
      targetId: params.targetId || null,
      message: params.message,
      remediation: params.remediation
    };
  }

  function evaluateState(state) {
    const barriers = [];
    const event = (state && state.event) || {};
    const rooms = Array.isArray(state && state.rooms) ? state.rooms : [];
    const resources = Array.isArray(state && state.resources) ? state.resources : [];
    const participants = Array.isArray(state && state.participants) ? state.participants : [];
    const sessions = Array.isArray(state && state.sessions) ? state.sessions : [];

    const roomMap = new Map(rooms.map((r) => [r.id, r]));
    const resourceMap = new Map(resources.map((r) => [r.id, r]));
    const sessionMap = new Map(sessions.map((s) => [s.id, s]));

    const bufferRaw = event.defaultBufferMin;
    const defaultBuffer =
      bufferRaw === '' || bufferRaw === null || bufferRaw === undefined ? NaN : Number(bufferRaw);
    const validBuffer = Number.isInteger(defaultBuffer) && defaultBuffer >= 0 && defaultBuffer <= 120;

    if (!validBuffer) {
      barriers.push(
        makeBarrier({
          id: 'event_buffer_invalid',
          code: 'INVALID_EVENT_BUFFER',
          category: 'time',
          message: {
            ru: 'Некорректный минимальный перерыв мероприятия (допустимо от 0 до 120 минут).',
            kk: 'Іс-шараның ең аз үзіліс уақыты қате (0-ден 120 минутқа дейін).'
          },
          remediation: {
            ru: 'Укажите целое число минут от 0 до 120 в настройках мероприятия.',
            kk: 'Іс-шара баптауларында 0-ден 120-ға дейінгі бүтін санды көрсетіңіз.'
          }
        })
      );
    }

    const effectiveDefaultBuffer = validBuffer ? defaultBuffer : 10;

    // 1. Venue-level mandatory checks (never skipped, unknown treated as unconfirmed)
    const needEntrance = participants.filter((p) => p.requirements && p.requirements.accessibleEntrance);
    const entranceStatus = normalizeStatus(event.entranceStatus);
    if (needEntrance.length > 0 && entranceStatus !== 'confirmed') {
      barriers.push(
        makeBarrier({
          id: 'venue_entrance',
          code: entranceStatus === 'unavailable' ? 'VENUE_ENTRANCE_UNAVAILABLE' : 'VENUE_ENTRANCE_UNCONFIRMED',
          category: 'venue',
          participantIds: needEntrance.map((p) => p.id),
          message: {
            ru: `Вход без порогов и ступеней имеет статус «${statusLabel(entranceStatus, 'ru')}». Затрагивает участников: ${needEntrance.length}.`,
            kk: `Табалдырықсыз және баспалдақсыз кіру мәртебесі: «${statusLabel(entranceStatus, 'kk')}». Қатысушылар саны: ${needEntrance.length}.`
          },
          remediation: {
            ru: 'Проверьте входную группу на месте (пандус/ширина проёма) и подтвердите доступный вход.',
            kk: 'Кіреберісті (пандус/есік ені) орнында тексеріп, қолжетімді кіруді растаңыз.'
          }
        })
      );
    }

    const needRestroom = participants.filter((p) => p.requirements && p.requirements.accessibleRestroom);
    const restroomStatus = normalizeStatus(event.restroomStatus);
    if (needRestroom.length > 0 && restroomStatus !== 'confirmed') {
      barriers.push(
        makeBarrier({
          id: 'venue_restroom',
          code: restroomStatus === 'unavailable' ? 'VENUE_RESTROOM_UNAVAILABLE' : 'VENUE_RESTROOM_UNCONFIRMED',
          category: 'venue',
          participantIds: needRestroom.map((p) => p.id),
          message: {
            ru: `Доступный санузел имеет статус «${statusLabel(restroomStatus, 'ru')}». Обязательное требование для ${needRestroom.length} профилей.`,
            kk: `Қолжетімді дәретхана мәртебесі: «${statusLabel(restroomStatus, 'kk')}». ${needRestroom.length} профиль үшін міндетті талап.`
          },
          remediation: {
            ru: 'Осмотрите санузел на объекте и подтвердите статус до приглашения семей.',
            kk: 'Нысандағы дәретхананы тексеріп, отбасыларды шақырғанға дейін мәртебесін растаңыз.'
          }
        })
      );
    }

    const evacuationStatus = normalizeStatus(event.evacuationStatus);
    if (participants.length > 0 && evacuationStatus !== 'confirmed') {
      barriers.push(
        makeBarrier({
          id: 'venue_evacuation',
          code: evacuationStatus === 'unavailable' ? 'VENUE_EVACUATION_UNAVAILABLE' : 'VENUE_EVACUATION_UNCONFIRMED',
          category: 'venue',
          participantIds: participants.map((p) => p.id),
          message: {
            ru: `План безопасной эвакуации имеет статус «${statusLabel(evacuationStatus, 'ru')}».`,
            kk: `Қауіпсіз эвакуация жоспарының мәртебесі: «${statusLabel(evacuationStatus, 'kk')}».`
          },
          remediation: {
            ru: 'Проверьте пути эвакуации и отметьте подтверждение организатора.',
            kk: 'Эвакуация жолдарын тексеріп, ұйымдастырушы растауын белгілеңіз.'
          }
        })
      );
    }

    // 2. Session validity, room capacity & attendance mapping
    const sessionTimes = new Map();
    const sessionAttendees = new Map(sessions.map((s) => [s.id, []]));
    for (const p of participants) {
      for (const sid of p.sessionIds || []) {
        if (sessionAttendees.has(sid)) {
          sessionAttendees.get(sid).push(p);
        }
      }
    }

    for (const s of sessions) {
      const startMin = minutes(s.start);
      const endMin = minutes(s.end);
      if (!Number.isFinite(startMin) || !Number.isFinite(endMin)) {
        barriers.push(
          makeBarrier({
            id: `time_invalid_${s.id}`,
            code: 'INVALID_SESSION_TIME',
            category: 'time',
            sessionIds: [s.id],
            participantIds: (sessionAttendees.get(s.id) || []).map((p) => p.id),
            message: {
              ru: `Во встрече «${localizedText(s.title, 'ru')}» указано некорректное время.`,
              kk: `«${localizedText(s.title, 'kk')}» кездесуінде уақыт қате көрсетілген.`
            },
            remediation: {
              ru: 'Задайте время начала и окончания в формате ЧЧ:ММ.',
              kk: 'Басталу және аяқталу уақытын СС:ММ форматында көрсетіңіз.'
            }
          })
        );
      } else if (startMin >= endMin) {
        barriers.push(
          makeBarrier({
            id: `time_order_${s.id}`,
            code: 'SESSION_END_BEFORE_START',
            category: 'time',
            sessionIds: [s.id],
            participantIds: (sessionAttendees.get(s.id) || []).map((p) => p.id),
            message: {
              ru: `Во встрече «${localizedText(s.title, 'ru')}» окончание (${s.end}) раньше или равно началу (${s.start}).`,
              kk: `«${localizedText(s.title, 'kk')}» кездесуінің аяқталуы (${s.end}) басталуынан (${s.start}) ерте немесе тең.`
            },
            remediation: {
              ru: 'Установите время окончания позже времени начала.',
              kk: 'Аяқталу уақытын басталу уақытынан кейінге орнатыңыз.'
            }
          })
        );
      } else {
        sessionTimes.set(s.id, { start: startMin, end: endMin, duration: endMin - startMin });
      }

      const room = roomMap.get(s.roomId);
      const attendees = sessionAttendees.get(s.id) || [];
      const attendeeLoad = attendees.reduce((acc, p) => acc + Math.max(1, Number(p.groupSize) || 1), 0);
      const effectiveHeadcount = Math.max(Number(s.expectedHeadcount) || 0, attendeeLoad);

      if (!room) {
        barriers.push(
          makeBarrier({
            id: `room_missing_${s.id}`,
            code: 'UNKNOWN_ROOM',
            category: 'room',
            sessionIds: [s.id],
            participantIds: attendees.map((p) => p.id),
            message: {
              ru: `Для встречи «${localizedText(s.title, 'ru')}» выбрано неизвестное помещение.`,
              kk: `«${localizedText(s.title, 'kk')}» кездесуіне белгісіз бөлме таңдалған.`
            },
            remediation: {
              ru: 'Выберите доступное помещение из списка.',
              kk: 'Тізімнен қолжетімді бөлмені таңдаңыз.'
            }
          })
        );
      } else {
        const cap = Number(room.capacity);
        if (!Number.isFinite(cap) || cap <= 0 || effectiveHeadcount > cap) {
          barriers.push(
            makeBarrier({
              id: `room_cap_${s.id}`,
              code: 'ROOM_CAPACITY_EXCEEDED',
              category: 'capacity',
              sessionIds: [s.id],
              targetId: room.id,
              participantIds: attendees.map((p) => p.id),
              message: {
                ru: `Встреча «${localizedText(s.title, 'ru')}» (${effectiveHeadcount} чел.) превышает вместимость «${localizedText(room.name, 'ru')}» (${Number.isFinite(cap) ? cap : 0}).`,
                kk: `«${localizedText(s.title, 'kk')}» кездесуі (${effectiveHeadcount} адам) «${localizedText(room.name, 'kk')}» сыйымдылығынан (${Number.isFinite(cap) ? cap : 0}) асады.`
              },
              remediation: {
                ru: 'Перенесите встречу в более просторный зал или уменьшите размер группы.',
                kk: 'Кездесуді кеңірек залға ауыстырыңыз немесе топ санын азайтыңыз.'
              }
            })
          );
        }
      }
    }

    // 3. Same-room overlap and room turnaround buffer
    for (let i = 0; i < sessions.length; i++) {
      for (let j = i + 1; j < sessions.length; j++) {
        const a = sessions[i];
        const b = sessions[j];
        if (!a.roomId || a.roomId !== b.roomId) continue;
        const ta = sessionTimes.get(a.id);
        const tb = sessionTimes.get(b.id);
        if (!ta || !tb) continue;
        const room = roomMap.get(a.roomId);
        const roomRu = room ? localizedText(room.name, 'ru') : a.roomId;
        const roomKk = room ? localizedText(room.name, 'kk') : a.roomId;
        const combinedAttendees = Array.from(
          new Set([
            ...(sessionAttendees.get(a.id) || []).map((p) => p.id),
            ...(sessionAttendees.get(b.id) || []).map((p) => p.id)
          ])
        );

        if (Math.max(ta.start, tb.start) < Math.min(ta.end, tb.end)) {
          barriers.push(
            makeBarrier({
              id: `room_overlap_${a.id}_${b.id}`,
              code: 'ROOM_OVERLAP',
              category: 'room',
              sessionIds: [a.id, b.id],
              targetId: a.roomId,
              participantIds: combinedAttendees,
              message: {
                ru: `Встречи «${localizedText(a.title, 'ru')}» и «${localizedText(b.title, 'ru')}» пересекаются в помещении «${roomRu}».`,
                kk: `«${localizedText(a.title, 'kk')}» және «${localizedText(b.title, 'kk')}» кездесулері «${roomKk}» бөлмесінде уақыт бойынша қабаттасады.`
              },
              remediation: {
                ru: 'Разведите встречи по времени или перенесите одну из них в другой подходящий зал.',
                kk: 'Кездесулердің уақытын бөліңіз немесе біреуін басқа қолайлы залға ауыстырыңыз.'
              }
            })
          );
        } else {
          const gap = Math.max(ta.start, tb.start) - Math.min(ta.end, tb.end);
          if (gap < effectiveDefaultBuffer) {
            barriers.push(
              makeBarrier({
                id: `room_gap_${a.id}_${b.id}`,
                code: 'ROOM_BUFFER_SHORT',
                category: 'time',
                sessionIds: [a.id, b.id],
                targetId: a.roomId,
                participantIds: combinedAttendees,
                message: {
                  ru: `Перерыв в помещении «${roomRu}» между «${localizedText(a.title, 'ru')}» и «${localizedText(b.title, 'ru')}» составляет ${gap} мин (требуется ${effectiveDefaultBuffer} мин).`,
                  kk: `«${roomKk}» бөлмесіндегі «${localizedText(a.title, 'kk')}» мен «${localizedText(b.title, 'kk')}» арасындағы үзіліс ${gap} мин (кемінде ${effectiveDefaultBuffer} мин қажет).`
                },
                remediation: {
                  ru: `Увеличьте интервал между встречами до ${effectiveDefaultBuffer} мин или перенесите встречу в другой зал.`,
                  kk: `Кездесулер арасындағы үзілісті ${effectiveDefaultBuffer} минутқа дейін ұзартыңыз немесе басқа залға ауыстырыңыз.`
                }
              })
            );
          }
        }
      }
    }

    // 4. Dependencies (cycles + ordering + dependency buffer)
    const cycle = detectDependencyCycle(sessions);
    if (cycle) {
      barriers.push(
        makeBarrier({
          id: 'dep_cycle',
          code: 'DEPENDENCY_CYCLE',
          category: 'dependency',
          sessionIds: Array.from(new Set(cycle)),
          message: {
            ru: 'Обнаружена циклическая зависимость между встречами программы.',
            kk: 'Бағдарлама кездесулері арасында циклдік тәуелділік анықталды.'
          },
          remediation: {
            ru: 'Удалите взаимную зависимость в расписании встреч.',
            kk: 'Кездесулер кестесіндегі өзара тәуелділікті алып тастаңыз.'
          }
        })
      );
    }

    for (const s of sessions) {
      const ts = sessionTimes.get(s.id);
      for (const depId of s.dependsOn || []) {
        const dep = sessionMap.get(depId);
        if (!dep) {
          barriers.push(
            makeBarrier({
              id: `dep_missing_${s.id}_${depId}`,
              code: 'DEPENDENCY_MISSING',
              category: 'dependency',
              sessionIds: [s.id],
              message: {
                ru: `Встреча «${localizedText(s.title, 'ru')}» зависит от несуществующей встречи (${depId}).`,
                kk: `«${localizedText(s.title, 'kk')}» кездесуі табылмаған кездесуге (${depId}) тәуелді.`
              },
              remediation: {
                ru: 'Обновите зависимости встречи.',
                kk: 'Кездесу тәуелділіктерін жаңартыңыз.'
              }
            })
          );
          continue;
        }
        const td = sessionTimes.get(dep.id);
        if (!ts || !td) continue;
        const attendees = Array.from(
          new Set([
            ...(sessionAttendees.get(s.id) || []).map((p) => p.id),
            ...(sessionAttendees.get(dep.id) || []).map((p) => p.id)
          ])
        );
        if (ts.start < td.end) {
          barriers.push(
            makeBarrier({
              id: `dep_order_${dep.id}_${s.id}`,
              code: 'DEPENDENCY_ORDER',
              category: 'dependency',
              sessionIds: [dep.id, s.id],
              participantIds: attendees,
              message: {
                ru: `Нарушена зависимость: «${localizedText(s.title, 'ru')}» (${s.start}) начинается до завершения «${localizedText(dep.title, 'ru')}» (${dep.end}).`,
                kk: `Тәуелділік бұзылды: «${localizedText(s.title, 'kk')}» (${s.start}) «${localizedText(dep.title, 'kk')}» (${dep.end}) аяқталмай басталады.`
              },
              remediation: {
                ru: `Сдвиньте «${localizedText(s.title, 'ru')}» после ${formatMinutes(td.end + effectiveDefaultBuffer)}.`,
                kk: `«${localizedText(s.title, 'kk')}» кездесуін ${formatMinutes(td.end + effectiveDefaultBuffer)} кейінге жылжытыңыз.`
              }
            })
          );
        } else if (ts.start - td.end < effectiveDefaultBuffer) {
          barriers.push(
            makeBarrier({
              id: `dep_gap_${dep.id}_${s.id}`,
              code: 'DEPENDENCY_BUFFER_SHORT',
              category: 'dependency',
              sessionIds: [dep.id, s.id],
              participantIds: attendees,
              message: {
                ru: `Между зависимыми встречами «${localizedText(dep.title, 'ru')}» и «${localizedText(s.title, 'ru')}» перерыв ${ts.start - td.end} мин (нужно ${effectiveDefaultBuffer} мин).`,
                kk: `Тәуелді «${localizedText(dep.title, 'kk')}» және «${localizedText(s.title, 'kk')}» кездесулері арасындағы үзіліс ${ts.start - td.end} мин (${effectiveDefaultBuffer} мин қажет).`
              },
              remediation: {
                ru: `Сдвиньте начало «${localizedText(s.title, 'ru')}» минимум на ${formatMinutes(td.end + effectiveDefaultBuffer)}.`,
                kk: `«${localizedText(s.title, 'kk')}» басталуын кемінде ${formatMinutes(td.end + effectiveDefaultBuffer)} уақытына жылжытыңыз.`
              }
            })
          );
        }
      }
    }

    // 5. Resource confirmation & concurrent exclusivity checks
    for (const s of sessions) {
      const attendees = sessionAttendees.get(s.id) || [];
      for (const resId of s.resourceIds || []) {
        const res = resourceMap.get(resId);
        if (!res) {
          barriers.push(
            makeBarrier({
              id: `res_unknown_${s.id}_${resId}`,
              code: 'UNKNOWN_RESOURCE',
              category: 'resource',
              sessionIds: [s.id],
              targetId: resId,
              participantIds: attendees.map((p) => p.id),
              message: {
                ru: `Во встрече «${localizedText(s.title, 'ru')}» указан неизвестный ресурс (${resId}).`,
                kk: `«${localizedText(s.title, 'kk')}» кездесуінде белгісіз ресурс (${resId}) көрсетілген.`
              },
              remediation: {
                ru: 'Замените или удалите несуществующий ресурс.',
                kk: 'Жоқ ресурсты ауыстырыңыз немесе өшіріңіз.'
              }
            })
          );
          continue;
        }
        const st = normalizeStatus(res.status);
        if (st !== 'confirmed') {
          barriers.push(
            makeBarrier({
              id: `res_status_${s.id}_${res.id}`,
              code: st === 'unavailable' ? 'RESOURCE_UNAVAILABLE' : 'RESOURCE_UNCONFIRMED',
              category: 'resource',
              sessionIds: [s.id],
              targetId: res.id,
              participantIds: attendees.map((p) => p.id),
              message: {
                ru: `Ресурс «${localizedText(res.name, 'ru')}» во встрече «${localizedText(s.title, 'ru')}» имеет статус «${statusLabel(st, 'ru')}».`,
                kk: `«${localizedText(s.title, 'kk')}» кездесуіндегі «${localizedText(res.name, 'kk')}» ресурсының мәртебесі: «${statusLabel(st, 'kk')}».`
              },
              remediation: {
                ru: 'Проверьте наличие ресурса и подтвердите его готовность до мероприятия.',
                kk: 'Ресурстың бар-жоғын тексеріп, іс-шараға дейін дайындығын растаңыз.'
              }
            })
          );
        }
      }
    }

    // Check concurrent usage of resources across overlapping sessions
    for (const res of resources) {
      const cap = res.exclusive ? 1 : Math.max(1, Number(res.quantity) || 1);
      const usingSessions = sessions.filter((s) => (s.resourceIds || []).includes(res.id) && sessionTimes.has(s.id));
      if (usingSessions.length <= cap) continue;

      // Sweep line over session start/end intervals
      const points = [];
      for (const s of usingSessions) {
        const t = sessionTimes.get(s.id);
        points.push({ min: t.start, type: 1, sid: s.id });
        points.push({ min: t.end, type: -1, sid: s.id });
      }
      points.sort((a, b) => (a.min !== b.min ? a.min - b.min : a.type - b.type));

      const active = new Set();
      let reportedConflict = false;
      for (const pt of points) {
        if (pt.type === 1) {
          active.add(pt.sid);
          if (active.size > cap && !reportedConflict) {
            reportedConflict = true;
            const conflictIds = Array.from(active);
            const namesRu = conflictIds.map((id) => `«${localizedText(sessionMap.get(id).title, 'ru')}»`).join(' и ');
            const namesKk = conflictIds.map((id) => `«${localizedText(sessionMap.get(id).title, 'kk')}»`).join(' және ');
            const affectedP = Array.from(
              new Set(conflictIds.flatMap((id) => (sessionAttendees.get(id) || []).map((p) => p.id)))
            );
            barriers.push(
              makeBarrier({
                id: `res_conflict_${res.id}_${conflictIds.join('_')}`,
                code: 'RESOURCE_CONFLICT',
                category: 'resource',
                sessionIds: conflictIds,
                targetId: res.id,
                participantIds: affectedP,
                message: {
                  ru: `Конфликт ресурса «${localizedText(res.name, 'ru')}» (доступно ед.: ${cap}): одновременно требуется на ${namesRu}.`,
                  kk: `«${localizedText(res.name, 'kk')}» ресурсы бойынша қақтығыс (қолжетімді саны: ${cap}): ${namesKk} кездесулеріне бір уақытта қажет.`
                },
                remediation: {
                  ru: 'Разведите конфликтующие встречи по времени или увеличьте количество подтверждённых ресурсов.',
                  kk: 'Қақтығысатын кездесулерді уақыт бойынша бөліңіз немесе расталған ресурстар санын көбейтіңіз.'
                }
              })
            );
          }
        } else {
          active.delete(pt.sid);
        }
      }
    }

    // 6. Participant-by-participant mandatory checks (NEVER exclude any participant)
    for (const p of participants) {
      const req = p.requirements || {};
      const pNameRu = localizedText(p.alias, 'ru');
      const pNameKk = localizedText(p.alias, 'kk');

      const attended = (p.sessionIds || [])
        .map((sid) => sessionMap.get(sid))
        .filter(Boolean);

      for (const s of attended) {
        const room = roomMap.get(s.roomId);
        const sRu = localizedText(s.title, 'ru');
        const sKk = localizedText(s.title, 'kk');

        if (room && req.stepFreePath) {
          const st = normalizeStatus(room.stepFreePath);
          if (st !== 'confirmed') {
            barriers.push(
              makeBarrier({
                id: `p_stepfree_${p.id}_${s.id}`,
                code: st === 'unavailable' ? 'PARTICIPANT_STEP_FREE_UNAVAILABLE' : 'PARTICIPANT_STEP_FREE_UNCONFIRMED',
                category: 'room',
                participantIds: [p.id],
                sessionIds: [s.id],
                targetId: room.id,
                message: {
                  ru: `${pNameRu}: для встречи «${sRu}» помещение «${localizedText(room.name, 'ru')}» имеет статус безбарьерного пути «${statusLabel(st, 'ru')}».`,
                  kk: `${pNameKk}: «${sRu}» кездесуі өтетін «${localizedText(room.name, 'kk')}» бөлмесінің кедергісіз бағыт мәртебесі: «${statusLabel(st, 'kk')}».`
                },
                remediation: {
                  ru: 'Перенесите встречу в помещение с подтверждённым безбарьерным путём или проверьте маршрут на месте.',
                  kk: 'Кездесуді кедергісіз бағыты расталған бөлмеге ауыстырыңыз немесе бағытты орнында тексеріңіз.'
                }
              })
            );
          }
        }

        if (room && req.lowNoise && room.noiseLevel !== 'low') {
          barriers.push(
            makeBarrier({
              id: `p_noise_${p.id}_${s.id}`,
              code: 'PARTICIPANT_NOISE_BARRIER',
              category: 'room',
              participantIds: [p.id],
              sessionIds: [s.id],
              targetId: room.id,
              message: {
                ru: `${pNameRu}: требуется тихая среда, но в «${localizedText(room.name, 'ru')}» (встреча «${sRu}») уровень шума не низкий.`,
                kk: `${pNameKk}: тыныш орта қажет, бірақ «${localizedText(room.name, 'kk')}» бөлмесінде («${sKk}») шу деңгейі төмен емес.`
              },
              remediation: {
                ru: 'Перенесите встречу в помещение с низким уровнем шума.',
                kk: 'Кездесуді шу деңгейі төмен бөлмеге ауыстырыңыз.'
              }
            })
          );
        }

        for (const resId of req.requiredResources || []) {
          const res = resourceMap.get(resId);
          const resRu = res ? localizedText(res.name, 'ru') : resId;
          const resKk = res ? localizedText(res.name, 'kk') : resId;
          if (!(s.resourceIds || []).includes(resId)) {
            barriers.push(
              makeBarrier({
                id: `p_res_missing_${p.id}_${s.id}_${resId}`,
                code: 'PARTICIPANT_RESOURCE_NOT_ASSIGNED',
                category: 'resource',
                participantIds: [p.id],
                sessionIds: [s.id],
                targetId: resId,
                message: {
                  ru: `${pNameRu}: для встречи «${sRu}» не назначен обязательный ресурс «${resRu}».`,
                  kk: `${pNameKk}: «${sRu}» кездесуіне міндетті «${resRu}» ресурсы тағайындалмаған.`
                },
                remediation: {
                  ru: `Добавьте подтверждённый ресурс «${resRu}» во встречу «${sRu}».`,
                  kk: `«${sKk}» кездесуіне расталған «${resRu}» ресурсын қосыңыз.`
                }
              })
            );
          } else if (res && normalizeStatus(res.status) !== 'confirmed') {
            // Avoid duplicate identical barrier if resource status already reported on session,
            // wait: keep participant attribution clear by enriching or adding participant-specific barrier?
            // Let's attach participantIds to the session resource barrier above! That was already done via sessionAttendees.
          }
        }
      }

      // Check transitions & overlaps between every pair of sessions attended by this participant
      const timed = attended
        .filter((s) => sessionTimes.has(s.id))
        .map((s) => ({ session: s, time: sessionTimes.get(s.id) }))
        .sort((a, b) => (a.time.start !== b.time.start ? a.time.start - b.time.start : a.session.id.localeCompare(b.session.id)));

      const pTransition = Math.max(effectiveDefaultBuffer, Number(req.minTransitionMin) || 0);
      for (let i = 0; i < timed.length - 1; i++) {
        const prev = timed[i];
        const next = timed[i + 1];
        if (next.time.start < prev.time.end) {
          barriers.push(
            makeBarrier({
              id: `p_overlap_${p.id}_${prev.session.id}_${next.session.id}`,
              code: 'PARTICIPANT_TIME_OVERLAP',
              category: 'time',
              participantIds: [p.id],
              sessionIds: [prev.session.id, next.session.id],
              message: {
                ru: `${pNameRu}: встречи «${localizedText(prev.session.title, 'ru')}» и «${localizedText(next.session.title, 'ru')}» пересекаются по времени.`,
                kk: `${pNameKk}: «${localizedText(prev.session.title, 'kk')}» және «${localizedText(next.session.title, 'kk')}» кездесулері уақыт бойынша қабаттасады.`
              },
              remediation: {
                ru: `Разведите встречи по времени с перерывом не менее ${pTransition} мин.`,
                kk: `Кездесулерді кемінде ${pTransition} мин үзіліспен бөліңіз.`
              }
            })
          );
        } else {
          const gap = next.time.start - prev.time.end;
          if (gap < pTransition) {
            barriers.push(
              makeBarrier({
                id: `p_gap_${p.id}_${prev.session.id}_${next.session.id}`,
                code: 'PARTICIPANT_TRANSITION_SHORT',
                category: 'time',
                participantIds: [p.id],
                sessionIds: [prev.session.id, next.session.id],
                message: {
                  ru: `${pNameRu}: перерыв между «${localizedText(prev.session.title, 'ru')}» и «${localizedText(next.session.title, 'ru')}» составляет ${gap} мин (требуется ${pTransition} мин).`,
                  kk: `${pNameKk}: «${localizedText(prev.session.title, 'kk')}» мен «${localizedText(next.session.title, 'kk')}» арасындағы үзіліс ${gap} мин (${pTransition} мин қажет).`
                },
                remediation: {
                  ru: `Сдвиньте «${localizedText(next.session.title, 'ru')}» минимум на ${formatMinutes(prev.time.end + pTransition)}.`,
                  kk: `«${localizedText(next.session.title, 'kk')}» кездесуін кемінде ${formatMinutes(prev.time.end + pTransition)} уақытына жылжытыңыз.`
                }
              })
            );
          }
        }
      }
    }

    // Aggregate per-participant & per-session summaries
    const participantStatuses = participants.map((p) => {
      const pBarriers = barriers.filter((b) => b.participantIds.includes(p.id));
      return {
        id: p.id,
        alias: p.alias,
        barrierCount: pBarriers.length,
        accommodated: pBarriers.length === 0,
        barriers: pBarriers
      };
    });

    const sessionStatuses = sessions.map((s) => {
      const sBarriers = barriers.filter((b) => b.sessionIds.includes(s.id));
      return {
        id: s.id,
        title: s.title,
        barrierCount: sBarriers.length,
        ok: sBarriers.length === 0
      };
    });

    const totalParticipants = participants.length;
    const accommodatedParticipants = participantStatuses.filter((p) => p.accommodated).length;
    const totalChecks = Math.max(1, totalParticipants + sessions.length + 3);
    const readinessScore =
      barriers.length === 0
        ? 100
        : Math.max(0, Math.round(((totalChecks - Math.min(totalChecks, barriers.length)) / totalChecks) * 100));

    return {
      barriers,
      barrierCount: barriers.length,
      totalParticipants,
      accommodatedParticipants,
      excludedParticipants: 0, // Hard invariant: never exclude children
      participantStatuses,
      sessionStatuses,
      readinessScore,
      isApprovable: barriers.length === 0
    };
  }

  // --- Deterministic Constraint-Based Optimizer ---
  function getSessionRequirements(session, state) {
    const participants = state.participants || [];
    const attendees = participants.filter((p) => (p.sessionIds || []).includes(session.id));
    const needStepFree = attendees.some((p) => p.requirements && p.requirements.stepFreePath);
    const needLowNoise = attendees.some((p) => p.requirements && p.requirements.lowNoise);
    const attendeeLoad = attendees.reduce((sum, p) => sum + Math.max(1, Number(p.groupSize) || 1), 0);
    const minHeadcount = Math.max(Number(session.expectedHeadcount) || 0, attendeeLoad);

    const neededResources = new Set();
    for (const rid of session.resourceIds || []) {
      neededResources.add(rid);
    }
    for (const p of attendees) {
      for (const rid of (p.requirements && p.requirements.requiredResources) || []) {
        neededResources.add(rid);
      }
    }

    return {
      attendees,
      needStepFree,
      needLowNoise,
      minHeadcount,
      neededResources: Array.from(neededResources)
    };
  }

  function buildPairwiseParticipantGap(sessions, participants, defaultBuffer) {
    const map = new Map();
    const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    for (const p of participants) {
      const pGap = Math.max(defaultBuffer, Number(p.requirements && p.requirements.minTransitionMin) || 0);
      const sids = p.sessionIds || [];
      for (let i = 0; i < sids.length; i++) {
        for (let j = i + 1; j < sids.length; j++) {
          const k = key(sids[i], sids[j]);
          map.set(k, Math.max(map.get(k) || 0, pGap));
        }
      }
    }
    return {
      get(a, b) {
        return map.get(key(a, b)) || 0;
      }
    };
  }

  function optimizeSchedule(state) {
    const baseline = evaluateState(state);
    const event = state.event || {};
    const rooms = state.rooms || [];
    const resources = state.resources || [];
    const participants = state.participants || [];
    const sessions = state.sessions || [];
    const resourceMap = new Map(resources.map((r) => [r.id, r]));

    const bufferRaw = event.defaultBufferMin;
    const defaultBuffer =
      bufferRaw === '' || bufferRaw === null || bufferRaw === undefined ? NaN : Number(bufferRaw);
    if (!Number.isInteger(defaultBuffer) || defaultBuffer < 0 || defaultBuffer > 120) {
      return {
        baseline,
        feasible: false,
        plans: [],
        blockingReasons: baseline.barriers
      };
    }

    // Check non-schedulable hard barriers first (venue checks, dependency cycles, invalid times, unconfirmed needed resources, zero eligible rooms)
    const hardVenueCodes = new Set([
      'VENUE_ENTRANCE_UNCONFIRMED',
      'VENUE_ENTRANCE_UNAVAILABLE',
      'VENUE_RESTROOM_UNCONFIRMED',
      'VENUE_RESTROOM_UNAVAILABLE',
      'VENUE_EVACUATION_UNCONFIRMED',
      'VENUE_EVACUATION_UNAVAILABLE',
      'DEPENDENCY_CYCLE',
      'DEPENDENCY_MISSING',
      'INVALID_SESSION_TIME',
      'SESSION_END_BEFORE_START'
    ]);
    const blockingReasons = baseline.barriers.filter((b) => hardVenueCodes.has(b.code));

    const ordered = topologicalOrder(sessions);
    if (!ordered || blockingReasons.length > 0) {
      return {
        baseline,
        feasible: false,
        plans: [],
        blockingReasons: blockingReasons.length ? blockingReasons : baseline.barriers
      };
    }

    // Build per-session candidate rooms and fixed resource allocations
    const sessionSpecs = new Map();
    for (const s of ordered) {
      const startMin = minutes(s.start);
      const endMin = minutes(s.end);
      const duration = endMin - startMin;
      const reqs = getSessionRequirements(s, state);

      // Verify all needed resources exist and are confirmed
      for (const rid of reqs.neededResources) {
        const res = resourceMap.get(rid);
        if (!res || normalizeStatus(res.status) !== 'confirmed') {
          blockingReasons.push(
            makeBarrier({
              id: `block_res_${s.id}_${rid}`,
              code: !res ? 'UNKNOWN_RESOURCE' : 'RESOURCE_UNCONFIRMED',
              category: 'resource',
              sessionIds: [s.id],
              targetId: rid,
              participantIds: reqs.attendees.map((p) => p.id),
              message: {
                ru: !res
                  ? `Неизвестный ресурс (${rid}) для «${localizedText(s.title, 'ru')}».`
                  : `Нельзя построить доступный план: ресурс «${localizedText(res.name, 'ru')}» для «${localizedText(s.title, 'ru')}» имеет статус «${statusLabel(res.status, 'ru')}».`,
                kk: !res
                  ? `«${localizedText(s.title, 'kk')}» үшін белгісіз ресурс (${rid}).`
                  : `Қолжетімді жоспар құру мүмкін емес: «${localizedText(s.title, 'kk')}» үшін «${localizedText(res.name, 'kk')}» ресурсының мәртебесі «${statusLabel(res.status, 'kk')}».`
              },
              remediation: {
                ru: 'Подтвердите готовность этого ресурса до оптимизации (участники не могут быть исключены).',
                kk: 'Оңтайландыруға дейін осы ресурстың дайындығын растаңыз (қатысушыларды шеттетуге болмайды).'
              }
            })
          );
        }
      }

      const candidateRooms = rooms.filter((r) => {
        if (s.lockedRoom && r.id !== s.roomId) return false;
        if ((Number(r.capacity) || 0) < reqs.minHeadcount) return false;
        if (reqs.needStepFree && normalizeStatus(r.stepFreePath) !== 'confirmed') return false;
        if (reqs.needLowNoise && r.noiseLevel !== 'low') return false;
        return true;
      });

      if (candidateRooms.length === 0) {
        blockingReasons.push(
          makeBarrier({
            id: `block_room_${s.id}`,
            code: 'NO_ELIGIBLE_ROOM',
            category: 'room',
            sessionIds: [s.id],
            participantIds: reqs.attendees.map((p) => p.id),
            message: {
              ru: `Для встречи «${localizedText(s.title, 'ru')}» нет ни одного помещения, удовлетворяющего всем обязательным требованиям (${[
                reqs.needStepFree ? 'безбарьерный путь' : null,
                reqs.needLowNoise ? 'низкий шум' : null,
                `вместимость ≥ ${reqs.minHeadcount}`
              ]
                .filter(Boolean)
                .join(', ')}).`,
              kk: `«${localizedText(s.title, 'kk')}» кездесуі үшін барлық міндетті талаптарға сай келетін бірде-бір бөлме жоқ (${[
                reqs.needStepFree ? 'кедергісіз бағыт' : null,
                reqs.needLowNoise ? 'төмен шу' : null,
                `сыйымдылық ≥ ${reqs.minHeadcount}`
              ]
                .filter(Boolean)
                .join(', ')}).`
            },
            remediation: {
              ru: 'Проверьте и подтвердите безбарьерный путь в тихом помещении или добавьте подходящий зал.',
              kk: 'Тыныш бөлмедегі кедергісіз бағытты тексеріп растаңыз немесе қолайлы зал қосыңыз.'
            }
          })
        );
      }

      sessionSpecs.set(s.id, {
        session: s,
        origStart: startMin,
        duration,
        reqs,
        candidateRooms
      });
    }

    if (blockingReasons.length > 0) {
      return {
        baseline,
        feasible: false,
        plans: [],
        blockingReasons
      };
    }

    const participantGapLookup = buildPairwiseParticipantGap(ordered, participants, defaultBuffer);

    const strategies = [
      {
        id: 'forward_only',
        title: {
          ru: 'План А · Без переноса начала раньше срока',
          kk: 'А жоспары · Басталуын ерте жылжытпай'
        },
        subtitle: {
          ru: 'Сохраняет время открытия (10:00) и сдвигает только конфликтные встречи вперёд, переводя их в проверенные залы.',
          kk: 'Ашылу уақытын (10:00) сақтап, тек қақтығысты кездесулерді алға жылжытады және расталған залдарға ауыстырады.'
        },
        extraBuffer: 0,
        preferLowNoise: false,
        preferNoOverlap: false,
        forwardOnly: true,
        spreadRooms: true,
        keepRoomWeight: 15
      },
      {
        id: 'min_shift',
        title: {
          ru: 'План Б · Минимальный общий сдвиг',
          kk: 'Б жоспары · Ең аз жалпы жылжу'
        },
        subtitle: {
          ru: 'Минимизирует суммарное смещение времени по всем встречам за счёт гибкого сдвига начала.',
          kk: 'Басталу уақытын икемді жылжыту арқылы барлық кездесулердің жиынтық ауысуын барынша азайтады.'
        },
        extraBuffer: 0,
        preferLowNoise: false,
        preferNoOverlap: false,
        forwardOnly: false,
        spreadRooms: false,
        keepRoomWeight: 15
      },
      {
        id: 'max_buffer',
        title: {
          ru: 'План В · Увеличенные перерывы (+5 мин)',
          kk: 'В жоспары · Ұзартылған үзілістер (+5 мин)'
        },
        subtitle: {
          ru: 'Добавляет дополнительный запас времени между встречами и приоритетно выбирает тихие залы.',
          kk: 'Кездесулер арасына қосымша уақыт қорын қосады және тыныш залдарға басымдық береді.'
        },
        extraBuffer: 5,
        preferLowNoise: true,
        preferNoOverlap: false,
        forwardOnly: true,
        spreadRooms: false,
        keepRoomWeight: 5
      },
      {
        id: 'keep_rooms',
        title: {
          ru: 'План Г · Сохранение залов',
          kk: 'Г жоспары · Залдарды сақтау'
        },
        subtitle: {
          ru: 'Максимально сохраняет исходные помещения организатора, корректируя только интервалы и ресурсы.',
          kk: 'Ұйымдастырушының бастапқы бөлмелерін барынша сақтап, тек уақыт пен ресурстарды түзетеді.'
        },
        extraBuffer: 0,
        preferLowNoise: false,
        preferNoOverlap: false,
        forwardOnly: false,
        spreadRooms: false,
        keepRoomWeight: 60
      }
    ];

    function solveWithStrategy(strategy) {
      const placed = []; // array of { id, roomId, start, end, resourceIds }
      let bestSolution = null;
      let bestScore = Infinity;
      let nodes = 0;
      const MAX_NODES = 6500;

      function isPlacementValid(spec, roomId, start, end) {
        const s = spec.session;
        const neededRes = spec.reqs.neededResources;

        // Dependency check against placed sessions
        for (const depId of s.dependsOn || []) {
          const pDep = placed.find((x) => x.id === depId);
          if (pDep) {
            const pGap = participantGapLookup.get(s.id, depId);
            const reqGap = Math.max(defaultBuffer, pGap) + strategy.extraBuffer;
            if (start < pDep.end + reqGap) return false;
          }
        }

        for (const other of placed) {
          const overlap = Math.max(start, other.start) < Math.min(end, other.end);

          // Same room check
          if (other.roomId === roomId) {
            if (overlap) return false;
            const gap = Math.max(start, other.start) - Math.min(end, other.end);
            if (gap < defaultBuffer + strategy.extraBuffer) return false;
          }

          // Shared participant check
          const pGap = participantGapLookup.get(s.id, other.id);
          if (pGap > 0) {
            if (overlap) return false;
            const gap = Math.max(start, other.start) - Math.min(end, other.end);
            if (gap < Math.max(defaultBuffer, pGap) + strategy.extraBuffer) return false;
          }
        }

        // Resource concurrency check
        for (const rid of neededRes) {
          const res = resourceMap.get(rid);
          const cap = res.exclusive ? 1 : Math.max(1, Number(res.quantity) || 1);
          let concurrent = 1;
          for (const other of placed) {
            if (other.resourceIds.includes(rid)) {
              if (Math.max(start, other.start) < Math.min(end, other.end)) {
                concurrent++;
              }
            }
          }
          if (concurrent > cap) return false;
        }

        return true;
      }

      function scoreSchedule(assignments) {
        let penalty = 0;
        const roomUseCounts = new Map();
        for (const a of assignments) {
          const spec = sessionSpecs.get(a.id);
          const s = spec.session;
          const shift = Math.abs(a.start - spec.origStart);
          penalty += shift;
          if (a.roomId !== s.roomId) penalty += strategy.keepRoomWeight;
          roomUseCounts.set(a.roomId, (roomUseCounts.get(a.roomId) || 0) + 1);
          const room = rooms.find((r) => r.id === a.roomId);
          if (strategy.preferLowNoise && room) {
            if (room.noiseLevel !== 'low') penalty += 25;
            if (!room.nearRestroom) penalty += 10;
          }
        }
        if (strategy.spreadRooms) {
          for (const cnt of roomUseCounts.values()) {
            if (cnt > 1) penalty += (cnt - 1) * 18;
          }
        }
        if (strategy.preferNoOverlap) {
          for (let i = 0; i < assignments.length; i++) {
            for (let j = i + 1; j < assignments.length; j++) {
              if (
                Math.max(assignments[i].start, assignments[j].start) <
                Math.min(assignments[i].end, assignments[j].end)
              ) {
                penalty += 80;
              }
            }
          }
        }
        return penalty;
      }

      function dfs(idx, runningPenalty) {
        if (nodes > MAX_NODES || runningPenalty >= bestScore) return;
        nodes++;

        if (idx === ordered.length) {
          const finalScore = scoreSchedule(placed);
          if (finalScore < bestScore) {
            bestScore = finalScore;
            bestSolution = clone(placed);
          }
          return;
        }

        const s = ordered[idx];
        const spec = sessionSpecs.get(s.id);
        const duration = spec.duration;

        // Earliest dependency bound
        let earliest = s.lockedTime
          ? spec.origStart
          : strategy.forwardOnly
          ? Math.max(DAY_START_MIN, spec.origStart)
          : DAY_START_MIN;
        for (const depId of s.dependsOn || []) {
          const pDep = placed.find((x) => x.id === depId);
          if (pDep) {
            const pGap = participantGapLookup.get(s.id, depId);
            earliest = Math.max(earliest, pDep.end + Math.max(defaultBuffer, pGap) + strategy.extraBuffer);
          }
        }

        const timeCandidates = new Set();
        if (s.lockedTime) {
          if (spec.origStart >= earliest && spec.origStart + duration <= DAY_END_MIN) {
            timeCandidates.add(spec.origStart);
          }
        } else {
          if (spec.origStart >= earliest && spec.origStart + duration <= DAY_END_MIN) {
            timeCandidates.add(spec.origStart);
          }
          if (earliest + duration <= DAY_END_MIN) {
            timeCandidates.add(earliest);
          }
          for (const other of placed) {
            for (const g of [defaultBuffer, defaultBuffer + 5, defaultBuffer + 10, 15, 20]) {
              const cand = other.end + g + strategy.extraBuffer;
              if (cand >= earliest && cand + duration <= DAY_END_MIN) {
                timeCandidates.add(cand);
              }
            }
          }
          for (let t = Math.max(earliest, DAY_START_MIN); t + duration <= DAY_END_MIN; t += 15) {
            timeCandidates.add(t);
          }
          for (let delta = 5; delta <= 120; delta += 5) {
            const up = spec.origStart + delta;
            const down = spec.origStart - delta;
            if (up >= earliest && up + duration <= DAY_END_MIN) timeCandidates.add(up);
            if (!strategy.forwardOnly && down >= earliest && down + duration <= DAY_END_MIN) {
              timeCandidates.add(down);
            }
          }
        }

        const sortedTimes = Array.from(timeCandidates).sort((a, b) => {
          const da = Math.abs(a - spec.origStart);
          const db = Math.abs(b - spec.origStart);
          if (da !== db) return da - db;
          return a - b;
        });

        const sortedRooms = [...spec.candidateRooms].sort((a, b) => {
          const scoreRoom = (r) => {
            let sc = 0;
            if (r.id !== s.roomId) sc += strategy.keepRoomWeight;
            if (strategy.preferLowNoise) {
              if (r.noiseLevel !== 'low') sc += 25;
              if (!r.nearRestroom) sc += 10;
            }
            sc += Math.max(0, (r.capacity || 0) - spec.reqs.minHeadcount) * 0.1;
            return sc;
          };
          return scoreRoom(a) - scoreRoom(b);
        });

        // Limit branching factor slightly at deep levels to keep search fast & deterministic
        const maxTimeBranches = Math.min(sortedTimes.length, 18);
        for (let ti = 0; ti < maxTimeBranches; ti++) {
          const start = sortedTimes[ti];
          const end = start + duration;
          const timeStepPenalty = Math.abs(start - spec.origStart);
          if (runningPenalty + timeStepPenalty >= bestScore) continue;

          for (const room of sortedRooms) {
            const roomPenalty = room.id !== s.roomId ? strategy.keepRoomWeight : 0;
            if (runningPenalty + timeStepPenalty + roomPenalty >= bestScore) continue;
            if (!isPlacementValid(spec, room.id, start, end)) continue;

            placed.push({
              id: s.id,
              roomId: room.id,
              start,
              end,
              resourceIds: spec.reqs.neededResources
            });
            dfs(idx + 1, runningPenalty + timeStepPenalty + roomPenalty);
            placed.pop();
          }
        }
      }

      dfs(0, 0);
      return bestSolution;
    }

    const plans = [];
    const seenSignatures = new Set();

    for (const strategy of strategies) {
      const sol = solveWithStrategy(strategy);
      if (!sol) continue;

      const byId = new Map(sol.map((x) => [x.id, x]));
      const nextSessions = sessions.map((s) => {
        const chosen = byId.get(s.id);
        return {
          ...clone(s),
          start: formatMinutes(chosen.start),
          end: formatMinutes(chosen.end),
          roomId: chosen.roomId,
          resourceIds: [...chosen.resourceIds].sort()
        };
      });

      const sig = nextSessions
        .map((s) => `${s.id}:${s.start}-${s.end}@${s.roomId}[${s.resourceIds.join(',')}]`)
        .join('|');
      if (seenSignatures.has(sig)) continue;
      seenSignatures.add(sig);

      const candidateState = {
        ...clone(state),
        sessions: nextSessions
      };
      const evaluation = evaluateState(candidateState);
      if (evaluation.barriers.length > 0) continue; // Strict invariant: only 100% barrier-free plans allowed

      // Compute diff metrics from baseline
      let totalShiftMin = 0;
      let timeShifts = 0;
      let roomChanges = 0;
      let resourceAdditions = 0;

      for (const ns of nextSessions) {
        const os = sessions.find((x) => x.id === ns.id);
        const shift = Math.abs(minutes(ns.start) - minutes(os.start));
        if (shift > 0) {
          timeShifts++;
          totalShiftMin += shift;
        }
        if (ns.roomId !== os.roomId) roomChanges++;
        for (const r of ns.resourceIds) {
          if (!(os.resourceIds || []).includes(r)) resourceAdditions++;
        }
      }

      // Compute achieved participant transition buffers
      const achievedGaps = [];
      for (const p of participants) {
        const pSess = nextSessions
          .filter((s) => (p.sessionIds || []).includes(s.id))
          .sort((a, b) => minutes(a.start) - minutes(b.start));
        for (let i = 0; i < pSess.length - 1; i++) {
          achievedGaps.push(minutes(pSess[i + 1].start) - minutes(pSess[i].end));
        }
      }
      const minGap = achievedGaps.length ? Math.min(...achievedGaps) : defaultBuffer;
      const avgGap = achievedGaps.length
        ? Math.round(achievedGaps.reduce((a, b) => a + b, 0) / achievedGaps.length)
        : defaultBuffer;

      plans.push({
        id: `plan_${strategy.id}`,
        strategy: strategy.id,
        title: strategy.title,
        subtitle: strategy.subtitle,
        sessions: nextSessions,
        evaluation,
        diffFromBaseline: {
          timeShifts,
          totalShiftMin,
          roomChanges,
          resourceAdditions,
          minTransitionAchieved: minGap,
          avgTransitionAchieved: avgGap
        }
      });
    }

    plans.sort((a, b) => {
      const da = a.diffFromBaseline.totalShiftMin + a.diffFromBaseline.roomChanges * 15;
      const db = b.diffFromBaseline.totalShiftMin + b.diffFromBaseline.roomChanges * 15;
      if (da !== db) return da - db;
      return b.diffFromBaseline.avgTransitionAchieved - a.diffFromBaseline.avgTransitionAchieved;
    });

    return {
      baseline,
      feasible: plans.length > 0,
      plans,
      blockingReasons:
        plans.length > 0
          ? []
          : [
              makeBarrier({
                id: 'no_feasible_combination',
                code: 'NO_FEASIBLE_COMBINATION',
                category: 'time',
                message: {
                  ru: 'Не удалось найти комбинацию времени, залов и ресурсов без пересечений в пределах дня (08:00–21:00) при сохранении участия всех профилей.',
                  kk: 'Барлық профильдердің қатысуын сақтай отырып, күн ішінде (08:00–21:00) уақыт, зал және ресурстардың қиылыспайтын үйлесімін табу мүмкін болмады.'
                },
                remediation: {
                  ru: 'Уменьшите длительность встреч, добавьте ещё один доступный зал или второй комплект эксклюзивного ресурса.',
                  kk: 'Кездесулер ұзақтығын қысқартыңыз, тағы бір қолжетімді зал немесе эксклюзивті ресурстың екінші жиынтығын қосыңыз.'
                }
              })
            ]
    };
  }

  function applyPlanToState(state, plan) {
    const next = clone(state);
    next.sessions = clone(plan.sessions);
    next.appliedPlanId = plan.id;
    next.appliedPlanTitle = clone(plan.title);
    return next;
  }

  // --- Canonical Snapshot & Approval Invalidation ---
  function canonicalSnapshot(state) {
    const event = state.event || {};
    return {
      event: {
        date: event.date || '',
        defaultBufferMin: Number(event.defaultBufferMin),
        entranceStatus: normalizeStatus(event.entranceStatus),
        restroomStatus: normalizeStatus(event.restroomStatus),
        evacuationStatus: normalizeStatus(event.evacuationStatus)
      },
      rooms: [...(state.rooms || [])]
        .map((r) => ({
          id: r.id,
          name: r.name,
          stepFreePath: normalizeStatus(r.stepFreePath),
          noiseLevel: r.noiseLevel || 'medium',
          capacity: Number(r.capacity) || 0,
          nearRestroom: Boolean(r.nearRestroom)
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      resources: [...(state.resources || [])]
        .map((r) => ({
          id: r.id,
          name: r.name,
          status: normalizeStatus(r.status),
          exclusive: Boolean(r.exclusive),
          quantity: Number(r.quantity) || 1
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      participants: [...(state.participants || [])]
        .map((p) => ({
          id: p.id,
          alias: p.alias,
          groupSize: Number(p.groupSize) || 1,
          sessionIds: [...(p.sessionIds || [])].sort(),
          requirements: {
            stepFreePath: Boolean(p.requirements && p.requirements.stepFreePath),
            accessibleRestroom: Boolean(p.requirements && p.requirements.accessibleRestroom),
            accessibleEntrance: Boolean(p.requirements && p.requirements.accessibleEntrance),
            lowNoise: Boolean(p.requirements && p.requirements.lowNoise),
            minTransitionMin: Number(p.requirements && p.requirements.minTransitionMin) || 0,
            requiredResources: [...((p.requirements && p.requirements.requiredResources) || [])].sort()
          }
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      sessions: [...(state.sessions || [])]
        .map((s) => ({
          id: s.id,
          title: s.title,
          start: s.start,
          end: s.end,
          roomId: s.roomId,
          resourceIds: [...(s.resourceIds || [])].sort(),
          dependsOn: [...(s.dependsOn || [])].sort(),
          expectedHeadcount: Number(s.expectedHeadcount) || 0
        }))
        .sort((a, b) => a.id.localeCompare(b.id))
    };
  }

  function computeStateSignature(state) {
    return JSON.stringify(canonicalSnapshot(state));
  }

  function computeStateDiff(snapshot, currentState) {
    const curr = canonicalSnapshot(currentState);
    const changes = [];
    if (!snapshot) return changes;

    const pushChange = (category, targetId, ruDesc, kkDesc) => {
      changes.push({
        category,
        targetId,
        message: { ru: ruDesc, kk: kkDesc }
      });
    };

    // Event checks
    if (snapshot.event.entranceStatus !== curr.event.entranceStatus) {
      pushChange(
        'venue',
        'entrance',
        `Доступный вход: «${statusLabel(snapshot.event.entranceStatus, 'ru')}» → «${statusLabel(curr.event.entranceStatus, 'ru')}»`,
        `Қолжетімді кіреберіс: «${statusLabel(snapshot.event.entranceStatus, 'kk')}» → «${statusLabel(curr.event.entranceStatus, 'kk')}»`
      );
    }
    if (snapshot.event.restroomStatus !== curr.event.restroomStatus) {
      pushChange(
        'venue',
        'restroom',
        `Доступный санузел: «${statusLabel(snapshot.event.restroomStatus, 'ru')}» → «${statusLabel(curr.event.restroomStatus, 'ru')}»`,
        `Қолжетімді дәретхана: «${statusLabel(snapshot.event.restroomStatus, 'kk')}» → «${statusLabel(curr.event.restroomStatus, 'kk')}»`
      );
    }
    if (snapshot.event.evacuationStatus !== curr.event.evacuationStatus) {
      pushChange(
        'venue',
        'evacuation',
        `План эвакуации: «${statusLabel(snapshot.event.evacuationStatus, 'ru')}» → «${statusLabel(curr.event.evacuationStatus, 'ru')}»`,
        `Эвакуация жоспары: «${statusLabel(snapshot.event.evacuationStatus, 'kk')}» → «${statusLabel(curr.event.evacuationStatus, 'kk')}»`
      );
    }
    if (snapshot.event.defaultBufferMin !== curr.event.defaultBufferMin) {
      pushChange(
        'venue',
        'buffer',
        `Перерыв мероприятия: ${snapshot.event.defaultBufferMin} мин → ${curr.event.defaultBufferMin} мин`,
        `Іс-шара үзілісі: ${snapshot.event.defaultBufferMin} мин → ${curr.event.defaultBufferMin} мин`
      );
    }

    // Rooms
    const prevRooms = new Map(snapshot.rooms.map((r) => [r.id, r]));
    for (const r of curr.rooms) {
      const pr = prevRooms.get(r.id);
      if (!pr) {
        pushChange('room', r.id, `Добавлено помещение «${localizedText(r.name, 'ru')}»`, `«${localizedText(r.name, 'kk')}» бөлмесі қосылды`);
        continue;
      }
      if (pr.stepFreePath !== r.stepFreePath) {
        pushChange(
          'room',
          r.id,
          `Помещение «${localizedText(r.name, 'ru')}» (путь): «${statusLabel(pr.stepFreePath, 'ru')}» → «${statusLabel(r.stepFreePath, 'ru')}»`,
          `«${localizedText(r.name, 'kk')}» бөлмесі (бағыт): «${statusLabel(pr.stepFreePath, 'kk')}» → «${statusLabel(r.stepFreePath, 'kk')}»`
        );
      }
      if (pr.noiseLevel !== r.noiseLevel) {
        pushChange(
          'room',
          r.id,
          `Помещение «${localizedText(r.name, 'ru')}» (шум): ${pr.noiseLevel} → ${r.noiseLevel}`,
          `«${localizedText(r.name, 'kk')}» бөлмесі (шу): ${pr.noiseLevel} → ${r.noiseLevel}`
        );
      }
      if (pr.capacity !== r.capacity) {
        pushChange(
          'room',
          r.id,
          `Помещение «${localizedText(r.name, 'ru')}» (вместимость): ${pr.capacity} → ${r.capacity}`,
          `«${localizedText(r.name, 'kk')}» бөлмесі (сыйымдылық): ${pr.capacity} → ${r.capacity}`
        );
      }
    }

    // Resources
    const prevRes = new Map(snapshot.resources.map((r) => [r.id, r]));
    for (const r of curr.resources) {
      const pr = prevRes.get(r.id);
      if (!pr) {
        pushChange('resource', r.id, `Добавлен ресурс «${localizedText(r.name, 'ru')}»`, `«${localizedText(r.name, 'kk')}» ресурсы қосылды`);
        continue;
      }
      if (pr.status !== r.status) {
        pushChange(
          'resource',
          r.id,
          `Ресурс «${localizedText(r.name, 'ru')}»: «${statusLabel(pr.status, 'ru')}» → «${statusLabel(r.status, 'ru')}»`,
          `«${localizedText(r.name, 'kk')}» ресурсы: «${statusLabel(pr.status, 'kk')}» → «${statusLabel(r.status, 'kk')}»`
        );
      }
      if (pr.quantity !== r.quantity || pr.exclusive !== r.exclusive) {
        pushChange(
          'resource',
          r.id,
          `Изменена доступность ресурса «${localizedText(r.name, 'ru')}»`,
          `«${localizedText(r.name, 'kk')}» ресурсының қолжетімділігі өзгерді`
        );
      }
    }

    // Sessions
    const prevSess = new Map(snapshot.sessions.map((s) => [s.id, s]));
    for (const s of curr.sessions) {
      const ps = prevSess.get(s.id);
      if (!ps) {
        pushChange('session', s.id, `Добавлена встреча «${localizedText(s.title, 'ru')}»`, `«${localizedText(s.title, 'kk')}» кездесуі қосылды`);
        continue;
      }
      if (ps.start !== s.start || ps.end !== s.end) {
        pushChange(
          'session',
          s.id,
          `Встреча «${localizedText(s.title, 'ru')}» (время): ${ps.start}–${ps.end} → ${s.start}–${s.end}`,
          `«${localizedText(s.title, 'kk')}» кездесуі (уақыт): ${ps.start}–${ps.end} → ${s.start}–${s.end}`
        );
      }
      if (ps.roomId !== s.roomId) {
        pushChange(
          'session',
          s.id,
          `Встреча «${localizedText(s.title, 'ru')}»: изменено помещение`,
          `«${localizedText(s.title, 'kk')}» кездесуі: бөлме өзгертілді`
        );
      }
      if (
        JSON.stringify(ps.resourceIds) !== JSON.stringify(s.resourceIds) ||
        JSON.stringify(ps.dependsOn) !== JSON.stringify(s.dependsOn) ||
        ps.expectedHeadcount !== s.expectedHeadcount
      ) {
        pushChange(
          'session',
          s.id,
          `Встреча «${localizedText(s.title, 'ru')}»: изменены ресурсы, зависимости или число участников`,
          `«${localizedText(s.title, 'kk')}» кездесуі: ресурстар, тәуелділіктер немесе қатысушылар саны өзгерді`
        );
      }
    }
    if (snapshot.sessions.length !== curr.sessions.length && changes.filter((c) => c.category === 'session').length === 0) {
      pushChange('session', 'list', 'Состав встреч программы изменён', 'Бағдарлама кездесулерінің құрамы өзгертілді');
    }

    // Participants
    const prevPart = new Map(snapshot.participants.map((p) => [p.id, p]));
    if (snapshot.participants.length !== curr.participants.length) {
      pushChange('participant', 'list', 'Изменён список профилей участников', 'Қатысушы профильдерінің тізімі өзгертілді');
    } else {
      for (const p of curr.participants) {
        const pp = prevPart.get(p.id);
        if (!pp || JSON.stringify(pp) !== JSON.stringify(p)) {
          pushChange(
            'participant',
            p.id,
            `Изменены требования профиля «${localizedText(p.alias, 'ru')}»`,
            `«${localizedText(p.alias, 'kk')}» профилінің талаптары өзгертілді`
          );
        }
      }
    }

    return changes;
  }

  function createApprovalRecord(state, evaluation, planTitle) {
    if (!evaluation || !evaluation.isApprovable) {
      return null;
    }
    const snapshot = canonicalSnapshot(state);
    return {
      approvedAt: new Date().toISOString(),
      signature: JSON.stringify(snapshot),
      snapshot,
      planTitle: planTitle || { ru: 'Текущий проверенный план', kk: 'Ағымдағы тексерілген жоспар' }
    };
  }

  function checkApprovalStatus(approvalRecord, currentState, evaluation) {
    if (!approvalRecord) {
      return {
        status: 'not_approved',
        changes: [],
        approvedAt: null,
        planTitle: null
      };
    }
    const currSig = computeStateSignature(currentState);
    if (currSig !== approvalRecord.signature || !evaluation.isApprovable) {
      const changes = computeStateDiff(approvalRecord.snapshot, currentState);
      return {
        status: 'invalidated',
        changes,
        approvedAt: approvalRecord.approvedAt,
        planTitle: approvalRecord.planTitle,
        hasBarriers: !evaluation.isApprovable
      };
    }
    return {
      status: 'approved',
      changes: [],
      approvedAt: approvalRecord.approvedAt,
      planTitle: approvalRecord.planTitle
    };
  }

  const api = {
    VALID_STATUSES,
    checkPlan,
    minutes,
    formatMinutes,
    normalizeStatus,
    localizedText,
    createDefaultState,
    evaluateState,
    optimizeSchedule,
    applyPlanToState,
    computeStateSignature,
    computeStateDiff,
    createApprovalRecord,
    checkApprovalStatus
  };

  Object.assign(root, api);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
