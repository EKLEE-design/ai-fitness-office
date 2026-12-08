/* =========================================================
   AI Fitness 비서실 — app.js
   순수 JavaScript · 외부 라이브러리 없음 · 오프라인 동작
   ========================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     0. 기본 유틸
  --------------------------------------------------------- */
  // 진단용 전역 오류 수집 (콘솔 오류 확인용, 화면에는 영향 없음)
  window.__aifoErrors = [];
  window.addEventListener('error', function (e) {
    window.__aifoErrors.push(String(e.message) + ' @' + (e.filename || '') + ':' + (e.lineno || 0));
  });
  window.addEventListener('unhandledrejection', function (e) {
    window.__aifoErrors.push('promise: ' + e.reason);
  });

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var uid = function (p) { return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  function fmtDateTime(d) {
    d = d instanceof Date ? d : new Date(d);
    if (isNaN(d)) return '';
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) +
      ' (' + DAYS[d.getDay()] + ') ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtShort(d) {
    d = d instanceof Date ? d : new Date(d);
    if (isNaN(d)) return '';
    return (d.getMonth() + 1) + '.' + pad2(d.getDate());
  }
  function fmtDue(s) {
    if (!s) return '';
    var parts = String(s).split('-');
    if (parts.length === 3) return parts[0].slice(2) + '.' + parts[1] + '.' + parts[2];
    return s;
  }
  function relTime(iso) {
    var t = new Date(iso).getTime();
    if (isNaN(t)) return '';
    var diff = (Date.now() - t) / 60000;
    if (diff < 1) return '방금';
    if (diff < 60) return Math.round(diff) + '분 전';
    if (diff < 1440) return Math.round(diff / 60) + '시간 전';
    if (diff < 1440 * 7) return Math.round(diff / 1440) + '일 전';
    return fmtShort(iso);
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------------------------------------------------------
     1. 상수 · 데이터 모델
  --------------------------------------------------------- */
  var KEY = 'aifo.data.v1';

  var ROLES = [
    {
      id: 'wod', no: '①', name: '운동처방 비서', short: '운동처방', emoji: '🏋️', color: '#0D9488',
      tag: 'ACSM · 국민체력100 · 맞춤형 운동처방',
      profile: 'ACSM 기준과 국민체력100 체력측정 결과를 연결해 대상자별 맞춤형 운동처방(FITT-VP)과 안전지침을 설계합니다.',
      duties: [
        'ACSM·국민체력100 기반 맞춤형 운동처방 설계',
        '체력측정 결과 기반 운동프로그램 단계화(적응기·강화기)',
        '고령자·만성질환자 운동 전 스크리닝과 의뢰 기준',
        '현장 적용 가이드·사례 축적 및 재평가 주기 관리'
      ],
      quick: ['고령자 근감소 예방 12주 운동프로그램 설계', '체력측정 결과 기반 맞춤 운동처방안 작성', 'ACSM 최신 운동처방 지침 요약']
    },
    {
      id: 'adm', no: '②', name: '행정지원 비서', short: '행정지원', emoji: '📋', color: '#2563EB',
      tag: '보고서 · 공문 · 사업계획 · 성과관리',
      profile: '공공기관 문서 체계에 맞춘 보고서·공문·사업계획서를 작성하고, 성과지표와 예산·일정을 함께 관리합니다.',
      duties: [
        '보고서·공문·사업계획서 초안 작성 및 형식 정비',
        '성과관리(산출·결과 지표) 설계와 실적 점검',
        '예산 편성·집행 가능 항목 확인과 단가 비교',
        '회의·행사 운영 및 결재 일정 역산 관리'
      ],
      quick: ['2027년 국민체력100 사업계획서 초안 작성', '주간 업무보고서 양식으로 정리', '예산 편성 근거자료 비교표 작성']
    },
    {
      id: 'dat', no: '③', name: '데이터 분석 비서', short: '데이터', emoji: '📊', color: '#7C3AED',
      tag: '엑셀 · 체력측정 데이터 · 통계 · KPI',
      profile: '체력측정 데이터를 정제해 통계 분석과 성과지표(KPI) 산출, 시각화까지 담당합니다.',
      duties: [
        '엑셀·CSV 체력측정 데이터 정제(결측·이상치 처리)',
        '사전·사후 비교 및 집단별 통계 분석',
        '성과지표(KPI) 정의와 대시보드 구성',
        '분석 결과 해석 주의사항·한계 명시'
      ],
      quick: ['체력측정 데이터 결측·이상치 점검', '참여자 체력 개선율 지표 산출', '월간 성과 대시보드 구성안 작성']
    },
    {
      id: 'res', no: '④', name: '학술연구 비서', short: '학술연구', emoji: '📚', color: '#D97706',
      tag: '논문 · 정책자료 · 법령 · 가이드라인',
      profile: '국내외 논문과 정책자료, 최신 가이드라인을 조사해 근거 수준과 함께 정리합니다.',
      duties: [
        '국내외 논문·학술자료 조사(출처·발표일·원문 링크)',
        '근거 수준 구분(RCT·코호트·전문가 합의)',
        '국내외 정책·법령·지침 변경사항 추적',
        '사실 / 해석 / 제안 구분 보고'
      ],
      quick: ['운동처방 최신 논문 5건 요약', '국내외 체력측정 지침 비교표 작성', '관련 법령·고시 개정사항 정리']
    },
    {
      id: 'spc', no: '⑤', name: '우주체력 비서', short: '우주체력', emoji: '🚀', color: '#DB2777',
      tag: 'NASA · ESA · 미세중력 운동생리학',
      profile: 'NASA HRP·ESA 연구와 ISS 실험 결과를 추적해 미세중력 환경 체력관리와 지상 적용 시사점을 도출합니다.',
      duties: [
        'NASA HRP·ESA 우주인 건강·운동 연구 동향',
        '미세중력 환경 골밀도·근감소·심혈관 변화 분석',
        '지상 유사모델(침상안정·하체현수) 연구 비교',
        '국민체력100 프로그램 응용 가능성 검토'
      ],
      quick: ['주간 우주인 체력관리 연구 동향 정리', '우주인 근감소 대응 프로토콜 요약', '지상 고령자 프로그램 응용 시사점 도출']
    },
    {
      id: 'aix', no: '⑥', name: 'AI 혁신 비서', short: 'AI혁신', emoji: '🤖', color: '#16A34A',
      tag: 'AI 에이전트 · 디지털 전환 · 업무 자동화',
      profile: 'AI 에이전트와 업무 자동화, 시스템 기획을 맡아 반복 업무를 줄이고 디지털 전환을 설계합니다.',
      duties: [
        'AI 에이전트·업무 자동화 설계(정기 조사·보고 초안)',
        '디지털 전환 로드맵과 시스템 요구사항 정의',
        '개인정보·내부통제 요건 검토',
        '현장 사용자 UX와 도입 효과(시간·오류율) 측정'
      ],
      quick: ['반복 업무 자동화 후보 5건 도출', 'AI 운동처방시스템 요구사항 정의서 작성', '무료 도구 기반 대체안 비교표 작성']
    },
    {
      id: 'evt', no: '⑦', name: '대외이벤트 비서', short: '이벤트', emoji: '🎪', color: '#0891B2',
      tag: '공공기관 이벤트 · 자동 응모 · 퀴즈 대리 · 사전 승인',
      profile: '매일 오전 10시 공공기관 이벤트를 확인하고, 이름·연락처만 있으면 응모되는 이벤트는 자동으로 응모합니다. 퀴즈형 이벤트는 근거를 찾아 대신 풀어 응모하고, 주민번호·계좌처럼 추가 정보가 필요하면 응모 전에 사전 승인을 받습니다.',
      duties: [
        '매일 오전 10:00 공공기관 이벤트 확인·정리(마감·자격·경품)',
        '이름·연락처 전용 이벤트 자동 응모',
        '퀴즈형 이벤트 정답 조사·대리 풀이',
        '추가 정보(주민번호·계좌·주소 등) 필요 시 응모 전 사전 승인 요청'
      ],
      quick: ['오늘 공공기관 이벤트 확인해줘', '이름·연락처로 응모되는 이벤트 응모해줘', '이번 주 퀴즈 이벤트 정답 찾아 응모해줘']
    }
  ];
  var ROLE_MAP = {};
  ROLES.forEach(function (r) { ROLE_MAP[r.id] = r; });
  function roleById(id) { return ROLE_MAP[id] || null; }
  function roleName(id) { var r = ROLE_MAP[id]; return r ? r.short + ' 비서' : '미지정'; }

  var PRIO = {
    urgent: { label: '긴급', color: '#E11D48' },
    high: { label: '높음', color: '#D97706' },
    normal: { label: '보통', color: '#0066CC' }
  };
  var STATUS = [
    { id: 'wait', label: '대기', color: '#7C8AA0' },
    { id: 'doing', label: '진행 중', color: '#0284C7' },
    { id: 'review', label: '검토 중', color: '#D97706' },
    { id: 'done', label: '완료', color: '#16A34A' }
  ];
  /* 현황판(로열블루 유리 패널) 위에서 또렷하게 보이는 밝은 상태색 */
  var BOARD_COLORS = { wait: '#E2E8F0', doing: '#7DD3FC', review: '#FDE68A', done: '#6EE7B7' };
  var STATUS_MAP = {};
  STATUS.forEach(function (s) { STATUS_MAP[s.id] = s; });

  function seedData() {
    var now = Date.now();
    function iso(minsAgo) { return new Date(now - minsAgo * 60000).toISOString(); }
    return {
      version: 1,
      tasks: [
        {
          id: 't_seed_01', title: '국내 체육정책·스포츠 뉴스 브리핑', roles: ['res'], priority: 'normal', status: 'doing',
          detail: '매일 07:00 국내 체육정책·스포츠 주요 뉴스를 조사해 출처·발표일·원문 링크와 함께 브리핑합니다.',
          due: '', repeat: '매일 07:00', createdAt: iso(2600), updatedAt: iso(600)
        },
        {
          id: 't_seed_02', title: '일일 긴급·중요 동향 모니터링', roles: ['aix'], priority: 'high', status: 'doing',
          detail: '09:00·15:00 기관·법령·안전 관련 긴급·중요 동향을 확인하고, 중복 보고를 피해 신규 사항만 보고합니다.',
          due: '', repeat: '매일 09:00 / 15:00', createdAt: iso(2600), updatedAt: iso(90)
        },
        {
          id: 't_seed_03', title: '월간 사업 성과지표 보고서', roles: ['dat', 'adm'], priority: 'urgent', status: 'review',
          detail: '이번 달 체력측정·인증 실적과 성과지표를 집계하고, 전월 대비 증감과 원인 분석을 표로 정리해 보고서를 작성합니다.',
          due: '', repeat: '매월 말일 15:00', createdAt: iso(1500), updatedAt: iso(120)
        },
        {
          id: 't_seed_04', title: 'AI Fitness 비서실 모바일 웹앱 검토', roles: ['aix'], priority: 'high', status: 'review',
          detail: '3D 가상 사무실·업무 지시·현황 보드·회의실·메모 기능을 구현했습니다. 스마트폰에서 열어 사용성을 확인한 뒤 홈 화면에 추가해 주세요.',
          due: '2026-11-29', repeat: '', createdAt: iso(40), updatedAt: iso(20)
        },
        {
          id: 't_seed_05', title: '주간 국민체력100 업무보고서', roles: ['adm'], priority: 'normal', status: 'wait',
          detail: '금주 실적·차주 계획·이슈를 정리한 주간 업무보고서를 작성합니다. 결론 우선 구성, 근거 표 포함.',
          due: '2026-12-04', repeat: '매주 금 16:00', createdAt: iso(2600), updatedAt: iso(2600)
        },
        {
          id: 't_seed_06', title: '월간 국민체력100 발전방안 보고서', roles: ['dat', 'adm'], priority: 'high', status: 'wait',
          detail: '12월호: 사업 성과지표 분석과 발전방안 제언. 최근 3년 실적 비교표와 국민체력100 적용 시사점을 포함합니다.',
          due: '2026-12-01', repeat: '매월 1일 09:00', createdAt: iso(2600), updatedAt: iso(2600)
        },
        {
          id: 't_seed_07', title: '주간 운동처방 학술논문 브리핑', roles: ['res'], priority: 'normal', status: 'wait',
          detail: 'ACSM·국내 학회 최신 운동처방 논문 3~5건을 근거 수준과 함께 요약합니다.',
          due: '2026-11-30', repeat: '매주 월 08:00', createdAt: iso(2600), updatedAt: iso(2600)
        },
        {
          id: 't_seed_08', title: '주간 우주인 체력관리 연구 동향', roles: ['spc'], priority: 'normal', status: 'done',
          detail: 'NASA HRP·ESA 최신 보고서와 ISS 실험 결과를 정리하고 지상 적용 시사점을 도출했습니다.',
          due: '', repeat: '매주 토 09:00', createdAt: iso(2600), updatedAt: iso(900)
        },
        {
          id: 't_seed_09', title: '주간 공공기관 경영혁신·우수사례 조사', roles: ['adm'], priority: 'normal', status: 'done',
          detail: '타 공공기관 경영혁신 우수사례 3건을 조사하고 국민체력100 적용 시사점을 정리했습니다.',
          due: '', repeat: '매주 금 09:00', createdAt: iso(2600), updatedAt: iso(2100)
        },
        {
          id: 't_seed_10', title: '차주 출장 일정 및 회의 준비', roles: ['adm'], priority: 'normal', status: 'wait',
          detail: '차주 출장 일정과 회의 안건을 정리하고, 이동 시간을 고려한 준비물·자료 목록을 확인합니다.',
          due: '', repeat: '매주 금 15:00', createdAt: iso(1800), updatedAt: iso(1800)
        },
        {
          id: 't_seed_11', title: '공공기관 이벤트 확인·응모 (매일 10:00)', roles: ['evt'], priority: 'normal', status: 'doing',
          detail: '매일 오전 10:00 공공기관 이벤트를 확인해 마감·자격·경품을 정리하고, 이름·연락처만 필요한 이벤트는 응모합니다. 추가 정보가 필요하면 응모 전에 승인을 요청합니다.',
          due: '', repeat: '매일 10:00', createdAt: iso(2600), updatedAt: iso(55)
        }
      ],
      meetings: [],
      memos: [
        {
          id: 'm_seed_01', title: '비서실 운영 원칙 (요약)',
          body: '1. 모든 보고는 한국어, 결론 우선(두괄식)\n2. 사실 / 분석 / 제안을 구분\n3. 출처·발표일·원문 링크 포함\n4. 확인되지 않은 정보·통계는 생성하지 않음\n5. 개인정보·기관 내부자료는 외부 전송 금지\n6. 전화·예약·결제·외부 발송은 사전 승인 후 진행\n7. 반복 업무는 자동화 방안을 함께 제안',
          createdAt: iso(2600), updatedAt: iso(2600)
        }
      ],
      settings: { lastTab: 'office' }
    };
  }

  /* ---------------------------------------------------------
     2. 저장소
  --------------------------------------------------------- */
  var Store = {
    data: null,
    available: true,
    load: function () {
      var d = null;
      try {
        var raw = localStorage.getItem(KEY);
        if (raw) d = JSON.parse(raw);
      } catch (e) { this.available = false; }
      if (!d || !d.tasks) d = seedData();
      if (!d.memos) d.memos = [];
      if (!d.meetings) d.meetings = [];
      if (!d.settings) d.settings = { lastTab: 'office' };
      this.data = d;
      this.save();
      return d;
    },
    save: function () {
      if (!this.available) return;
      try { localStorage.setItem(KEY, JSON.stringify(this.data)); }
      catch (e) {
        this.available = false;
        toast('저장 공간이 부족해 자동 저장이 중단되었습니다. JSON 내보내기로 백업해 주세요.');
      }
    }
  };

  /* ---------------------------------------------------------
     3. 화면 공통: 탭 · 시트 · 토스트
  --------------------------------------------------------- */
  var state = {
    tab: 'office',
    boardRole: 'all',
    boardStatus: 'all',
    orderRoles: [],
    orderPriority: 'normal',
    meetingPick: [],
    editingMemo: null,
    openMeeting: null
  };

  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  function switchTab(tab, opts) {
    opts = opts || {};
    if (!$('#view-' + tab)) return;
    state.tab = tab;
    $$('.view').forEach(function (v) { v.classList.remove('active'); });
    $('#view-' + tab).classList.add('active');
    $$('.tab').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === tab);
    });
    if (Store.data) { Store.data.settings.lastTab = tab; Store.save(); }
    if (tab === 'board' && opts.status) {
      state.boardStatus = opts.status;
      state.boardRole = 'all';
      $$('#board-role-filter .chip').forEach(function (x) {
        x.classList.toggle('on', x.getAttribute('data-role') === 'all');
      });
      renderBoard();
    }
    if (tab === 'office') { Office.resize(); Office.requestDraw(); }
    if (tab === 'memo') renderMemos();
    if (tab === 'meeting') renderMeetingHistory();
    var view = $('#view-' + tab);
    if (view && !opts.keepScroll) view.scrollTop = 0;
  }

  function openSheet(html) {
    var wrap = $('#sheet');
    $('#sheet-body').innerHTML = html;
    wrap.classList.add('open');
    $('#sheet-body').scrollTop = 0;
  }
  function closeSheet() {
    $('#sheet').classList.remove('open');
    if (Office.selected) { Office.selected = null; Office.requestDraw(); }
  }

  /* ---------------------------------------------------------
     3.5 화면 켜짐 유지 (Screen Wake Lock)
       · 앱을 보고 있는 동안 휴대폰 화면이 꺼지지 않게 유지
       · 기본값 켜짐, 상단 상태 칩으로 끄고 켜기 (localStorage 저장)
       · 미지원 · 절전 모드 거절 시에도 오류 없이 상태만 안내
  --------------------------------------------------------- */
  var WAKE_KEY = 'aifo.wakeLock.v1';
  var WAKE_MSG = {
    on: '화면 켜짐 유지 중 — 앱을 보는 동안 화면이 꺼지지 않습니다. 눌러서 끕니다.',
    wait: '화면 켜짐 유지 켜짐 — 앱으로 돌아오면 다시 유지됩니다. 눌러서 끕니다.',
    warn: '지금은 화면 유지를 시작하지 못했습니다(절전 모드·배터리 등). 화면이 자동으로 꺼지는 상태이며, 눌러서 끕니다.',
    off: '화면 켜짐 유지가 꺼져 있습니다. 눌러서 켭니다.',
    na: '이 브라우저에서는 화면 켜짐 유지를 지원하지 않습니다.'
  };

  var Wake = {
    KEY: WAKE_KEY,
    supported: false,
    enabled: true,          // 저장값이 없으면 기본 켜짐
    sentinel: null,         // 현재 잡고 있는 WakeLockSentinel
    blocked: false,         // 요청이 거절된 상태(절전 모드 등)
    reqSeq: 0,              // 최신 요청 식별자(늦게 도착한 응답 무시)
    lastResult: '',
    lastTry: 0,
    stats: { requests: 0, granted: 0, failed: 0, releases: 0 },

    /* 저장값·지원 여부 읽기 */
    load: function () {
      var raw = null;
      try { raw = localStorage.getItem(this.KEY); } catch (e) { raw = null; }
      this.enabled = (raw === '0') ? false : true;
      this.supported = !!(navigator.wakeLock && typeof navigator.wakeLock.request === 'function');
      if (raw !== '0' && raw !== '1') this.save();   // 기본값(켜짐)을 처음 한 번 저장
      return this;
    },

    save: function () {
      try { localStorage.setItem(this.KEY, this.enabled ? '1' : '0'); } catch (e) { }
    },

    /* 지원 여부 다시 확인(브라우저 정책 변경·다른 환경) */
    refresh: function () {
      this.supported = !!(navigator.wakeLock && typeof navigator.wakeLock.request === 'function');
      this.render();
      return this;
    },

    state: function () {
      if (!this.supported) return 'na';
      if (!this.enabled) return 'off';
      if (this.sentinel) return 'on';
      return this.blocked ? 'warn' : 'wait';
    },

    /* 화면 잠금 요청 — 실패해도 예외를 밖으로 내보내지 않는다 */
    request: function (opts) {
      opts = opts || {};
      var self = this;
      if (!this.supported || !this.enabled) { this.render(); return null; }
      if (this.sentinel) { this.render(); return this.sentinel; }
      if (document.hidden) { this.render(); return null; }

      this.stats.requests++;
      this.lastTry = Date.now();
      var seq = ++this.reqSeq;
      try {
        var p = navigator.wakeLock.request('screen');
        if (!p || typeof p.then !== 'function') throw new Error('wakeLock.request returned no promise');
        p.then(function (sentinel) {
          if (seq !== self.reqSeq || !self.enabled) {   // 그 사이에 꺼졌거나 더 새 요청이 있음
            try { if (sentinel && sentinel.release) sentinel.release(); } catch (e) { }
            return;
          }
          self.sentinel = sentinel;
          self.blocked = false;
          self.lastResult = 'granted';
          self.stats.granted++;
          try {
            if (sentinel && typeof sentinel.addEventListener === 'function') {
              sentinel.addEventListener('release', function () {
                if (self.sentinel === sentinel) self.sentinel = null;
                self.stats.releases++;
                self.render();
              });
            }
          } catch (e) { }
          if (opts.notify) toast('화면 켜짐 유지를 시작했습니다. 앱을 보는 동안 화면이 꺼지지 않습니다.');
          self.render();
        }, function (err) {
          if (seq !== self.reqSeq) return;
          self.sentinel = null;
          self.blocked = true;
          self.lastResult = (err && err.name) || 'error';
          self.stats.failed++;
          if (opts.notify) {
            toast('화면 유지를 시작하지 못했습니다(' + self.lastResult + '). 절전 모드이거나 배터리가 부족할 수 있습니다.');
          }
          self.render();
        });
      } catch (e) {
        this.sentinel = null;
        this.blocked = true;
        this.lastResult = (e && e.name) || 'error';
        this.stats.failed++;
        if (opts.notify) toast('화면 유지를 시작하지 못했습니다. 이 브라우저에서는 지원되지 않을 수 있습니다.');
        this.render();
      }
      return null;
    },

    /* 잠금 해제 */
    release: function () {
      var s = this.sentinel;
      this.sentinel = null;
      this.blocked = false;
      this.reqSeq++;             // 진행 중이던 요청 결과는 무시
      if (s) {
        this.stats.releases++;
        try {
          var r = s.release();
          if (r && typeof r.then === 'function') r.then(function () { }, function () { });
        } catch (e) { }
      }
      this.render();
    },

    /* 사용자가 칩을 눌렀을 때 */
    tap: function () {
      if (!this.supported) {
        this.refresh();
        toast('이 브라우저에서는 화면 켜짐 유지를 지원하지 않습니다. Chrome 최신 버전에서 https 주소(또는 설치형 앱)로 열면 사용할 수 있습니다.');
        return;
      }
      if (this.enabled && this.state() === 'warn') {   // 거절 상태 → 다시 시도
        this.request({ notify: true });
        return;
      }
      if (this.enabled && this.state() === 'warn') {   // 거절 상태 → 다시 한 번 요청
        this.request({ notify: true });
        return;
      }
      this.enabled = !this.enabled;
      this.save();
      if (this.enabled) {
        this.request({ notify: true });
      } else {
        this.release();
        toast('화면 유지를 껐습니다. 이제 화면이 자동으로 꺼집니다.');
      }
      this.render();
    },

    /* 상단 상태 칩 표시 */
    render: function () {
      var btn = $('#wake-toggle');
      if (!btn) return;
      var st = this.state();
      var ic = $('#wake-ic'), lb = $('#wake-label');
      var icon = (st === 'on' || st === 'wait') ? '🔆' : (st === 'warn' ? '⚠️' : '🌙');
      var label = (st === 'off' || st === 'na') ? '기본' : '화면유지';
      btn.className = 'lab-chip lab-wake ' + st;
      btn.setAttribute('aria-pressed', this.enabled && st !== 'na' ? 'true' : 'false');
      btn.setAttribute('title', WAKE_MSG[st] || WAKE_MSG.off);
      btn.setAttribute('aria-label', '화면 켜짐 유지: ' + (WAKE_MSG[st] || WAKE_MSG.off));
      if (ic) ic.textContent = icon;
      if (lb) lb.textContent = label;
    },

    init: function () {
      var self = this;
      this.load();
      var btn = $('#wake-toggle');
      if (btn) {
        btn.addEventListener('click', function (e) { e.preventDefault(); self.tap(); });
      }
      // 앱이 다시 보이면(브라우저가 자동 해제한 뒤) 자동 재요청
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) { self.sentinel = null; self.render(); }
        else self.request();
      });
      window.addEventListener('pageshow', function () { self.request(); });
      window.addEventListener('focus', function () {
        if (!self.sentinel) self.request();
      });
      // 잠금이 풀린 뒤 사용자가 앱을 조작하면 10초 간격으로 한 번씩 재시도
      document.addEventListener('pointerdown', function (e) {
        if (!self.enabled || !self.supported || self.sentinel || document.hidden) return;
        if (btn && e && e.target && btn.contains(e.target)) return;
        if (Date.now() - self.lastTry < 10000) return;
        self.request();
      }, true);
      this.render();
      this.request();
      return this;
    }
  };

  /* ---------------------------------------------------------
     4. 3D 사무실 (일러스트 씬 · 줌/팬 · 핫스팟)
  --------------------------------------------------------- */
  var SCENE_W = 900, SCENE_H = 1285;   // office-scene 이미지 원본 비율

  var Office = {
    stage: null, vp: null, cam: null, box: null,
    z: 1, minZ: 1, maxZ: 3, tx: 0, ty: 0,
    bw: 0, bh: 0, vw: 0, vh: 0,
    selected: null, moved: 0, dragging: false,

    init: function () {
      var self = this;
      this.stage = $('#office-stage');
      this.vp = $('#scene-viewport');
      this.cam = $('#scene-cam');
      this.box = $('#scene-box');
      if (!this.vp) return;
      this.bind();
      this.layout();
      if (window.ResizeObserver) {
        new ResizeObserver(function () { self.layout(); }).observe(this.vp);
      }
      window.addEventListener('resize', function () { self.layout(); });
    },

    /* 씬 박스를 뷰포트에 맞춰(contain) 배치 */
    layout: function () {
      if (!this.vp) return;
      var r = this.vp.getBoundingClientRect();
      var w = Math.round(r.width), h = Math.round(r.height);
      if (!w || !h) return;
      this.vw = w; this.vh = h;
      var pad = w < 520 ? 6 : 18;
      var aw = Math.max(60, w - pad * 2), ah = Math.max(60, h - pad * 2);
      var ratio = SCENE_W / SCENE_H;
      var bw = aw, bh = aw / ratio;
      if (bh > ah) { bh = ah; bw = ah * ratio; }
      if (Math.abs(bw - this.bw) < 0.5 && Math.abs(bh - this.bh) < 0.5) { this.apply(false); return; }
      this.bw = bw; this.bh = bh;
      this.box.style.width = bw.toFixed(1) + 'px';
      this.box.style.height = bh.toFixed(1) + 'px';
      this.box.style.setProperty('--hbf', clamp(bw / 36, 9.2, 16).toFixed(1) + 'px');
      this.apply(true);
    },

    limits: function () {
      var alive = this.z > 1.001 ? 20 : 0;
      return {
        x: Math.max(0, (this.bw * this.z - this.vw) / 2) + alive,
        y: Math.max(0, (this.bh * this.z - this.vh) / 2) + alive
      };
    },

    render: function () {
      if (!this.cam) return;
      this.cam.style.transform = 'translate(-50%,-50%) translate(' +
        this.tx.toFixed(1) + 'px,' + this.ty.toFixed(1) + 'px) scale(' + this.z.toFixed(3) + ')';
      this.box.style.setProperty('--iz', (1 / this.z).toFixed(4));
    },

    apply: function (smooth) {
      if (!this.cam) return;
      var lim = this.limits();
      this.tx = clamp(this.tx, -lim.x, lim.x);
      this.ty = clamp(this.ty, -lim.y, lim.y);
      this.cam.classList.toggle('smooth', smooth !== false);
      this.render();
      this.syncSelected();
    },

    zoomBy: function (k) { this.zoomTo(this.z * k); },

    zoomTo: function (z) {
      this.z = clamp(z, this.minZ, this.maxZ);
      if (this.z <= this.minZ + 0.002) { this.tx = 0; this.ty = 0; }
      this.apply(true);
    },

    reset: function () {
      this.z = 1; this.tx = 0; this.ty = 0; this.selected = null;
      this.apply(true);
      toast('시점을 초기화했습니다.');
    },

    resize: function () { this.layout(); },
    requestDraw: function () { this.syncSelected(); },

    syncSelected: function () {
      var sel = this.selected;
      $$('.hot').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-hot') === sel);
      });
    },

    handleHit: function (id) {
      if (id === 'board') { switchTab('board'); toast('업무 현황 보드로 이동했습니다.'); return; }
      if (id === 'meeting') { switchTab('meeting'); return; }
      if (id === 'director') { openDirectorSheet(); return; }
      if (ROLE_MAP[id]) openRoleSheet(id);
    },

    shade: function (hex, k) {
      var h = String(hex || '#2563EB').replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      function mix(c) { c = c * k; if (k > 1) c = c + (255 - c) * (k - 1) * 0.9; return clamp(Math.round(c), 0, 255); }
      return 'rgb(' + mix(r) + ',' + mix(g) + ',' + mix(b) + ')';
    },

    bind: function () {
      var self = this;
      var vp = this.vp;
      var ptrs = {}, start = null, lastDist = 0, anchorZ = 1;

      function pos(e) {
        var r = vp.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }
      function rubber(v, lim) {
        if (v > lim) return lim + (v - lim) * 0.3;
        if (v < -lim) return -lim + (v + lim) * 0.3;
        return v;
      }
      function killHint() {
        var hint = $('#office-hint');
        if (hint && hint.style.opacity !== '0') hint.style.opacity = '0';
      }

      var captured = false;

      vp.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        /* 캡처는 실제로 끌기 시작한 뒤에 건다 — 미리 걸면 핫스팟 클릭이 뷰포트로 흡수된다 */
        captured = false;
        ptrs[e.pointerId] = pos(e);
        var n = Object.keys(ptrs).length;
        if (n === 1) {
          start = { x: e.clientX, y: e.clientY, tx: self.tx, ty: self.ty, t: Date.now() };
          self.moved = 0;
          self.dragging = true;
          vp.classList.add('dragging');
          self.cam.classList.remove('smooth');
        } else if (n === 2) {
          var ks = Object.keys(ptrs);
          lastDist = Math.hypot(ptrs[ks[0]].x - ptrs[ks[1]].x, ptrs[ks[0]].y - ptrs[ks[1]].y) || 0;
          anchorZ = self.z;
        }
      });

      vp.addEventListener('pointermove', function (e) {
        if (!ptrs[e.pointerId]) return;
        ptrs[e.pointerId] = pos(e);
        var n = Object.keys(ptrs).length;
        if (n === 1 && self.dragging && start) {
          var dx = e.clientX - start.x, dy = e.clientY - start.y;
          self.moved = Math.max(self.moved, Math.abs(dx) + Math.abs(dy));
          if (self.moved > 3) killHint();
          if (self.moved > 8 && !captured) {
            captured = true;
            try { if (vp.setPointerCapture) vp.setPointerCapture(e.pointerId); } catch (err) { }
          }
          var lim = self.limits();
          self.tx = rubber(start.tx + dx, lim.x);
          self.ty = rubber(start.ty + dy, lim.y);
          self.cam.classList.remove('smooth');
          self.render();
        } else if (n === 2) {
          var ks = Object.keys(ptrs);
          var dist = Math.hypot(ptrs[ks[0]].x - ptrs[ks[1]].x, ptrs[ks[0]].y - ptrs[ks[1]].y);
          if (lastDist > 24) {
            self.z = clamp(anchorZ * (dist / lastDist), self.minZ, self.maxZ);
            self.apply(false);
            killHint();
            self.moved = 99;
          }
        }
        if (e.cancelable) e.preventDefault();
      }, { passive: false });

      function end(e) {
        if (ptrs[e.pointerId]) delete ptrs[e.pointerId];
        if (Object.keys(ptrs).length === 0) {
          self.dragging = false;
          captured = false;
          vp.classList.remove('dragging');
          lastDist = 0;
          self.apply(true);     // 러버밴드 복귀
        } else if (Object.keys(ptrs).length === 1) {
          var k = Object.keys(ptrs)[0];
          start = { x: ptrs[k].x + vp.getBoundingClientRect().left, y: ptrs[k].y + vp.getBoundingClientRect().top, tx: self.tx, ty: self.ty, t: Date.now() };
          anchorZ = self.z;
        }
      }
      vp.addEventListener('pointerup', end);
      vp.addEventListener('pointercancel', function (e) { delete ptrs[e.pointerId]; self.dragging = false; captured = false; vp.classList.remove('dragging'); lastDist = 0; self.apply(true); });

      vp.addEventListener('wheel', function (e) {
        if (!e.ctrlKey && Math.abs(e.deltaY) < 1) return;
        e.preventDefault();
        self.zoomTo(self.z * (e.deltaY > 0 ? 0.9 : 1.1));
        killHint();
      }, { passive: false });

      vp.addEventListener('dblclick', function (e) {
        e.preventDefault();
        self.zoomTo(self.z < 1.5 ? 2 : 1);
      });

      /* 핫스팟 / 전광판 클릭 (드래그 후에는 무시) */
      this.box.addEventListener('click', function (e) {
        if (self.moved > 10) return;
        var el = e.target && e.target.closest ? e.target.closest('[data-hot]') : null;
        if (!el) return;
        e.preventDefault();
        self.handleHit(el.getAttribute('data-hot'));
      });
    }
  };

  /* ---------------------------------------------------------
     5. 카운트 · 비서실장 시트 · 비서 상세 시트
  --------------------------------------------------------- */
  function countByStatus() {
    var c = { wait: 0, doing: 0, review: 0, done: 0 };
    (Store.data ? Store.data.tasks : []).forEach(function (t) { if (c[t.status] != null) c[t.status]++; });
    return c;
  }
  function tasksOfRole(id) {
    return (Store.data.tasks || []).filter(function (t) {
      return t.roles && t.roles.indexOf(id) >= 0 && t.status !== 'done';
    });
  }
  function roleStatus(id) {
    var list = tasksOfRole(id);
    if (list.some(function (t) { return t.status === 'review'; })) return STATUS_MAP.review;
    if (list.some(function (t) { return t.status === 'doing'; })) return STATUS_MAP.doing;
    if (list.some(function (t) { return t.status === 'wait'; })) return STATUS_MAP.wait;
    /* 진행 중 업무가 없고 완료 이력도 없으면 '대기'(배정 전) — 완료로 오해하지 않도록 */
    var hasDone = (Store.data ? Store.data.tasks : []).some(function (t) {
      return t.roles && t.roles.indexOf(id) >= 0 && t.status === 'done';
    });
    return hasDone ? STATUS_MAP.done : STATUS_MAP.wait;
  }

  function openDirectorSheet() {
    Office.selected = 'director';
    Office.requestDraw();
    var c = countByStatus();
    var total = c.wait + c.doing + c.review + c.done;
    var html = '' +
      '<div class="sheet-grab"></div>' +
      '<button class="sheet-close" id="sheet-x">✕</button>' +
      '<div class="ch-head">' +
      '<div class="ch-av" style="--c1:#E3EEFB;--c2:#BFD9F5">🧑‍💼</div>' +
      '<div><h3>AI 비서실장 데스크</h3>' +
      '<div class="tagline">' + ROLES.length + '개 전문 부서 총괄 · 업무 배분 · 결과 통합</div>' +
      '<div class="stat-line">등록 업무 ' + total + '건 · 완료 ' + c.done + '건</div></div></div>' +
      '<div class="kvlist">' +
      '<div class="kv"><div class="k">운영 방식</div><div class="v">' + ROLES.length + '개 전문 역할의 관점과 기준에 맞춰 업무를 배분하고, 복합 업무는 여러 관점에서 검토해 통합 보고합니다.</div></div>' +
      '<div class="kv"><div class="k">진행 구분</div><div class="v">대기 / 진행 중 / 검토 중 / 완료 4단계로 관리합니다.</div></div>' +
      '<div class="kv"><div class="k">보고 원칙</div><div class="v">결론 우선 · 출처와 발표일·원문 링크 포함 · 사실/분석/제안 구분 · 확인 불가 항목 명시</div></div>' +
      '<div class="kv"><div class="k">승인 필요</div><div class="v">전화·예약·결제·외부 메시지 발송은 사전 승인 후 진행합니다.</div></div>' +
      '</div>' +
      '<div class="quickgrid">' +
      '<button data-go="order"><span class="k">01</span>새 업무 지시하기</button>' +
      '<button data-go="board"><span class="k">02</span>업무 현황 보기 (대기 ' + c.wait + ' · 진행 ' + c.doing + ' · 검토 ' + c.review + ' · 완료 ' + c.done + ')</button>' +
      '<button data-go="meeting"><span class="k">03</span>회의실에서 ' + ROLES.length + '개 관점 검토 받기</button>' +
      '</div>';
    openSheet(html);
    $$('#sheet-body [data-go]').forEach(function (b) {
      b.addEventListener('click', function () { closeSheet(); switchTab(b.getAttribute('data-go')); });
    });
  }

  function openRoleSheet(id) {
    var r = roleById(id);
    if (!r) return;
    Office.selected = id;
    Office.requestDraw();
    var st = roleStatus(id);
    var list = tasksOfRole(id);
    var rows = list.slice(0, 3).map(function (t) {
      return '<div class="kv"><div class="k" style="color:' + STATUS_MAP[t.status].color + '">' + STATUS_MAP[t.status].label + '</div><div class="v">' + esc(t.title) + '</div></div>';
    }).join('') || '<div class="kv"><div class="k">배정 업무</div><div class="v dim">현재 진행 중인 업무가 없습니다.</div></div>';

    var html = '' +
      '<div class="sheet-grab"></div>' +
      '<button class="sheet-close" id="sheet-x">✕</button>' +
      '<div class="ch-head">' +
      '<div class="ch-av" style="--c1:' + Office.shade(r.color, 1.16) + ';--c2:' + Office.shade(r.color, 0.86) + '">' + r.emoji + '</div>' +
      '<div><h3>' + r.no + ' ' + r.name + '</h3>' +
      '<div class="tagline">' + esc(r.tag) + '</div>' +
      '<div class="stat-line"><span style="color:' + st.color + '">● ' + st.label + '</span> · 진행 중 업무 ' + list.length + '건</div></div></div>' +
      '<p class="sub" style="margin-bottom:12px">' + esc(r.profile) + '</p>' +
      '<div class="sec-head" style="margin:14px 2px 8px"><h2><span class="bar" style="background:' + r.color + '"></span>담당 업무</h2></div>' +
      '<div style="margin-bottom:14px">' +
      r.duties.map(function (d) { return '<div class="duty" style="--rc:' + r.color + '"><i>◆</i><span>' + esc(d) + '</span></div>'; }).join('') +
      '</div>' +
      '<div class="sec-head" style="margin:0 2px 8px"><h2><span class="bar" style="background:' + r.color + '"></span>현재 배정 업무</h2></div>' +
      '<div class="kvlist">' + rows + '</div>' +
      '<div class="sec-head" style="margin:14px 2px 8px"><h2><span class="bar" style="background:' + r.color + '"></span>빠른 지시</h2></div>' +
      '<div class="quickgrid">' +
      r.quick.map(function (q, i) {
        return '<button data-quick="' + i + '"><span class="k">0' + (i + 1) + '</span>' + esc(q) + '</button>';
      }).join('') +
      '</div>' +
      (r.id === 'evt'
        ? '<div class="sec-head" style="margin:14px 2px 8px"><h2><span class="bar" style="background:' + r.color + '"></span>공공기관 이벤트 보드</h2></div>' +
          eventCTAHTML('role-evt')
        : '') +
      '<div class="row" style="margin-top:12px">' +
      '<button class="btn primary block" id="role-order">이 비서에게 업무 지시</button>' +
      '</div>';

    openSheet(html);
    $$('#sheet-body [data-quick]').forEach(function (b) {
      b.addEventListener('click', function () {
        var q = r.quick[parseInt(b.getAttribute('data-quick'), 10)];
        closeSheet();
        switchTab('order');
        setOrderRoles([r.id]);
        setOrderTitle(q);
        var d = $('#order-detail');
        if (d) { d.value = q + ' 관련 자료를 조사·정리해 주세요. 출처와 원문 링크를 포함하고 국민체력100 적용 시사점을 함께 제시해 주세요.'; }
        toast(r.short + ' 비서에게 지시를 준비했습니다.');
      });
    });
    $('#role-order').addEventListener('click', function () {
      closeSheet(); switchTab('order'); setOrderRoles([r.id]);
    });
    if (r.id === 'evt') bindEventCTA('role-evt');
  }

  /* ---------------------------------------------------------
     5.5 공공기관 이벤트 보드 (피클 미니앱 연결)
       · 대외이벤트지원팀 전용 화면 — 미니앱 딥링크 + 피클 지시문 복사
       · 외부 브라우저에서는 딥링크가 열리지 않을 수 있어 안내 문구를 함께 둔다
  --------------------------------------------------------- */
  var EVENT_APP_ID = '6dd925aa-139d-4ad3-8f49-454ec5ff3404';
  var EVENT_APP_URL = 'pickle://mini-app?id=' + EVENT_APP_ID;

  function eventPromptText() {
    return [
      '[AI Fitness 비서실 — 공공기관 이벤트 보드]',
      '■ 요청: 공공기관 이벤트 보드 미니앱을 열어 주세요.',
      '■ 미니앱 ID: ' + EVENT_APP_ID,
      '',
      '■ 할 일',
      '1) 매일 오전 10:00 공공기관 이벤트를 확인해 마감·자격·경품 기준으로 정리',
      '2) 이름·연락처만 요구하는 이벤트는 자동 응모',
      '3) 퀴즈형 이벤트는 공식 자료로 정답을 확인해 대리 응모',
      '4) 주민번호·계좌·주소 등 추가 정보가 필요하면 응모 전에 사전 승인 요청',
      '',
      '■ 보고: 응모 결과(당첨·미당첨·마감)와 다음 마감 일정을 표로 정리',
      '■ 유의: 개인정보는 이름·연락처까지만 사용하고, 그 이상은 승인 후 진행'
    ].join('\n');
  }

  function eventCTAHTML(prefix) {
    return '' +
      '<div class="evtbox">' +
      '<a class="btn primary block" id="' + prefix + '-open" href="' + EVENT_APP_URL + '">🎪 공공기관 이벤트 보드 열기</a>' +
      '<p class="tiny dim" style="margin-top:8px;line-height:1.6">이 버튼은 <b>피클 앱에서</b> 열립니다. 휴대폰에 피클 앱이 있는 상태로 눌러 주세요. PC 브라우저나 다른 앱에서는 열리지 않을 수 있습니다.</p>' +
      '<button class="btn sm block" id="' + prefix + '-copy" style="margin-top:8px">📋 피클 지시문 복사</button>' +
      '</div>';
  }

  function bindEventCTA(prefix) {
    var copyBtn = $('#' + prefix + '-copy');
    if (!copyBtn) return;
    copyBtn.addEventListener('click', function () {
      var txt = eventPromptText();
      copyText(txt).then(function (ok) {
        if (ok) toast('이벤트 보드 지시문을 복사했습니다. 피클 채팅창에 붙여넣어 주세요.');
        else showCopySheet(txt, '피클 지시문 복사 — 공공기관 이벤트 보드');
      });
    });
  }

  function openEventSheet() {
    var r = ROLE_MAP.evt;
    var html = '' +
      '<div class="sheet-grab"></div>' +
      '<button class="sheet-close" id="sheet-x">✕</button>' +
      '<div class="ch-head">' +
      '<div class="ch-av" style="--c1:#D6F3FA;--c2:#A7E3F2">🎪</div>' +
      '<div><h3>공공기관 이벤트 보드</h3>' +
      '<div class="tagline">대외이벤트지원팀 · 매일 오전 10:00 확인</div>' +
      '<div class="stat-line">피클 미니앱 · 자동 응모 · 퀴즈 대리</div></div></div>' +
      '<div class="kvlist">' +
      r.duties.map(function (d) {
        return '<div class="kv"><div class="k">담당</div><div class="v">' + esc(d) + '</div></div>';
      }).join('') +
      '</div>' +
      '<div style="margin-top:12px">' + eventCTAHTML('evt-sheet') + '</div>' +
      '<div class="hintbox" style="margin-top:12px">주민번호·계좌·주소처럼 이름·연락처 외의 정보가 필요한 이벤트는 <b>응모 전에 사전 승인</b>을 요청합니다. 응모 결과는 현황 보드에 결과표로 남깁니다.</div>';
    openSheet(html);
    bindEventCTA('evt-sheet');
  }

  /* ---------------------------------------------------------
     6. 업무 지시
  --------------------------------------------------------- */
  function renderAssigneeChips() {
    var box = $('#asg-list');
    if (!box) return;
    var allOn = state.orderRoles.length === ROLES.length;
    var html = '<button class="asg all' + (allOn ? ' on' : '') + '" data-asg="all">' +
      '<span class="av" style="--c:#2b3f58">🏢</span>전체 ' + ROLES.length + '개 비서 (복합 검토)</button>';
    html += ROLES.map(function (r) {
      var on = state.orderRoles.indexOf(r.id) >= 0;
      return '<button class="asg' + (on ? ' on' : '') + '" data-asg="' + r.id + '">' +
        '<span class="av" style="--c:' + r.color + '33">' + r.emoji + '</span>' + esc(r.short) + '</button>';
    }).join('');
    box.innerHTML = html;
    $$('#asg-list .asg').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-asg');
        if (id === 'all') {
          state.orderRoles = state.orderRoles.length === ROLES.length ? [] : ROLES.map(function (r) { return r.id; });
        } else {
          var i = state.orderRoles.indexOf(id);
          if (i >= 0) state.orderRoles.splice(i, 1); else state.orderRoles.push(id);
        }
        renderAssigneeChips();
      });
    });
  }
  function setOrderRoles(ids) {
    state.orderRoles = ids.slice();
    renderAssigneeChips();
    updateOrderPreviewLabel();
  }
  function setOrderTitle(t) {
    var el = $('#order-title');
    if (el) el.value = t;
    updateOrderPreviewLabel();
  }
  function updateOrderPreviewLabel() {
    var el = $('#asg-summary');
    if (!el) return;
    if (!state.orderRoles.length) { el.textContent = '아직 선택하지 않았습니다 (전체·복합 또는 개별 비서 선택)'; return; }
    if (state.orderRoles.length === ROLES.length) { el.textContent = '전체 ' + ROLES.length + '개 비서 — 복합 검토'; return; }
    el.textContent = state.orderRoles.map(function (id) { return ROLE_MAP[id].short; }).join(' · ') +
      (state.orderRoles.length > 1 ? ' (복합)' : '');
  }

  function buildOrderText() {
    var title = ($('#order-title').value || '').trim();
    var detail = ($('#order-detail').value || '').trim();
    var due = $('#order-due') ? $('#order-due').value : '';
    var roles = state.orderRoles.length
      ? state.orderRoles.map(function (id) { return ROLE_MAP[id].name; }).join(', ') + (state.orderRoles.length > 1 ? ' (복합)' : '')
      : '미지정 (비서실장 판단)';
    var p = PRIO[state.orderPriority] || PRIO.normal;
    var now = new Date();
    var lines = [
      '[AI Fitness 비서실 업무 지시서]',
      '■ 접수 일시: ' + fmtDateTime(now) + ' KST',
      '■ 업무 제목: ' + (title || '(제목 미입력)'),
      '■ 담당 비서: ' + roles,
      '■ 우선순위: ' + p.label,
      '■ 희망 기한: ' + (due ? fmtDue(due) : '미지정'),
      '',
      '■ 상세 지시',
      (detail || '(상세 지시 미입력)'),
      '',
      '■ 보고 요건',
      '1) 결론 우선(두괄식)으로 정리',
      '2) 모든 정보에 출처·발표일·원문 링크 포함',
      '3) 사실 / 분석 / 제안 사항 구분',
      '4) 국민체력100 사업 적용 시사점 포함',
      '5) 확인이 어려운 항목은 그 사실을 명시',
      '',
      '■ 유의: 전화·예약·결제·외부 발송은 사전 승인 후 진행해 주세요.'
    ];
    return lines.join('\n');
  }

  function copyText(text) {
    return new Promise(function (resolve) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { resolve(true); }).catch(function () { resolve(fallback()); });
      } else resolve(fallback());
      function fallback() {
        try {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.top = '-1000px';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          ta.setSelectionRange(0, text.length);
          var ok = document.execCommand('copy');
          document.body.removeChild(ta);
          return !!ok;
        } catch (e) { return false; }
      }
    });
  }

  function showCopySheet(text, title) {
    var html = '' +
      '<div class="sheet-grab"></div>' +
      '<button class="sheet-close" id="sheet-x">✕</button>' +
      '<h3>' + esc(title || '복사할 내용') + '</h3>' +
      '<p class="sub" style="margin-bottom:10px">아래 내용을 길게 눌러 전체 선택 후 복사한 뒤, 피클 채팅창에 붙여넣어 주세요.</p>' +
      '<textarea class="input" id="copysrc" style="min-height:240px;font-size:12px" readonly></textarea>' +
      '<div class="row" style="margin-top:10px"><button class="btn primary block" id="copy-again">다시 복사 시도</button></div>';
    openSheet(html);
    var ta = $('#copysrc');
    ta.value = text;
    setTimeout(function () {
      try { ta.focus(); ta.select(); ta.setSelectionRange(0, text.length); } catch (e) { }
    }, 60);
    $('#copy-again').addEventListener('click', function () {
      ta.focus(); ta.select();
      copyText(text).then(function (ok) { toast(ok ? '복사했습니다.' : '자동 복사가 제한됩니다. 길게 눌러 복사해 주세요.'); });
    });
  }

  function submitOrder() {
    var title = ($('#order-title').value || '').trim();
    if (!title) { toast('업무 제목을 입력해 주세요.'); $('#order-title').focus(); return; }
    if (!state.orderRoles.length) { toast('대상 비서를 선택해 주세요.'); return; }
    var t = {
      id: uid('t'),
      title: title,
      detail: ($('#order-detail').value || '').trim(),
      roles: state.orderRoles.slice(),
      priority: state.orderPriority,
      status: 'wait',
      due: $('#order-due') ? $('#order-due').value : '',
      repeat: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    Store.data.tasks.unshift(t);
    Store.save();
    renderBoard(); refreshCounts();
    $('#order-title').value = '';
    $('#order-detail').value = '';
    if ($('#order-due')) $('#order-due').value = '';
    toast('업무를 등록했습니다. 현황 보드의 「대기」에 추가되었습니다.');
    switchTab('board');
  }

  /* ---------------------------------------------------------
     7. 업무 현황 보드
  --------------------------------------------------------- */
  function renderBoard() {
    var box = $('#board-body');
    if (!box) return;
    var view = $('#view-board');
    var keepScroll = view ? view.scrollTop : 0;
    var tasks = (Store.data.tasks || []).slice();
    var counts = countByStatus();
    $('#sum-wait').textContent = counts.wait;
    $('#sum-doing').textContent = counts.doing;
    $('#sum-review').textContent = counts.review;
    $('#sum-done').textContent = counts.done;
    $$('#sum-cards .sumcard').forEach(function (c) {
      c.classList.toggle('on', state.boardStatus === c.getAttribute('data-st'));
    });

    var roleFiltered = tasks.filter(function (t) {
      return state.boardRole === 'all' || (t.roles || []).indexOf(state.boardRole) >= 0;
    });

    if (!roleFiltered.length) {
      box.innerHTML = '<div class="empty">해당 조건의 업무가 없습니다.</div>';
      return;
    }

    var html = '';
    STATUS.forEach(function (s) {
      if (state.boardStatus !== 'all' && state.boardStatus !== s.id) return;
      var list = roleFiltered.filter(function (t) { return t.status === s.id; })
        .sort(function (a, b) {
          var pr = { urgent: 0, high: 1, normal: 2 };
          if (pr[a.priority] !== pr[b.priority]) return pr[a.priority] - pr[b.priority];
          return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
        });
      html += '<div class="grp">' +
        '<div class="grp-head" style="--sc:' + s.color + '"><span class="d"></span><h3>' + s.label + '</h3>' +
        '<span class="n">' + list.length + '건</span></div>';
      if (!list.length) {
        html += '<div class="empty" style="padding:14px">없음</div>';
      } else {
        html += list.map(function (t) { return taskHTML(t); }).join('');
      }
      html += '</div>';
    });
    box.innerHTML = html;

    if (view) view.scrollTop = keepScroll;
    $$('#board-body .task').forEach(function (el) {
      var id = el.getAttribute('data-id');
      var sel = el.querySelector('select');
      if (sel) {
        sel.addEventListener('change', function () { setTaskStatus(id, sel.value); });
      }
      var del = el.querySelector('[data-del]');
      if (del) {
        del.addEventListener('click', function () {
          var t = Store.data.tasks.filter(function (x) { return x.id === id; })[0];
          if (!t) return;
          if (confirm('「' + t.title + '」 업무를 삭제할까요?')) {
            Store.data.tasks = Store.data.tasks.filter(function (x) { return x.id !== id; });
            Store.save(); renderBoard(); refreshCounts(); toast('삭제했습니다.');
          }
        });
      }
    });
  }

  function taskHTML(t) {
    var p = PRIO[t.priority] || PRIO.normal;
    var s = STATUS_MAP[t.status] || STATUS_MAP.wait;
    var roleTags = (t.roles || []).map(function (id) {
      var r = ROLE_MAP[id]; if (!r) return '';
      return '<span class="tag" style="color:' + r.color + ';border-color:' + r.color + '44">' + r.emoji + ' ' + esc(r.short) + '</span>';
    }).join('');
    var opts = STATUS.map(function (x) {
      return '<option value="' + x.id + '"' + (x.id === t.status ? ' selected' : '') + '>' + x.label + '</option>';
    }).join('');
    return '<article class="task" data-id="' + t.id + '" style="--pc:' + p.color + '">' +
      '<h4>' + esc(t.title) + '</h4>' +
      (t.detail ? '<div class="tdet">' + esc(t.detail) + '</div>' : '') +
      '<div class="tmeta">' +
      '<span class="tag prio" data-p="' + t.priority + '">' + p.label + '</span>' +
      roleTags +
      (t.due ? '<span class="tag">기한 ' + fmtDue(t.due) + '</span>' : '') +
      (t.repeat ? '<span class="tag">🔁 ' + esc(t.repeat) + '</span>' : '') +
      '<span class="tag" style="color:' + s.color + '">' + s.label + '</span>' +
      '<span class="tiny dim" style="margin-left:auto">' + relTime(t.updatedAt || t.createdAt) + '</span>' +
      '</div>' +
      '<div class="tacts">' +
      '<select class="input" aria-label="상태 변경">' + opts + '</select>' +
      '<button class="iconbtn" data-del title="삭제" aria-label="삭제">🗑</button>' +
      '</div>' +
      '</article>';
  }

  function setTaskStatus(id, status) {
    var t = Store.data.tasks.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    t.status = status;
    t.updatedAt = new Date().toISOString();
    Store.save(); renderBoard(); refreshCounts();
    toast('「' + STATUS_MAP[status].label + '」로 변경했습니다.');
  }

  function refreshCounts() {
    var c = countByStatus();
    var keys = ['wait', 'doing', 'review', 'done'];
    keys.forEach(function (k) {
      var el = $('#hb-' + k); if (el) el.textContent = c[k];
      var st = $('#st-' + k); if (st) st.textContent = c[k];
    });
    var total = Math.max(1, c.wait + c.doing + c.review + c.done);
    $$('.hb-bar em').forEach(function (em, i) {
      var k = keys[i]; if (!k) return;
      em.style.width = Math.round(100 * c[k] / total) + '%';
    });
    var badge = $('#tab-badge');
    if (badge) {
      if (c.review > 0) { badge.textContent = c.review; badge.style.display = 'block'; }
      else badge.style.display = 'none';
    }
    var nb = $('#nav-badge-board');
    if (nb) {
      if (c.review > 0) { nb.textContent = c.review; nb.style.display = 'block'; } else nb.style.display = 'none';
    }
    var ld = $('#lab-doing'), lr = $('#lab-review');
    if (ld) ld.textContent = c.doing;
    if (lr) lr.textContent = c.review;
    if (state.tab === 'office') Office.requestDraw();
  }

  /* ---------------------------------------------------------
     8. 회의실
  --------------------------------------------------------- */
  var MEETING_KB = {
    wod: {
      base: '운동강도는 대상자의 체력수준과 질환 위험을 기준으로 FITT-VP 원칙에 따라 단계화해야 합니다. 초기 4주는 저강도 적응기로 두고 2주 단위 재평가로 강도 조정 근거를 남기는 구성이 안전합니다.',
      keyed: [
        { k: ['측정', '체력측정', '평가'], s: '체력측정 항목(심폐지구력·근력·유연성·평형성)과 처방 강도를 1:1로 매핑한 표를 먼저 확정하면 센터 간 적용 편차를 줄일 수 있습니다.' },
        { k: ['고령', '노인', '어르신', '노화'], s: '고령자는 낙상 위험과 근감소증을 함께 보아야 하므로 균형운동을 병행하고, 운동 전 혈압·심박 반응 확인 절차를 지침에 포함해야 합니다.' },
        { k: ['청소년', '아동', '학생', '학교'], s: '청소년은 성장기 특성을 고려해 유산소 중심으로 구성하고, 고강도 저항운동은 자세·기술 습득 후 단계적으로 도입하는 것이 적절합니다.' },
        { k: ['만성', '질환', '혈압', '당뇨', '비만'], s: '만성질환자는 ACSM 스크리닝 기준으로 위험을 먼저 분류하고, 의학적 의뢰 기준과 응급 대응 절차를 문서화해야 합니다.' },
        { k: ['ai', '에이전트', '자동', '시스템'], s: '자동 처방은 제안값으로만 제시하고, 최종 강도는 건강운동관리사가 확인·승인하는 절차를 두어야 안전성과 책임 소재가 확보됩니다.' }
      ],
      extra: '처방의 효과를 확인하려면 동일 측정 프로토콜로 4·8·12주 재측정 항목과 담당자를 미리 정해 두는 것이 좋습니다.',
      action: '대상자별 운동강도 기준표(초안) 작성'
    },
    adm: {
      base: '사업계획은 추진근거–목표–세부과제–일정–예산–성과지표 순으로 구조화하면 결재 단계에서 보완 요구가 줄어듭니다. 성과지표는 산출·결과 지표를 구분해 2~3개로 압축하는 것이 좋습니다.',
      keyed: [
        { k: ['예산', '비용', '단가'], s: '예산은 기관 예산편성지침의 단가와 집행 가능 항목을 먼저 확인하고, 유사사업 단가 비교표를 붙이면 심사 대응이 수월합니다.' },
        { k: ['보고', '보고서', '결재', '공문'], s: '보고서는 결론 우선(두괄식)으로 쓰고 근거는 본문 표로 제시해, 검토자가 별도 확인 없이 판단할 수 있게 구성하겠습니다.' },
        { k: ['일정', '기한', '마감', '행사'], s: '일정은 기관 행사·학회 일정과의 충돌을 먼저 점검하고, 초안–검토–결재–시행 역산 일정표를 함께 제시하겠습니다.' },
        { k: ['협조', '부서', '기관', '연계'], s: '유관부서 협조가 필요한 항목은 협조 요청 시점과 회신 기한을 명시해야 실제 일정이 밀리지 않습니다.' }
      ],
      extra: '문서는 기관 서식과 표준 용어를 유지하고, 대외 배포용과 내부 검토용을 구분해 관리하는 것을 권합니다.',
      action: '결재용 개요·일정표·예산 비교표 작성'
    },
    dat: {
      base: '분석 전에 측정 항목별 결측률과 이상치 기준을 먼저 확정해야 해석이 흔들리지 않습니다. 표본 수와 측정 시점 차이를 함께 표기하면 지표 비교의 신뢰도가 올라갑니다.',
      keyed: [
        { k: ['데이터', '측정', '엑셀', 'csv'], s: '체력측정 데이터는 참가자ID 기준으로 사전·사후를 결합하고, 중도 이탈자를 제외한 유효 표본을 따로 표기하겠습니다.' },
        { k: ['성과', '지표', 'kpi', '실적'], s: '성과지표는 참여자 수(산출)와 체력수준 개선율(결과)을 분리해 정의하고, 목표치는 최근 3년 실적으로 산정한 근거를 남기는 것이 안전합니다.' },
        { k: ['ai', '예측', '모형', '알고리즘'], s: 'AI 모형은 학습·검증 데이터 분리와 변수 기여도 확보가 선행되어야 하며, 소규모 표본에서는 과적합 위험을 함께 명시해야 합니다.' },
        { k: ['만족도', '설문', '여론'], s: '설문은 문항별 응답률과 무응답 편향을 확인하고, 리커트 척도는 평균과 함께 응답 분포를 제시해야 왜곡이 줄어듭니다.' }
      ],
      extra: '분석 결과는 표와 차트를 함께 제시하고, 사용한 데이터 기간·표본 수·분석 도구를 각주로 남기겠습니다.',
      action: '분석용 데이터 정제 및 지표 산출'
    },
    res: {
      base: '관련 근거는 무작위대조군 연구와 최신 메타분석을 우선 확인하고, 국내 적용 시 대상 인구와 측정 도구의 차이를 함께 검토해야 합니다. 출처·발표일·원문 링크를 표로 정리해 드리겠습니다.',
      keyed: [
        { k: ['우주', '미세중력', 'iss', 'nasa', 'esa'], s: '미세중력 연구는 지상 유사모델(침상안정·하체현수) 결과와 구분해 해석해야 하며, NASA HRP·ESA 보고서의 근거 수준을 함께 표기해야 합니다.' },
        { k: ['ai', '디지털', '앱', '시스템'], s: 'AI 관련 문헌은 성능 지표(AUC·MAE)와 실제 현장 적용 결과를 분리해 정리하고, 재현성 정보(데이터·코드 공개) 여부를 확인하겠습니다.' },
        { k: ['법', '법령', '고시', '규정', '제도'], s: '법령·고시는 시행일과 경과규정을 확인해야 하며, 개정 전후 조문을 나란히 비교하는 표를 함께 제시하겠습니다.' },
        { k: ['지침', '가이드', 'acsm', 'who'], s: '국내 지침과 ACSM·WHO 권고가 다른 항목은 별도 표시해, 어떤 근거를 채택했는지 판단 근거를 남기겠습니다.' }
      ],
      extra: '근거 수준과 함께 연구의 한계(표본 크기·추적 기간)를 요약해, 정책 판단에 필요한 신뢰도를 명확히 하겠습니다.',
      action: '근거 문헌 3~5건 요약표 작성'
    },
    spc: {
      base: '미세중력에서는 골밀도(월 약 1~1.5%)와 하지 근량 감소가 빠르게 진행되므로 고부하 저항운동과 운동부하 장비(ARED 등) 프로토콜이 핵심입니다. 지상 유사모델 결과와 실제 우주 비행 데이터를 구분해 해석해야 합니다.',
      keyed: [
        { k: ['우주', '미세중력', 'iss', '우주인', '달', '화성'], s: 'ISS 실험은 표본이 소수이므로 개인차와 측정 시점을 함께 보고하고, 결과를 일반 성인에게 그대로 적용하지 않도록 주의 문구를 두겠습니다.' },
        { k: ['고령', '근감소', '노화', '노인'], s: '우주인 근감소 대응 프로토콜(고부하 저항운동·단백질 병행)은 지상 고령자 근감소 예방 프로그램에 응용 가능성이 높습니다.' },
        { k: ['데이터', '모니터', '측정'], s: '우주인 건강 데이터는 측정 프로토콜이 지상과 달라 지표를 직접 비교하기 어렵고, 정규화 기준을 명시해야 합니다.' },
        { k: ['ai', '자동', '시스템'], s: '우주인 건강 모니터링 AI는 소표본·개인별 편차 문제가 커서 설명 가능 모델과 전문가 검증 절차가 필요합니다.' }
      ],
      extra: '국내 적용을 검토할 때는 우주 환경 특수성(방사선·격리·운동 공간 제약)을 먼저 정리하고, 지상에서 재현 가능한 요소와 아닌 요소를 구분하겠습니다.',
      action: '우주·지상 응용 시사점 1장 요약'
    },
    aix: {
      base: '자동화는 반복·규칙 기반·검증 가능한 업무부터 적용하고, 사람이 최종 확인하는 승인 지점을 반드시 남겨야 합니다. 도입 효과는 절감 시간과 오류율 두 축으로 측정하는 것을 제안합니다.',
      keyed: [
        { k: ['ai', '에이전트', '자동', '챗봇'], s: 'AI 기능은 근거 데이터의 출처와 한계를 사용자에게 표시하고, 생성 결과를 그대로 공표하지 않도록 검증 절차를 두겠습니다.' },
        { k: ['개인정보', '보안', '데이터', '유출'], s: '체력측정 데이터에 개인정보가 포함되므로 수집·이용 목적과 보관 기간을 명확히 하고, 외부 AI 서비스로 전송되는지 여부를 사전에 점검해야 합니다.' },
        { k: ['예산', '비용', '도입', '구매'], s: '외부 유료 서비스 도입 전에 기관 보유·무료 도구로 대체 가능한지 비교표를 만들고, 비용 대비 효과를 먼저 제시하겠습니다.' },
        { k: ['시스템', '앱', '플랫폼', '구축'], s: '시스템 요구사항은 현장 사용자 시나리오 기준으로 정리하고, 최소 기능(MVP)과 확장 기능을 분리해 일정 위험을 줄이겠습니다.' }
      ],
      extra: '자동화 이후에도 담당자가 결과를 확인하는 체크리스트를 남겨, 오류가 조용히 누적되지 않도록 하겠습니다.',
      action: '자동화·검증 절차 설계안 작성'
    },
    evt: {
      base: '대외 이벤트는 응모 자격·1인 1회 제한·요구하는 개인정보 범위를 먼저 확인해야 합니다. 이름·연락처만 요구하는 이벤트는 응모 범위에 들어가지만, 주민번호·계좌·주소처럼 그 이상의 정보를 요구하면 응모를 멈추고 먼저 승인을 받아야 합니다.',
      keyed: [
        { k: ['응모', '이벤트', '공모', '경품'], s: '기관별로 1인 1회 제한이 흔하므로 응모 이력(기관·이벤트명·일시·결과)을 표로 남겨 중복 응모로 인한 자격 상실을 막겠습니다.' },
        { k: ['퀴즈', '정답', '문제'], s: '퀴즈형 이벤트는 공고문·안내 페이지 같은 공식 자료를 근거로 정답을 확인하고, 근거 링크를 함께 남기겠습니다.' },
        { k: ['개인정보', '연락처', '주민', '보안', '유출'], s: '응모에 쓰는 개인정보는 이름·연락처로 한정하고, 그 이상이 필요한 이벤트는 사전 승인 항목으로 분리해 관리하겠습니다.' },
        { k: ['홍보', '대외', '행사', '캠페인'], s: '대외 홍보·캠페인은 기관 로고·문구 사용 규정과 참여 대상 범위를 확인한 뒤 진행해야 합니다.' }
      ],
      extra: '응모 결과는 당첨·미당첨·마감으로 구분해 보고하고, 개인정보가 남는 응모는 보관 기간과 파기 방법을 함께 정리하겠습니다.',
      action: '이번 주 공공기관 이벤트 응모 결과표 작성'
    }
  };

  function renderMeetingPick() {
    var box = $('#meet-picks');
    if (!box) return;
    box.innerHTML = ROLES.map(function (r) {
      var on = state.meetingPick.indexOf(r.id) >= 0;
      return '<button class="asg' + (on ? ' on' : '') + '" data-mp="' + r.id + '">' +
        '<span class="av" style="--c:' + r.color + '33">' + r.emoji + '</span>' + esc(r.short) + '</button>';
    }).join('');
    $$('#meet-picks .asg').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-mp');
        var i = state.meetingPick.indexOf(id);
        if (i >= 0) state.meetingPick.splice(i, 1); else state.meetingPick.push(id);
        renderMeetingPick();
      });
    });
  }

  function generateMinutes(agenda, ids) {
    var at = new Date().toISOString();
    var points = ids.map(function (id) {
      var r = ROLE_MAP[id], kb = MEETING_KB[id];
      var low = agenda.toLowerCase();
      var hits = kb.keyed.filter(function (h) {
        return h.k.some(function (k) { return low.indexOf(k) >= 0; });
      });
      var lines = [kb.base];
      hits.slice(0, 2).forEach(function (h) { lines.push(h.s); });
      if (lines.length < 2) lines.push(kb.extra);
      return { id: id, points: lines, action: kb.action };
    });

    var concl = points.slice(0, 4).map(function (p) {
      return ROLE_MAP[p.id].short + ' — ' + p.action;
    });
    if (points.length > 4) concl.push('그 외 ' + (points.length - 4) + '개 비서의 후속 조치 포함');
    concl.push('상기 내용은 1차 검토 의견이며, 최종 확정 전 출처·근거 확인과 내부 결재 절차가 필요합니다.');

    return { id: uid('mt'), agenda: agenda, participants: ids.slice(), points: points, conclusion: concl, at: at };
  }

  function minutesHTML(m, opts) {
    opts = opts || {};
    var head = '<h3>' + (opts.compact ? esc(m.agenda) : '회의록 — ' + esc(m.agenda)) + '</h3>' +
      '<div class="min-head">■ 일시: ' + fmtDateTime(m.at) + ' · 참석: ' +
      m.participants.map(function (id) { var r = ROLE_MAP[id]; return r ? r.short : ''; }).join(', ') +
      ' (' + m.participants.length + '개 관점)</div>';
    var body = m.points.map(function (p) {
      var r = ROLE_MAP[p.id];
      return '<div class="op" style="--rc:' + (r ? r.color : '#35d0ba') + '">' +
        '<h4>' + (r ? r.emoji + ' ' + r.no + ' ' + r.name : '') + '</h4>' +
        '<ul>' + p.points.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '</div>';
    }).join('');
    var concl = '<div class="concl"><h4>■ 종합 결론 · 후속 조치</h4><ul>' +
      m.conclusion.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></div>';
    var foot = opts.compact ? '' : '<div class="min-foot">※ 본 회의록은 각 전문 비서의 1차 검토 의견을 정리한 것으로, 확정 전 근거 확인이 필요합니다.</div>';
    return head + body + concl + foot;
  }

  function runMeeting() {
    var agenda = ($('#meet-agenda').value || '').trim();
    if (!agenda) { toast('안건을 입력해 주세요.'); $('#meet-agenda').focus(); return; }
    if (!state.meetingPick.length) { toast('참여 비서를 한 명 이상 선택해 주세요.'); return; }
    var m = generateMinutes(agenda, state.meetingPick.slice());
    Store.data.meetings.unshift(m);
    Store.save();
    state.openMeeting = m.id;
    $('#meet-result').innerHTML = '<div class="minutes" data-mid="' + m.id + '">' + minutesHTML(m) +
      '<div class="row" style="margin-top:12px;flex-wrap:wrap">' +
      '<button class="btn primary sm" id="min-copy">📋 회의록 복사</button>' +
      '<button class="btn sm" id="min-task">＋ 후속 업무 등록</button>' +
      '<button class="btn sm" id="min-close">접기</button>' +
      '</div></div>';
    $('#min-copy').addEventListener('click', function () { copyMinutes(m); });
    $('#min-task').addEventListener('click', function () { actionsToTasks(m); });
    $('#min-close').addEventListener('click', function () { $('#meet-result').innerHTML = ''; });
    renderMeetingHistory();
    toast('회의록을 생성했습니다. (' + m.participants.length + '개 관점)');
    var res = $('#meet-result');
    if (res && res.scrollIntoView) res.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function minutesText(m) {
    var lines = ['[AI Fitness 비서실 회의록]',
      '■ 일시: ' + fmtDateTime(m.at) + ' KST',
      '■ 안건: ' + m.agenda,
      '■ 참석: ' + m.participants.map(function (id) { return ROLE_MAP[id].name; }).join(', '),
      ''];
    m.points.forEach(function (p) {
      var r = ROLE_MAP[p.id];
      lines.push('◆ ' + r.no + ' ' + r.name);
      p.points.forEach(function (x) { lines.push('  - ' + x); });
      lines.push('');
    });
    lines.push('■ 종합 결론 · 후속 조치');
    m.conclusion.forEach(function (c, i) { lines.push('  ' + (i + 1) + ') ' + c); });
    lines.push('');
    lines.push('※ 1차 검토 의견이며, 확정 전 출처·근거 확인과 내부 결재가 필요합니다.');
    return lines.join('\n');
  }

  function copyMinutes(m) {
    copyText(minutesText(m)).then(function (ok) {
      if (ok) toast('회의록을 복사했습니다. 피클 채팅창에 붙여넣어 주세요.');
      else showCopySheet(minutesText(m), '회의록 복사');
    });
  }

  function actionsToTasks(m) {
    var created = 0;
    m.points.forEach(function (p) {
      if (created >= 3) return;
      var t = {
        id: uid('t'),
        title: '[회의 후속] ' + p.action,
        detail: '회의 안건 「' + m.agenda + '」의 후속 조치로 ' + ROLE_MAP[p.id].name + '가 작성합니다.',
        roles: [p.id],
        priority: 'normal',
        status: 'wait',
        due: '',
        repeat: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      Store.data.tasks.unshift(t);
      created++;
    });
    Store.save(); renderBoard(); refreshCounts();
    toast(created + '건의 후속 업무를 「대기」에 등록했습니다.');
  }

  function renderMeetingHistory() {
    var box = $('#meet-history');
    if (!box) return;
    var list = Store.data.meetings || [];
    if (!list.length) {
      box.innerHTML = '<div class="empty">저장된 회의록이 없습니다. 안건을 입력하고 회의를 시작해 보세요.</div>';
      return;
    }
    box.innerHTML = list.map(function (m) {
      return '<div class="hist-item" data-mid="' + m.id + '">' +
        '<button class="hist-btn"><b>' + esc(m.agenda) + '</b><span>' + fmtShort(m.at) + ' · ' + m.participants.length + '인</span></button>' +
        '<div class="hist-body">' + minutesHTML(m, { compact: true }) +
        '<div class="row" style="margin-top:8px;gap:6px">' +
        '<button class="btn sm" data-copy="' + m.id + '">회의록 복사</button>' +
        '<button class="btn sm" data-delm="' + m.id + '">삭제</button></div></div></div>';
    }).join('');
    $$('#meet-history .hist-btn').forEach(function (b) {
      b.addEventListener('click', function () { b.parentNode.classList.toggle('open'); });
    });
    $$('#meet-history [data-copy]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var m = Store.data.meetings.filter(function (x) { return x.id === b.getAttribute('data-copy'); })[0];
        if (m) copyMinutes(m);
      });
    });
    $$('#meet-history [data-delm]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = b.getAttribute('data-delm');
        if (confirm('이 회의록을 삭제할까요?')) {
          Store.data.meetings = Store.data.meetings.filter(function (x) { return x.id !== id; });
          Store.save(); renderMeetingHistory(); toast('삭제했습니다.');
        }
      });
    });
  }

  /* ---------------------------------------------------------
     9. 메모
  --------------------------------------------------------- */
  function renderMemos() {
    var box = $('#memo-list');
    if (!box) return;
    var mview = $('#view-memo');
    var keepM = mview ? mview.scrollTop : 0;
    var q = (($('#memo-search') || {}).value || '').trim().toLowerCase();
    var list = (Store.data.memos || []).slice().sort(function (a, b) {
      return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
    });
    if (q) {
      list = list.filter(function (m) {
        return (m.title + ' ' + m.body).toLowerCase().indexOf(q) >= 0;
      });
    }
    if (!list.length) {
      box.innerHTML = '<div class="empty">' + (q ? '검색 결과가 없습니다.' : '저장된 메모가 없습니다. ＋ 버튼으로 추가해 보세요.') + '</div>';
    } else {
      box.innerHTML = list.map(function (m) {
        return '<article class="memo" data-mid="' + m.id + '">' +
          '<h4>📝 ' + esc(m.title || '(제목 없음)') + '</h4>' +
          '<p>' + esc(m.body) + '</p>' +
          '<div class="mfoot"><span>' + fmtShort(m.updatedAt || m.createdAt) + '</span>' +
          '<span class="spacer"></span>' +
          '<button class="iconbtn" data-edit="' + m.id + '" aria-label="수정">✏️</button>' +
          '<button class="iconbtn" data-delmemo="' + m.id + '" aria-label="삭제">🗑</button></div>' +
          '</article>';
      }).join('');
    }
    if (mview) mview.scrollTop = keepM;
    $$('#memo-list [data-edit]').forEach(function (b) {
      b.addEventListener('click', function () { openMemoSheet(b.getAttribute('data-edit')); });
    });
    $$('#memo-list [data-delmemo]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-delmemo');
        if (confirm('이 메모를 삭제할까요?')) {
          Store.data.memos = Store.data.memos.filter(function (x) { return x.id !== id; });
          Store.save(); renderMemos(); toast('삭제했습니다.');
        }
      });
    });
    var cnt = $('#memo-count');
    if (cnt) cnt.textContent = (Store.data.memos || []).length;
  }

  function openMemoSheet(id) {
    var m = id ? (Store.data.memos || []).filter(function (x) { return x.id === id; })[0] : null;
    state.editingMemo = m ? m.id : null;
    var html = '' +
      '<div class="sheet-grab"></div>' +
      '<button class="sheet-close" id="sheet-x">✕</button>' +
      '<h3>' + (m ? '메모 수정' : '새 메모') + '</h3>' +
      '<p class="sub" style="margin-bottom:12px">회의·업무·아이디어 메모는 저장 시 이 기기에 자동 보관됩니다.</p>' +
      '<div class="field"><label>제목</label><input class="input" id="memo-title" placeholder="예: 12월 센터 운영 아이디어" value="' + (m ? esc(m.title) : '') + '"></div>' +
      '<div class="field"><label>내용</label><textarea class="input" id="memo-body" style="min-height:180px" placeholder="자유롭게 기록하세요.">' + (m ? esc(m.body) : '') + '</textarea></div>' +
      '<div class="row"><button class="btn primary block" id="memo-save">저장</button></div>';
    openSheet(html);
    $('#memo-save').addEventListener('click', function () {
      var title = ($('#memo-title').value || '').trim();
      var body = ($('#memo-body').value || '').trim();
      if (!title && !body) { toast('내용을 입력해 주세요.'); return; }
      if (state.editingMemo) {
        var t = Store.data.memos.filter(function (x) { return x.id === state.editingMemo; })[0];
        if (t) { t.title = title || '(제목 없음)'; t.body = body; t.updatedAt = new Date().toISOString(); }
      } else {
        Store.data.memos.unshift({ id: uid('m'), title: title || '(제목 없음)', body: body, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      }
      Store.save(); closeSheet(); renderMemos(); toast('메모를 저장했습니다.');
    });
  }

  /* ---------------------------------------------------------
     10. 데이터 내보내기 / 가져오기
  --------------------------------------------------------- */
  function exportJSON() {
    var payload = { app: 'AI Fitness 비서실', version: 1, exportedAt: new Date().toISOString(), data: Store.data };
    var text = JSON.stringify(payload, null, 2);
    try {
      var blob = new Blob([text], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'AI-Fitness-비서실-백업-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      toast('JSON 파일로 내보냈습니다.');
    } catch (e) {
      showCopySheet(text, '데이터 JSON (복사하여 보관)');
    }
  }

  function importJSON(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result));
        var d = obj.data || obj;
        if (!d.tasks || !Array.isArray(d.tasks)) throw new Error('형식 오류');
        if (!confirm('가져온 데이터로 현재 내용을 바꿀까요?\n(업무 ' + d.tasks.length + '건, 메모 ' + (d.memos || []).length + '건, 회의록 ' + (d.meetings || []).length + '건)')) return;
        Store.data = {
          version: 1,
          tasks: d.tasks,
          memos: d.memos || [],
          meetings: d.meetings || [],
          settings: d.settings || { lastTab: 'board' }
        };
        Store.save(); renderBoard(); renderMemos(); renderMeetingHistory(); refreshCounts();
        toast('데이터를 가져왔습니다.');
      } catch (e) {
        toast('가져오기에 실패했습니다. 백업 파일 형식을 확인해 주세요.');
      }
    };
    reader.readAsText(file);
  }

  /* ---------------------------------------------------------
     11. 초기화
  --------------------------------------------------------- */
  function bindUI() {
    $$('.tab').forEach(function (b) {
      b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); });
    });
    $('#btn-office-info').addEventListener('click', openDirectorSheet);
    var evtBtn = $('#o-event');
    if (evtBtn) evtBtn.addEventListener('click', function (e) { e.preventDefault(); openEventSheet(); });

    // 사무실 도구
    $('#o-zoom-in').addEventListener('click', function () { Office.zoomBy(1.25); });
    $('#o-zoom-out').addEventListener('click', function () { Office.zoomBy(0.8); });
    $('#o-reset').addEventListener('click', function () { Office.reset(); });
    $$('[data-open-role]').forEach(function (b) {
      b.addEventListener('click', function () { openRoleSheet(b.getAttribute('data-open-role')); });
    });
    $$('[data-open-stat]').forEach(function (b) {
      b.addEventListener('click', function () { switchTab('board', { status: b.getAttribute('data-open-stat') }); });
    });

    // 지시
    $('#order-submit').addEventListener('click', submitOrder);
    $('#order-copy').addEventListener('click', function () {
      var txt = buildOrderText();
      copyText(txt).then(function (ok) {
        if (ok) toast('피클 지시문을 복사했습니다. 채팅창에 붙여넣어 주세요.');
        else showCopySheet(txt, '피클 지시문 복사');
      });
    });
    $$('#priority-seg button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.orderPriority = b.getAttribute('data-p');
        $$('#priority-seg button').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
    });
    $('#order-title').addEventListener('input', updateOrderPreviewLabel);

    // 현황
    $$('#sum-cards .sumcard').forEach(function (c) {
      c.addEventListener('click', function () {
        var v = c.getAttribute('data-st');
        state.boardStatus = (state.boardStatus === v) ? 'all' : v;
        renderBoard();
      });
    });
    $$('#board-role-filter .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        state.boardRole = c.getAttribute('data-role');
        $$('#board-role-filter .chip').forEach(function (x) { x.classList.toggle('on', x === c); });
        renderBoard();
      });
    });

    // 회의실
    $('#meet-run').addEventListener('click', runMeeting);
    $$('#meet-presets button').forEach(function (b) {
      b.addEventListener('click', function () {
        $('#meet-agenda').value = b.textContent.trim();
      });
    });
    $('#meet-all').addEventListener('click', function () {
      state.meetingPick = state.meetingPick.length === ROLES.length ? [] : ROLES.map(function (r) { return r.id; });
      renderMeetingPick();
    });

    // 메모
    $('#memo-add').addEventListener('click', function () { openMemoSheet(null); });
    $('#memo-search').addEventListener('input', renderMemos);
    $('#memo-export').addEventListener('click', exportJSON);
    $('#memo-import-btn').addEventListener('click', function () { $('#memo-import').click(); });
    $('#memo-import').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) importJSON(e.target.files[0]);
      e.target.value = '';
    });

    // 시트 닫기
    $('#sheet').addEventListener('click', function (e) {
      if (e.target.id === 'sheet') closeSheet();
      if (e.target.id === 'sheet-x') closeSheet();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  }

  function updateClock() {
    var el = $('#clock');
    if (!el) return;
    var d = new Date();
    el.textContent = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function init() {
    Store.load();
    $$('#sum-cards .sumcard').forEach(function (c) {
      var st = STATUS_MAP[c.getAttribute('data-st')];
      c.style.setProperty('--sc', st.color);
    });
    renderAssigneeChips();
    renderMeetingPick();
    state.meetingPick = ROLES.map(function (r) { return r.id; });
    renderMeetingPick();
    renderBoard();
    renderMemos();
    renderMeetingHistory();
    refreshCounts();
    bindUI();
    Wake.init();
    Office.init();
    setTimeout(function () {
      var h = $('#office-hint');
      if (h) h.style.opacity = '0';
    }, 7000);
    updateClock();
    setInterval(updateClock, 20000);
    window.__aifoOffice = Office;   // 진단용 (build/verify.mjs)
    window.__aifoWake = Wake;       // 진단용 (build/verify.mjs)
    var hash = (location.hash || '').replace('#', '');
    var last = Store.data.settings && Store.data.settings.lastTab;
    var start = hash && $('#view-' + hash) ? hash : (last && $('#view-' + last) ? last : 'office');
    switchTab(start);
    if (!Store.available) {
      var w = $('#storage-warn');
      if (w) w.style.display = 'block';
    }
    // 첫 방문 안내
    try {
      if (!localStorage.getItem('aifo.welcomed')) {
        localStorage.setItem('aifo.welcomed', '1');
      }
    } catch (e) { }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // PWA 서비스 워커 (http/https에서만)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { });
    });
  }
})();
