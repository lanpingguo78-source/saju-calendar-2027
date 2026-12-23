/*!
 * app.js — 2027 한 장 운세 달력 · 문솔
 * 화면 전환 · 입력 폼 · 달력 렌더링 · 이미지(PNG) 저장 · PWA 등록
 * 모든 계산은 manseryeok.js (기기 안 순수 JS)에서만 한다. 네트워크 호출 없음.
 */
(function () {
  'use strict';

  var M = window.Manseryeok;
  if (!M) return;

  var STORAGE_KEY = 'moonsole.calendar2027.v1';
  var TARGET_YEAR = 2027;
  var YEAR_MIN = 1920;
  var YEAR_MAX = 2025;

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var DEFAULT_STATE = {
    name: '', gender: 'female', cal: 'solar',
    y: 1990, m: 1, d: 1, leap: false,
    timeUnknown: false, hh: 12, mm: 0, solarOffset: true
  };
  var state = clone(DEFAULT_STATE);
  var lastResult = null;
  var toastTimer = null;

  function clone(o) { var r = {}; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) r[k] = o[k]; return r; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function toInt(v, fallback) { var n = parseInt(v, 10); return isFinite(n) ? n : fallback; }

  // ─── DOM 캐시 ────────────────────────────────────────────────
  var el = {};

  function cacheEls() {
    el.inputScreen = $('#screen-input');
    el.resultScreen = $('#screen-result');
    el.form = $('#birth-form');
    el.name = $('#name');
    el.genderBtns = $$('.seg-btn[data-gender]');
    el.calBtns = $$('.seg-btn[data-cal]');
    el.year = $('#birth-year');
    el.month = $('#birth-month');
    el.day = $('#birth-day');
    el.leapWrap = $('#leap-wrap');
    el.leap = $('#birth-leap');
    el.leapHint = $('#leap-hint');
    el.preview = $('#date-preview');
    el.hour = $('#birth-hour');
    el.minute = $('#birth-minute');
    el.timeUnknown = $('#time-unknown');
    el.solarOffset = $('#solar-offset');
    el.error = $('#form-error');
    el.clearSaved = $('#btn-clear-saved');

    el.resName = $('#res-name');
    el.resEyebrow = $('#res-eyebrow');
    el.resBirthline = $('#res-birthline');
    el.resBest = $('#res-best');
    el.resCare = $('#res-care');
    el.resEngineNote = $('#res-engine-note');
    el.resPillars = $('#res-pillars');
    el.resDayline = $('#res-dayline');
    el.resTraits = $('#res-traits');
    el.resGrid = $('#res-grid');
    el.resCalnote = $('#res-calnote');

    el.btnEditTop = $('#btn-edit-top');
    el.btnEdit = $('#btn-edit');
    el.btnSave = $('#btn-save');

    el.modal = $('#poster-modal');
    el.posterImg = $('#poster-preview');
    el.posterDownload = $('#poster-download');
    el.posterClose = $('#poster-close');
    el.toast = $('#toast');
  }

  // ─── 선택 상자 채우기 ────────────────────────────────────────
  function setOptions(select, pairs, value) {
    select.innerHTML = '';
    for (var i = 0; i < pairs.length; i++) {
      var opt = document.createElement('option');
      opt.value = String(pairs[i][0]);
      opt.textContent = pairs[i][1];
      select.appendChild(opt);
    }
    if (value !== undefined) select.value = String(value);
  }

  function buildStaticSelects() {
    var years = [];
    for (var y = YEAR_MIN; y <= YEAR_MAX; y++) years.push([y, y + '년']);
    setOptions(el.year, years, state.y);

    var months = [];
    for (var m = 1; m <= 12; m++) months.push([m, m + '월']);
    setOptions(el.month, months, state.m);

    var hours = [];
    for (var h = 0; h < 24; h++) {
      var branchIdx = Math.floor(((h * 60 + 60) % 1440) / 120);
      hours.push([h, pad2(h) + '시 · ' + M.BRANCHES_KR[branchIdx] + '시']);
    }
    setOptions(el.hour, hours, state.hh);

    var minutes = [];
    for (var mi = 0; mi < 60; mi++) minutes.push([mi, pad2(mi) + '분']);
    setOptions(el.minute, minutes, state.mm);
  }

  function rebuildDayOptions(y, m, cal, leap, preferredDay) {
    var count = M.getMonthDayCount(cal, y, m, cal === 'lunar' && leap);
    if (!count) count = 30; // 윤달이 없는 달이면 30일까지 보여 주고 제출 때 걸러 낸다
    var days = [];
    for (var d = 1; d <= count; d++) days.push([d, d + '일']);
    var cur = Math.min(Math.max(1, preferredDay || 1), count);
    setOptions(el.day, days, cur);
  }

  // ─── 상태 ↔ 폼 ──────────────────────────────────────────────
  function readFormToState() {
    var st = clone(state);
    st.name = (el.name.value || '').trim().slice(0, 16);
    st.y = toInt(el.year.value, DEFAULT_STATE.y);
    st.m = toInt(el.month.value, DEFAULT_STATE.m);
    st.d = toInt(el.day.value, DEFAULT_STATE.d);
    st.leap = !!el.leap.checked;
    st.timeUnknown = !!el.timeUnknown.checked;
    st.hh = toInt(el.hour.value, DEFAULT_STATE.hh);
    st.mm = toInt(el.minute.value, DEFAULT_STATE.mm);
    st.solarOffset = !!el.solarOffset.checked;
    return st;
  }

  function syncFormFromState(st) {
    el.name.value = st.name || '';

    el.genderBtns.forEach(function (b) {
      var on = b.getAttribute('data-gender') === st.gender;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    el.calBtns.forEach(function (b) {
      var on = b.getAttribute('data-cal') === st.cal;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    el.year.value = String(st.y);
    el.month.value = String(st.m);
    el.leapWrap.hidden = st.cal !== 'lunar';
    el.leap.checked = !!st.leap;
    updateLeapHint(st.y);
    rebuildDayOptions(st.y, st.m, st.cal, st.leap, st.d);

    el.hour.value = String(st.hh);
    el.minute.value = String(st.mm);
    el.timeUnknown.checked = !!st.timeUnknown;
    el.hour.disabled = !!st.timeUnknown;
    el.minute.disabled = !!st.timeUnknown;
    el.solarOffset.checked = st.solarOffset !== false;

    updatePreview();
  }

  function updateLeapHint(year) {
    var lm = M.getLunarLeapMonth(year);
    el.leapHint.textContent = lm ? '(이 해는 윤 ' + lm + '월이 있어요)' : '(이 해엔 윤달이 없어요)';
  }

  function onDatePartChange() {
    var y = toInt(el.year.value, state.y);
    var m = toInt(el.month.value, state.m);
    var cal = state.cal;
    var leap = !!el.leap.checked;
    var currentDay = toInt(el.day.value, state.d);
    updateLeapHint(y);
    rebuildDayOptions(y, m, cal, leap, currentDay);
    updatePreview();
  }

  // ─── 입력 → 엔진 입력값 ─────────────────────────────────────
  function toEngineInput(st) {
    return {
      year: st.y, month: st.m, day: st.d,
      hour: st.timeUnknown ? 0 : st.hh,
      minute: st.timeUnknown ? 0 : st.mm,
      calendarType: st.cal,
      isLeapMonth: st.cal === 'lunar' && !!st.leap,
      unknownTime: !!st.timeUnknown,
      applySolarTimeOffset: st.solarOffset !== false
    };
  }

  function fmtSolar(s) { return '양력 ' + s.year + '년 ' + s.month + '월 ' + s.day + '일'; }
  function fmtLunar(l) { return '음력 ' + l.year + '년 ' + (l.isLeapMonth ? '윤' : '') + l.month + '월 ' + l.day + '일'; }

  function updatePreview() {
    if (!el.preview) return;
    el.preview.classList.remove('is-error');
    try {
      var st = readFormToState();
      if (st.cal === 'lunar' && st.leap) {
        var lm = M.getLunarLeapMonth(st.y);
        if (lm !== st.m) {
          throw new Error(lm ? (st.y + '년에는 윤 ' + lm + '월만 있어요.') : (st.y + '년에는 윤달이 없어요.'));
        }
      }
      var p = M.calculatePillars(toEngineInput(st));
      var txt;
      if (st.cal === 'lunar') {
        txt = '→ ' + fmtSolar(p.solar) + ' (' + fmtLunar(p.lunar) + (p.lunar.isLeapMonth ? ' · 윤달' : '') + ')';
      } else {
        txt = '→ ' + fmtLunar(p.lunar) + (p.lunar.isLeapMonth ? ' (윤달)' : '') + ' · 양력 입력';
      }
      if (!st.timeUnknown) {
        txt += ' · ' + pad2(st.hh) + ':' + pad2(st.mm);
        if (p.solarTimeApplied) txt += ' (진태양시 보정 ' + pad2(p.adjustedHour) + ':' + pad2(p.adjustedMinute) + ')';
        if (p.dstApplied) txt += ' · 서머타임 보정';
      } else {
        txt += ' · 시간 모름';
      }
      el.preview.textContent = txt;
    } catch (err) {
      el.preview.textContent = (err && err.message) ? err.message : '날짜를 다시 확인해 주세요.';
      el.preview.classList.add('is-error');
    }
  }

  // ─── 오류 · 토스트 ──────────────────────────────────────────
  function showError(msg) {
    el.error.textContent = msg;
    el.error.hidden = false;
  }
  function hideError() { el.error.hidden = true; el.error.textContent = ''; }

  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.toast.hidden = true; }, 2600);
  }

  // ─── 저장 · URL ─────────────────────────────────────────────
  function saveState(st) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch (e) { /* 저장 불가 환경은 넘어간다 */ }
  }
  function loadSavedState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return null;
      var st = clone(DEFAULT_STATE);
      st.name = typeof o.name === 'string' ? o.name.slice(0, 16) : '';
      st.gender = o.gender === 'male' ? 'male' : 'female';
      st.cal = o.cal === 'lunar' ? 'lunar' : 'solar';
      st.y = toInt(o.y, DEFAULT_STATE.y);
      st.m = toInt(o.m, DEFAULT_STATE.m);
      st.d = toInt(o.d, DEFAULT_STATE.d);
      st.leap = !!o.leap;
      st.timeUnknown = !!o.timeUnknown;
      st.hh = toInt(o.hh, DEFAULT_STATE.hh);
      st.mm = toInt(o.mm, DEFAULT_STATE.mm);
      st.solarOffset = o.solarOffset !== false;
      if (st.y < YEAR_MIN || st.y > YEAR_MAX || st.m < 1 || st.m > 12 || st.d < 1 || st.d > 31) return null;
      if (st.hh < 0 || st.hh > 23 || st.mm < 0 || st.mm > 59) return null;
      return st;
    } catch (e) { return null; }
  }

  function stateToQuery(st) {
    var p = new URLSearchParams();
    p.set('c', st.cal);
    p.set('y', st.y); p.set('m', st.m); p.set('d', st.d);
    if (st.cal === 'lunar' && st.leap) p.set('leap', '1');
    if (st.timeUnknown) p.set('t', 'u');
    else { p.set('t', 'k'); p.set('hh', st.hh); p.set('mm', st.mm); }
    p.set('g', st.gender === 'male' ? 'm' : 'f');
    if (st.solarOffset === false) p.set('off', '0');
    return p.toString();
  }

  function parseQuery(search) {
    var p;
    try { p = new URLSearchParams(search); } catch (e) { return null; }
    if (!p.has('y') || !p.has('m') || !p.has('d')) return null;
    var st = clone(DEFAULT_STATE);
    st.cal = p.get('c') === 'lunar' ? 'lunar' : 'solar';
    st.y = toInt(p.get('y'), NaN); st.m = toInt(p.get('m'), NaN); st.d = toInt(p.get('d'), NaN);
    st.leap = p.get('leap') === '1';
    st.timeUnknown = p.get('t') === 'u';
    st.hh = toInt(p.get('hh'), 12); st.mm = toInt(p.get('mm'), 0);
    st.gender = p.get('g') === 'm' ? 'male' : 'female';
    st.solarOffset = p.get('off') !== '0';
    if (!isFinite(st.y) || !isFinite(st.m) || !isFinite(st.d)) return null;
    if (st.y < YEAR_MIN || st.y > YEAR_MAX || st.m < 1 || st.m > 12 || st.d < 1 || st.d > 31) return null;
    if (st.hh < 0 || st.hh > 23 || st.mm < 0 || st.mm > 59) return null;
    return st;
  }

  function clearQuery() {
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* file:// 등은 무시 */ }
  }
  function writeQuery(st) {
    try { history.replaceState(null, '', location.pathname + '?' + stateToQuery(st)); } catch (e) { /* 무시 */ }
  }

  // ─── 화면 전환 ──────────────────────────────────────────────
  function showScreen(name) {
    var isResult = name === 'result';
    el.inputScreen.hidden = isResult;
    el.resultScreen.hidden = !isResult;
    document.body.setAttribute('data-screen', name);
    window.scrollTo(0, 0);
  }

  // ─── 결과 계산 · 렌더 ───────────────────────────────────────
  function computeCalendar(st) {
    var pillars = M.calculatePillars(toEngineInput(st));
    var calendar = M.getFortuneCalendar(pillars, TARGET_YEAR);
    return { state: clone(st), pillars: pillars, calendar: calendar };
  }

  function computeAndShow(st, opts) {
    opts = opts || {};
    var res;
    try {
      res = computeCalendar(st);
    } catch (err) {
      state = st;
      showScreen('input');
      syncFormFromState(st);
      showError((err && err.message) ? err.message : '날짜를 다시 확인해 주세요.');
      return false;
    }
    lastResult = res;
    state = clone(st);
    renderResult(res);
    showScreen('result');
    if (opts.save) saveState(st);
    if (opts.writeUrl) writeQuery(st);
    return true;
  }

  function elementPair(stemIdx, branchIdx) {
    return M.ELEMENT_PLAIN[M.STEM_ELEMENTS[stemIdx]] + ' · ' + M.ELEMENT_PLAIN[M.BRANCH_ELEMENTS[branchIdx]];
  }

  function yearGanziHangul(year) {
    var ys = (((year - 4) % 10) + 10) % 10;
    var yb = (((year - 4) % 12) + 12) % 12;
    return M.STEMS_KR[ys] + M.BRANCHES_KR[yb];
  }

  function renderResult(res) {
    var p = res.pillars, cal = res.calendar, st = res.state;
    var nick = (st.name || '').trim();
    var nameLabel = nick ? nick + ' 님' : '나';
    var gzYear = yearGanziHangul(TARGET_YEAR);

    el.resName.textContent = nameLabel;
    el.resEyebrow.textContent = TARGET_YEAR + ' ' + gzYear + '년 · 열두 달 흐름';

    // 생년월일 한 줄
    var datePart;
    if (st.cal === 'lunar') datePart = fmtLunar(p.lunar) + ' → ' + fmtSolar(p.solar);
    else datePart = fmtSolar(p.solar) + ' (' + fmtLunar(p.lunar) + (p.lunar.isLeapMonth ? ' · 윤달' : '') + ')';
    var timePart = st.timeUnknown ? '시간 모름' : pad2(st.hh) + ':' + pad2(st.mm);
    var genderPart = st.gender === 'male' ? '남성' : '여성';
    el.resBirthline.textContent = datePart + ' · ' + timePart + ' · ' + genderPart;

    // 엔진 기준 한 줄
    var note = '천을귀인 기준';
    if (p.input.unknownTime) note += ' · 시간 모름(3기둥)';
    else if (p.solarTimeApplied) note += ' · 진태양시 ' + pad2(p.adjustedHour) + ':' + pad2(p.adjustedMinute) + ' 보정';
    else if (!p.input.applySolarTimeOffset) note += ' · 진태양시 보정 안 함';
    if (p.dstApplied) note += ' · 서머타임 보정';
    el.resEngineNote.textContent = note;

    // 사주 네 기둥
    el.resPillars.innerHTML = '';
    var pillarDefs = [
      { label: '연주', gz: p.yearHangul, elText: elementPair(p.yearStemIdx, p.yearBranchIdx) },
      { label: '월주', gz: p.monthHangul, elText: elementPair(p.monthStemIdx, p.monthBranchIdx) },
      { label: '일주', gz: p.dayHangul, elText: elementPair(p.dayStemIdx, p.dayBranchIdx), isDay: true },
      st.timeUnknown
        ? { label: '시주', gz: '—', elText: '시간 모름', isUnknown: true }
        : { label: '시주', gz: p.hourHangul, elText: elementPair(p.hourStemIdx, p.hourBranchIdx) }
    ];
    pillarDefs.forEach(function (def) {
      var tile = document.createElement('div');
      tile.className = 'pillar' + (def.isDay ? ' is-day' : '') + (def.isUnknown ? ' is-unknown' : '');
      var lb = document.createElement('span'); lb.className = 'p-label'; lb.textContent = def.label;
      var gz = document.createElement('span'); gz.className = 'p-gz'; gz.textContent = def.gz;
      var elT = document.createElement('span'); elT.className = 'p-el'; elT.textContent = def.elText;
      tile.appendChild(lb); tile.appendChild(gz); tile.appendChild(elT);
      el.resPillars.appendChild(tile);
    });

    // 일간 · 오행 요약
    var counts = cal.elementCounts;
    var countText = ['木', '火', '土', '金', '水'].map(function (e) {
      return M.ELEMENT_PLAIN[e] + '\u00A0' + counts[e];
    }).join(' · ');
    el.resDayline.innerHTML = '';
    var b1 = document.createElement('b'); b1.textContent = p.dayMasterHangul;
    el.resDayline.appendChild(document.createTextNode('일간은 '));
    el.resDayline.appendChild(b1);
    el.resDayline.appendChild(document.createTextNode(' — ' + p.dayMasterElementPlain + ' 기운이에요. ' + TARGET_YEAR + '년은 ' + gzYear + '년이고, 내 사주 기운은 ' + countText + '예요.'));

    // 기질 3줄
    el.resTraits.innerHTML = '';
    cal.traits.forEach(function (line) {
      var li = document.createElement('li');
      li.textContent = line;
      el.resTraits.appendChild(li);
    });

    // 가장 좋은 달 · 조심할 달
    el.resBest.textContent = cal.bestText;
    el.resCare.textContent = cal.cautionText;

    // 12개월 카드
    el.resGrid.innerHTML = '';
    cal.months.forEach(function (m, i) {
      var card = document.createElement('article');
      card.className = 'month-card';
      card.setAttribute('data-status', m.status);
      card.style.setProperty('--i', String(i));

      var top = document.createElement('div'); top.className = 'mc-top';
      var num = document.createElement('span'); num.className = 'mc-num'; num.textContent = m.label;
      var badge = document.createElement('span'); badge.className = 'mc-badge';
      var dot = document.createElement('i'); dot.className = 'dot';
      badge.appendChild(dot);
      badge.appendChild(document.createTextNode(m.statusLabel));
      top.appendChild(num); top.appendChild(badge);

      var term = document.createElement('p'); term.className = 'mc-term';
      var gz = document.createElement('span'); gz.className = 'mc-gz'; gz.textContent = m.ganziHangul;
      term.appendChild(gz);
      term.appendChild(document.createTextNode(' · ' + m.start.jeolgi + ' ' + m.start.dateText + ' ~ ' + m.end.jeolgi + ' ' + m.end.dateText));

      var kw = document.createElement('p'); kw.className = 'mc-keyword'; kw.textContent = m.keyword;
      var tip = document.createElement('p'); tip.className = 'mc-tip'; tip.textContent = m.tip;

      card.appendChild(top); card.appendChild(term); card.appendChild(kw); card.appendChild(tip);
      card.setAttribute('aria-label', m.label + ' ' + m.statusLabel + ', ' + m.keyword + '. ' + m.tip);
      el.resGrid.appendChild(card);
    });

    // 절기 경계 안내
    var m0 = cal.months[0], m1 = cal.months[1], m11 = cal.months[11];
    var nextJan = M.getMonthlyPillarsForYear(TARGET_YEAR + 1)[0];
    el.resCalnote.textContent =
      m0.label + '은 ' + m1.start.jeolgi + '(' + m1.start.dateText + ') 전이라 지난해 기운이 이어지는 ' + m0.ganziHangul + ' 달이고, ' +
      m1.start.month + '월 ' + m1.start.day + '일 ' + m1.start.jeolgi + '부터 ' + TARGET_YEAR + '년 ' + gzYear + '년의 ' + m1.ganziHangul + ' 달이 시작돼요. ' +
      m11.label + ' ' + m11.start.jeolgi + '(' + m11.start.dateText + ')부터 ' + m11.ganziHangul + ' 달이 이어지고, ' +
      (TARGET_YEAR + 1) + '년 1월은 ' + nextJan.ganziHangul + ' 달이에요.';
  }

  // ─── 이벤트 ─────────────────────────────────────────────────
  function bindEvents() {
    el.genderBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.gender = btn.getAttribute('data-gender');
        el.genderBtns.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      });
    });

    el.calBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.cal = btn.getAttribute('data-cal');
        el.calBtns.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        el.leapWrap.hidden = state.cal !== 'lunar';
        if (state.cal !== 'lunar') el.leap.checked = false;
        onDatePartChange();
      });
    });

    el.year.addEventListener('change', onDatePartChange);
    el.month.addEventListener('change', onDatePartChange);
    el.leap.addEventListener('change', onDatePartChange);
    el.hour.addEventListener('change', updatePreview);
    el.minute.addEventListener('change', updatePreview);
    el.timeUnknown.addEventListener('change', function () {
      el.hour.disabled = !!el.timeUnknown.checked;
      el.minute.disabled = !!el.timeUnknown.checked;
      updatePreview();
    });
    el.solarOffset.addEventListener('change', updatePreview);

    // 생년월일·시간 기본값이 바뀌면 미리보기 갱신
    el.day.addEventListener('change', updatePreview);
    el.name.addEventListener('input', function () { state.name = el.name.value.trim().slice(0, 16); });

    el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      hideError();
      var st = readFormToState();
      if (st.cal === 'lunar' && st.leap) {
        var lm = M.getLunarLeapMonth(st.y);
        if (lm !== st.m) {
          showError(lm ? (st.y + '년에는 윤 ' + lm + '월만 있어요. 윤달 여부를 다시 확인해 주세요.') : (st.y + '년에는 윤달이 없어요. 윤달 체크를 풀어 주세요.'));
          return;
        }
      }
      computeAndShow(st, { save: true, writeUrl: true });
    });

    el.btnEdit.addEventListener('click', goEdit);
    el.btnEditTop.addEventListener('click', goEdit);
    el.btnSave.addEventListener('click', onSaveImage);

    el.posterClose.addEventListener('click', closeModal);
    el.modal.addEventListener('click', function (e) { if (e.target === el.modal) closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !el.modal.hidden) closeModal(); });

    el.clearSaved.addEventListener('click', function () {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      clearQuery();
      state = clone(DEFAULT_STATE);
      hideError();
      syncFormFromState(state);
      toast('저장된 정보를 지웠어요.');
    });
  }

  function goEdit() {
    hideError();
    clearQuery();
    syncFormFromState(state);
    showScreen('input');
  }

  function closeModal() {
    el.modal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  // ─── 한 장 이미지(PNG) — 순수 Canvas, 라이브러리 없음 ───────
  var C = {
    bg: '#faf5ea', card: '#fffdf8', line: '#e7dac2', ivory100: '#faf5ea', ivory200: '#f3ead9', ivory300: '#e7dac2',
    plum950: '#24101e', plum900: '#2c1424', plum800: '#3d1d33', plum700: '#562a47',
    gold200: '#f0dcb2', gold400: '#d9b877', gold500: '#c69b54', gold700: '#8f6a2d',
    ink: '#2a1b26', inkSoft: '#5c4a56', inkMute: '#806d7a',
    good: '#2f6b46', goodBg: '#e6f1e7', goodLine: '#b9d6bf',
    calm: '#745520', calmBg: '#f6eedb', calmLine: '#e3d2ac',
    care: '#9c3a33', careBg: '#f9e8e3', careLine: '#e7c0b9'
  };
  // 글꼴: 고운바탕(Gowun Batang) — styles.css의 @font-face(로컬 woff2)와 같은 이름·fallback
  var FONT_SERIF = '"Gowun Batang","Noto Serif KR","Noto Serif CJK KR","Nanum Myeongjo","AppleMyungjo","Batang",Georgia,serif';
  var FONT_SANS = FONT_SERIF;
  var FONT_FAMILY = 'Gowun Batang';
  var FONT_SAMPLE = '가나다라마바사아자차카타파하 쏭이 님의 2027년 한 장 달력 무오 갑인 병오 경인 · 1월 12월';
  function cfont(size, weight, serif) {
    return (weight || 400) + ' ' + Math.round(size) + 'px ' + (serif ? FONT_SERIF : FONT_SANS);
  }

  function roundRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth) {
    var out = [];
    var paragraphs = String(text).split('\n');
    for (var p = 0; p < paragraphs.length; p++) {
      var para = paragraphs[p];
      if (!para) { out.push(''); continue; }
      // 한글은 글자 단위로, 라틴 숫자는 단어 단위로 끊는 단순 줄바꿈
      var words = para.split(' ');
      var line = '';
      for (var w = 0; w < words.length; w++) {
        var word = words[w];
        var candidate = line ? (line + ' ' + word) : word;
        if (ctx.measureText(candidate).width <= maxWidth) { line = candidate; continue; }
        if (line) { out.push(line); line = ''; }
        if (ctx.measureText(word).width <= maxWidth) { line = word; continue; }
        // 단어 하나가 한 줄보다 길면 글자 단위로 자른다
        var chunk = '';
        for (var c = 0; c < word.length; c++) {
          if (ctx.measureText(chunk + word[c]).width <= maxWidth) chunk += word[c];
          else { out.push(chunk); chunk = word[c]; }
        }
        line = chunk;
      }
      if (line) out.push(line);
    }
    return out;
  }

  function drawLines(ctx, lines, x, y, lineHeight, color, align) {
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], x, y + i * lineHeight);
    return y + lines.length * lineHeight;
  }

  var STATUS_COLORS = {
    good: { fg: C.good, bg: C.goodBg, line: C.goodLine },
    normal: { fg: C.calm, bg: C.calmBg, line: C.calmLine },
    caution: { fg: C.care, bg: C.careBg, line: C.careLine }
  };

  function statusColors(status) { return STATUS_COLORS[status] || STATUS_COLORS.normal; }

  function posterMeta(res) {
    var p = res.pillars, st = res.state;
    var nick = (st.name || '').trim();
    var nameLabel = nick ? nick + ' 님' : '나';
    var gzYear = yearGanziHangul(TARGET_YEAR);
    var datePart;
    if (st.cal === 'lunar') datePart = fmtLunar(p.lunar) + ' → ' + fmtSolar(p.solar);
    else datePart = fmtSolar(p.solar) + ' (' + fmtLunar(p.lunar) + (p.lunar.isLeapMonth ? ' · 윤달' : '') + ')';
    var timePart = st.timeUnknown ? '시간 모름' : pad2(st.hh) + ':' + pad2(st.mm);
    var noteBits = ['천을귀인 기준'];
    if (p.input.unknownTime) noteBits.push('시간 모름 · 3기둥');
    else if (p.solarTimeApplied) noteBits.push('진태양시 ' + pad2(p.adjustedHour) + ':' + pad2(p.adjustedMinute) + ' 보정');
    else if (!p.input.applySolarTimeOffset) noteBits.push('진태양시 보정 안 함');
    if (p.dstApplied) noteBits.push('서머타임 보정');
    var counts = res.calendar.elementCounts;
    var countText = ['木', '火', '土', '金', '水'].map(function (e) { return M.ELEMENT_PLAIN[e] + '\u00A0' + counts[e]; }).join(' · ');
    return {
      nameLabel: nameLabel,
      gzYear: gzYear,
      birthline: datePart + ' · ' + timePart + ' · ' + (st.gender === 'male' ? '남성' : '여성'),
      engineNote: noteBits.join(' · '),
      daylineTop: '일간은 ' + p.dayMasterHangul + ' — ' + p.dayMasterElementPlain + ' 기운이에요.',
      daylineSub: TARGET_YEAR + '년은 ' + gzYear + '년이고, 내 사주 기운은 ' + countText + '예요.'
    };
  }

  function renderPosterCanvas(res) {
    var W = 1080;
    var OUTER = 36;
    var PAD_X = 52;
    var measure = document.createElement('canvas').getContext('2d');
    var cal = res.calendar, p = res.pillars, st = res.state;
    var meta = posterMeta(res);

    // ── 측정 패스 ────────────────────────────────────────────
    // 헤더
    measure.font = cfont(68, 700, true);
    var headerInnerW = W - OUTER * 2 - PAD_X * 2;
    measure.font = cfont(22, 400);
    var metaLines = wrapLines(measure, meta.birthline, headerInnerW);
    var titleTop = 46 + 24 + 24; // pad + brand + gap
    var titleBlockH = 68 * 1.16 * 2; // two lines
    var metaTop = titleTop + titleBlockH + 12;
    var metaBlockH = metaLines.length * 34;
    var pickTop = metaTop + metaBlockH + 22;
    var PICK_H = 108;
    var headerH = pickTop + PICK_H + 46;

    // 사주 카드
    var SAJU_PAD = 40;
    var sajuInnerW = headerInnerW - SAJU_PAD * 2; // 1080-72-104-80=824? let's compute below properly
    sajuInnerW = W - OUTER * 2 - SAJU_PAD * 2;
    measure.font = cfont(24, 400);
    var day1 = wrapLines(measure, meta.daylineTop, sajuInnerW).concat(wrapLines(measure, meta.daylineSub, sajuInnerW));
    var TRAIT_LINE_H = 38;
    var traitFont = cfont(25, 400);
    measure.font = traitFont;
    var traitLines = [];
    var traits = res.calendar.traits.map(function (t) { return wrapLines(measure, t, sajuInnerW - 26); });
    traits.forEach(function (ls) { traitLines = traitLines.concat(ls); });
    var TILE_H = 128;
    var sajuH = SAJU_PAD + 42 + 16 + TILE_H + 16 + day1.length * 34 + 26 + 2 + 22 + 14 + traitLines.length * TRAIT_LINE_H + SAJU_PAD;

    // 달력 카드 그리드
    var CAL_HEAD_H = 0;
    measure.font = cfont(24, 400);
    var calSubLines = wrapLines(measure, '달의 시작은 1일이 아니라 절기예요. 절기 경계와 그 달의 기운을 함께 적었어요.', W - OUTER * 2 - 8);
    CAL_HEAD_H = 46 + 10 + calSubLines.length * 34 + 18;

    var GRID_GAP = 20;
    var CARD_W = (W - OUTER * 2 - GRID_GAP) / 2; // 494
    var CARD_PAD = 26;
    var cardInnerW = CARD_W - CARD_PAD * 2; // 442
    var TIP_SIZE = 21, TIP_LH = 31;
    measure.font = cfont(TIP_SIZE, 400);
    var tipLinesAll = cal.months.map(function (m) { return wrapLines(measure, m.tip, cardInnerW); });
    var maxTipLines = 1;
    tipLinesAll.forEach(function (ls) { if (ls.length > maxTipLines) maxTipLines = ls.length; });
    var CARD_H = CARD_PAD + 54 + 6 + 28 + 8 + 36 + 2 + maxTipLines * TIP_LH + 22;

    var GRID_H = CARD_H * 6 + GRID_GAP * 5;

    // 푸터
    measure.font = cfont(20, 400);
    var footLines = wrapLines(measure, '본 달력은 만세력 흐름을 참고용으로 풀어낸 안내이며, 더 깊은 맞춤 풀이는 문솔 상담소에서 받아 보실 수 있어요.', W - OUTER * 2 - 160);
    var FOOT_H = 30 + 14 + footLines.length * 32 + 10 + 28 + 10;

    var totalH = OUTER + headerH + 26 + sajuH + 26 + CAL_HEAD_H + GRID_H + 30 + FOOT_H + OUTER;

    // ── 실제 캔버스 ─────────────────────────────────────────
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = Math.ceil(totalH);
    var ctx = canvas.getContext('2d');
    ctx.textBaseline = 'top';

    // 배경
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, canvas.height);

    // ── 헤더 ────────────────────────────────────────────────
    var hx = OUTER, hy = OUTER, hw = W - OUTER * 2, hh = headerH;
    ctx.save();
    roundRect(ctx, hx, hy, hw, hh, 34);
    ctx.clip();
    var hg = ctx.createLinearGradient(hx, hy, hx + hw, hy + hh);
    hg.addColorStop(0, '#2b1223');
    hg.addColorStop(0.55, '#38192d');
    hg.addColorStop(1, '#4a2439');
    ctx.fillStyle = hg;
    ctx.fillRect(hx, hy, hw, hh);
    var glow = ctx.createRadialGradient(hx + hw - 110, hy + 20, 10, hx + hw - 110, hy + 20, 430);
    glow.addColorStop(0, 'rgba(217,184,119,0.32)');
    glow.addColorStop(1, 'rgba(217,184,119,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(hx, hy, hw, hh);
    var glow2 = ctx.createRadialGradient(hx + 40, hy + hh + 10, 10, hx + 40, hy + hh + 10, 330);
    glow2.addColorStop(0, 'rgba(116,64,95,0.6)');
    glow2.addColorStop(1, 'rgba(116,64,95,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(hx, hy, hw, hh);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = C.gold400;
    ctx.font = cfont(22, 700, true);
    ctx.fillText('문솔 · 2027 한 장 운세 달력', hx + PAD_X, hy + 46);

    ctx.font = cfont(68, 700, true);
    ctx.fillStyle = '#fbf4e6';
    ctx.fillText(meta.nameLabel + '의', hx + PAD_X, hy + titleTop);
    ctx.fillStyle = C.gold200;
    ctx.fillText('2027년 한 장 달력', hx + PAD_X, hy + titleTop + 68 * 1.16);

    ctx.font = cfont(22, 400);
    drawLines(ctx, metaLines, hx + PAD_X, hy + metaTop, 34, 'rgba(247,239,226,0.82)');

    // 픽 박스 2개
    var pickW = (headerInnerW - 20) / 2;
    var picks = [
      { label: '가장 좋은 달', value: cal.bestText, dot: '#9ed3a9' },
      { label: '조심할 달', value: cal.cautionText, dot: '#eda093' }
    ];
    for (var pi = 0; pi < 2; pi++) {
      var px = hx + PAD_X + pi * (pickW + 20);
      var py = hy + pickTop;
      roundRect(ctx, px, py, pickW, PICK_H, 18);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(217,184,119,0.36)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px + 26, py + 32, 5, 0, Math.PI * 2);
      ctx.fillStyle = picks[pi].dot;
      ctx.fill();
      ctx.font = cfont(20, 700);
      ctx.fillStyle = C.gold200;
      ctx.textAlign = 'left';
      ctx.fillText(picks[pi].label, px + 40, py + 21);

      ctx.font = cfont(33, 700, true);
      ctx.fillStyle = '#fcf5e7';
      ctx.fillText(picks[pi].value, px + 24, py + 52);
    }

    // ── 내 사주 카드 ────────────────────────────────────────
    var sx = OUTER, sy = OUTER + headerH + 26, sw = W - OUTER * 2, sh = sajuH;
    roundRect(ctx, sx, sy, sw, sh, 30);
    ctx.fillStyle = C.card;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = C.line;
    ctx.stroke();

    var ix = sx + SAJU_PAD, iy = sy + SAJU_PAD;
    ctx.textAlign = 'left';
    ctx.font = cfont(34, 700, true);
    ctx.fillStyle = C.plum900;
    ctx.fillText('내 사주', ix, iy);
    ctx.font = cfont(19, 400);
    ctx.fillStyle = C.inkMute;
    ctx.textAlign = 'right';
    ctx.fillText(meta.engineNote, sx + sw - SAJU_PAD, iy + 10);

    // 네 기둥 타일
    var tileTop = iy + 42 + 16;
    var TILE_GAP = 12;
    var tileW = (sajuInnerW - TILE_GAP * 3) / 4;
    var tiles = [
      { label: '연주', gz: p.yearHangul, el: elementPair(p.yearStemIdx, p.yearBranchIdx) },
      { label: '월주', gz: p.monthHangul, el: elementPair(p.monthStemIdx, p.monthBranchIdx) },
      { label: '일주', gz: p.dayHangul, el: elementPair(p.dayStemIdx, p.dayBranchIdx), isDay: true },
      st.timeUnknown
        ? { label: '시주', gz: '—', el: '시간 모름', isUnknown: true }
        : { label: '시주', gz: p.hourHangul, el: elementPair(p.hourStemIdx, p.hourBranchIdx) }
    ];
    for (var ti = 0; ti < tiles.length; ti++) {
      var t = tiles[ti];
      var tx = ix + ti * (tileW + TILE_GAP);
      roundRect(ctx, tx, tileTop, tileW, TILE_H, 18);
      if (t.isDay) {
        var tg = ctx.createLinearGradient(tx, tileTop, tx + tileW, tileTop + TILE_H);
        tg.addColorStop(0, C.plum800);
        tg.addColorStop(1, C.plum700);
        ctx.fillStyle = tg;
        ctx.fill();
      } else {
        ctx.fillStyle = t.isUnknown ? C.card : C.ivory100;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = C.ivory300;
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.font = cfont(19, 400);
      ctx.fillStyle = t.isDay ? C.gold200 : C.inkMute;
      ctx.fillText(t.label, tx + tileW / 2, tileTop + 14);
      ctx.font = cfont(t.isUnknown ? 36 : 46, 700, true);
      ctx.fillStyle = t.isDay ? '#fdf6e8' : (t.isUnknown ? C.inkMute : C.plum900);
      ctx.fillText(t.gz, tx + tileW / 2, tileTop + 40);
      ctx.font = cfont(18, 400);
      ctx.fillStyle = t.isDay ? '#d9c4d2' : C.inkMute;
      ctx.fillText(t.el, tx + tileW / 2, tileTop + 94);
    }

    // 일간 · 오행 줄
    var dayTop = tileTop + TILE_H + 16;
    ctx.textAlign = 'left';
    ctx.font = cfont(24, 400);
    var dayEnd = drawLines(ctx, day1, ix, dayTop, 34, C.inkSoft);
    // 구분선
    var divY = dayEnd + 14;
    ctx.beginPath();
    ctx.moveTo(ix, divY);
    ctx.lineTo(ix + sajuInnerW, divY);
    ctx.lineWidth = 1;
    ctx.strokeStyle = C.ivory300;
    ctx.stroke();

    // 기질
    ctx.font = cfont(23, 700);
    ctx.fillStyle = C.plum800;
    ctx.fillText('타고난 기질', ix, divY + 16);
    var ty = divY + 16 + 30 + 4;
    var lineCursor = 0;
    for (var q = 0; q < traits.length; q++) {
      for (var l = 0; l < traits[q].length; l++) {
        var lyy = ty + lineCursor * TRAIT_LINE_H;
        if (l === 0) {
          ctx.beginPath();
          ctx.arc(ix + 6, lyy + 19, 4, 0, Math.PI * 2);
          ctx.fillStyle = C.gold500;
          ctx.fill();
        }
        ctx.font = cfont(25, 400);
        ctx.fillStyle = C.ink;
        ctx.textAlign = 'left';
        ctx.fillText(traits[q][l], ix + 22, lyy);
        lineCursor++;
      }
    }

    // ── 2027년 열두 달 ──────────────────────────────────────
    var calTop = sy + sh + 26;
    ctx.textAlign = 'left';
    ctx.font = cfont(40, 700, true);
    ctx.fillStyle = C.plum900;
    ctx.fillText('2027년 열두 달', OUTER + 4, calTop);
    ctx.font = cfont(24, 400);
    drawLines(ctx, calSubLines, OUTER + 4, calTop + 46 + 10, 34, C.inkSoft);

    var gridTop = calTop + CAL_HEAD_H;
    var gridLeft = OUTER;

    for (var mi2 = 0; mi2 < cal.months.length; mi2++) {
      var m = cal.months[mi2];
      var col = mi2 % 2, row = Math.floor(mi2 / 2);
      var cx = gridLeft + col * (CARD_W + GRID_GAP);
      var cy = gridTop + row * (CARD_H + GRID_GAP);
      var sc = statusColors(m.status);

      roundRect(ctx, cx, cy, CARD_W, CARD_H, 22);
      ctx.fillStyle = C.card;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = C.line;
      ctx.stroke();

      // 상단 상태 색 띠
      ctx.save();
      roundRect(ctx, cx, cy, CARD_W, CARD_H, 22);
      ctx.clip();
      ctx.fillStyle = sc.fg;
      ctx.fillRect(cx, cy, CARD_W, 5);
      ctx.restore();

      // 월 · 배지
      var cix = cx + CARD_PAD;
      var ciy = cy + CARD_PAD - 4;
      ctx.textAlign = 'left';
      ctx.font = cfont(44, 700, true);
      ctx.fillStyle = C.plum900;
      ctx.fillText(m.label, cix, ciy);

      // 배지
      ctx.font = cfont(20, 700);
      var btw = ctx.measureText(m.statusLabel).width;
      var bpad = 14, bdot = 5, bgap = 8;
      var bw = bpad + bdot * 2 + bgap + btw + bpad;
      var bh = 38;
      var bx = cx + CARD_W - CARD_PAD - bw;
      var by = ciy + 5;
      roundRect(ctx, bx, by, bw, bh, 19);
      ctx.fillStyle = sc.bg;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = sc.line;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx + bpad + bdot, by + bh / 2, bdot, 0, Math.PI * 2);
      ctx.fillStyle = sc.fg;
      ctx.fill();
      ctx.fillStyle = sc.fg;
      ctx.textAlign = 'left';
      ctx.fillText(m.statusLabel, bx + bpad + bdot * 2 + bgap, by + 8);

      // 절기 · 간지
      ctx.font = cfont(21, 400);
      var termY = ciy + 54;
      ctx.fillStyle = C.gold700;
      ctx.font = cfont(21, 700);
      ctx.fillText(m.ganziHangul, cix, termY);
      var gzw = ctx.measureText(m.ganziHangul).width;
      ctx.font = cfont(21, 400);
      ctx.fillStyle = C.inkMute;
      ctx.fillText(' · ' + m.start.jeolgi + ' ' + m.start.dateText + ' ~ ' + m.end.jeolgi + ' ' + m.end.dateText, cix + gzw, termY);

      // 키워드
      ctx.font = cfont(28, 700);
      ctx.fillStyle = C.plum800;
      ctx.textAlign = 'left';
      ctx.fillText(m.keyword, cix, termY + 32);

      // 팁
      ctx.font = cfont(TIP_SIZE, 400);
      drawLines(ctx, tipLinesAll[mi2], cix, termY + 32 + 38, TIP_LH, C.ink);
    }

    // ── 푸터 ────────────────────────────────────────────────
    var fy = gridTop + GRID_H + 26;
    ctx.textAlign = 'center';
    ctx.font = cfont(22, 700, true);
    ctx.fillStyle = C.plum800;
    ctx.fillText('문솔 · 2027 한 장 운세 달력', W / 2, fy);

    ctx.font = cfont(20, 400);
    var fl = wrapLines(ctx, '본 달력은 만세력 흐름을 참고용으로 풀어낸 안내이며, 더 깊은 맞춤 풀이는 문솔 상담소에서 받아 보실 수 있어요.', W - OUTER * 2 - 160);
    drawLines(ctx, fl, W / 2, fy + 44, 32, C.inkSoft, 'center');

    ctx.font = cfont(18, 400);
    ctx.fillStyle = C.inkMute;
    ctx.textAlign = 'center';
    ctx.fillText('AI 연결 없이 이 기기 안에서만 계산했어요 · 입력 정보는 서버로 보내지 않아요.', W / 2, fy + 44 + fl.length * 32 + 14);

    return canvas;
  }

  function safeFileName(res) {
    var nick = (res.state.name || '').trim().replace(/[\\/:*?"<>|\s]+/g, '_');
    return '2027_한장운세달력' + (nick ? '_' + nick : '') + '.png';
  }

  // Canvas에 글을 그리기 전에 고운바탕 400·700이 이 기기에 실제로 올라왔는지 확인한다.
  // (document.fonts가 없거나 로딩이 늦어도 1.5초 뒤에는 그대로 그린다)
  function ensurePosterFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve(false);
    var loads;
    try {
      loads = Promise.all([
        document.fonts.load('400 24px "' + FONT_FAMILY + '"', FONT_SAMPLE),
        document.fonts.load('700 24px "' + FONT_FAMILY + '"', FONT_SAMPLE)
      ]).then(function () { return document.fonts.ready; }).then(function () {
        try { return document.fonts.check('400 24px "' + FONT_FAMILY + '"', FONT_SAMPLE) && document.fonts.check('700 24px "' + FONT_FAMILY + '"', FONT_SAMPLE); }
        catch (e) { return true; }
      });
    } catch (e) {
      loads = Promise.resolve(false);
    }
    var timeout = new Promise(function (resolve) { window.setTimeout(function () { resolve(false); }, 1500); });
    return Promise.race([loads, timeout]).catch(function () { return false; });
  }

  function onSaveImage() {
    if (!lastResult) return;
    var res = lastResult;
    ensurePosterFonts().then(function () {
      // 그 사이 결과가 바뀌었으면 예전 결과로 그리지 않는다
      if (res !== lastResult) return;
      renderAndShowPoster(res);
    });
  }

  function renderAndShowPoster(res) {
    var canvas;
    try {
      canvas = renderPosterCanvas(res);
    } catch (err) {
      toast('이미지를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      return;
    }
    var dataUrl = canvas.toDataURL('image/png');
    var fileName = safeFileName(res);

    // 1) 자동 다운로드 시도
    var blobUrl = null;
    try {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) return;
          try {
            blobUrl = URL.createObjectURL(blob);
            triggerDownload(blobUrl, fileName);
          } catch (e) { /* 미리보기로 대신 안내 */ }
        }, 'image/png');
      } else {
        triggerDownload(dataUrl, fileName);
      }
    } catch (e) { /* 미리보기로 대신 안내 */ }

    // 2) 미리보기 모달 (폰에서는 길게 눌러 저장 가능)
    el.posterImg.src = dataUrl;
    el.posterDownload.href = dataUrl;
    el.posterDownload.setAttribute('download', fileName);
    el.modal.hidden = false;
    document.body.classList.add('modal-open');
    if (res) window.__moonsoleLastPoster = dataUrl;
  }

  function triggerDownload(href, fileName) {
    var a = document.createElement('a');
    a.href = href;
    a.download = fileName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 1000);
  }

  // ─── PWA 서비스워커 ─────────────────────────────────────────
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* 오프라인 설치 실패는 조용히 넘어간다 */ });
    });
  }

  // ─── 시작 ───────────────────────────────────────────────────
  function init() {
    cacheEls();
    buildStaticSelects();
    bindEvents();
    registerServiceWorker();

    var query = parseQuery(location.search);
    if (query) {
      state = query;
      syncFormFromState(state);
      if (computeAndShow(state, { save: false, writeUrl: false })) return;
      showScreen('input');
      showError('주소에 담긴 생년월일을 다시 확인해 주세요.');
      return;
    }

    var saved = loadSavedState();
    if (saved) {
      state = saved;
      syncFormFromState(state);
      if (computeAndShow(state, { save: false, writeUrl: true })) return;
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    }

    syncFormFromState(state);
    showScreen('input');
  }

  // 테스트·디버그용 훅 (화면에는 영향 없음)
  window.__moonsole = {
    getLastResult: function () { return lastResult; },
    renderPosterCanvas: function () { return lastResult ? renderPosterCanvas(lastResult) : null; },
    ensurePosterFonts: ensurePosterFonts,
    fontFamily: FONT_FAMILY
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
