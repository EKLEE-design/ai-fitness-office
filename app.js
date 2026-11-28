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
     4. 3D 사무실 (Canvas 아이소메트릭 · 사이언스 랩)
  --------------------------------------------------------- */
  var SKIN = ['#f7d7ba', '#f2c8a4', '#f9dfc6', '#efc4a2', '#f7d7ba', '#f3cfae'];
  var HAIR = ['#232b38', '#2b2230', '#1d2a38', '#332a22', '#2a2130', '#1f2b2a'];

  var Office = {
    canvas: null, ctx: null, w: 0, h: 0, dpr: 1,
    yaw: -0.24, elev: 0.68, zoom: 1.02, base: 0.4,
    cx: 0, cy: 0, hits: [], items: [], t: 0, last: 0, raf: 0,
    selected: null,
    ROOM: { x0: -300, x1: 300, z0: -360, z1: 340, wallH: 300 },

    init: function () {
      var self = this;
      this.canvas = $('#office-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.bind();
      window.addEventListener('resize', function () { self.resize(); });
      if (window.ResizeObserver) {
        new ResizeObserver(function () { self.resize(); }).observe(this.canvas.parentNode);
      }
      this.resize();
      this.zoom = this.baseZoom();
      this.loop = function (ts) {
        self.raf = requestAnimationFrame(self.loop);
        if (document.hidden) return;
        if (state.tab !== 'office') return;
        if (ts - self.last < 33) return;
        self.last = ts;
        self.t = ts;
        self.draw(ts);
      };
      this.raf = requestAnimationFrame(this.loop);
    },

    resize: function () {
      var r = this.canvas.parentNode.getBoundingClientRect();
      if (!r.width || !r.height) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.w = r.width;
      this.h = r.height;
      this.canvas.width = Math.round(r.width * this.dpr);
      this.canvas.height = Math.round(r.height * this.dpr);
      this.canvas.style.width = r.width + 'px';
      this.canvas.style.height = r.height + 'px';
      this.base = this.fitScale();
      this.requestDraw();
    },

    fitScale: function () {
      var R = this.ROOM, pts = [];
      var ys = [0, R.wallH];
      for (var yi = 0; yi < ys.length; yi++) {
        for (var xi = 0; xi < 2; xi++) {
          for (var zi = 0; zi < 2; zi++) {
            pts.push([xi ? R.x1 + 8 : R.x0 - 8, ys[yi], zi ? R.z1 + 8 : R.z0 - 8]);
          }
        }
      }
      var sinP = Math.sin(this.elev), cosP = Math.cos(this.elev);
      function measure(yaw) {
        var c = Math.cos(yaw), s = Math.sin(yaw);
        var xs = [], vs = [];
        for (var i = 0; i < pts.length; i++) {
          var p = pts[i];
          var xr = p[0] * c - p[2] * s;
          var zr = p[0] * s + p[2] * c;
          xs.push(xr);
          vs.push(zr * sinP - p[1] * cosP);
        }
        return {
          w: Math.max.apply(null, xs) - Math.min.apply(null, xs),
          h: Math.max.apply(null, vs) - Math.min.apply(null, vs)
        };
      }
      var cur = measure(this.yaw), maxH = 0;
      [-0.55, -0.28, 0, 0.28, 0.55].forEach(function (y) { maxH = Math.max(maxH, measure(y).h); });
      if (!cur.w || !maxH) return 0.4;
      return Math.min(this.w * 0.97 / cur.w, this.h * 0.92 / maxH);
    },

    baseZoom: function () { return (this.w && this.w < 480) ? 1.2 : 1.02; },

    requestDraw: function () {
      if (!this.ctx) return;
      this.draw(this.t || 0);
    },

    /* ---- 투영 ---- */
    project: function (x, y, z) {
      var c = Math.cos(this.yaw), s = Math.sin(this.yaw);
      var xr = x * c - z * s;
      var zr = x * s + z * c;
      var sinP = Math.sin(this.elev), cosP = Math.cos(this.elev);
      var sc = this.base * this.zoom;
      return {
        x: this.cx + xr * sc,
        y: this.cy + (zr * sinP - y * cosP) * sc,
        d: -zr
      };
    },
    get scale() { return this.base * this.zoom; },

    shade: function (hex, k) {
      var h = hex.replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      r = clamp(Math.round(r * k), 0, 255); g = clamp(Math.round(g * k), 0, 255); b = clamp(Math.round(b * k), 0, 255);
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    },

    poly: function (pts, fill, stroke) {
      var ctx = this.ctx;
      ctx.beginPath();
      for (var i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y); else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    },

    /* ---- 2D 도우미 ---- */
    txt: function (s, x, y, size, color, align, baseline, weight) {
      var ctx = this.ctx;
      ctx.font = (weight || 700) + ' ' + (+size).toFixed(1) + 'px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
      ctx.fillStyle = color;
      ctx.textAlign = align || 'left';
      ctx.textBaseline = baseline || 'middle';
      ctx.fillText(s, x, y);
    },
    ellipse2: function (x, y, rx, ry, rot, fill, stroke, lw) {
      var ctx = this.ctx;
      ctx.beginPath();
      ctx.ellipse(x, y, Math.max(0.2, rx), Math.max(0.2, ry), rot || 0, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
    },
    line2: function (x1, y1, x2, y2, color, lw) {
      var ctx = this.ctx;
      ctx.strokeStyle = color;
      ctx.lineWidth = lw || 1;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    },
    /* 수평 원판(바닥 링) */
    ring3: function (cx3, cz3, y, r, color, lw) {
      var pts = [];
      for (var i = 0; i <= 44; i++) {
        var a = (i / 44) * Math.PI * 2;
        pts.push(this.project(cx3 + Math.cos(a) * r, y, cz3 + Math.sin(a) * r));
      }
      var ctx = this.ctx;
      ctx.beginPath();
      for (var k = 0; k < pts.length; k++) { if (k === 0) ctx.moveTo(pts[k].x, pts[k].y); else ctx.lineTo(pts[k].x, pts[k].y); }
      ctx.strokeStyle = color; ctx.lineWidth = lw || 1; ctx.stroke();
    },
    disc3: function (cx3, y, cz3, r, fill, stroke) {
      var pts = [];
      for (var i = 0; i <= 44; i++) {
        var a = (i / 44) * Math.PI * 2;
        pts.push(this.project(cx3 + Math.cos(a) * r, y, cz3 + Math.sin(a) * r));
      }
      this.poly(pts, fill, stroke);
    },
    dashRing: function (cx3, cz3, y, r, color, lw, segs, phase, ratio) {
      var ctx = this.ctx;
      ctx.strokeStyle = color; ctx.lineWidth = lw || 1;
      ratio = ratio || 0.5;
      for (var i = 0; i < segs; i++) {
        var a0 = (i / segs) * Math.PI * 2 + phase;
        var a1 = a0 + (Math.PI * 2 / segs) * ratio;
        ctx.beginPath();
        for (var k = 0; k <= 4; k++) {
          var a = a0 + (a1 - a0) * (k / 4);
          var pp = this.project(cx3 + Math.cos(a) * r, y, cz3 + Math.sin(a) * r);
          if (k === 0) ctx.moveTo(pp.x, pp.y); else ctx.lineTo(pp.x, pp.y);
        }
        ctx.stroke();
      }
    },
    dashLine3: function (x1, y1, z1, x2, y2, z2, color, lw) {
      var ctx = this.ctx, self = this;
      var len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
      var n = Math.max(2, Math.round(len / 26));
      ctx.strokeStyle = color; ctx.lineWidth = lw || 1;
      for (var i = 0; i < n; i += 2) {
        var t0 = i / n, t1 = Math.min(1, (i + 1) / n);
        var p0 = self.project(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0, z1 + (z2 - z1) * t0);
        var p1 = self.project(x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1, z1 + (z2 - z1) * t1);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
    },

    /* ---- 3D 박스 ---- */
    box: function (x0, x1, z0, z1, y0, y1, color, opt) {
      opt = opt || {};
      var self = this;
      var P = function (x, y, z) { return self.project(x, y, z); };
      var A = P(x0, y0, z0), B = P(x1, y0, z0), C = P(x1, y0, z1), D = P(x0, y0, z1);
      var E = P(x0, y1, z0), F = P(x1, y1, z0), G = P(x1, y1, z1), H = P(x0, y1, z1);
      var L = { x: -0.35, y: 0.86, z: -0.37 };
      function lit(nx, ny, nz, base) {
        var d = nx * L.x + ny * L.y + nz * L.z;
        var k = 0.74 + 0.34 * Math.max(0, d);
        return self.shade(base, k);
      }
      var faces = [
        { pts: [A, B, F, E], n: [0, 0, -1] },
        { pts: [C, D, H, G], n: [0, 0, 1] },
        { pts: [D, A, E, H], n: [-1, 0, 0] },
        { pts: [B, C, G, F], n: [1, 0, 0] }
      ];
      var topPts = [E, F, G, H];
      var all = faces.map(function (f) {
        var dsum = 0;
        for (var i = 0; i < 4; i++) dsum += f.pts[i].d;
        return { f: f, d: dsum / 4 };
      });
      all.sort(function (a, b) { return b.d - a.d; });
      for (var i = 0; i < all.length; i++) {
        var f = all[i].f;
        this.poly(f.pts, lit(f.n[0], f.n[1], f.n[2], color), 'rgba(15,41,74,.18)');
      }
      this.poly(topPts, lit(0, 1, 0, opt.topColor || color), 'rgba(0,102,204,.22)');
      if (opt.edge) {
        var ctx = this.ctx;
        ctx.strokeStyle = opt.edge; ctx.lineWidth = 1;
        ctx.beginPath();
        for (var k = 0; k < 4; k++) { if (k === 0) ctx.moveTo(topPts[k].x, topPts[k].y); else ctx.lineTo(topPts[k].x, topPts[k].y); }
        ctx.closePath(); ctx.stroke();
      }
      if (opt.screen) {
        var sc = opt.screen;
        var q = sc.face === 'z1' ? [D, C, G, H] : sc.face === 'z0' ? [B, A, E, F] : sc.face === 'x1' ? [B, C, G, F] : [A, D, H, E];
        var cxm = (q[0].x + q[1].x + q[2].x + q[3].x) / 4;
        var cym = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
        var k2 = sc.inset || 0.82;
        var inner = q.map(function (pt) { return { x: cxm + (pt.x - cxm) * k2, y: cym + (pt.y - cym) * (k2 - 0.04) }; });
        var g = this.ctx.createLinearGradient(inner[0].x, inner[0].y, inner[2].x, inner[2].y);
        g.addColorStop(0, this.shade(sc.color, 0.98));
        g.addColorStop(0.55, this.shade(sc.color, 0.66));
        g.addColorStop(1, this.shade(sc.color, 0.38));
        this.poly(inner, g);
        if (sc.glow) {
          var p0 = inner[0], p1 = inner[2];
          this.ellipse2((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, Math.abs(p1.x - p0.x) / 2, Math.abs(p1.y - p0.y) / 2, 0, sc.glow);
        }
      }
    },

    /* ---- 캐릭터(빌보드 · 미니 피규어) ---- */
    drawChar: function (ch, x, z, label, opts) {
      opts = opts || {};
      var ctx = this.ctx, p = this.project(x, 0, z);
      var S = this.scale, t = this.t || 0, ph = ch.bob || 0;
      var idle = Math.sin(t / 720 + ph);
      var breath = 0.5 + 0.5 * Math.sin(t / 980 + ph * 1.7);
      var bob = idle * 1.8 * S;
      var bottom = p.y + bob;

      // 발밑 그림자 (밝은 바닥용 소프트 섀도)
      ctx.save();
      ctx.globalAlpha = 0.22;
      this.ellipse2(p.x, p.y + 1.5 * S, 21 * S, 6 * S, 0, '#0F294A');
      ctx.restore();

      // 역할 색 바닥 링
      var rc = this.rgb(ch.color);
      this.ellipse2(p.x, p.y + 1 * S, 25 * S, 7.6 * S, 0, null,
        'rgba(' + rc + ',' + (opts.active ? '.92' : '.45') + ')',
        opts.active ? 2 : 1.2);

      var bodyH = 28 * S * (0.985 + 0.03 * breath);
      var bodyW = 36 * S;
      var feetH = 5 * S, legH = 10 * S;
      var bodyBottom = bottom - feetH - legH;
      var bodyTop = bodyBottom - bodyH;
      var headR = 21 * S;
      var headCY = bodyTop - headR * 0.7;

      // 다리 · 신발
      ctx.fillStyle = '#3A4A60';
      this.rr(p.x - bodyW * 0.30, bodyBottom - 2 * S, bodyW * 0.24, legH + 2 * S, 3 * S);
      this.rr(p.x + bodyW * 0.06, bodyBottom - 2 * S, bodyW * 0.24, legH + 2 * S, 3 * S);
      ctx.fillStyle = '#22334A';
      this.rr(p.x - bodyW * 0.34, bottom - feetH, bodyW * 0.32, feetH, feetH * 0.5);
      this.rr(p.x + bodyW * 0.02, bottom - feetH, bodyW * 0.32, feetH, feetH * 0.5);

      // 팔
      ctx.fillStyle = this.shade(ch.color, 0.74);
      this.rr(p.x - bodyW / 2 - 3.2 * S, bodyTop + 6 * S, 7 * S, bodyH * 0.72, 3.5 * S);
      this.rr(p.x + bodyW / 2 - 3.8 * S, bodyTop + 6 * S, 7 * S, bodyH * 0.72, 3.5 * S);
      ctx.fillStyle = opts.skin || SKIN[0];
      this.ellipse2(p.x - bodyW / 2 + 0.3 * S, bodyTop + 6 * S + bodyH * 0.72 + 1 * S, 3.4 * S, 3.4 * S, 0, opts.skin || SKIN[0]);
      this.ellipse2(p.x + bodyW / 2 - 0.3 * S, bodyTop + 6 * S + bodyH * 0.72 + 1 * S, 3.4 * S, 3.4 * S, 0, opts.skin || SKIN[0]);

      // 몸통 (둥근 미니 피규어)
      var bg = ctx.createLinearGradient(p.x, bodyTop, p.x, bodyBottom);
      bg.addColorStop(0, this.shade(ch.color, 1.16));
      bg.addColorStop(0.62, this.shade(ch.color, 0.94));
      bg.addColorStop(1, this.shade(ch.color, 0.6));
      this.rr(p.x - bodyW / 2, bodyTop, bodyW, bodyH, bodyW * 0.34, bg);
      // 몸통 윤곽 (밝은 배경에서 또렷하게)
      ctx.strokeStyle = 'rgba(15,41,74,.22)';
      ctx.lineWidth = 1;
      this.rrStroke(p.x - bodyW / 2, bodyTop, bodyW, bodyH, bodyW * 0.34);
      // 배 · 광택
      ctx.fillStyle = 'rgba(255,255,255,.20)';
      this.rr(p.x - bodyW * 0.26, bodyTop + bodyH * 0.42, bodyW * 0.52, bodyH * 0.44, bodyW * 0.2);
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      this.rr(p.x - bodyW * 0.34, bodyTop + bodyH * 0.1, bodyW * 0.2, bodyH * 0.2, bodyW * 0.1);
      // 칼라
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      this.rr(p.x - 4.5 * S, bodyTop + 1.5 * S, 9 * S, 4 * S, 1.6 * S);
      // 명찰
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      this.rr(p.x - 5 * S, bodyTop + bodyH * 0.34, 10 * S, 6 * S, 2 * S);

      // 머리
      var skin = opts.skin || SKIN[0];
      this.ellipse2(p.x, headCY, headR, headR * 0.98, 0, skin);
      ctx.strokeStyle = 'rgba(15,41,74,.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(p.x, headCY, headR, headR * 0.98, 0, 0, Math.PI * 2);
      ctx.stroke();
      // 귀
      this.ellipse2(p.x - headR * 0.98, headCY + 1 * S, 2.6 * S, 3.4 * S, 0, skin);
      this.ellipse2(p.x + headR * 0.98, headCY + 1 * S, 2.6 * S, 3.4 * S, 0, skin);

      // 머리카락 (둥근 보브 + 앞머리)
      var hair = opts.hair || '#232b38';
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(p.x, headCY - 0.6 * S, headR * 1.05, Math.PI * 1.02, Math.PI * 1.98);
      ctx.lineTo(p.x + headR * 0.86, headCY + headR * 0.3);
      ctx.lineTo(p.x + headR * 0.3, headCY + headR * 0.1);
      ctx.lineTo(p.x - headR * 0.2, headCY + headR * 0.34);
      ctx.lineTo(p.x - headR * 0.88, headCY + headR * 0.08);
      ctx.closePath();
      ctx.fill();
      // 옆머리
      this.ellipse2(p.x - headR * 0.97, headCY + headR * 0.05, 3.2 * S, 6.4 * S, 0, hair);
      this.ellipse2(p.x + headR * 0.97, headCY + headR * 0.05, 3.2 * S, 6.4 * S, 0, hair);
      // 머리카락 하이라이트
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      this.ellipse2(p.x - headR * 0.34, headCY - headR * 0.58, headR * 0.34, headR * 0.16, -0.5, 'rgba(255,255,255,.18)');

      // 눈 (깜빡임)
      var blinkPhase = (t / 1000 + ph * 0.9) % 4.6;
      var blinking = blinkPhase > 4.42;
      var eyeR = Math.max(1.4, 3.1 * S);
      var eyeY = headCY + 1.6 * S;
      if (blinking) {
        this.line2(p.x - headR * 0.5, eyeY, p.x - headR * 0.14, eyeY, '#33404f', Math.max(1, 1.4 * S));
        this.line2(p.x + headR * 0.14, eyeY, p.x + headR * 0.5, eyeY, '#33404f', Math.max(1, 1.4 * S));
      } else {
        ctx.fillStyle = '#202b39';
        ctx.beginPath();
        ctx.ellipse(p.x - headR * 0.33, eyeY, eyeR, eyeR * 1.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(p.x + headR * 0.33, eyeY, eyeR, eyeR * 1.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        var gl = Math.max(0.6, 0.95 * S);
        this.ellipse2(p.x - headR * 0.33 + eyeR * 0.3, eyeY - eyeR * 0.45, gl, gl, 0, 'rgba(255,255,255,.92)');
        this.ellipse2(p.x + headR * 0.33 + eyeR * 0.3, eyeY - eyeR * 0.45, gl, gl, 0, 'rgba(255,255,255,.92)');
      }
      // 눈썹
      ctx.strokeStyle = hair;
      ctx.lineWidth = Math.max(0.8, 0.9 * S);
      ctx.beginPath();
      ctx.moveTo(p.x - headR * 0.5, eyeY - eyeR * 1.9); ctx.lineTo(p.x - headR * 0.18, eyeY - eyeR * 2.1);
      ctx.moveTo(p.x + headR * 0.18, eyeY - eyeR * 2.1); ctx.lineTo(p.x + headR * 0.5, eyeY - eyeR * 1.9);
      ctx.stroke();
      // 볼 · 입
      this.ellipse2(p.x - headR * 0.58, eyeY + eyeR * 1.9, 3.2 * S, 2 * S, 0, 'rgba(244,114,140,.34)');
      this.ellipse2(p.x + headR * 0.58, eyeY + eyeR * 1.9, 3.2 * S, 2 * S, 0, 'rgba(244,114,140,.34)');
      ctx.strokeStyle = 'rgba(120,72,72,.85)';
      ctx.lineWidth = Math.max(0.8, 1.15 * S);
      ctx.beginPath();
      ctx.arc(p.x, eyeY + eyeR * 1.6, Math.max(1.2, 2.1 * S), 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.stroke();
      if (opts.glasses) {
        ctx.strokeStyle = 'rgba(200,230,255,.55)';
        ctx.lineWidth = Math.max(0.7, 0.9 * S);
        ctx.beginPath();
        ctx.arc(p.x - headR * 0.33, eyeY, eyeR * 1.7, 0, Math.PI * 2);
        ctx.moveTo(p.x + headR * 0.33 + eyeR * 1.7, eyeY);
        ctx.arc(p.x + headR * 0.33, eyeY, eyeR * 1.7, 0, Math.PI * 2);
        ctx.moveTo(p.x - headR * 0.09, eyeY);
        ctx.lineTo(p.x + headR * 0.09, eyeY);
        ctx.stroke();
      }

      // 선택 오라 링 (역할색)
      if (opts.active) {
        var pulse = 0.5 + 0.5 * Math.sin(t / 420);
        this.ellipse2(p.x, p.y + 1 * S, (30 + pulse * 4) * S, (9.4 + pulse * 1.4) * S, 0, null,
          'rgba(' + rc + ',' + (0.6 + pulse * 0.35).toFixed(2) + ')', 2);
        for (var sp = 0; sp < 5; sp++) {
          var ang = t / 900 + sp * (Math.PI * 2 / 5);
          var rr2 = (24 + 5 * Math.sin(t / 300 + sp)) * S;
          this.ellipse2(p.x + Math.cos(ang) * rr2, p.y - 8 * S + Math.sin(ang) * rr2 * 0.32,
            Math.max(0.8, 1.5 * S), Math.max(0.8, 1.5 * S), 0, 'rgba(' + rc + ',.85)');
        }
      }

      // 이름표 (작고 둥글게)
      var fs = clamp(19 * S, 8, 10.4);
      var fam = 'px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
      var label2 = label || ch.short || ch.name;
      ctx.font = '700 ' + fs.toFixed(1) + fam;
      var tw = ctx.measureText(label2).width;
      var em = ch.emoji || '';
      var emW = em ? fs * 1.35 : 7;
      var cw = Math.max(38, tw + emW + 10), chh = fs + 6;
      var cx0 = p.x - cw / 2, cy0 = headCY - headR - 8.5 - chh;

      ctx.fillStyle = 'rgba(15,41,74,.12)';
      this.rr(cx0 + 1.2, cy0 + 1.8, cw, chh, chh / 2);
      ctx.fillStyle = 'rgba(255,255,255,.97)';
      this.rr(cx0, cy0, cw, chh, chh / 2);
      ctx.strokeStyle = this.shade(ch.color, 0.95);
      ctx.lineWidth = Math.max(0.8, 1);
      this.rrStroke(cx0, cy0, cw, chh, chh / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (em) {
        ctx.font = (fs * 1.2).toFixed(1) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","EmojiOne Color",sans-serif';
        ctx.fillStyle = '#0F294A';
        ctx.fillText(em, cx0 + 5 + emW / 2, cy0 + chh / 2 + 0.4);
      } else {
        ctx.fillStyle = ch.color;
        ctx.beginPath(); ctx.arc(cx0 + 5 + emW / 2, cy0 + chh / 2, 1.9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.textAlign = 'left';
      ctx.font = '700 ' + fs.toFixed(1) + fam;
      ctx.fillStyle = '#0F294A';
      ctx.fillText(label2, cx0 + 5 + emW + 2, cy0 + chh / 2 + 0.4);
      // 꼬리
      var tailY = cy0 + chh;
      ctx.fillStyle = 'rgba(255,255,255,.97)';
      ctx.strokeStyle = this.shade(ch.color, 0.95);
      ctx.lineWidth = Math.max(0.8, 1);
      ctx.beginPath();
      ctx.moveTo(p.x - 3.4, tailY - 0.6);
      ctx.lineTo(p.x + 3.4, tailY - 0.6);
      ctx.lineTo(p.x, tailY + 4.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 히트 영역
      this.hits.push({
        id: ch.id, x0: cx0 - 8, x1: cx0 + cw + 8,
        y0: cy0 - 6, y1: p.y + 8 * S
      });
    },

    rr: function (x, y, w, h, r, fill) {
      var ctx = this.ctx;
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    },
    rrStroke: function (x, y, w, h, r) {
      var ctx = this.ctx;
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      ctx.stroke();
    },

    /* ---- 그리기 ---- */
    draw: function (ts) {
      var ctx = this.ctx;
      if (!ctx || !this.w) return;
      this.t = ts || this.t || 0;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      var w = this.w, h = this.h;

      // 배경: 아이스 화이트 · 소프트 블루 낮 연구실
      var bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#F7FBFF');
      bg.addColorStop(0.46, '#FFFFFF');
      bg.addColorStop(1, '#EAF3FE');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      var glow = ctx.createRadialGradient(w * 0.5, h * 0.1, 8, w * 0.5, h * 0.34, Math.max(w, h) * 0.92);
      glow.addColorStop(0, 'rgba(14,165,233,.16)');
      glow.addColorStop(0.42, 'rgba(0,102,204,.06)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      // 창으로 들어오는 은은한 빛 입자 (별 대신)
      for (var si = 0; si < 18; si++) {
        var sx = ((si * 137 + 61) % 997) / 997 * w;
        var sy = ((si * 89 + 23) % 613) / 613 * h * 0.55;
        var sr = (2 + ((si * 37) % 10) / 2.2) * (this.dpr > 2 ? 1 : 0.9);
        ctx.fillStyle = 'rgba(125,211,252,' + (0.10 + 0.10 * ((si * 53) % 100) / 100).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      // 민트 프레시 글로우 (우하단)
      var mg = ctx.createRadialGradient(w * 0.92, h * 0.9, 4, w * 0.92, h * 0.9, Math.max(w, h) * 0.55);
      mg.addColorStop(0, 'rgba(34,197,94,.09)');
      mg.addColorStop(1, 'rgba(34,197,94,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, w, h);

      // 화면 중앙 정렬 (방 전체 8개 꼭짓점 기준)
      var R = this.ROOM;
      var sinP = Math.sin(this.elev), cosP = Math.cos(this.elev);
      var c = Math.cos(this.yaw), s = Math.sin(this.yaw);
      var xs = [], vs = [];
      [[R.x0, 0, R.z0], [R.x1, 0, R.z0], [R.x1, R.wallH, R.z0], [R.x0, R.wallH, R.z0],
      [R.x0, 0, R.z1], [R.x1, 0, R.z1], [R.x1, R.wallH, R.z1], [R.x0, R.wallH, R.z1]].forEach(function (p) {
        var xr = p[0] * c - p[2] * s;
        var zr = p[0] * s + p[2] * c;
        xs.push(xr);
        vs.push(zr * sinP - p[1] * cosP);
      });
      var sc = this.base * this.zoom;
      this.cx = w / 2 - ((Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2) * sc;
      var cyBias = h > w ? 0.45 : 0.495;
      this.cy = h * cyBias - ((Math.min.apply(null, vs) + Math.max.apply(null, vs)) / 2) * sc;

      this.hits = [];
      this.items = [];

      this.drawRoom();
      this.drawFurniture();
      this.drawPeople();

      this.items.sort(function (a, b) { return b.d - a.d; });
      for (var i = 0; i < this.items.length; i++) this.items[i].fn();

      // 하단 바닥부 부드러운 음영 (입체감)
      var fg = ctx.createLinearGradient(0, h * 0.68, 0, h);
      fg.addColorStop(0, 'rgba(14,165,233,0)');
      fg.addColorStop(1, 'rgba(14,165,233,.06)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
    },

    add: function (d, fn, bias) { this.items.push({ d: d - (bias || 0), fn: fn }); },

    /* ---- 바닥: 화이트·블루 타일 + 시안 그리드 ---- */
    tileFloor: function () {
      var R = this.ROOM, step = 60;
      var ix = 0;
      for (var z = R.z0; z < R.z1; z += step, ix++) {
        var iz = 0;
        for (var x = R.x0; x < R.x1; x += step, iz++) {
          var q = [
            this.project(x, 0.4, z), this.project(x + step, 0.4, z),
            this.project(x + step, 0.4, z + step), this.project(x, 0.4, z + step)
          ];
          var alt = ((ix + iz) % 2) === 0;
          this.poly(q, alt ? 'rgba(0,102,204,.045)' : 'rgba(255,255,255,.62)', 'rgba(0,132,220,.13)');
        }
      }
      // 주요 격자선 (3타일마다 조금 진하게)
      for (var gx = R.x0; gx <= R.x1 + 1; gx += step * 3) {
        var a0 = this.project(gx, 0.5, R.z0), a1 = this.project(gx, 0.5, R.z1);
        this.line2(a0.x, a0.y, a1.x, a1.y, 'rgba(0,102,204,.17)', 1);
      }
      for (var gz = R.z0; gz <= R.z1 + 1; gz += step * 3) {
        var b0 = this.project(R.x0, 0.5, gz), b1 = this.project(R.x1, 0.5, gz);
        this.line2(b0.x, b0.y, b1.x, b1.y, 'rgba(0,102,204,.17)', 1);
      }
      // 중앙 바닥 하이라이트 (낮 자연광)
      var c = this.project(0, 0.6, 40);
      var rg = this.ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 210 * this.scale);
      rg.addColorStop(0, 'rgba(255,255,255,.85)');
      rg.addColorStop(0.6, 'rgba(224,242,254,.42)');
      rg.addColorStop(1, 'rgba(224,242,254,0)');
      this.disc3(0, 0.5, 40, 210, rg);
    },

    /* ---- 바닥 센터 엠블럼 ---- */
    centerEmblem: function () {
      var ctx = this.ctx, S = this.scale;
      var p = this.project(0, 1.2, 178);
      var rx = clamp(88 * S, 44, 96), ry = rx * 0.34;
      this.ellipse2(p.x, p.y, rx, ry, 0, 'rgba(255,255,255,.9)', 'rgba(0,102,204,.4)', 1.6);
      this.ellipse2(p.x, p.y, rx * 0.86, ry * 0.84, 0, null, 'rgba(14,165,233,.3)', 1);
      this.txt('AI FITNESS', p.x, p.y - ry * 0.16, clamp(19 * S, 7.5, 11.5), '#0066CC', 'center', 'middle', 800);
      this.txt('HEALTH SCIENCE LAB', p.x, p.y + ry * 0.52, clamp(11 * S, 4.6, 6.4), 'rgba(37,99,235,.62)', 'center', 'middle', 700);
      // 원주 틱
      for (var i = 0; i < 16; i++) {
        var a = (i / 16) * Math.PI * 2;
        var p1 = this.project(Math.cos(a) * 96, 1.1, 178 + Math.sin(a) * 34);
        var p2 = this.project(Math.cos(a) * 104, 1.1, 178 + Math.sin(a) * 37);
        ctx.strokeStyle = i % 4 === 0 ? 'rgba(0,102,204,.5)' : 'rgba(14,165,233,.22)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
    },

    drawGroundRings: function () {
      var ctx = this.ctx, t = this.t || 0;
      // 중앙 계측 플랫폼
      this.disc3(0, 0.6, 40, 178, 'rgba(0,102,204,.045)', 'rgba(0,102,204,.26)');
      this.ring3(0, 40, 0.7, 160, 'rgba(14,165,233,.22)', 1.2);
      this.dashRing(0, 40, 1.2, 196, 'rgba(0,122,220,.5)', 1.3, 24, t / 11000, 0.42);
      this.dashRing(0, 40, 1.2, 208, 'rgba(34,197,94,.3)', 1.1, 12, -t / 16000, 0.5);
      for (var i = 0; i < 12; i++) {
        var a = i / 12 * Math.PI * 2;
        var r1 = 184, r2 = i % 3 === 0 ? 200 : 192;
        var p1 = this.project(Math.cos(a) * r1, 1, 40 + Math.sin(a) * r1);
        var p2 = this.project(Math.cos(a) * r2, 1, 40 + Math.sin(a) * r2);
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(0,102,204,.55)' : 'rgba(14,165,233,.25)';
        ctx.lineWidth = i % 3 === 0 ? 1.4 : 1;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
      // 모서리 브래킷
      var R = this.ROOM, L = 34;
      var corners = [[R.x0, R.z0, 1, 1], [R.x1, R.z0, -1, 1], [R.x0, R.z1, 1, -1], [R.x1, R.z1, -1, -1]];
      corners.forEach(function (cc) {
        var a0 = 2, b0 = 2;
        var pa = this.project(cc[0], a0, cc[1] + L * cc[3]);
        var pb = this.project(cc[0], a0, cc[1]);
        var pc = this.project(cc[0] + L * cc[2], b0, cc[1]);
        ctx.strokeStyle = 'rgba(0,102,204,.42)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.lineTo(pc.x, pc.y);
        ctx.stroke();
      }, this);
    },

    drawRoom: function () {
      var ctx = this.ctx, R = this.ROOM;
      var A = this.project(R.x0, 0, R.z0), B = this.project(R.x1, 0, R.z0),
        C = this.project(R.x1, 0, R.z1), D = this.project(R.x0, 0, R.z1);
      var g = ctx.createLinearGradient(A.x, A.y, D.x, D.y);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.55, '#F6FAFF');
      g.addColorStop(1, '#EAF3FC');
      this.poly([A, B, C, D], g, 'rgba(0,102,204,.2)');

      this.tileFloor();
      this.drawGroundRings();
      this.centerEmblem();

      // 좌표 안내선
      this.dashLine3(-300, 0, 0, 300, 0, 0, 'rgba(0,102,204,.14)', 1);
      this.dashLine3(0, 0, -360, 0, 0, 340, 'rgba(0,102,204,.12)', 1);
      // 좌표 눈금
      for (var gx = -300; gx <= 300; gx += 100) {
        if (gx === 0) continue;
        var q1 = this.project(gx, 0.4, -12), q2 = this.project(gx, 0.4, 12);
        this.line2(q1.x, q1.y, q2.x, q2.y, 'rgba(0,102,204,.2)', 1);
      }

      // 입구 → 회의실 홀로그램 경로
      this.dashLine3(-70, 1.2, 300, -46, 1.2, 214, 'rgba(0,122,220,.28)', 2);
      this.dashLine3(70, 1.2, 300, 46, 1.2, 214, 'rgba(0,122,220,.28)', 2);
      for (var chz = 296; chz > 214; chz -= 30) {
        var c1 = this.project(-8, 1.2, chz), c2 = this.project(0, 1.2, chz - 14), c3 = this.project(8, 1.2, chz);
        this.poly([c1, c2, c3], 'rgba(0,122,220,.16)');
      }

      this.drawWalls();
      this.drawBoardWall();

      // 입구 매트
      var m1 = this.project(-110, 1.4, 300), m2 = this.project(110, 1.4, 300),
        m3 = this.project(110, 1.4, 244), m4 = this.project(-110, 1.4, 244);
      this.poly([m1, m2, m3, m4], 'rgba(0,102,204,.05)', 'rgba(0,102,204,.18)');
    },

    drawWalls: function () {
      var ctx = this.ctx, R = this.ROOM;
      // 뒷벽 (화이트 연구실 패널)
      var A = this.project(R.x0 - 12, 0, R.z0 - 8), B = this.project(R.x1 + 12, 0, R.z0 - 8),
        C = this.project(R.x1 + 12, R.wallH, R.z0 - 8), D = this.project(R.x0 - 12, R.wallH, R.z0 - 8);
      var topY = Math.min(C.y, D.y), botY = Math.max(A.y, B.y);
      var g = ctx.createLinearGradient(0, topY, 0, botY);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.5, '#F5FAFF');
      g.addColorStop(1, '#E6F0FB');
      this.poly([A, B, C, D], g, 'rgba(0,102,204,.16)');

      // 벽면 패널 이음새
      for (var x = R.x0 + 25; x < R.x1; x += 75) {
        var p0 = this.project(x, 0, R.z0 - 7), p1 = this.project(x, R.wallH, R.z0 - 7);
        this.line2(p0.x, p0.y, p1.x, p1.y, 'rgba(0,102,204,.075)', 1);
      }
      // 벽 상단 라이트 바 (민트 액센트)
      var t1 = this.project(R.x0, R.wallH - 5, R.z0 - 7), t2 = this.project(R.x1, R.wallH - 5, R.z0 - 7);
      this.line2(t1.x, t1.y, t2.x, t2.y, 'rgba(34,197,94,.14)', 9);
      this.line2(t1.x, t1.y, t2.x, t2.y, 'rgba(34,197,94,.7)', 1.5);
      // 벽 하단 라인
      var b1 = this.project(R.x0, 3, R.z0 - 7), b2 = this.project(R.x1, 3, R.z0 - 7);
      this.line2(b1.x, b1.y, b2.x, b2.y, 'rgba(0,102,204,.42)', 1.4);

      // 벽 하단 유리 패널 띠
      var gq = [this.project(R.x0, 6, R.z0 - 6), this.project(R.x1, 6, R.z0 - 6),
      this.project(R.x1, 62, R.z0 - 6), this.project(R.x0, 62, R.z0 - 6)];
      this.poly(gq, 'rgba(186,230,253,.3)', 'rgba(0,102,204,.2)');

      // 좌·우 유리 벽 (맑은 블루)
      this.glassWall(R.x0 + 3, -168, R.z0 + 4, 0, 208, 'rgba(186,230,253,.34)');
      this.glassWall(R.x1 - 3, -168, R.z0 + 4, 0, 208, 'rgba(186,230,253,.3)');

      // 워크스테이션 사이 유리 칸막이
      this.glassWallX(R.x0, -196, -139, 43, 120, 'rgba(224,242,254,.42)');
      this.glassWallX(R.x0, -196, 83, 43, 120, 'rgba(224,242,254,.42)');
      this.glassWallX(196, R.x1, -139, 43, 120, 'rgba(224,242,254,.38)');
      this.glassWallX(196, R.x1, 83, 43, 120, 'rgba(224,242,254,.38)');

      // 벽시계 (화이트 다이얼 + 로열블루 바늘)
      var ck = this.project(-246, 238, R.z0 + 2);
      var ckr = Math.max(7, 13 * this.scale);
      this.ellipse2(ck.x, ck.y, ckr, ckr, 0, '#FFFFFF', 'rgba(0,102,204,.55)', 1.3);
      this.ellipse2(ck.x, ck.y, ckr * 0.78, ckr * 0.78, 0, null, 'rgba(14,165,233,.35)', 1);
      var now = new Date();
      var hA = ((now.getHours() % 12) / 12) * Math.PI * 2 - Math.PI / 2;
      var mA = (now.getMinutes() / 60) * Math.PI * 2 - Math.PI / 2;
      this.line2(ck.x, ck.y, ck.x + Math.cos(hA) * ckr * 0.5, ck.y + Math.sin(hA) * ckr * 0.5, '#0F294A', Math.max(1, 1.4 * this.scale));
      this.line2(ck.x, ck.y, ck.x + Math.cos(mA) * ckr * 0.72, ck.y + Math.sin(mA) * ckr * 0.72, '#0066CC', Math.max(1, this.scale));

      // 출입문 (화이트·블루 유리 도어)
      this.box(196, 276, R.z0, R.z0 + 5, 0, 196, '#E4EFFA', { topColor: '#F7FBFF' });
      this.box(204, 268, R.z0 + 5, R.z0 + 8, 14, 184, '#EEF6FE');
      this.box(210, 262, R.z0 + 8, R.z0 + 10, 34, 172, '#DCEEFD', { screen: { face: 'z1', color: '#7DD3FC', inset: 0.9 } });
    },

    glassWall: function (fixedX, zA, zB, y0, y1, fill) {
      var A = this.project(fixedX, y0, zB), B = this.project(fixedX, y0, zA),
        C = this.project(fixedX, y1, zA), D = this.project(fixedX, y1, zB);
      this.poly([A, B, C, D], fill, 'rgba(0,102,204,.3)');
      // 기둥
      for (var z = zA; z <= zB; z += 118) {
        var p0 = this.project(fixedX, y0, z), p1 = this.project(fixedX, y1, z);
        this.line2(p0.x, p0.y, p1.x, p1.y, 'rgba(0,102,204,.28)', 1.2);
      }
      // 상단 레일
      var r0 = this.project(fixedX, y1, zA), r1 = this.project(fixedX, y1, zB);
      this.line2(r0.x, r0.y, r1.x, r1.y, 'rgba(0,102,204,.36)', 1.6);
      // 유리 반사
      var g0 = this.project(fixedX, y1 * 0.55, zB * 0.35 + zA * 0.65);
      var g1 = this.project(fixedX, y0 + (y1 - y0) * 0.15, zB * 0.35 + zA * 0.65);
      this.line2(g0.x, g0.y, g1.x, g1.y, 'rgba(255,255,255,.55)', 6);
    },

    glassWallX: function (xA, xB, fixedZ, y0, y1, fill) {
      var A = this.project(xA, y0, fixedZ), B = this.project(xB, y0, fixedZ),
        C = this.project(xB, y1, fixedZ), D = this.project(xA, y1, fixedZ);
      this.poly([A, B, C, D], fill, 'rgba(0,102,204,.26)');
      for (var x = xA; x <= xB; x += 59) {
        var p0 = this.project(x, y0, fixedZ), p1 = this.project(x, y1, fixedZ);
        this.line2(p0.x, p0.y, p1.x, p1.y, 'rgba(0,102,204,.2)', 1);
      }
      var r0 = this.project(xA, y1, fixedZ), r1 = this.project(xB, y1, fixedZ);
      this.line2(r0.x, r0.y, r1.x, r1.y, 'rgba(0,102,204,.45)', 2);
    },

    ceilingStrip: function (x0, x1, z0, z1) {
      var A = this.project(x0, this.ROOM.wallH - 14, z0), B = this.project(x1, this.ROOM.wallH - 14, z0),
        C = this.project(x1, this.ROOM.wallH - 14, z1), D = this.project(x0, this.ROOM.wallH - 14, z1);
      this.poly([A, B, C, D], 'rgba(255,255,255,.5)');
      this.line2(A.x, A.y, D.x, D.y, 'rgba(34,197,94,.4)', 1.6);
      this.line2(B.x, B.y, C.x, C.y, 'rgba(34,197,94,.4)', 1.6);
    },

    /* ---- 대형 홀로그램 현황판 (로열블루 유리 패널) ---- */
    drawBoardWall: function () {
      var ctx = this.ctx, self = this, t = this.t || 0;
      var p = this.project(0, 258, -351);
      var S = this.scale;
      var k = clamp(S / 0.5, 0.72, 1.5);
      var bw = 246 * k, bh = 112 * k;
      var x = p.x - bw / 2, y = p.y - bh / 2;
      var fs = 8.8 * k;

      // 패널 몸체 (맑은 로열블루 반투명 유리)
      ctx.save();
      ctx.shadowColor = 'rgba(0,102,204,.45)';
      ctx.shadowBlur = 18 * k;
      var pg = ctx.createLinearGradient(x, y, x + bw, y + bh);
      pg.addColorStop(0, 'rgba(17,105,205,.95)');
      pg.addColorStop(0.55, 'rgba(6,78,168,.94)');
      pg.addColorStop(1, 'rgba(3,58,128,.94)');
      this.rr(x, y, bw, bh, 9 * k, pg);
      ctx.restore();
      // 유리 하이라이트
      var hg = ctx.createLinearGradient(x, y, x + bw * 0.7, y + bh);
      hg.addColorStop(0, 'rgba(255,255,255,.22)');
      hg.addColorStop(0.45, 'rgba(255,255,255,.02)');
      hg.addColorStop(1, 'rgba(14,165,233,.16)');
      this.rr(x + 1.5 * k, y + 1.5 * k, bw - 3 * k, bh - 3 * k, 8 * k, hg);
      ctx.strokeStyle = 'rgba(255,255,255,.72)';
      ctx.lineWidth = 1.3;
      this.rrStroke(x, y, bw, bh, 9 * k);
      // 내부 그리드
      ctx.strokeStyle = 'rgba(255,255,255,.08)';
      ctx.lineWidth = 1;
      for (var gx = x + 14 * k; gx < x + bw - 8 * k; gx += 14 * k) {
        ctx.beginPath(); ctx.moveTo(gx, y + 20 * k); ctx.lineTo(gx, y + bh - 6 * k); ctx.stroke();
      }
      for (var gy = y + 24 * k; gy < y + bh - 6 * k; gy += 14 * k) {
        ctx.beginPath(); ctx.moveTo(x + 6 * k, gy); ctx.lineTo(x + bw - 6 * k, gy); ctx.stroke();
      }
      // 코너 브래킷
      var L = 12 * k;
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 1.8;
      [[x, y, 1, 1], [x + bw, y, -1, 1], [x, y + bh, 1, -1], [x + bw, y + bh, -1, -1]].forEach(function (cc) {
        ctx.beginPath();
        ctx.moveTo(cc[0] + cc[2] * L, cc[1]);
        ctx.lineTo(cc[0], cc[1]);
        ctx.lineTo(cc[0], cc[1] + cc[3] * L);
        ctx.stroke();
      });

      // 헤더
      this.txt('업무 현황', x + 10 * k, y + 11 * k, fs, '#FFFFFF', 'left', 'middle', 800);
      // LAB ONLINE 배지 (화이트 알약)
      var badgeW = 44 * k, badgeX = x + bw - badgeW - 8 * k;
      ctx.fillStyle = 'rgba(255,255,255,.94)';
      this.rr(badgeX, y + 5.5 * k, badgeW, 11 * k, 5.5 * k);
      var pulse = 0.45 + 0.55 * Math.abs(Math.sin(t / 620));
      this.ellipse2(badgeX + 6.5 * k, y + 11 * k, 2 * k, 2 * k, 0, 'rgba(34,197,94,' + (0.55 + pulse * 0.45).toFixed(2) + ')');
      this.txt('LAB ONLINE', badgeX + 11 * k, y + 11.2 * k, fs * 0.64, '#0B5CAB', 'left', 'middle', 800);
      // 헤더 구분선
      this.line2(x + 8 * k, y + 19 * k, x + bw - 8 * k, y + 19 * k, 'rgba(255,255,255,.45)', 1);

      // 좌: 4단계 현황 (화이트·민트·시안 글로우 막대)
      var counts = countByStatus();
      var maxN = 1;
      STATUS.forEach(function (s) { maxN = Math.max(maxN, counts[s.id]); });
      var rowsTop = y + 24 * k, rowH = (bh - 30 * k) / 4;
      var labelX = x + 15 * k, barX = x + 46 * k, barW = bw * 0.235, countX = barX + barW + 9 * k;
      STATUS.forEach(function (s, i) {
        var by = rowsTop + rowH * (i + 0.5);
        var bc = BOARD_COLORS[s.id] || '#FFFFFF';
        ctx.fillStyle = bc;
        this.ellipse2(labelX - 7 * k, by, 2.5 * k, 2.5 * k, 0, bc);
        this.txt(s.label, labelX, by, fs * 0.82, 'rgba(255,255,255,.95)', 'left', 'middle', 700);
        this.rr(barX, by - 2.6 * k, barW, 5.2 * k, 2.6 * k, 'rgba(255,255,255,.24)');
        var wpx = Math.max(3 * k, barW * (counts[s.id] / maxN));
        this.rr(barX, by - 2.6 * k, wpx, 5.2 * k, 2.6 * k, bc);
        this.txt(String(counts[s.id]), countX, by, fs * 1.05, '#FFFFFF', 'left', 'middle', 800);
      }, this);

      // 우: 생체신호 패널
      var rx0 = x + bw * 0.55, rx1 = x + bw - 10 * k;
      var rgW = rx1 - rx0;
      this.line2(rx0 - 6 * k, y + 24 * k, rx0 - 6 * k, y + bh - 7 * k, 'rgba(255,255,255,.28)', 1);
      // ECG
      var ecgTop = y + 27 * k, ecgH = 26 * k, baseY = ecgTop + ecgH * 0.72;
      this.txt('HR', rx0, ecgTop + 2 * k, fs * 0.64, 'rgba(198,255,232,.92)', 'left', 'middle', 700);
      var ecgPts = [[0, 0], [0.10, 0], [0.14, 0.30], [0.18, -0.18], [0.23, 1], [0.28, -0.42], [0.34, 0.05],
      [0.46, 0], [0.56, 0.16], [0.64, 0], [0.78, 0], [0.82, 0.26], [0.86, -0.12], [0.91, 0.55], [0.95, -0.2], [1, 0]];
      ctx.strokeStyle = 'rgba(134,247,200,.95)';
      ctx.lineWidth = Math.max(0.9, 1.3 * k);
      ctx.beginPath();
      for (var i2 = 0; i2 <= 160; i2++) {
        var u = i2 / 160;
        var v = 0;
        for (var j = 0; j < ecgPts.length - 1; j++) {
          if (u >= ecgPts[j][0] && u <= ecgPts[j + 1][0]) {
            var r2 = (u - ecgPts[j][0]) / Math.max(0.0001, ecgPts[j + 1][0] - ecgPts[j][0]);
            v = ecgPts[j][1] + (ecgPts[j + 1][1] - ecgPts[j][1]) * r2;
            break;
          }
        }
        var xx = rx0 + rgW * u;
        var yy = baseY - v * ecgH * 0.55;
        if (i2 === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
      // 흐르는 점
      var ph2 = ((t / 2600) % 1);
      this.ellipse2(rx0 + rgW * ph2, baseY - 1 * k, 1.8 * k, 1.8 * k, 0, 'rgba(255,255,255,.98)');
      this.txt('ECG', rx1, ecgTop + 2 * k, fs * 0.62, 'rgba(255,255,255,.6)', 'right', 'middle', 700);

      // VO2max 곡선
      var vTop = y + 58 * k;
      this.txt('VO₂max', rx0, vTop + 0.5 * k, fs * 0.64, 'rgba(165,232,255,.95)', 'left', 'middle', 700);
      ctx.strokeStyle = 'rgba(165,232,255,.92)';
      ctx.lineWidth = Math.max(0.9, 1.3 * k);
      ctx.beginPath();
      for (var i3 = 0; i3 <= 24; i3++) {
        var u2 = i3 / 24;
        var yy2 = vTop + 18 * k - Math.pow(u2, 0.62) * 9 * k;
        var xx2 = rx0 + rgW * (0.06 + u2 * 0.94);
        if (i3 === 0) ctx.moveTo(xx2, yy2); else ctx.lineTo(xx2, yy2);
      }
      ctx.stroke();
      this.line2(rx0, vTop + 19.5 * k, rx1, vTop + 19.5 * k, 'rgba(255,255,255,.3)', 1);

      // 근력 지표 막대
      var sTop = y + 78 * k, sBase = y + bh - 8 * k;
      this.txt('STR', rx0, sTop + 2 * k, fs * 0.62, 'rgba(198,255,232,.92)', 'left', 'middle', 700);
      var vals = [0.42, 0.68, 0.55, 0.86, 0.74];
      var bwidth = (rgW - 10 * k) / vals.length;
      vals.forEach(function (v, i4) {
        var bx = rx0 + 6 * k + i4 * bwidth;
        var hgt = (sBase - sTop - 6 * k) * v;
        ctx.fillStyle = i4 === 3 ? 'rgba(255,255,255,.95)' : 'rgba(167,243,208,.72)';
        so_rr(self, bx, sBase - hgt, bwidth * 0.56, hgt, 1.6 * k);
      });

      // 홀로그램 스캔 라인 (화이트)
      var scanY = y + 21 * k + ((t / 24) % Math.max(8, bh - 26 * k));
      var sg = ctx.createLinearGradient(0, scanY - 7 * k, 0, scanY + 7 * k);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,255,255,.16)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(x + 4 * k, scanY - 7 * k, bw - 8 * k, 14 * k);

      // 하단 좌표 텍스트
      this.txt('AI FITNESS · 체력과학 연구소', x + 10 * k, y + bh - 5 * k, fs * 0.6, 'rgba(255,255,255,.66)', 'left', 'middle', 600);

      this.hits.push({ id: 'board', x0: x - 6, x1: x + bw + 6, y0: y - 6, y1: y + bh + 6 });
    },

    /* ---- 가구 ---- */
    drawFurniture: function () {
      var self = this, R = this.ROOM;

      // 비서실장 데스크 (화이트·블루)
      this.add(60, function () {
        self.box(-104, 104, -306, -242, 0, 12, '#D7E6F7');
        self.box(-100, 100, -304, -244, 12, 44, '#EFF6FE', { topColor: '#FBFDFF' });
        self.box(-104, 104, -306, -242, 44, 48, '#E3EFFC', { topColor: '#FFFFFF', edge: 'rgba(0,102,204,.42)' });
        // 모니터 3면(블루 홀로그램)
        self.box(-60, 60, -296, -284, 48, 94, '#0B4C94', { screen: { face: 'z1', color: '#0EA5E9', glow: 'rgba(14,165,233,.18)' } });
        self.box(-24, 24, -289, -277, 48, 52, '#CFE2F6');
        self.box(-92, -68, -291, -266, 48, 55, '#E4EFFB');
        // 서류 · 머그
        self.box(64, 86, -293, -272, 48, 58, '#FFFFFF');
        self.box(76, 88, -285, -273, 58, 60, '#E2EEFB');
        // 데스크 위 홀로그램 링
        var hp = self.project(0, 70, -270);
        var hS = self.scale, t = self.t || 0;
        self.ellipse2(hp.x, hp.y, 46 * hS, 13 * hS, 0, null, 'rgba(0,122,220,.35)', 1);
        self.ellipse2(hp.x, hp.y - 9 * hS, 30 * hS, 8 * hS, 0, null, 'rgba(34,197,94,.28)', 1);
        for (var i = 0; i < 3; i++) {
          var a = t / 1400 + i * Math.PI * 2 / 3;
          self.ellipse2(hp.x + Math.cos(a) * 46 * hS, hp.y + Math.sin(a) * 13 * hS, 1.6 * hS, 1.6 * hS, 0, 'rgba(0,122,220,.85)');
        }
      }, 8);

      // 워크스테이션 (좌·우 3개씩)
      var zs = [-250, -28, 194];
      var leftRoles = ['wod', 'adm', 'dat'];
      var rightRoles = ['res', 'spc', 'aix'];

      zs.forEach(function (zc, i) {
        var lr = ROLE_MAP[leftRoles[i]];
        self.add(60, function () {
          var x0 = -294, x1 = -206;
          self.box(x0, x1, zc - 58, zc + 58, 0, 8, '#D5E5F6');
          self.box(x0 + 3, x1 - 3, zc - 54, zc + 54, 8, 40, '#EDF5FE', { topColor: '#FAFDFF' });
          self.box(x0 + 1, x1 - 1, zc - 56, zc + 56, 40, 43, '#E2EEFB', { topColor: '#FFFFFF', edge: 'rgba(0,102,204,.3)' });
          // 모니터
          self.box(x0 + 42, x0 + 54, zc - 30, zc + 30, 43, 84, '#0B4C94', { screen: { face: 'x1', color: lr.color } });
          self.box(x0 + 28, x0 + 42, zc - 15, zc + 15, 43, 47, '#CFE2F6');
          // 키보드 · 서류
          self.box(x0 + 8, x0 + 30, zc - 44, zc - 18, 43, 45, '#DCE9F8');
          self.box(x0 - 1, x0 + 7, zc + 26, zc + 46, 43, 48, '#FFFFFF');
          // 의자
          self.box(x0 - 40, x0 - 8, zc - 20, zc + 20, 0, 32, '#E7F1FC', { topColor: '#F8FBFF' });
          // 역할색 바닥 글로우 · 소품
          self.disc3(-250, 0.9, zc, 74, 'rgba(' + self.rgb(lr.color) + ',.06)', 'rgba(' + self.rgb(lr.color) + ',.24)');
          self.drawProp(lr, -232, zc + 30, 43);
          self.holoIcon(lr, -246, 100, zc);
        }, 4);

        var rr2 = ROLE_MAP[rightRoles[i]];
        self.add(60, function () {
          var x0 = 206, x1 = 294;
          self.box(x0, x1, zc - 58, zc + 58, 0, 8, '#D5E5F6');
          self.box(x0 + 3, x1 - 3, zc - 54, zc + 54, 8, 40, '#EDF5FE', { topColor: '#FAFDFF' });
          self.box(x0 + 1, x1 - 1, zc - 56, zc + 56, 40, 43, '#E2EEFB', { topColor: '#FFFFFF', edge: 'rgba(0,102,204,.3)' });
          self.box(x1 - 54, x1 - 42, zc - 30, zc + 30, 43, 84, '#0B4C94', { screen: { face: 'x0', color: rr2.color } });
          self.box(x1 - 42, x1 - 28, zc - 15, zc + 15, 43, 47, '#CFE2F6');
          self.box(x1 - 30, x1 - 8, zc - 44, zc - 18, 43, 45, '#DCE9F8');
          self.box(x1 - 7, x1 + 1, zc + 26, zc + 46, 43, 48, '#FFFFFF');
          self.box(x1 + 8, x1 + 40, zc - 20, zc + 20, 0, 32, '#E7F1FC', { topColor: '#F8FBFF' });
          self.disc3(250, 0.9, zc, 74, 'rgba(' + self.rgb(rr2.color) + ',.06)', 'rgba(' + self.rgb(rr2.color) + ',.24)');
          self.drawProp(rr2, 232, zc + 30, 43);
          self.holoIcon(rr2, 246, 100, zc);
        }, 4);
      });

      // 중앙 회의 테이블
      this.add(60, function () {
        var cxw = 0, czw = 50, rad = 86, t = self.t || 0;
        var topPts = [], legPts = [];
        for (var i = 0; i <= 30; i++) {
          var a = (i / 30) * Math.PI * 2;
          topPts.push(self.project(cxw + Math.cos(a) * rad, 44, czw + Math.sin(a) * rad));
          legPts.push(self.project(cxw + Math.cos(a) * 26, 0, czw + Math.sin(a) * 26));
        }
        self.poly(legPts, 'rgba(214,230,246,.98)');
        for (var j = 0; j < topPts.length - 1; j++) {
          var a1 = j / 30 * Math.PI * 2, a2 = (j + 1) / 30 * Math.PI * 2;
          self.poly([
            topPts[j], topPts[j + 1],
            self.project(cxw + Math.cos(a2) * rad, 0, czw + Math.sin(a2) * rad),
            self.project(cxw + Math.cos(a1) * rad, 0, czw + Math.sin(a1) * rad)
          ], '#E6F1FC');
        }
        var g = self.ctx.createLinearGradient(topPts[0].x, topPts[0].y, topPts[15].x, topPts[15].y);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.5, '#E8F3FE');
        g.addColorStop(1, '#CFE6FB');
        self.poly(topPts, g, 'rgba(0,102,204,.4)');
        // 테이블 홀로그램 링
        self.dashRing(0, 50, 44.5, 78, 'rgba(0,122,220,.6)', 1.2, 18, t / 8000, 0.5);
        // 떠 있는 링
        [[70, 44], [92, 64], [112, 84]].forEach(function (rr3, idx) {
          self.ellipse2(self.project(0, rr3[0], 50).x, self.project(0, rr3[0], 50).y,
            rr3[1] * self.scale, rr3[1] * self.scale * Math.sin(self.elev), 0, null,
            'rgba(0,122,220,' + (0.38 - idx * 0.09).toFixed(2) + ')', 1.1);
        });
        self.dashRing(0, 50, 70, 44, 'rgba(34,197,94,.45)', 1.1, 10, -t / 6000, 0.55);
        // 꼭대기 코어
        var cp = self.project(0, 104, 50);
        self.ellipse2(cp.x, cp.y, 4.2 * self.scale, 4.2 * self.scale, 0, 'rgba(14,165,233,.85)');
        self.ellipse2(cp.x, cp.y, 9 * self.scale, 9 * self.scale, 0, null, 'rgba(0,122,220,.3)', 1);
        // 노트북
        self.box(-28, 28, 26, 74, 44, 49, '#0B4C94', { topColor: '#0EA5E9' });
      }, 4);

      // 회의실 의자
      for (var ci = 0; ci < 6; ci++) {
        (function (ci) {
          var a = (ci / 6) * Math.PI * 2 + Math.PI / 6;
          var x = Math.cos(a) * 122, z = 50 + Math.sin(a) * 122;
          self.add(-z, function () {
            self.box(x - 16, x + 16, z - 16, z + 16, 0, 24, '#E2EEFB', { topColor: '#F8FCFF' });
            self.box(x - 15, x + 15, z - 18, z - 11, 24, 52, '#D2E3F5');
          }, 2);
        })(ci);
      }

      // 화분
      [[-282, 296], [282, 296], [-282, -318]].forEach(function (pos) {
        self.add(-pos[1] + 40, function () {
          self.box(pos[0] - 15, pos[0] + 15, pos[1] - 15, pos[1] + 15, 0, 24, '#FFFFFF', { topColor: '#F4F9FF' });
          var base = self.project(pos[0], 24, pos[1]);
          var S = self.scale, t2 = self.t || 0;
          var sway = Math.sin(t2 / 1600 + pos[0]) * 1.6 * S;
          self.ctx.fillStyle = 'rgba(22,163,74,.18)';
          self.ellipse2(base.x, base.y - 4 * S, 16 * S, 5 * S, 0, 'rgba(22,163,74,.16)');
          for (var k = 0; k < 3; k++) {
            self.ellipse2(base.x + (k - 1) * 8 * S + sway * (k - 1) * 0.4,
              base.y - (20 + k * 9) * S, 8 * S, 12 * S, (k - 1) * 0.45,
              k === 1 ? '#34D399' : '#159A6B');
          }
        }, 3);
      });
    },

    /* ---- 책상 위 홀로그램 아이콘 ---- */
    holoIcon: function (role, x, y, z) {
      var ctx = this.ctx, S = this.scale, t = this.t || 0;
      var bob = Math.sin(t / 1100 + x * 0.02) * 1.6;
      var p = this.project(x, y + bob, z);
      var R = Math.max(6, 10 * S);
      var c = role.color;
      // 빔
      var foot = this.project(x, 44, z);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p.x - R * 0.5, p.y + R * 0.4);
      ctx.lineTo(foot.x - 1.5, foot.y);
      ctx.lineTo(foot.x + 1.5, foot.y);
      ctx.lineTo(p.x + R * 0.5, p.y + R * 0.4);
      ctx.closePath();
      ctx.fillStyle = 'rgba(' + this.rgb(c) + ',.08)';
      ctx.fill();
      ctx.restore();
      // 원판
      this.ellipse2(p.x, p.y, R, R, 0, 'rgba(255,255,255,.94)', 'rgba(' + this.rgb(c) + ',.8)', 1.2);
      this.ellipse2(p.x, p.y, R * 0.74, R * 0.74, 0, null, 'rgba(' + this.rgb(c) + ',.26)', 1);
      // 글리프
      ctx.strokeStyle = this.shade(c, 0.82);
      ctx.fillStyle = this.shade(c, 0.82);
      ctx.lineWidth = Math.max(0.9, 1.3 * S);
      var u = R * 0.42;
      if (role.id === 'wod') {
        ctx.beginPath();
        ctx.moveTo(p.x - u, p.y); ctx.lineTo(p.x + u, p.y);
        ctx.moveTo(p.x - u, p.y - u * 0.7); ctx.lineTo(p.x - u, p.y + u * 0.7);
        ctx.moveTo(p.x + u, p.y - u * 0.7); ctx.lineTo(p.x + u, p.y + u * 0.7);
        ctx.stroke();
      } else if (role.id === 'adm') {
        ctx.beginPath();
        ctx.rect(p.x - u * 0.8, p.y - u, u * 1.6, u * 2);
        ctx.moveTo(p.x - u * 0.45, p.y - u * 0.35); ctx.lineTo(p.x + u * 0.45, p.y - u * 0.35);
        ctx.moveTo(p.x - u * 0.45, p.y + u * 0.25); ctx.lineTo(p.x + u * 0.2, p.y + u * 0.25);
        ctx.stroke();
      } else if (role.id === 'dat') {
        ctx.fillRect(p.x - u, p.y + u * 0.2, u * 0.55, u * 0.8);
        ctx.fillRect(p.x - u * 0.25, p.y - u * 0.4, u * 0.55, u * 1.4);
        ctx.fillRect(p.x + u * 0.5, p.y - u, u * 0.55, u * 2);
      } else if (role.id === 'res') {
        ctx.beginPath();
        ctx.arc(p.x - u * 0.25, p.y - u * 0.2, u * 0.62, 0, Math.PI * 2);
        ctx.moveTo(p.x + u * 0.25, p.y + u * 0.25); ctx.lineTo(p.x + u * 0.85, p.y + u * 0.85);
        ctx.stroke();
      } else if (role.id === 'spc') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, u * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        this.ellipse2(p.x, p.y, u, u * 0.3, -0.4, null, this.shade(c, 0.82), Math.max(0.8, 1 * S));
      } else {
        ctx.beginPath();
        ctx.rect(p.x - u * 0.7, p.y - u * 0.7, u * 1.4, u * 1.4);
        ctx.rect(p.x - u * 0.3, p.y - u * 0.3, u * 0.6, u * 0.6);
        ctx.stroke();
      }
    },

    rgb: function (hex) {
      var h = hex.replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16);
    },

    /* ---- 책상 위 미니 소품 ---- */
    drawProp: function (role, x, z, y) {
      var self = this, ctx = this.ctx, S = this.scale, t = this.t || 0;
      var ph = Math.sin(t / 900 + x * 0.01);
      var c = role.color;

      switch (role.id) {
        case 'wod': {
          // 미니 덤벨 + 심박 모니터
          var p = this.project(x, y + 8, z);
          ctx.fillStyle = '#B9C9DA';
          this.rr(p.x - 10 * S, p.y - 1.3 * S, 20 * S, 2.6 * S, 1.3 * S, '#C3D2E1');
          this.rr(p.x - 14 * S, p.y - 4.6 * S, 5 * S, 9.2 * S, 2 * S, '#8FA3B8');
          this.rr(p.x + 9 * S, p.y - 4.6 * S, 5 * S, 9.2 * S, 2 * S, '#8FA3B8');
          // 심박 모니터
          this.box(x + 16, x + 30, z - 6, z + 6, y + 1, y + 12, '#0B4C94', { topColor: '#1263B8' });
          var mp = this.project(x + 23, y + 13, z);
          ctx.strokeStyle = 'rgba(134,247,200,.98)';
          ctx.lineWidth = Math.max(0.8, 1 * S);
          ctx.beginPath();
          ctx.moveTo(mp.x - 6 * S, mp.y + 2 * S);
          ctx.lineTo(mp.x - 2 * S, mp.y + 2 * S);
          ctx.lineTo(mp.x - 0.5 * S, mp.y - 3 * S);
          ctx.lineTo(mp.x + 1.5 * S, mp.y + 4 * S);
          ctx.lineTo(mp.x + 3 * S, mp.y + 2 * S);
          ctx.lineTo(mp.x + 6 * S, mp.y + 2 * S);
          ctx.stroke();
          break;
        }
        case 'adm': {
          // 홀로그램 결재판
          var hp = this.project(x, y + 11 + ph * 1.2, z);
          ctx.save();
          ctx.fillStyle = 'rgba(37,99,235,.10)';
          this.rr(hp.x - 13 * S, hp.y - 8 * S, 26 * S, 16 * S, 2 * S, 'rgba(37,99,235,.10)');
          ctx.strokeStyle = 'rgba(37,99,235,.55)';
          ctx.lineWidth = 1;
          this.rrStroke(hp.x - 13 * S, hp.y - 8 * S, 26 * S, 16 * S, 2 * S);
          for (var i = 0; i < 3; i++) {
            this.line2(hp.x - 9 * S, hp.y - 4 * S + i * 4 * S, hp.x + 4 * S, hp.y - 4 * S + i * 4 * S, 'rgba(37,99,235,.32)', 1);
          }
          this.txt('✓', hp.x + 7.5 * S, hp.y + 3 * S, 8 * S, 'rgba(22,163,74,.95)', 'center', 'middle', 700);
          ctx.restore();
          // 빔
          this.line2(hp.x, hp.y + 8 * S, hp.x, this.project(x, y, z).y, 'rgba(37,99,235,.12)', 4);
          break;
        }
        case 'dat': {
          // 떠다니는 3D 막대차트
          var base = this.project(x, y + 1, z);
          ctx.fillStyle = 'rgba(124,58,237,.16)';
          this.rr(base.x - 13 * S, base.y - 2 * S, 26 * S, 4 * S, 2 * S, 'rgba(124,58,237,.16)');
          var hs = [8, 14, 20, 12];
          for (var b = 0; b < 4; b++) {
            var bx = x - 11 + b * 7;
            var hgt = hs[b] * (0.86 + 0.14 * Math.sin(t / 1200 + b));
            this.box(bx, bx + 5, z - 3, z + 3, y + 3, y + 3 + hgt, b === 2 ? '#7C3AED' : '#A78BFA', { topColor: b === 2 ? '#C4B5FD' : '#C4B5FD' });
          }
          break;
        }
        case 'res': {
          // 미니 현미경 + 논문 홀로그램
          this.box(x - 10, x + 2, z - 7, z + 7, y, y + 3, '#CBD9EA', { topColor: '#E2ECF8' });
          this.box(x - 8, x - 1, z - 2, z + 2, y + 3, y + 13, '#DCE9F7');
          this.box(x - 4, x + 6, z - 2, z + 2, y + 12, y + 15, '#B7CBDD');
          this.box(x + 3, x + 7, z - 2, z + 2, y + 8, y + 13, '#9FB6C9');
          var pp = this.project(x, y + 22 + ph * 1.4, z - 2);
          ctx.fillStyle = 'rgba(217,119,6,.10)';
          this.rr(pp.x - 10 * S, pp.y - 8 * S, 20 * S, 16 * S, 2 * S, 'rgba(217,119,6,.10)');
          ctx.strokeStyle = 'rgba(217,119,6,.5)';
          ctx.lineWidth = 1;
          this.rrStroke(pp.x - 10 * S, pp.y - 8 * S, 20 * S, 16 * S, 2 * S);
          for (var l = 0; l < 3; l++) {
            this.line2(pp.x - 7 * S, pp.y - 4 * S + l * 4 * S, pp.x + (l === 2 ? 0 : 7) * S, pp.y - 4 * S + l * 4 * S, 'rgba(180,120,40,.38)', 1);
          }
          break;
        }
        case 'spc': {
          // 미니 행성 + 로켓
          var cp = this.project(x, y + 16 + ph * 1.6, z);
          var pr = 8 * S;
          var pg = ctx.createRadialGradient(cp.x - pr * 0.3, cp.y - pr * 0.3, pr * 0.2, cp.x, cp.y, pr);
          pg.addColorStop(0, '#FFD1E8');
          pg.addColorStop(1, '#C0297A');
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.arc(cp.x, cp.y, pr, 0, Math.PI * 2); ctx.fill();
          this.ellipse2(cp.x, cp.y, pr * 1.7, pr * 0.5, -0.35, null, 'rgba(219,39,119,.75)', 1.2);
          // 로켓
          var rp = this.project(x + 14, y + 10, z + 6);
          ctx.fillStyle = '#EEF3F9';
          this.rr(rp.x - 2.4 * S, rp.y - 8 * S, 4.8 * S, 12 * S, 2.2 * S, '#EEF3F9');
          ctx.fillStyle = '#E2E8F0';
          this.rr(rp.x - 1.4 * S, rp.y - 8 * S, 2.8 * S, 6 * S, 1.4 * S, '#E2E8F0');
          ctx.fillStyle = '#DB2777';
          ctx.beginPath();
          ctx.moveTo(rp.x - 2.4 * S, rp.y + 3 * S);
          ctx.lineTo(rp.x, rp.y + 8 * S);
          ctx.lineTo(rp.x + 2.4 * S, rp.y + 3 * S);
          ctx.closePath(); ctx.fill();
          this.ellipse2(rp.x, rp.y - 4 * S, 1.2 * S, 1.2 * S, 0, '#0EA5E9');
          break;
        }
        default: {
          // AI 코어 큐브 + 안테나
          var yb = y + 4 + ph * 1.2;
          this.box(x - 7, x + 7, z - 7, z + 7, yb, yb + 12, '#DCFCE7', { topColor: '#F0FDF4', edge: 'rgba(22,163,74,.6)' });
          var kp = this.project(x, yb + 6, z + 7);
          this.ellipse2(kp.x, kp.y, 3.4 * S, 3.4 * S, 0, 'rgba(34,197,94,.9)');
          this.ellipse2(kp.x, kp.y, 6 * S, 6 * S, 0, null, 'rgba(22,163,74,.35)', 1);
          var ap = this.project(x, yb + 22, z);
          this.line2(kp.x, kp.y - 4 * S, ap.x, ap.y, 'rgba(22,163,74,.5)', 1.2);
          var puls = 0.5 + 0.5 * Math.sin(t / 500);
          this.ellipse2(ap.x, ap.y, (1.8 + puls * 1.2) * S, (1.8 + puls * 1.2) * S, 0, 'rgba(22,163,74,.95)');
          break;
        }
      }
    },

    /* ---- 사람 ---- */
    drawPeople: function () {
      var self = this;

      // 비서실장
      this.add(330, function () {
        self.drawChar({
          id: 'director', emoji: '🧑‍💼', color: '#2563EB', short: 'AI 비서실장', bob: 0.4
        }, 0, -318, 'AI 비서실장', {
          hair: '#1b2430', skin: '#f6d3b4', glasses: true,
          active: self.selected === 'director'
        });
      }, 28);

      var zs = [-250, -28, 194];
      var leftRoles = ['wod', 'adm', 'dat'];
      var rightRoles = ['res', 'spc', 'aix'];
      var idx = 0;
      zs.forEach(function (zc, i) {
        var lr = ROLE_MAP[leftRoles[i]], rr2 = ROLE_MAP[rightRoles[i]];
        self.add(-zc, function () {
          self.drawChar({ id: lr.id, emoji: lr.emoji, color: lr.color, short: lr.short, bob: idx + 0.7 },
            -168, zc, lr.short, { hair: HAIR[idx % HAIR.length], skin: SKIN[idx % SKIN.length], active: self.selected === lr.id });
        }, 26);
        self.add(-zc, function () {
          self.drawChar({ id: rr2.id, emoji: rr2.emoji, color: rr2.color, short: rr2.short, bob: idx + 2.4 },
            168, zc, rr2.short, { hair: HAIR[(idx + 3) % HAIR.length], skin: SKIN[(idx + 2) % SKIN.length], active: self.selected === rr2.id });
        }, 26);
        idx++;
      });

      // 중앙 회의실 라벨
      var mt = this.project(0, 168, 50);
      var ctx = this.ctx;
      var S = this.scale;
      var label = '중앙 회의실';
      var fs = clamp(19 * S, 8, 10.4);
      ctx.font = '700 ' + fs.toFixed(1) + 'px -apple-system,"Noto Sans KR",sans-serif';
      var tw = ctx.measureText(label).width;
      var bw = tw + 26, bh = fs + 7.6;
      ctx.fillStyle = 'rgba(255,255,255,.97)';
      this.rr(mt.x - bw / 2, mt.y - bh / 2, bw, bh, bh / 2);
      ctx.strokeStyle = 'rgba(0,102,204,.45)';
      ctx.lineWidth = 1;
      this.rrStroke(mt.x - bw / 2, mt.y - bh / 2, bw, bh, bh / 2);
      ctx.fillStyle = 'rgba(34,197,94,.95)';
      ctx.beginPath(); ctx.arc(mt.x - bw / 2 + 8, mt.y, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F294A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 ' + fs.toFixed(1) + 'px -apple-system,"Noto Sans KR",sans-serif';
      ctx.fillText(label, mt.x + 3, mt.y + 0.5);
      this.hits.push({ id: 'meeting', x0: mt.x - bw / 2 - 34, x1: mt.x + bw / 2 + 34, y0: mt.y - 26, y1: mt.y + 26 });
      var tc = this.project(0, 42, 50);
      this.hits.push({ id: 'meeting', x0: tc.x - 66, x1: tc.x + 66, y0: tc.y - 26, y1: tc.y + 48 });
    },

    /* ---- 입력 ---- */
    bind: function () {
      var self = this;
      var cvs = this.canvas;
      var ptrs = {}, start = null, moved = 0, lastDist = 0, dragging = false;

      function pos(e) { var r = cvs.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

      cvs.addEventListener('pointerdown', function (e) {
        try { if (cvs.setPointerCapture) cvs.setPointerCapture(e.pointerId); } catch (err) { }
        ptrs[e.pointerId] = pos(e);
        var n = Object.keys(ptrs).length;
        if (n === 1) {
          start = { x: e.clientX, y: e.clientY, yaw: self.yaw, elev: self.elev, t: Date.now() };
          moved = 0; dragging = true;
        } else if (n === 2) {
          var ks = Object.keys(ptrs);
          lastDist = Math.hypot(ptrs[ks[0]].x - ptrs[ks[1]].x, ptrs[ks[0]].y - ptrs[ks[1]].y);
        }
        e.preventDefault();
      }, { passive: false });

      cvs.addEventListener('pointermove', function (e) {
        if (!ptrs[e.pointerId]) return;
        var cur = pos(e);
        ptrs[e.pointerId] = cur;
        var n = Object.keys(ptrs).length;
        if (n === 1 && dragging && start) {
          var dx = e.clientX - start.x, dy = e.clientY - start.y;
          moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
          self.yaw = clamp(start.yaw + dx * 0.006, -0.55, 0.55);
          self.elev = clamp(start.elev - dy * 0.0035, 0.5, 0.95);
          self.draw(self.t);
          var hint = $('#office-hint');
          if (hint) hint.style.opacity = '0';
        } else if (n === 2) {
          var ks = Object.keys(ptrs);
          var dist = Math.hypot(ptrs[ks[0]].x - ptrs[ks[1]].x, ptrs[ks[0]].y - ptrs[ks[1]].y);
          if (lastDist > 0) {
            self.zoom = clamp(self.zoom * (dist / lastDist), 0.75, 2.6);
            self.draw(self.t);
          }
          lastDist = dist;
        }
        e.preventDefault();
      }, { passive: false });

      function end(e) {
        var wasTap = false;
        if (ptrs[e.pointerId]) {
          var n = Object.keys(ptrs).length;
          if (n === 1 && moved < 10 && start && (Date.now() - start.t) < 600) wasTap = true;
          delete ptrs[e.pointerId];
        }
        if (Object.keys(ptrs).length === 0) { dragging = false; lastDist = 0; }
        if (wasTap) {
          var r = cvs.getBoundingClientRect();
          self.tap(e.clientX - r.left, e.clientY - r.top);
        }
      }
      cvs.addEventListener('pointerup', end);
      cvs.addEventListener('pointercancel', function (e) { delete ptrs[e.pointerId]; dragging = false; lastDist = 0; });

      cvs.addEventListener('wheel', function (e) {
        e.preventDefault();
        self.zoom = clamp(self.zoom * (e.deltaY > 0 ? 0.92 : 1.08), 0.75, 2.6);
        self.draw(self.t);
      }, { passive: false });
    },

    tap: function (x, y) {
      for (var i = this.hits.length - 1; i >= 0; i--) {
        var h = this.hits[i];
        if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) {
          this.handleHit(h.id);
          return;
        }
      }
    },

    handleHit: function (id) {
      if (id === 'board') { switchTab('board'); toast('업무 현황 보드로 이동했습니다.'); return; }
      if (id === 'meeting') { switchTab('meeting'); return; }
      if (id === 'director') { openDirectorSheet(); return; }
      if (ROLE_MAP[id]) openRoleSheet(id);
    },

    reset: function () {
      this.yaw = -0.24; this.elev = 0.68; this.zoom = this.baseZoom();
      this.selected = null;
      this.resize();
      toast('시점을 초기화했습니다.');
    },
    zoomBy: function (k) {
      this.zoom = clamp(this.zoom * k, 0.75, 2.6);
      this.draw(this.t);
    }
  };

  /* 둥근 사각형 헬퍼 (현황판 막대 등) */
  function so_rr(o, x, y, w, h, r) {
    var ctx = o.ctx;
    if (w <= 0 || h <= 0) return;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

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
    return STATUS_MAP.done;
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
      '<div class="tagline">6개 전문 비서 총괄 · 업무 배분 · 결과 통합</div>' +
      '<div class="stat-line">등록 업무 ' + total + '건 · 완료 ' + c.done + '건</div></div></div>' +
      '<div class="kvlist">' +
      '<div class="kv"><div class="k">운영 방식</div><div class="v">6개 전문 역할의 관점과 기준에 맞춰 업무를 배분하고, 복합 업무는 여러 관점에서 검토해 통합 보고합니다.</div></div>' +
      '<div class="kv"><div class="k">진행 구분</div><div class="v">대기 / 진행 중 / 검토 중 / 완료 4단계로 관리합니다.</div></div>' +
      '<div class="kv"><div class="k">보고 원칙</div><div class="v">결론 우선 · 출처와 발표일·원문 링크 포함 · 사실/분석/제안 구분 · 확인 불가 항목 명시</div></div>' +
      '<div class="kv"><div class="k">승인 필요</div><div class="v">전화·예약·결제·외부 메시지 발송은 사전 승인 후 진행합니다.</div></div>' +
      '</div>' +
      '<div class="quickgrid">' +
      '<button data-go="order"><span class="k">01</span>새 업무 지시하기</button>' +
      '<button data-go="board"><span class="k">02</span>업무 현황 보기 (대기 ' + c.wait + ' · 진행 ' + c.doing + ' · 검토 ' + c.review + ' · 완료 ' + c.done + ')</button>' +
      '<button data-go="meeting"><span class="k">03</span>회의실에서 6개 관점 검토 받기</button>' +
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
  }

  /* ---------------------------------------------------------
     6. 업무 지시
  --------------------------------------------------------- */
  function renderAssigneeChips() {
    var box = $('#asg-list');
    if (!box) return;
    var allOn = state.orderRoles.length === ROLES.length;
    var html = '<button class="asg all' + (allOn ? ' on' : '') + '" data-asg="all">' +
      '<span class="av" style="--c:#2b3f58">🏢</span>전체 6개 비서 (복합 검토)</button>';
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
    if (state.orderRoles.length === ROLES.length) { el.textContent = '전체 6개 비서 — 복합 검토'; return; }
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
    ['wait', 'doing', 'review', 'done'].forEach(function (k) {
      var el = $('#st-' + k); if (el) el.textContent = c[k];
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
    Office.init();
    setTimeout(function () {
      var h = $('#office-hint');
      if (h) h.style.opacity = '0';
    }, 7000);
    updateClock();
    setInterval(updateClock, 20000);
    window.__aifoOffice = Office;   // 진단용 (build/verify.mjs)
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
