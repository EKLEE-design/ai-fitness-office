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
      id: 'wod', no: '①', name: '운동처방 비서', short: '운동처방', emoji: '🏋️', color: '#35d0ba',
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
      id: 'adm', no: '②', name: '행정지원 비서', short: '행정지원', emoji: '📋', color: '#6ea8fe',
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
      id: 'dat', no: '③', name: '데이터 분석 비서', short: '데이터', emoji: '📊', color: '#b98cff',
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
      id: 'res', no: '④', name: '학술연구 비서', short: '학술연구', emoji: '📚', color: '#ffb454',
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
      id: 'spc', no: '⑤', name: '우주체력 비서', short: '우주체력', emoji: '🚀', color: '#ff7eb6',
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
      id: 'aix', no: '⑥', name: 'AI 혁신 비서', short: 'AI혁신', emoji: '🤖', color: '#7ef0a2',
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
    urgent: { label: '긴급', color: '#ff5d73' },
    high: { label: '높음', color: '#ffb454' },
    normal: { label: '보통', color: '#6ea8fe' }
  };
  var STATUS = [
    { id: 'wait', label: '대기', color: '#8b98b8' },
    { id: 'doing', label: '진행 중', color: '#4aa8ff' },
    { id: 'review', label: '검토 중', color: '#ffc24b' },
    { id: 'done', label: '완료', color: '#3ddc97' }
  ];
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
          id: 't_seed_03', title: '제39차 건운사 세미나(11.29) 등록·현장 접수 확인', roles: ['wod'], priority: 'urgent', status: 'review',
          detail: '현장등록 온라인 접수가 11.29(일) 17:00까지 열려 있습니다(회원 60,000원·비회원 70,000원). 참석 여부와 준비물 확인 후 일정 등록이 필요합니다.',
          due: '2026-11-29', repeat: '', createdAt: iso(1500), updatedAt: iso(120)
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
          id: 't_seed_10', title: '12월 1일 KTX 일정 캘린더 등록 확인', roles: ['adm'], priority: 'normal', status: 'wait',
          detail: '12.01(화) KTX 승차권 일정이 기기 캘린더에 등록되어 있는지 확인하고, 출발 시각 기준 이동 계획을 함께 정리합니다.',
          due: '2026-12-01', repeat: '', createdAt: iso(1800), updatedAt: iso(1800)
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
  function closeSheet() { $('#sheet').classList.remove('open'); }

  /* ---------------------------------------------------------
     4. 3D 사무실 (Canvas 아이소메트릭)
  --------------------------------------------------------- */
  var Office = {
    canvas: null, ctx: null, w: 0, h: 0, dpr: 1,
    yaw: -0.24, elev: 0.66, zoom: 1.06, base: 0.4,
    cx: 0, cy: 0, hits: [], items: [], t: 0, last: 0, raf: 0,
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
      // 현재 시점(yaw)의 폭 + 회전 범위 전체의 높이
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
      return Math.min(this.w * 0.99 / cur.w, this.h * 0.94 / maxH);
    },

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
        var k = 0.55 + 0.52 * Math.max(0, d);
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
        this.poly(f.pts, lit(f.n[0], f.n[1], f.n[2], color), 'rgba(4,10,16,.35)');
      }
      var topD = (E.d + G.d) / 2;
      // 상면은 항상 위쪽에 그린다
      this.poly(topPts, lit(0, 1, 0, opt.topColor || color), 'rgba(255,255,255,.05)');
      if (topD < 0) { /* noop */ }
      if (opt.screen) {
        // 모니터 화면 발광면
        var sc = opt.screen;
        var q = sc.face === 'z1' ? [D, C, G, H] : sc.face === 'z0' ? [B, A, E, F] : sc.face === 'x1' ? [B, C, G, F] : [A, D, H, E];
        var cxm = (q[0].x + q[1].x + q[2].x + q[3].x) / 4;
        var cym = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
        var inner = q.map(function (pt) { return { x: cxm + (pt.x - cxm) * 0.84, y: cym + (pt.y - cym) * 0.8 }; });
        var g = this.ctx.createLinearGradient(inner[0].x, inner[0].y, inner[2].x, inner[2].y);
        g.addColorStop(0, this.shade(sc.color, 0.92));
        g.addColorStop(0.55, this.shade(sc.color, 0.62));
        g.addColorStop(1, this.shade(sc.color, 0.34));
        this.poly(inner, g);
      }
    },

    /* ---- 캐릭터(빌보드) ---- */
    drawChar: function (ch, x, z, label, opts) {
      opts = opts || {};
      var ctx = this.ctx, p = this.project(x, 0, z);
      var S = this.scale;
      var bob = Math.sin((this.t || 0) / 900 + (ch.bob || 0)) * 1.2 * S;
      var baseY = p.y + bob;
      var bodyW = 40 * S, bodyH = 42 * S, headR = 19 * S;
      var bottom = baseY - 2 * S;
      var bodyTop = bottom - bodyH;
      var headCY = bodyTop - headR * 0.86;

      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 1.5 * S, 23 * S, 7.5 * S, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 다리
      ctx.fillStyle = '#1a2432';
      this.rr(p.x - bodyW * 0.34, bottom - 13 * S, bodyW * 0.26, 14 * S, 3 * S);
      this.rr(p.x + bodyW * 0.08, bottom - 13 * S, bodyW * 0.26, 14 * S, 3 * S);

      // 몸통
      var g = ctx.createLinearGradient(p.x, bodyTop, p.x, bottom);
      g.addColorStop(0, this.shade(ch.color, 1.05));
      g.addColorStop(1, this.shade(ch.color, 0.52));
      this.rr(p.x - bodyW / 2, bodyTop, bodyW, bodyH, 9 * S, g);
      // 팔
      ctx.fillStyle = this.shade(ch.color, 0.78);
      this.rr(p.x - bodyW / 2 - 5 * S, bodyTop + 7 * S, 7 * S, bodyH * 0.62, 3.5 * S);
      this.rr(p.x + bodyW / 2 - 2 * S, bodyTop + 7 * S, 7 * S, bodyH * 0.62, 3.5 * S);
      // 넥타이/명찰
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      this.rr(p.x - 3 * S, bodyTop + 6 * S, 6 * S, 10 * S, 1.5 * S);

      // 머리
      ctx.fillStyle = opts.skin || '#f0c9a8';
      ctx.beginPath(); ctx.arc(p.x, headCY, headR, 0, Math.PI * 2); ctx.fill();
      // 헤어
      ctx.fillStyle = opts.hair || '#222a35';
      ctx.beginPath();
      ctx.arc(p.x, headCY, headR * 1.02, Math.PI * 1.06, Math.PI * 1.94);
      ctx.lineTo(p.x + headR * 0.98, headCY + headR * 0.18);
      ctx.lineTo(p.x - headR * 0.98, headCY + headR * 0.18);
      ctx.closePath();
      ctx.fill();
      // 눈
      ctx.fillStyle = '#26303c';
      var eyeY = headCY + 1 * S;
      ctx.beginPath(); ctx.arc(p.x - headR * 0.32, eyeY, Math.max(0.7, 1.4 * S), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + headR * 0.32, eyeY, Math.max(0.7, 1.4 * S), 0, Math.PI * 2); ctx.fill();

      // 상태 링(선택)
      if (opts.active) {
        ctx.strokeStyle = 'rgba(53,208,186,.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 1 * S, 27 * S, 9.5 * S, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 머리 위 이름표 (아이콘 + 이름 + 상태)
      var fs = clamp(9.5, 24 * S, 11.5);
      var label2 = label || ch.short || ch.name;
      var fam = 'px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
      ctx.textBaseline = 'middle';
      ctx.font = '700 ' + fs + fam;
      var tw = ctx.measureText(label2).width;
      var padL = fs + 9, padR = 10;
      var cw = tw + padL + padR, chh = fs + 9;
      var cx0 = p.x - cw / 2, cy0 = headCY - headR - 9 - chh;

      ctx.fillStyle = 'rgba(3,7,12,.45)';
      this.rr(cx0 + 1, cy0 + 2, cw, chh, chh / 2);
      ctx.fillStyle = 'rgba(8,15,24,.92)';
      this.rr(cx0, cy0, cw, chh, chh / 2);
      ctx.strokeStyle = this.shade(ch.color, 0.85);
      ctx.lineWidth = 1;
      this.rrStroke(cx0, cy0, cw, chh, chh / 2);

      ctx.textAlign = 'center';
      ctx.font = (fs + 2.5) + 'px "Apple Color Emoji","Noto Color Emoji",sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(ch.emoji, cx0 + padL / 2 + 1, cy0 + chh / 2 + 0.5);

      ctx.font = '700 ' + fs + fam;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e6f0fb';
      ctx.fillText(label2, cx0 + padL, cy0 + chh / 2 + 0.5);

      // 꼬리(머리와 연결)
      ctx.fillStyle = 'rgba(8,15,24,.92)';
      ctx.strokeStyle = this.shade(ch.color, 0.85);
      ctx.beginPath();
      ctx.moveTo(p.x - 3.5, cy0 + chh - 0.5);
      ctx.lineTo(p.x + 3.5, cy0 + chh - 0.5);
      ctx.lineTo(p.x, cy0 + chh + 6);
      ctx.closePath();
      ctx.fill();

      // 히트 영역
      var hitTop = cy0 - 4;
      var hitBottom = p.y + 10 * S;
      var hw = Math.max(48, cw + 10);
      this.hits.push({
        id: ch.id, x0: p.x - hw / 2, x1: p.x + hw / 2,
        y0: hitTop, y1: hitBottom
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
      this.t = ts || 0;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      var w = this.w, h = this.h;

      // 배경
      var bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0b1727');
      bg.addColorStop(0.55, '#08111c');
      bg.addColorStop(1, '#050a11');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      var glow = ctx.createRadialGradient(w * 0.5, h * 0.34, 10, w * 0.5, h * 0.4, Math.max(w, h) * 0.75);
      glow.addColorStop(0, 'rgba(53,208,186,.10)');
      glow.addColorStop(0.5, 'rgba(110,168,254,.05)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // 화면 중앙 정렬
      var R = this.ROOM;
      var sinP = Math.sin(this.elev), cosP = Math.cos(this.elev);
      var c = Math.cos(this.yaw), s = Math.sin(this.yaw);
      var xs = [], vs = [];
      [[R.x0, 0, R.z0], [R.x1, 0, R.z0], [R.x1, R.wallH, R.z0], [R.x0, R.wallH, R.z0],
      [R.x0, 0, R.z1], [R.x1, 0, R.z1]].forEach(function (p) {
        var xr = p[0] * c - p[2] * s;
        var zr = p[0] * s + p[2] * c;
        xs.push(xr);
        vs.push(zr * sinP - p[1] * cosP);
      });
      var sc = this.base * this.zoom;
      this.cx = w / 2 - ((Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2) * sc;
      this.cy = h * 0.5 - ((Math.min.apply(null, vs) + Math.max.apply(null, vs)) / 2) * sc;

      this.hits = [];
      this.items = [];

      this.drawRoom();
      this.drawFurniture();
      this.drawPeople();

      this.items.sort(function (a, b) { return b.d - a.d; });
      for (var i = 0; i < this.items.length; i++) this.items[i].fn();

      // 상단/하단 비네트
      var vt = ctx.createLinearGradient(0, 0, 0, 46);
      vt.addColorStop(0, 'rgba(5,9,15,.65)');
      vt.addColorStop(1, 'rgba(5,9,15,0)');
      ctx.fillStyle = vt;
      ctx.fillRect(0, 0, w, 46);
    },

    add: function (d, fn, bias) { this.items.push({ d: d - (bias || 0), fn: fn }); },

    drawRoom: function () {
      var ctx = this.ctx, R = this.ROOM, self = this;
      // 바닥
      var A = this.project(R.x0, 0, R.z0), B = this.project(R.x1, 0, R.z0),
        C = this.project(R.x1, 0, R.z1), D = this.project(R.x0, 0, R.z1);
      var g = ctx.createLinearGradient(A.x, A.y, D.x, D.y);
      g.addColorStop(0, '#18293d');
      g.addColorStop(0.55, '#132234');
      g.addColorStop(1, '#0e1a28');
      this.poly([A, B, C, D], g, 'rgba(120,190,220,.18)');

      // 바닥 그리드
      ctx.save();
      ctx.strokeStyle = 'rgba(140,200,230,.07)';
      ctx.lineWidth = 1;
      for (var x = R.x0 + 60; x < R.x1; x += 72) {
        var p1 = this.project(x, 0, R.z0), p2 = this.project(x, 0, R.z1);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
      for (var z = R.z0 + 60; z < R.z1; z += 72) {
        var q1 = this.project(R.x0, 0, z), q2 = this.project(R.x1, 0, z);
        ctx.beginPath(); ctx.moveTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.stroke();
      }
      ctx.restore();

      // 회의실 러그
      var rug = [];
      for (var i = 0; i <= 32; i++) {
        var a = (i / 32) * Math.PI * 2;
        rug.push(this.project(Math.cos(a) * 142, 0.6, 50 + Math.sin(a) * 142));
      }
      this.poly(rug, 'rgba(53,208,186,.075)', 'rgba(53,208,186,.24)');
      var rug2 = [];
      for (var i2 = 0; i2 <= 32; i2++) {
        var a2 = (i2 / 32) * Math.PI * 2;
        rug2.push(this.project(Math.cos(a2) * 128, 0.8, 50 + Math.sin(a2) * 128));
      }
      this.poly(rug2, null, 'rgba(53,208,186,.12)');

      // 뒷벽
      this.box(R.x0 - 8, R.x1 + 8, R.z0 - 10, R.z0, 0, R.wallH, '#16273d', { topColor: '#20374f' });
      // 벽 상단 조명 라인
      var t1 = this.project(R.x0, R.wallH, R.z0), t2 = this.project(R.x1, R.wallH, R.z0);
      ctx.strokeStyle = 'rgba(53,208,186,.12)';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(t1.x, t1.y); ctx.lineTo(t2.x, t2.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(53,208,186,.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(t1.x, t1.y); ctx.lineTo(t2.x, t2.y); ctx.stroke();

      // 코너 기둥 (뒷벽에 밀착)
      this.box(R.x0 - 14, R.x0 + 4, R.z0 - 6, R.z0 + 24, 0, R.wallH * 0.96, '#16304a', { topColor: '#20415f' });
      this.box(R.x1 - 4, R.x1 + 14, R.z0 - 6, R.z0 + 24, 0, R.wallH * 0.96, '#16304a', { topColor: '#20415f' });

      // 출입문
      this.box(196, 276, R.z0, R.z0 + 6, 0, 196, '#0b1624', { topColor: '#122437' });
      this.box(204, 268, R.z0 + 6, R.z0 + 9, 14, 184, '#0f2134');
      var d1 = this.project(236, 182, R.z0 + 8), d2 = this.project(236, 186, R.z0 + 8);
      ctx.strokeStyle = 'rgba(53,208,186,.7)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.stroke();

      // 벽시계
      var ck = this.project(-246, 244, R.z0 + 4);
      var ckr = Math.max(6, 12 * this.scale);
      ctx.fillStyle = 'rgba(9,18,28,.94)';
      ctx.beginPath(); ctx.arc(ck.x, ck.y, ckr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(53,208,186,.6)';
      ctx.lineWidth = Math.max(1, 1.3 * this.scale);
      ctx.beginPath(); ctx.arc(ck.x, ck.y, ckr, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(220,240,255,.9)';
      ctx.lineWidth = Math.max(1, this.scale);
      ctx.beginPath();
      ctx.moveTo(ck.x, ck.y); ctx.lineTo(ck.x, ck.y - ckr * 0.55);
      ctx.moveTo(ck.x, ck.y); ctx.lineTo(ck.x + ckr * 0.42, ck.y + ckr * 0.24);
      ctx.stroke();

      // 입구 매트
      var m1 = this.project(-110, 1.4, 300), m2 = this.project(110, 1.4, 300),
        m3 = this.project(110, 1.4, 244), m4 = this.project(-110, 1.4, 244);
      this.poly([m1, m2, m3, m4], 'rgba(53,208,186,.06)', 'rgba(53,208,186,.16)');

      // 현황판 월
      this.drawBoardWall();
    },

    drawBoardWall: function () {
      var ctx = this.ctx;
      var p = this.project(10, 258, -350);
      var S = this.scale;
      var k = clamp(S / 0.46, 0.72, 1.5);
      var bw = 200 * k, bh = 80 * k;
      var x = p.x - bw / 2, y = p.y - bh / 2;
      var fs = 9.5 * k;

      ctx.save();
      ctx.shadowColor = 'rgba(53,208,186,.42)';
      ctx.shadowBlur = 18 * k;
      this.rr(x, y, bw, bh, 8 * k, 'rgba(6,14,22,.94)');
      ctx.restore();
      ctx.strokeStyle = 'rgba(53,208,186,.55)';
      ctx.lineWidth = 1.3;
      this.rrStroke(x, y, bw, bh, 8 * k);
      var lg = ctx.createLinearGradient(x, y, x + bw, y);
      lg.addColorStop(0, 'rgba(53,208,186,.6)');
      lg.addColorStop(1, 'rgba(53,208,186,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(x + 8 * k, y + 0.5, bw - 16 * k, 1.6);

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.font = '800 ' + (fs * 0.98).toFixed(1) + 'px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
      ctx.fillStyle = 'rgba(178,245,235,.95)';
      ctx.fillText('업무 현황', x + 9 * k, y + 12 * k);
      ctx.textAlign = 'right';
      ctx.font = '600 ' + (fs * 0.72).toFixed(1) + 'px -apple-system,"Noto Sans KR",sans-serif';
      ctx.fillStyle = 'rgba(140,170,200,.8)';
      ctx.fillText('LIVE', x + bw - 9 * k, y + 12 * k);

      var counts = countByStatus();
      var max = 1;
      STATUS.forEach(function (s) { max = Math.max(max, counts[s.id]); });
      var labelX = x + 16 * k, barX = x + 52 * k, barW = bw - 84 * k, countX = x + bw - 9 * k;
      STATUS.forEach(function (s, i) {
        var by = y + bh * 0.34 + i * (bh * 0.16);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(labelX - 6 * k, by, 2.4 * k, 0, Math.PI * 2);
        ctx.fill();
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(198,214,233,.92)';
        ctx.font = '600 ' + (fs * 0.82).toFixed(1) + 'px -apple-system,"Noto Sans KR",sans-serif';
        ctx.fillText(s.label, labelX, by);
        ctx.fillStyle = 'rgba(255,255,255,.075)';
        this.rr(barX, by - 2.6 * k, barW, 5.2 * k, 2.6 * k);
        var wpx = Math.max(3.2 * k, barW * (counts[s.id] / max));
        ctx.fillStyle = s.color;
        this.rr(barX, by - 2.6 * k, wpx, 5.2 * k, 2.6 * k);
        ctx.textAlign = 'right';
        ctx.fillStyle = s.color;
        ctx.font = '800 ' + (fs * 0.95).toFixed(1) + 'px -apple-system,"Noto Sans KR",sans-serif';
        ctx.fillText(String(counts[s.id]), countX, by);
      }, this);

      this.hits.push({ id: 'board', x0: x - 4, x1: x + bw + 4, y0: y - 4, y1: y + bh + 4 });
    },

    drawFurniture: function () {
      var self = this, R = this.ROOM;

      // 비서실장 데스크
      this.add(60, function () {
        self.box(-98, 98, -302, -240, 0, 10, '#1b2c40');
        self.box(-96, 96, -300, -242, 10, 46, '#24384f', { topColor: '#33506c' });
        self.box(-56, 56, -292, -280, 46, 88, '#0e1a28', { screen: { face: 'z1', color: '#2fe0c9' } });
        self.box(-22, 22, -287, -273, 46, 50, '#1a2a3c');
        self.box(-88, -64, -289, -264, 46, 53, '#2b4258');
        self.box(62, 84, -291, -271, 46, 60, '#3a2f2a');
        self.box(74, 86, -283, -271, 60, 62, '#4a3b32');
      }, 6);

      // 좌·우 워크스테이션
      var zs = [-250, -28, 194];
      var leftRoles = ['wod', 'adm', 'dat'];
      var rightRoles = ['res', 'spc', 'aix'];

      zs.forEach(function (zc, i) {
        var lc = ROLE_MAP[leftRoles[i]].color;
        self.add(60, function () {
          var x0 = -294, x1 = -206;
          self.box(x0, x1, zc - 58, zc + 58, 0, 8, '#16263a');
          self.box(x0 + 3, x1 - 3, zc - 54, zc + 54, 8, 42, '#22374d', { topColor: '#31506d' });
          // 모니터 + 스탠드 + 화면
          self.box(x0 + 42, x0 + 54, zc - 30, zc + 30, 42, 86, '#0d1926', { screen: { face: 'x1', color: lc } });
          self.box(x0 + 28, x0 + 42, zc - 15, zc + 15, 42, 46, '#1a2a3c');
          self.box(x0 + 8, x0 + 30, zc - 44, zc - 18, 42, 47, '#2c4258');
          self.box(x0 - 2, x0 + 6, zc + 26, zc + 46, 42, 55, '#37506b');
          // 의자
          self.box(x0 - 40, x0 - 8, zc - 20, zc + 20, 0, 34, '#1d2f44', { topColor: '#294460' });
        }, 4);

        var rc = ROLE_MAP[rightRoles[i]].color;
        self.add(60, function () {
          var x0 = 206, x1 = 294;
          self.box(x0, x1, zc - 58, zc + 58, 0, 8, '#16263a');
          self.box(x0 + 3, x1 - 3, zc - 54, zc + 54, 8, 42, '#22374d', { topColor: '#31506d' });
          self.box(x1 - 54, x1 - 42, zc - 30, zc + 30, 42, 86, '#0d1926', { screen: { face: 'x0', color: rc } });
          self.box(x1 - 42, x1 - 28, zc - 15, zc + 15, 42, 46, '#1a2a3c');
          self.box(x1 - 30, x1 - 8, zc - 44, zc - 18, 42, 47, '#2c4258');
          self.box(x1 - 6, x1 + 2, zc + 26, zc + 46, 42, 55, '#37506b');
          self.box(x1 + 8, x1 + 40, zc - 20, zc + 20, 0, 34, '#1d2f44', { topColor: '#294460' });
        }, 4);
      });

      // 중앙 회의 테이블
      this.add(60, function () {
        var cxw = 0, czw = 50, rad = 86;
        var topPts = [], legPts = [];
        for (var i = 0; i <= 28; i++) {
          var a = (i / 28) * Math.PI * 2;
          topPts.push(self.project(cxw + Math.cos(a) * rad, 44, czw + Math.sin(a) * rad));
          legPts.push(self.project(cxw + Math.cos(a) * 24, 0, czw + Math.sin(a) * 24));
        }
        self.poly(legPts, 'rgba(16,28,42,.95)');
        for (var j = 0; j < topPts.length - 1; j++) {
          var a1 = j / 28 * Math.PI * 2, a2 = (j + 1) / 28 * Math.PI * 2;
          self.poly([
            topPts[j], topPts[j + 1],
            self.project(cxw + Math.cos(a2) * rad, 0, czw + Math.sin(a2) * rad),
            self.project(cxw + Math.cos(a1) * rad, 0, czw + Math.sin(a1) * rad)
          ], '#1b2d43');
        }
        var g = self.ctx.createLinearGradient(topPts[0].x, topPts[0].y, topPts[14].x, topPts[14].y);
        g.addColorStop(0, '#3a6b96');
        g.addColorStop(0.5, '#2b4d6d');
        g.addColorStop(1, '#1f3a54');
        self.poly(topPts, g, 'rgba(140,205,235,.4)');
        // 테이블 위 노트북
        self.box(-28, 28, 26, 74, 44, 49, '#122334', { topColor: '#2fe0c9' });
      }, 4);

      // 회의실 의자
      for (var ci = 0; ci < 6; ci++) {
        (function (ci) {
          var a = (ci / 6) * Math.PI * 2 + Math.PI / 6;
          var x = Math.cos(a) * 122, z = 50 + Math.sin(a) * 122;
          self.add(-z, function () {
            self.box(x - 17, x + 17, z - 17, z + 17, 0, 26, '#1c2d42', { topColor: '#284563' });
            self.box(x - 16, x + 16, z - 19, z - 12, 26, 54, '#1a2a3e');
          }, 2);
        })(ci);
      }

      // 화분
      [[-282, 296], [282, 296], [-282, -318]].forEach(function (pos) {
        self.add(-pos[1] + 40, function () {
          self.box(pos[0] - 16, pos[0] + 16, pos[1] - 16, pos[1] + 16, 0, 28, '#2a3a33', { topColor: '#22302a' });
          var base = self.project(pos[0], 28, pos[1]);
          var S = self.scale;
          var g2 = self.ctx.createRadialGradient(base.x - 6 * S, base.y - 32 * S, 2, base.x, base.y - 22 * S, 34 * S);
          g2.addColorStop(0, '#59ca96');
          g2.addColorStop(1, '#1d6b52');
          self.ctx.fillStyle = g2;
          for (var k = 0; k < 3; k++) {
            self.ctx.beginPath();
            self.ctx.ellipse(base.x + (k - 1) * 10 * S, base.y - (24 + k * 10) * S, 12 * S, 16 * S, (k - 1) * 0.4, 0, Math.PI * 2);
            self.ctx.fill();
          }
        }, 3);
      });
    },

    drawPeople: function () {
      var self = this;
      // 비서실장
      this.add(320, function () {
        self.drawChar({ id: 'director', emoji: '🧑‍💼', color: '#5f7fa8', short: 'AI 비서실장' },
          0, -318, 'AI 비서실장', { hair: '#1b222c' });
      }, 26);

      var zs = [-250, -28, 194];
      var leftRoles = ['wod', 'adm', 'dat'];
      var rightRoles = ['res', 'spc', 'aix'];
      zs.forEach(function (zc, i) {
        var lr = ROLE_MAP[leftRoles[i]], rr2 = ROLE_MAP[rightRoles[i]];
        self.add(-zc, function () {
          self.drawChar({ id: lr.id, emoji: lr.emoji, color: lr.color, short: lr.short, bob: i }, -168, zc, lr.short, {});
        }, 26);
        self.add(-zc, function () {
          self.drawChar({ id: rr2.id, emoji: rr2.emoji, color: rr2.color, short: rr2.short, bob: i + 3 }, 168, zc, rr2.short, {});
        }, 26);
      });

      // 회의실 라벨
      var mt = this.project(0, 100, 50);
      var ctx = this.ctx;
      var S = this.scale;
      var label = '중앙 회의실';
      var fs = Math.max(8.5, Math.min(11, 26 * S));
      ctx.font = '700 ' + fs + 'px -apple-system,"Noto Sans KR",sans-serif';
      var tw = ctx.measureText(label).width;
      var bw = tw + 22, bh = fs + 9;
      ctx.fillStyle = 'rgba(8,15,24,.82)';
      this.rr(mt.x - bw / 2, mt.y - bh / 2, bw, bh, bh / 2);
      ctx.strokeStyle = 'rgba(53,208,186,.42)';
      ctx.lineWidth = 1;
      this.rrStroke(mt.x - bw / 2, mt.y - bh / 2, bw, bh, bh / 2);
      ctx.fillStyle = '#a9f3e8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, mt.x, mt.y + 0.5);
      this.hits.push({ id: 'meeting', x0: mt.x - bw / 2 - 34, x1: mt.x + bw / 2 + 34, y0: mt.y - 30, y1: mt.y + 30 });
      var tc = this.project(0, 42, 50);
      this.hits.push({ id: 'meeting', x0: tc.x - 64, x1: tc.x + 64, y0: tc.y - 26, y1: tc.y + 46 });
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
        var prev = ptrs[e.pointerId];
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
      this.yaw = -0.24; this.elev = 0.66; this.zoom = 1.06;
      this.resize();
      toast('시점을 초기화했습니다.');
    },
    zoomBy: function (k) {
      this.zoom = clamp(this.zoom * k, 0.75, 2.6);
      this.draw(this.t);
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
    return STATUS_MAP.done;
  }

  function openDirectorSheet() {
    var c = countByStatus();
    var total = c.wait + c.doing + c.review + c.done;
    var html = '' +
      '<div class="sheet-grab"></div>' +
      '<button class="sheet-close" id="sheet-x">✕</button>' +
      '<div class="ch-head">' +
      '<div class="ch-av" style="--c1:#26405c;--c2:#101d2c">🧑‍💼</div>' +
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
    var st = roleStatus(id);
    var list = tasksOfRole(id);
    var rows = list.slice(0, 3).map(function (t) {
      return '<div class="kv"><div class="k" style="color:' + STATUS_MAP[t.status].color + '">' + STATUS_MAP[t.status].label + '</div><div class="v">' + esc(t.title) + '</div></div>';
    }).join('') || '<div class="kv"><div class="k">배정 업무</div><div class="v dim">현재 진행 중인 업무가 없습니다.</div></div>';

    var html = '' +
      '<div class="sheet-grab"></div>' +
      '<button class="sheet-close" id="sheet-x">✕</button>' +
      '<div class="ch-head">' +
      '<div class="ch-av" style="--c1:' + Office.shade(r.color, 0.95) + ';--c2:' + Office.shade(r.color, 0.35) + '">' + r.emoji + '</div>' +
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
