(() => {
  'use strict';

  const MONTHS_TR = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];
  const WEEKDAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const WEEKDAYS_LONG_TR = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

  const EMPLOYMENT_META = {
    kadrolu: { label: 'Kadrolu', color: '#059669' },
    belediye_sirket: { label: 'Belediye Şirket', color: '#0284C7' },
    iskur: { label: 'İŞKUR', color: '#D97706' },
    gecici: { label: 'Geçici / Mevsimlik', color: '#7C3AED' },
    taseron: { label: 'Yüklenici / Diğer', color: '#64748B' }
  };

  const STATUS_META = {
    normal: { label: 'Geldi', short: 'G' },
    overtime: { label: 'Fazla Mesai', short: '+' },
    holiday_work: { label: 'Bayram Mesaisi', short: 'B+' },
    shortage: { label: 'Eksik Mesai', short: '-' },
    leave: { label: 'İzinli', short: 'İZ' },
    absent: { label: 'Gelmedi', short: 'Y' }
  };

  const OBJ_TYPE_LABELS = {
    overtime_claim: 'Mesai Bildirimi',
    missing_overtime: 'Eksik Mesai İtirazı',
    wrong_shortage: 'Hatalı Eksik Mesai',
    marked_absent: 'Geldiğim Gün Yok Yazılmış',
    other: 'Diğer İtiraz'
  };

  const ACTION_LABELS = {
    VARDIYA_EKLE: 'Vardiya Ekle',
    VARDIYA_GUNCELLE: 'Vardiya Güncelle',
    VARDIYA_SIL: 'Vardiya Sil',
    MESAI_BILDIR: 'Mesai Bildirimi',
    ITIRAZ_OLUSTUR: 'İtiraz Açıldı',
    ITIRAZ_NOTU: 'Görüş Notu',
    ITIRAZ_ONAYLA: 'Onaylandı',
    ITIRAZ_REDDET: 'Reddedildi',
    AY_KESIMI: 'Ay Sonu Kesimi',
    ESKI_KAYIT_TEMIZLE: '3 Ay Temizliği',
    UCRET_GUNCELLE: 'Ücret / Çarpan',
    PERSONEL_EKLE: 'Personel Ekle',
    PERSONEL_GUNCELLE: 'Personel Güncelle',
    SIFRE_DEGISTIR: 'Şifre Değiştir',
    SISTEM_KURULUM: 'Sistem Kurulum'
  };

  const ICONS = {
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    approvals: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    puantaj: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>',
    manage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 10v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10"/></svg>',
    claims: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>'
  };

  const state = {
    user: null,
    appVersion: '2.0.0',
    githubRepo: 'lyldz/tasocagi-mt',
    today: '',
    activeMonth: '',
    selectedMonth: '',
    selectedDate: '',
    oldestRetainedMonth: '',
    pendingCount: 0,
    overtimeRate: { hourly_rate: 250, holiday_multiplier: 2, period: '', updated_at: '' },
    tab: 'today',
    manageSub: 'menu', // 'menu' | 'staff' | 'rate' | 'cutoff' | 'logs'
    approvalsFilter: 'pending', // 'pending' | 'all'
    puantajSearch: '',
    staffSearch: '',
    logSearch: '',
    shiftData: null,
    objections: [],
    auditLogs: [],
    monthsInfo: null,
    workersList: [],
    bulkDraft: {},
    draftDirty: false
  };

  // --- Helpers ---
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function fmtMonthTr(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    return `${MONTHS_TR[m - 1]} ${y}`;
  }

  function fmtDateTr(iso) {
    if (!iso) return '-';
    const [y, m, d] = iso.split('-').map(Number);
    return `${d} ${MONTHS_TR[m - 1]} ${y}`;
  }

  function fmtDayShortTr(iso) {
    if (!iso) return '-';
    const [, m, d] = iso.split('-').map(Number);
    return `${d} ${MONTHS_TR[m - 1]}`;
  }

  function fmtDateWithWeekdayTr(iso) {
    if (!iso) return '-';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const wd = WEEKDAYS_LONG_TR[(dt.getDay() + 6) % 7];
    return `${d} ${MONTHS_TR[m - 1]} ${wd}`;
  }

  function fmtTL(val) {
    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(Number(val || 0)) + ' ₺';
  }

  function fmtHours(val) {
    const n = Number(val || 0);
    return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
  }

  function shiftMonth(monthKey, delta) {
    const [y, m] = monthKey.split('-').map(Number);
    const total = y * 12 + (m - 1) + delta;
    const ny = Math.floor(total / 12);
    const nm = (total % 12) + 1;
    return `${String(ny).padStart(4, '0')}-${pad2(nm)}`;
  }

  function addDaysIso(iso, delta) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d + delta);
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }

  function weekDatesAround(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const monOffset = (dt.getDay() + 6) % 7;
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(y, m - 1, d - monOffset + i);
      dates.push({
        iso: `${cur.getFullYear()}-${pad2(cur.getMonth() + 1)}-${pad2(cur.getDate())}`,
        dayNum: cur.getDate(),
        wd: WEEKDAYS_TR[i]
      });
    }
    return dates;
  }

  function daysInMonth(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }

  function firstWeekdayMondayIndex(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    return (new Date(y, m - 1, 1).getDay() + 6) % 7;
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function firstName(name) {
    return String(name || '').trim().split(/\s+/)[0] || '';
  }

  function renderEmpDot(u) {
    const color = u.badge_color || EMPLOYMENT_META[u.employment_type]?.color || '#059669';
    const label = EMPLOYMENT_META[u.employment_type]?.label || 'Kadrolu';
    return `<span class="emp-dot" style="background:${esc(color)};" title="${esc(label)}"></span>`;
  }

  function isPresentStatus(st) {
    return ['normal', 'overtime', 'shortage', 'holiday_work'].includes(st);
  }

  let toastTimer = null;
  function showToast(msg, type = '') {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.className = `toast ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  async function api(url, opts = {}) {
    const cfg = {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    };
    if (cfg.body && typeof cfg.body !== 'string') {
      cfg.body = JSON.stringify(cfg.body);
    }
    const resp = await fetch(url, cfg);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `İstek başarısız (${resp.status})`);
    }
    return data;
  }

  // --- Bottom Sheet ---
  function openSheet(html) {
    const bd = document.getElementById('sheet-backdrop');
    const box = document.getElementById('sheet-box');
    box.innerHTML = `<div class="sheet-handle"></div>${html}`;
    bd.classList.remove('hidden');
  }

  function closeSheet() {
    document.getElementById('sheet-backdrop').classList.add('hidden');
  }

  document.getElementById('sheet-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'sheet-backdrop') closeSheet();
  });

  function setStickyCta(html) {
    const el = document.getElementById('sticky-cta');
    const main = document.getElementById('main-content');
    if (html) {
      el.innerHTML = html;
      el.classList.remove('hidden');
      main.classList.add('has-sticky-cta');
    } else {
      el.innerHTML = '';
      el.classList.add('hidden');
      main.classList.remove('has-sticky-cta');
    }
  }

  // --- Auth & Bootstrap ---
  async function loadDemoAccounts() {
    try {
      const res = await api('/api/demo-accounts');
      if (!res.enabled || !res.accounts.length) return;
      const box = document.getElementById('demo-box');
      const list = document.getElementById('demo-list');
      box.classList.remove('hidden');
      list.innerHTML = res.accounts.map((a) => `
        <button type="button" class="demo-item" data-tc="${esc(a.tc_no)}" data-pw="${esc(res.default_password_hint)}">
          <div>
            <div class="demo-item-name">${esc(a.full_name)}</div>
            <div class="demo-item-sub">${esc(a.title)} • TC: ${esc(a.tc_no)}</div>
          </div>
          <span class="role-tag role-${esc(a.role)}">${esc(a.role_label)}</span>
        </button>
      `).join('');

      list.querySelectorAll('.demo-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.getElementById('login-tc').value = btn.dataset.tc;
          document.getElementById('login-password').value = btn.dataset.pw;
          document.getElementById('login-form').requestSubmit();
        });
      });
    } catch (_) { /* ignore */ }
  }

  document.getElementById('demo-toggle').addEventListener('click', () => {
    const list = document.getElementById('demo-list');
    const arrow = document.getElementById('demo-arrow');
    const hidden = list.classList.toggle('hidden');
    arrow.textContent = hidden ? '▾' : '▴';
  });

  const authTabLogin = document.getElementById('auth-tab-login');
  const authTabRegister = document.getElementById('auth-tab-register');
  const loginFormEl = document.getElementById('login-form');
  const registerFormEl = document.getElementById('register-form');

  authTabLogin.addEventListener('click', () => {
    loginFormEl.classList.remove('hidden');
    registerFormEl.classList.add('hidden');
    authTabLogin.classList.add('active');
    authTabRegister.classList.remove('active');
    document.getElementById('login-error').classList.add('hidden');
  });

  authTabRegister.addEventListener('click', () => {
    registerFormEl.classList.remove('hidden');
    loginFormEl.classList.add('hidden');
    authTabRegister.classList.add('active');
    authTabLogin.classList.remove('active');
    document.getElementById('login-error').classList.add('hidden');
  });

  loginFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    try {
      await api('/api/login', {
        method: 'POST',
        body: {
          tc_no: document.getElementById('login-tc').value.trim(),
          password: document.getElementById('login-password').value.trim()
        }
      });
      await checkSession();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  registerFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    const pin1 = document.getElementById('reg-pin').value.trim();
    const pin2 = document.getElementById('reg-pin2').value.trim();
    if (pin1 !== pin2) {
      errEl.textContent = 'Girdiğiniz 4 haneli şifreler eşleşmiyor.';
      errEl.classList.remove('hidden');
      return;
    }
    try {
      await api('/api/register', {
        method: 'POST',
        body: {
          tc_no: document.getElementById('reg-tc').value.trim(),
          full_name: document.getElementById('reg-name').value.trim(),
          birth_date: document.getElementById('reg-birth').value,
          phone: document.getElementById('reg-phone').value.trim(),
          title: document.getElementById('reg-title').value.trim(),
          password: pin1
        }
      });
      showToast('Kaydınız oluşturuldu, hoş geldiniz!', 'success');
      await checkSession();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  async function checkSession() {
    const me = await api('/api/me');
    if (!me.authenticated) {
      document.getElementById('app-view').classList.add('hidden');
      document.getElementById('login-view').classList.remove('hidden');
      return;
    }
    state.user = me.user;
    state.today = me.today;
    state.activeMonth = me.active_month;
    state.oldestRetainedMonth = me.oldest_retained_month;
    state.pendingCount = me.pending_objections_count || 0;
    state.overtimeRate = me.overtime_rate || state.overtimeRate;
    state.appVersion = me.app_version || '2.0.0';
    state.githubRepo = me.github_repo || 'lyldz/tasocagi-mt';
    if (!state.selectedMonth) state.selectedMonth = state.activeMonth;
    if (!state.selectedDate || !state.selectedDate.startsWith(state.selectedMonth)) {
      state.selectedDate = state.today.startsWith(state.selectedMonth)
        ? state.today
        : `${state.selectedMonth}-01`;
    }

    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('app-view').classList.remove('hidden');
    state.tab = state.user.role === 'worker' ? 'home' : 'today';
    state.manageSub = 'menu';
    renderBottomNav();
    await loadCurrentTab();
  }

  async function refreshPendingCount() {
    try {
      const me = await api('/api/me');
      if (me.authenticated) {
        state.pendingCount = me.pending_objections_count || 0;
        state.overtimeRate = me.overtime_rate || state.overtimeRate;
        state.activeMonth = me.active_month;
        renderBottomNav();
      }
    } catch (_) { /* ignore */ }
  }

  // --- Top Header & Bottom Navigation ---
  function renderHeader(title, subtitle, rightHtml = '') {
    const header = document.getElementById('app-header');
    header.innerHTML = `
      <div class="header-left">
        <h1 class="header-title">${esc(title)}</h1>
        ${subtitle ? `<div class="header-sub">${esc(subtitle)}</div>` : ''}
      </div>
      <div class="header-right">
        ${rightHtml}
        <button type="button" class="avatar-btn" id="btn-open-profile" title="Profil & Ayarlar">
          ${esc(initials(state.user.full_name))}
        </button>
      </div>
    `;
    document.getElementById('btn-open-profile').onclick = openProfileSheet;
  }

  function renderBottomNav() {
    const nav = document.getElementById('bottom-nav');
    if (state.user.role === 'worker') {
      nav.className = 'bottom-nav bnav-worker no-print';
      nav.innerHTML = `
        <button type="button" class="bnav-item ${state.tab === 'home' ? 'active' : ''}" data-tab="home">
          ${ICONS.home}
          <span>Özetim</span>
        </button>
        <button type="button" class="bnav-item ${state.tab === 'claims' ? 'active' : ''}" data-tab="claims">
          ${ICONS.claims}
          <span>Taleplerim</span>
          ${state.pendingCount > 0 ? `<span class="bnav-badge">${state.pendingCount}</span>` : ''}
        </button>
        <button type="button" class="bnav-fab" id="btn-worker-fab">+ Mesai Bildir</button>
      `;
      document.getElementById('btn-worker-fab').onclick = () => {
        const defaultDate = state.today.startsWith(state.selectedMonth) ? state.today : state.selectedDate;
        openWorkerClaimSheet(defaultDate, 'overtime_claim');
      };
    } else {
      nav.className = 'bottom-nav no-print';
      const items = [
        { id: 'today', label: 'Bugün', icon: ICONS.today },
        { id: 'approvals', label: 'Onaylar', icon: ICONS.approvals, badge: state.pendingCount },
        { id: 'puantaj', label: 'Puantaj', icon: ICONS.puantaj },
        { id: 'manage', label: 'Yönetim', icon: ICONS.manage }
      ];
      nav.innerHTML = items.map((it) => `
        <button type="button" class="bnav-item ${state.tab === it.id ? 'active' : ''}" data-tab="${it.id}">
          ${it.icon}
          <span>${it.label}</span>
          ${it.badge > 0 ? `<span class="bnav-badge">${it.badge}</span>` : ''}
        </button>
      `).join('');
    }

    nav.querySelectorAll('.bnav-item[data-tab]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.tab = btn.dataset.tab;
        if (state.tab === 'manage') state.manageSub = 'menu';
        renderBottomNav();
        await loadCurrentTab();
      });
    });
  }

  async function loadCurrentTab() {
    setStickyCta('');
    const main = document.getElementById('main-content');
    main.innerHTML = '<div class="card" style="text-align:center;color:var(--muted);padding:28px;">Yükleniyor...</div>';
    try {
      if (state.tab === 'home') {
        state.shiftData = await api(`/api/shifts?month=${encodeURIComponent(state.selectedMonth)}`);
        renderWorkerHome();
      } else if (state.tab === 'claims') {
        const res = await api('/api/objections');
        state.objections = res.objections || [];
        renderWorkerClaims();
      } else if (state.tab === 'today') {
        state.shiftData = await api(`/api/shifts?month=${encodeURIComponent(state.selectedMonth)}`);
        renderManagerToday();
      } else if (state.tab === 'approvals') {
        const res = await api('/api/objections');
        state.objections = res.objections || [];
        renderManagerApprovals();
      } else if (state.tab === 'puantaj') {
        state.shiftData = await api(`/api/shifts?month=${encodeURIComponent(state.selectedMonth)}`);
        renderManagerPuantaj();
      } else if (state.tab === 'manage') {
        await loadManageTab();
      }
    } catch (err) {
      main.innerHTML = `<div class="alert-error">${esc(err.message)}</div>`;
    }
  }

  // =========================================================================
  // 1. MANAGER: BUGÜN (GÜNLÜK YOKLAMA — 7 GÜNLÜK ŞERİT + 2 KONTROL)
  // =========================================================================
  function renderManagerToday() {
    const data = state.shiftData;
    const workers = data.workers || [];
    const shifts = data.shifts || [];
    const closed = data.month_closed;

    const byDate = {};
    shifts.forEach((sh) => {
      if (!byDate[sh.work_date]) byDate[sh.work_date] = [];
      byDate[sh.work_date].push(sh);
    });

    const dayShiftMap = {};
    (byDate[state.selectedDate] || []).forEach((sh) => { dayShiftMap[sh.user_id] = sh; });
    state.bulkDraft = {};
    state.draftDirty = false;
    workers.forEach((w) => {
      const ex = dayShiftMap[w.id];
      state.bulkDraft[w.id] = ex
        ? { status: ex.status, overtime_hours: Number(ex.overtime_hours || 0), note: ex.note || '' }
        : { status: 'none', overtime_hours: 0, note: '' };
    });

    renderHeader(
      'Günlük Yoklama',
      '',
      `<button type="button" class="month-pill-btn" id="btn-pick-month">${esc(fmtMonthTr(state.selectedMonth))} ▾</button>`
    );
    document.getElementById('btn-pick-month').onclick = () => openMonthPickerSheet(byDate);

    const weekDays = weekDatesAround(state.selectedDate);
    const weekHtml = weekDays.map((d) => {
      const ds = byDate[d.iso] || [];
      const hasPresent = ds.some((x) => isPresentStatus(x.status));
      const hasOt = ds.some((x) => Number(x.overtime_hours || 0) > 0);
      const cls = [
        'day-pill',
        d.iso === state.selectedDate ? 'selected' : '',
        d.iso === state.today ? 'today' : '',
        hasOt ? 'has-ot' : (hasPresent ? 'has-data' : '')
      ].join(' ');
      return `
        <button type="button" class="${cls}" data-iso="${d.iso}">
          <span class="dp-wd">${d.wd}</span>
          <span class="dp-num tabular">${d.dayNum}</span>
          <span class="dp-dot"></span>
        </button>
      `;
    }).join('');

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="week-strip-wrap">
        <button type="button" class="week-arrow" id="btn-prev-week" title="Önceki hafta">‹</button>
        <div class="week-strip" id="week-strip">${weekHtml}</div>
        <button type="button" class="week-arrow" id="btn-next-week" title="Sonraki hafta">›</button>
      </div>

      <div class="today-bar">
        <div class="today-count tabular" id="today-present-count">0 / ${workers.length} Geldi</div>
        ${!closed
          ? `<button type="button" class="btn btn-emerald-soft btn-sm" id="btn-mark-all">Tümünü Geldi İşaretle</button>`
          : `<span class="status-badge badge-closed">Ay Kesildi (Kilitli)</span>`
        }
      </div>

      <div id="today-worker-list" class="worker-list"></div>
    `;

    document.getElementById('btn-prev-week').onclick = () => selectManagerDate(addDaysIso(state.selectedDate, -7));
    document.getElementById('btn-next-week').onclick = () => selectManagerDate(addDaysIso(state.selectedDate, 7));
    document.querySelectorAll('#week-strip .day-pill').forEach((btn) => {
      btn.addEventListener('click', () => selectManagerDate(btn.dataset.iso));
    });

    const markAll = document.getElementById('btn-mark-all');
    if (markAll) {
      markAll.onclick = () => {
        workers.forEach((w) => {
          if (state.bulkDraft[w.id].status === 'none') {
            state.bulkDraft[w.id] = { status: 'normal', overtime_hours: 0, note: '' };
          }
        });
        state.draftDirty = true;
        renderTodayWorkerRows(workers, closed);
      };
    }

    renderTodayWorkerRows(workers, closed);
  }

  async function selectManagerDate(iso) {
    state.selectedDate = iso;
    const newMonth = iso.slice(0, 7);
    if (newMonth !== state.selectedMonth) {
      state.selectedMonth = newMonth;
      await loadCurrentTab();
    } else {
      renderManagerToday();
    }
  }

  function renderTodayWorkerRows(workers, closed) {
    const presentCount = workers.filter((w) => isPresentStatus(state.bulkDraft[w.id]?.status)).length;
    const countEl = document.getElementById('today-present-count');
    if (countEl) countEl.textContent = `${presentCount} / ${workers.length} Geldi`;

    const list = document.getElementById('today-worker-list');
    list.innerHTML = workers.map((w) => {
      const d = state.bulkDraft[w.id];
      const on = isPresentStatus(d.status);
      let pillText = '+ Mesai';
      let pillCls = '';
      if (d.status === 'overtime') {
        pillText = `+${fmtHours(d.overtime_hours)} sa`;
        pillCls = 'has-ot';
      } else if (d.status === 'holiday_work') {
        pillText = `Bayram +${fmtHours(d.overtime_hours)}`;
        pillCls = 'has-holiday';
      } else if (d.status === 'shortage') {
        pillText = `${fmtHours(d.overtime_hours)} sa`;
        pillCls = 'has-shortage';
      } else if (d.status === 'leave') {
        pillText = 'İzinli';
        pillCls = 'has-leave';
      } else if (d.status === 'absent') {
        pillText = 'Gelmedi';
        pillCls = 'has-absent';
      }

      return `
        <div class="worker-card" data-uid="${w.id}">
          <div class="worker-card-info" data-act="sheet">
            <div class="worker-card-name">${esc(w.full_name)} ${renderEmpDot(w)}</div>
            <div class="worker-card-sub">${esc(w.title)}${d.note ? ` • ${esc(d.note)}` : ''}</div>
          </div>
          ${!closed ? `
            <div class="worker-card-actions">
              <button type="button" class="geldi-toggle ${on ? 'on' : ''}" data-act="toggle" aria-pressed="${on}">
                <span>Geldi</span>
                <span class="knob"></span>
              </button>
              <button type="button" class="ot-pill-btn tabular ${pillCls}" data-act="sheet">
                ${pillText}
              </button>
            </div>
          ` : `
            <span class="status-badge ${on ? 'badge-open' : 'badge-muted'}">
              ${d.status === 'none' ? 'Girilmedi' : (pillCls ? pillText : 'Geldi')}
            </span>
          `}
        </div>
      `;
    }).join('');

    if (!closed) {
      list.querySelectorAll('.worker-card').forEach((card) => {
        const uid = Number(card.dataset.uid);
        const worker = workers.find((x) => x.id === uid);
        card.querySelector('[data-act="toggle"]').addEventListener('click', () => {
          const cur = state.bulkDraft[uid];
          if (isPresentStatus(cur.status)) {
            state.bulkDraft[uid] = { status: 'none', overtime_hours: 0, note: '' };
          } else {
            state.bulkDraft[uid] = { status: 'normal', overtime_hours: 0, note: cur.note || '' };
          }
          state.draftDirty = true;
          renderTodayWorkerRows(workers, closed);
        });
        card.querySelectorAll('[data-act="sheet"]').forEach((el) => {
          el.addEventListener('click', () => {
            openQuickShiftSheet(worker, state.selectedDate, state.bulkDraft[uid], (updated) => {
              state.bulkDraft[uid] = updated;
              state.draftDirty = true;
              renderTodayWorkerRows(workers, closed);
            });
          });
        });
      });

      const label = state.draftDirty
        ? `${fmtDayShortTr(state.selectedDate)} Kayıtlarını Kaydet •`
        : `${fmtDayShortTr(state.selectedDate)} Kayıtlarını Kaydet`;
      setStickyCta(`
        <button type="button" class="btn btn-primary btn-block btn-lg" id="btn-save-today">
          ${esc(label)}
        </button>
      `);

      document.getElementById('btn-save-today').onclick = async () => {
        const btn = document.getElementById('btn-save-today');
        btn.disabled = true;
        btn.textContent = 'Kaydediliyor...';
        try {
          const entries = workers.map((w) => ({
            user_id: w.id,
            status: state.bulkDraft[w.id].status,
            overtime_hours: state.bulkDraft[w.id].overtime_hours,
            note: state.bulkDraft[w.id].note
          }));
          const res = await api('/api/shifts/bulk', {
            method: 'POST',
            body: { work_date: state.selectedDate, entries }
          });
          state.draftDirty = false;
          showToast(`${fmtDayShortTr(state.selectedDate)} kaydedildi (${res.saved_count} işlem).`, 'success');
          await loadCurrentTab();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = `${fmtDayShortTr(state.selectedDate)} Kayıtlarını Kaydet`;
        }
      };
    } else {
      setStickyCta('');
    }
  }

  // --- Quick Shift Bottom Sheet (Mockup B) ---
  function openQuickShiftSheet(worker, workDate, existing, onApply, directSave = false) {
    let statusGroup = 'present'; // 'present' | 'leave' | 'absent'
    let hours = 0;
    let isHoliday = false;
    let isShortage = false;
    let customMode = false;

    if (existing?.status === 'leave') statusGroup = 'leave';
    else if (existing?.status === 'absent') statusGroup = 'absent';
    else if (existing?.status === 'holiday_work') {
      statusGroup = 'present';
      isHoliday = true;
      hours = Math.abs(Number(existing.overtime_hours || 4));
      if (![0, 1, 2, 3, 4].includes(hours)) customMode = true;
    } else if (existing?.status === 'shortage') {
      statusGroup = 'present';
      isShortage = true;
      hours = Math.abs(Number(existing.overtime_hours || 1));
      customMode = true;
    } else if (existing?.status === 'overtime') {
      statusGroup = 'present';
      hours = Math.abs(Number(existing.overtime_hours || 2));
      if (![0, 1, 2, 3, 4].includes(hours)) customMode = true;
    }

    const noteVal = existing?.note || '';

    function renderSheet() {
      const showPresentOpts = statusGroup === 'present';
      openSheet(`
        <div class="sheet-header">
          <div>
            <h3 class="sheet-title">${esc(worker.full_name)}</h3>
            <div class="sheet-sub">${esc(worker.title)} • ${esc(fmtDateWithWeekdayTr(workDate))}</div>
          </div>
          <button type="button" class="sheet-close" id="sh-close">✕</button>
        </div>

        <div class="form-group">
          <div class="sheet-section-head">
            <span class="sheet-section-label">Durum</span>
          </div>
          <div class="segmented-control">
            <button type="button" class="seg-btn ${statusGroup === 'present' ? 'active-emerald' : ''}" data-sg="present">Geldi</button>
            <button type="button" class="seg-btn ${statusGroup === 'leave' ? 'active-sky' : ''}" data-sg="leave">İzinli</button>
            <button type="button" class="seg-btn ${statusGroup === 'absent' ? 'active-rose' : ''}" data-sg="absent">Gelmedi</button>
          </div>
        </div>

        ${showPresentOpts ? `
          <div class="form-group">
            <div class="sheet-section-head">
              <span class="sheet-section-label">Fazla Mesai Saati</span>
              <button type="button" class="btn btn-sm ${customMode ? 'btn-primary' : 'btn-secondary'}" id="sh-custom-toggle">
                ${customMode ? 'Özel Saat ✓' : 'Diğer'}
              </button>
            </div>
            <div class="hour-grid">
              ${[0, 1, 2, 3, 4].map((h) => `
                <button type="button" class="hour-tile tabular ${!customMode && !isShortage && hours === h ? 'active' : ''}" data-hr="${h}">
                  ${h === 0 ? '0' : `+${h} sa`}
                </button>
              `).join('')}
            </div>

            ${customMode ? `
              <div class="form-row-2" style="margin-top:10px;">
                <div>
                  <label class="form-label">Saat Miktarı</label>
                  <input type="number" step="0.5" min="0.5" max="24" id="sh-custom-hr" class="input tabular" value="${hours || 5}" />
                </div>
                <div>
                  <label class="form-label">Tür</label>
                  <select id="sh-custom-kind" class="select">
                    <option value="overtime" ${!isShortage ? 'selected' : ''}>Fazla Mesai (+)</option>
                    <option value="shortage" ${isShortage ? 'selected' : ''}>Eksik Mesai (-)</option>
                  </select>
                </div>
              </div>
            ` : ''}
          </div>

          <div class="switch-row">
            <div>
              <div class="sheet-section-label">Bayram / Resmi Tatil (${state.overtimeRate.holiday_multiplier}x)</div>
              <div class="card-sub">Bayram çarpanı ile hesaplanır</div>
            </div>
            <label class="switch">
              <input type="checkbox" id="sh-holiday" ${isHoliday ? 'checked' : ''} />
              <span class="switch-slider"></span>
            </label>
          </div>
        ` : ''}

        <div class="form-group">
          <input type="text" id="sh-note" class="input" value="${esc(noteVal)}" placeholder="Kısa not (isteğe bağlı)..." />
        </div>

        <button type="button" class="btn btn-primary btn-block btn-lg" id="sh-apply">
          ${directSave ? 'Kaydet' : 'Uygula'}
        </button>

        ${existing && existing.status && existing.status !== 'none' ? `
          <button type="button" class="btn btn-ghost btn-block btn-sm" id="sh-clear" style="margin-top:6px;color:var(--rose);">
            Bu Günün Kaydını Temizle
          </button>
        ` : ''}
      `);

      document.getElementById('sh-close').onclick = closeSheet;
      document.querySelectorAll('[data-sg]').forEach((btn) => {
        btn.onclick = () => {
          statusGroup = btn.dataset.sg;
          renderSheet();
        };
      });

      const customBtn = document.getElementById('sh-custom-toggle');
      if (customBtn) {
        customBtn.onclick = () => {
          customMode = !customMode;
          if (!customMode) isShortage = false;
          renderSheet();
        };
      }

      document.querySelectorAll('.hour-tile').forEach((tile) => {
        tile.onclick = () => {
          hours = Number(tile.dataset.hr);
          customMode = false;
          isShortage = false;
          renderSheet();
        };
      });

      const holInput = document.getElementById('sh-holiday');
      if (holInput) {
        holInput.onchange = () => {
          isHoliday = holInput.checked;
          if (isHoliday && hours === 0) hours = 8;
        };
      }

      const clearBtn = document.getElementById('sh-clear');
      if (clearBtn) {
        clearBtn.onclick = async () => {
          if (directSave) {
            try {
              await api('/api/shifts', { method: 'DELETE', body: { user_id: worker.id, work_date: workDate } });
              closeSheet();
              showToast('Kayıt silindi.', 'success');
              if (onApply) onApply(null);
            } catch (err) {
              showToast(err.message, 'error');
            }
          } else {
            closeSheet();
            if (onApply) onApply({ status: 'none', overtime_hours: 0, note: '' });
          }
        };
      }

      document.getElementById('sh-apply').onclick = async () => {
        const note = (document.getElementById('sh-note')?.value || '').trim();
        let finalStatus = 'normal';
        let finalHours = 0;

        if (statusGroup === 'leave') {
          finalStatus = 'leave';
        } else if (statusGroup === 'absent') {
          finalStatus = 'absent';
        } else {
          if (customMode) {
            const val = Number(document.getElementById('sh-custom-hr')?.value || 0);
            const kind = document.getElementById('sh-custom-kind')?.value || 'overtime';
            if (kind === 'shortage') {
              finalStatus = 'shortage';
              finalHours = -Math.abs(val || 1);
            } else if (isHoliday) {
              finalStatus = 'holiday_work';
              finalHours = Math.abs(val || 8);
            } else {
              finalStatus = val > 0 ? 'overtime' : 'normal';
              finalHours = Math.abs(val);
            }
          } else if (isHoliday) {
            finalStatus = 'holiday_work';
            finalHours = hours > 0 ? hours : 8;
          } else if (hours > 0) {
            finalStatus = 'overtime';
            finalHours = hours;
          } else {
            finalStatus = 'normal';
            finalHours = 0;
          }
        }

        if (directSave) {
          try {
            await api('/api/shifts', {
              method: 'POST',
              body: {
                user_id: worker.id,
                work_date: workDate,
                status: finalStatus,
                overtime_hours: Math.abs(finalHours),
                note
              }
            });
            closeSheet();
            showToast('Vardiya kaydı güncellendi.', 'success');
            if (onApply) onApply({ status: finalStatus, overtime_hours: finalHours, note });
          } catch (err) {
            showToast(err.message, 'error');
          }
        } else {
          closeSheet();
          if (onApply) onApply({ status: finalStatus, overtime_hours: finalHours, note });
        }
      };
    }

    renderSheet();
  }

  // --- Month Calendar Picker Sheet for Manager ---
  function openMonthPickerSheet(byDate) {
    const totalDays = daysInMonth(state.selectedMonth);
    const offset = firstWeekdayMondayIndex(state.selectedMonth);
    const [yr, mo] = state.selectedMonth.split('-');
    let cells = '';
    for (let i = 0; i < offset; i++) cells += '<div class="mini-cal-cell empty"></div>';
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${yr}-${mo}-${pad2(d)}`;
      const ds = byDate[iso] || [];
      const hasOt = ds.some((x) => Number(x.overtime_hours || 0) > 0);
      const hasPresent = ds.some((x) => isPresentStatus(x.status));
      const dotCls = hasOt ? 'dot-overtime' : (hasPresent ? 'dot-normal' : '');
      cells += `
        <button type="button" class="mini-cal-cell ${iso === state.selectedDate ? 'selected' : ''} ${iso === state.today ? 'today' : ''}" data-iso="${iso}">
          <span class="tabular">${d}</span>
          <span class="cal-dot ${dotCls}"></span>
        </button>
      `;
    }

    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">Tarih Seç</h3>
          <div class="sheet-sub">Güne dokunarak yoklama ekranına geçin</div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <div class="mini-cal-head">
        <button type="button" class="mini-cal-arrow" id="mp-prev">‹</button>
        <div class="mini-cal-title">${esc(fmtMonthTr(state.selectedMonth))}</div>
        <button type="button" class="mini-cal-arrow" id="mp-next">›</button>
      </div>
      <div class="mini-cal-weekdays">${WEEKDAYS_TR.map((w) => `<div class="mini-cal-wd">${w}</div>`).join('')}</div>
      <div class="mini-cal-grid">${cells}</div>
    `);

    document.getElementById('sh-close').onclick = closeSheet;
    document.getElementById('mp-prev').onclick = async () => {
      closeSheet();
      state.selectedMonth = shiftMonth(state.selectedMonth, -1);
      state.selectedDate = `${state.selectedMonth}-01`;
      await loadCurrentTab();
    };
    document.getElementById('mp-next').onclick = async () => {
      closeSheet();
      state.selectedMonth = shiftMonth(state.selectedMonth, 1);
      state.selectedDate = state.today.startsWith(state.selectedMonth) ? state.today : `${state.selectedMonth}-01`;
      await loadCurrentTab();
    };
    document.querySelectorAll('#sheet-box .mini-cal-cell[data-iso]').forEach((btn) => {
      btn.onclick = () => {
        closeSheet();
        selectManagerDate(btn.dataset.iso);
      };
    });
  }

  // =========================================================================
  // 2. MANAGER: ONAYLAR (MESAİ BİLDİRİMLERİ & İTİRAZLAR)
  // =========================================================================
  function renderManagerApprovals() {
    const all = state.objections || [];
    const pending = all.filter((o) => o.status === 'pending');
    const visible = state.approvalsFilter === 'pending' ? pending : all;

    renderHeader('Onaylar', `${pending.length} bekleyen talep`);

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="segmented-control" style="margin-bottom:14px;">
        <button type="button" class="seg-btn ${state.approvalsFilter === 'pending' ? 'active' : ''}" id="flt-pending">
          Bekleyenler (${pending.length})
        </button>
        <button type="button" class="seg-btn ${state.approvalsFilter === 'all' ? 'active' : ''}" id="flt-all">
          Tümü (${all.length})
        </button>
      </div>

      ${visible.length === 0
        ? `<div class="card" style="text-align:center;color:var(--muted);padding:32px 16px;">
            ${state.approvalsFilter === 'pending' ? 'Onay bekleyen talep yok.' : 'Henüz kayıtlı bildirim veya itiraz yok.'}
           </div>`
        : visible.map((o) => renderApprovalCard(o, true)).join('')
      }
    `;

    document.getElementById('flt-pending').onclick = () => {
      state.approvalsFilter = 'pending';
      renderManagerApprovals();
    };
    document.getElementById('flt-all').onclick = () => {
      state.approvalsFilter = 'all';
      renderManagerApprovals();
    };

    bindApprovalCardEvents(visible);
  }

  function renderApprovalCard(o, isManager) {
    const statusBadge = o.status === 'pending'
      ? '<span class="status-badge badge-pending">Bekliyor</span>'
      : o.status === 'approved'
        ? '<span class="status-badge badge-open">Onaylandı</span>'
        : '<span class="status-badge badge-closed">Reddedildi</span>';

    const myNote = state.user.role === 'admin' ? o.admin_note : o.foreman_note;

    return `
      <div class="obj-card ${esc(o.status)}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
          <div>
            <div style="font-size:15.5px;font-weight:800;color:var(--ink);">
              ${esc(o.worker_name)}
            </div>
            <div style="font-size:12.5px;color:var(--muted);margin-top:2px;">
              ${esc(fmtDateTr(o.work_date))} • ${esc(OBJ_TYPE_LABELS[o.objection_type] || o.objection_type)}
              ${o.requested_hours != null ? ` • <strong style="color:var(--amber);">+${fmtHours(o.requested_hours)} sa</strong>` : ''}
            </div>
          </div>
          ${statusBadge}
        </div>

        <div style="margin-top:10px;font-size:14px;color:var(--ink);">${esc(o.reason)}</div>

        ${isManager && (o.admin_note || o.foreman_note) ? `
          <div style="margin-top:10px;padding:9px 11px;border-radius:10px;background:var(--surface-soft);font-size:12.5px;display:grid;gap:4px;">
            ${o.admin_note ? `<div><strong style="color:var(--navy);">Yönetici:</strong> ${esc(o.admin_note)}</div>` : ''}
            ${o.foreman_note ? `<div><strong style="color:var(--amber-ink);">Çavuş:</strong> ${esc(o.foreman_note)}</div>` : ''}
          </div>
        ` : ''}

        ${isManager && o.status === 'pending' ? `
          <div style="margin-top:12px;display:flex;gap:8px;">
            <input type="text" id="note-in-${o.id}" class="input" style="padding:8px 10px;font-size:13px;" value="${esc(myNote || '')}" placeholder="Görüş notu ekle (isteğe bağlı)..." />
            <button type="button" class="btn btn-secondary btn-sm btn-save-note" data-id="${o.id}">Not</button>
          </div>
          <div style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" class="btn btn-emerald btn-approve-obj" data-id="${o.id}">Onayla</button>
            <button type="button" class="btn btn-danger-soft btn-reject-obj" data-id="${o.id}">Reddet</button>
          </div>
        ` : ''}

        ${o.status !== 'pending' ? `
          <div style="margin-top:10px;padding:9px 11px;border-radius:10px;background:var(--surface-soft);font-size:12.5px;color:var(--ink-secondary);">
            <strong>${esc(o.resolved_by_name || 'Yetkili')}:</strong> ${esc(o.resolution_note || 'Sonuçlandırıldı.')}
          </div>
        ` : ''}
      </div>
    `;
  }

  function bindApprovalCardEvents(items) {
    document.querySelectorAll('.btn-save-note').forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.dataset.id;
        const note = document.getElementById(`note-in-${id}`).value.trim();
        try {
          await api(`/api/objections/${id}/note`, { method: 'POST', body: { note } });
          showToast('Görüş notu kaydedildi.', 'success');
          await loadCurrentTab();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
    });

    document.querySelectorAll('.btn-approve-obj').forEach((btn) => {
      btn.onclick = () => {
        const obj = items.find((x) => x.id === Number(btn.dataset.id));
        openResolveSheet(obj, 'approved');
      };
    });

    document.querySelectorAll('.btn-reject-obj').forEach((btn) => {
      btn.onclick = () => {
        const obj = items.find((x) => x.id === Number(btn.dataset.id));
        openResolveSheet(obj, 'rejected');
      };
    });
  }

  function openResolveSheet(obj, decision) {
    const isApprove = decision === 'approved';
    const defStatus = obj.requested_status || 'overtime';
    const defHours = obj.requested_hours != null ? obj.requested_hours : 2;

    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">${isApprove ? 'Onayla ve İşle' : 'Talebi Reddet'}</h3>
          <div class="sheet-sub">${esc(obj.worker_name)} • ${esc(fmtDateTr(obj.work_date))}</div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <form id="resolve-form">
        ${isApprove ? `
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">Mesai Tipi</label>
              <select id="res-status" class="select">
                <option value="overtime" ${defStatus === 'overtime' ? 'selected' : ''}>Fazla Mesai (1x)</option>
                <option value="holiday_work" ${defStatus === 'holiday_work' ? 'selected' : ''}>Bayram (${state.overtimeRate.holiday_multiplier}x)</option>
                <option value="normal" ${defStatus === 'normal' ? 'selected' : ''}>Normal Vardiya</option>
                <option value="shortage" ${defStatus === 'shortage' ? 'selected' : ''}>Eksik Mesai</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Onaylanan Saat</label>
              <input type="number" step="0.5" min="0" max="24" id="res-hours" class="input tabular" value="${defHours}" />
            </div>
          </div>
        ` : ''}
        <div class="form-group">
          <label class="form-label">Karar Açıklaması</label>
          <textarea id="res-note" class="textarea" placeholder="Örn: Ortak kararla onaylandı." required></textarea>
        </div>
        <button type="submit" class="btn ${isApprove ? 'btn-emerald' : 'btn-danger'} btn-block btn-lg">
          ${isApprove ? 'Onayla ve Takvime İşle' : 'Talebi Reddet'}
        </button>
      </form>
    `);

    document.getElementById('sh-close').onclick = closeSheet;
    document.getElementById('resolve-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api(`/api/objections/${obj.id}/resolve`, {
          method: 'POST',
          body: {
            decision,
            apply_shift: isApprove,
            shift_status: isApprove ? document.getElementById('res-status').value : undefined,
            shift_overtime_hours: isApprove ? document.getElementById('res-hours').value : undefined,
            resolution_note: document.getElementById('res-note').value.trim()
          }
        });
        closeSheet();
        showToast(isApprove ? 'Onaylandı ve mesai işlendi.' : 'Talep reddedildi.', 'success');
        await refreshPendingCount();
        await loadCurrentTab();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // =========================================================================
  // 3. MANAGER: AYLIK PUANTAJ & PAYLAŞ (KART LİSTESİ — MOCKUP D)
  // =========================================================================
  function renderManagerPuantaj() {
    const data = state.shiftData;
    const summary = data.summary || [];
    const workers = data.workers || [];
    const shifts = data.shifts || [];
    const closed = data.month_closed;

    const totalOt = summary.reduce((acc, r) => acc + Number(r.net_overtime_hours || 0), 0);

    renderHeader(
      'Aylık Puantaj',
      '',
      `<div class="month-inline-nav">
        <button type="button" id="p-prev-mo" title="Önceki ay">‹</button>
        <span>${esc(fmtMonthTr(state.selectedMonth))}</span>
        <button type="button" id="p-next-mo" title="Sonraki ay">›</button>
      </div>`
    );

    document.getElementById('p-prev-mo').onclick = async () => {
      state.selectedMonth = shiftMonth(state.selectedMonth, -1);
      state.selectedDate = `${state.selectedMonth}-01`;
      await loadCurrentTab();
    };
    document.getElementById('p-next-mo').onclick = async () => {
      state.selectedMonth = shiftMonth(state.selectedMonth, 1);
      state.selectedDate = state.today.startsWith(state.selectedMonth) ? state.today : `${state.selectedMonth}-01`;
      await loadCurrentTab();
    };

    const q = state.puantajSearch.trim().toLowerCase();
    const filtered = q
      ? summary.filter((r) => r.full_name.toLowerCase().includes(q) || (r.title || '').toLowerCase().includes(q))
      : summary;

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="card">
        <div class="kpi-pair">
          <div>
            <div class="kpi-label">Toplam Mesai</div>
            <div class="kpi-val amber tabular">${fmtHours(totalOt)} sa</div>
          </div>
          <div>
            <div class="kpi-label">Aktif Kadro</div>
            <div class="kpi-val navy tabular">${workers.length} kişi</div>
          </div>
        </div>
        <div class="export-row">
          <button type="button" class="export-pill export-wa" id="btn-wa-share">WhatsApp</button>
          <a href="/api/months/${encodeURIComponent(state.selectedMonth)}/export.docx" class="export-pill export-docx">Word (.docx)</a>
          <a href="/api/months/${encodeURIComponent(state.selectedMonth)}/export.xlsx" class="export-pill export-xlsx">Excel (.xlsx)</a>
        </div>
      </div>

      <div class="search-input-wrap">
        <span class="search-icon">🔍</span>
        <input type="text" id="puantaj-search" class="input" value="${esc(state.puantajSearch)}" placeholder="Personel ara..." />
      </div>

      <div class="worker-list" id="puantaj-list">
        ${filtered.map((r) => {
          const net = Number(r.net_overtime_hours || 0);
          const badgeCls = net > 0 ? '' : (net < 0 ? 'neg' : 'zero');
          const badgeTxt = net > 0 ? `+${fmtHours(net)} sa` : (net < 0 ? `${fmtHours(net)} sa` : '0 sa');
          return `
            <div class="puantaj-row" data-uid="${r.user_id}">
              <div class="worker-card-info">
                <div class="worker-card-name">${esc(r.full_name)} ${renderEmpDot(r)}</div>
                <div class="worker-card-sub">${esc(r.title)}</div>
              </div>
              <div class="puantaj-right">
                <span class="tabular" style="font-size:13.5px;font-weight:700;color:var(--muted);">${r.days_worked} gün</span>
                <span class="ot-badge tabular ${badgeCls}">${badgeTxt}</span>
                <span class="chevron">›</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    document.getElementById('puantaj-search').addEventListener('input', (e) => {
      state.puantajSearch = e.target.value;
      renderManagerPuantaj();
      const inp = document.getElementById('puantaj-search');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });

    document.getElementById('btn-wa-share').onclick = () => shareWhatsAppDocx(summary);

    document.querySelectorAll('#puantaj-list .puantaj-row').forEach((row) => {
      row.onclick = () => {
        const uid = Number(row.dataset.uid);
        const worker = workers.find((w) => w.id === uid);
        const rowSum = summary.find((s) => s.user_id === uid);
        const wShifts = shifts.filter((sh) => sh.user_id === uid).sort((a, b) => b.work_date.localeCompare(a.work_date));
        openWorkerMonthlyDetailSheet(worker, rowSum, wShifts, closed);
      };
    });
  }

  function openWorkerMonthlyDetailSheet(worker, rowSum, wShifts, closed) {
    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">${esc(worker.full_name)}</h3>
          <div class="sheet-sub">${esc(fmtMonthTr(state.selectedMonth))} • ${rowSum.days_worked} gün • Net ${rowSum.net_overtime_hours >= 0 ? '+' : ''}${fmtHours(rowSum.net_overtime_hours)} sa</div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <div class="worker-list" style="margin-bottom:8px;">
        ${wShifts.length === 0
          ? '<div style="text-align:center;color:var(--muted);padding:20px;">Bu ay kayıtlı gün yok.</div>'
          : wShifts.map((sh) => {
              const stLabel = STATUS_META[sh.status]?.label || sh.status;
              const hrStr = sh.overtime_hours ? ` (${sh.overtime_hours > 0 ? '+' : ''}${fmtHours(sh.overtime_hours)} sa)` : '';
              return `
                <div class="puantaj-row" data-date="${sh.work_date}">
                  <div>
                    <div style="font-size:14px;font-weight:800;">${esc(fmtDateWithWeekdayTr(sh.work_date))}</div>
                    ${sh.note ? `<div class="card-sub">${esc(sh.note)}</div>` : ''}
                  </div>
                  <div class="puantaj-right">
                    <span class="status-badge ${sh.overtime_hours > 0 ? 'badge-pending' : (isPresentStatus(sh.status) ? 'badge-open' : 'badge-muted')}">
                      ${esc(stLabel)}${esc(hrStr)}
                    </span>
                    ${!closed ? '<span class="chevron">›</span>' : ''}
                  </div>
                </div>
              `;
            }).join('')
        }
      </div>
    `);

    document.getElementById('sh-close').onclick = closeSheet;
    if (!closed) {
      document.querySelectorAll('#sheet-box .puantaj-row[data-date]').forEach((row) => {
        row.onclick = () => {
          const dt = row.dataset.date;
          const ex = wShifts.find((x) => x.work_date === dt);
          openQuickShiftSheet(worker, dt, ex, () => loadCurrentTab(), true);
        };
      });
    }
  }

  async function shareWhatsAppDocx(summary) {
    const month = state.selectedMonth;
    const docxUrl = `/api/months/${encodeURIComponent(month)}/export.docx`;
    const filename = `ilgin-tasocagi-mesai-${month}.docx`;
    const textLines = [
      `*Ilgın Belediyesi Fen İşleri — Taş Ocağı Mesai Listesi (${fmtMonthTr(month)})*`,
      ...summary
        .filter((r) => r.net_overtime_hours !== 0)
        .map((r) => `• ${r.full_name}: ${r.net_overtime_hours > 0 ? '+' : ''}${fmtHours(r.net_overtime_hours)} saat`)
    ];
    const shareText = textLines.join('\n');

    try {
      const resp = await fetch(docxUrl, { credentials: 'same-origin' });
      const blob = await resp.blob();
      const file = new File([blob], filename, {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Taş Ocağı Mesai Listesi (${fmtMonthTr(month)})`,
          text: shareText,
          files: [file]
        });
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText + '\n\n(Detaylı .docx dosyası indirildi, sohbete ekleyebilirsiniz.)')}`, '_blank');
      showToast('.docx indirildi ve WhatsApp açıldı.', 'success');
    } catch (err) {
      if (err.name !== 'AbortError') showToast('Paylaşım sırasında hata oluştu.', 'error');
    }
  }

  // =========================================================================
  // 4. MANAGER: YÖNETİM (SADE MENÜ LİSTESİ + ALT EKRANLAR)
  // =========================================================================
  async function loadManageTab() {
    if (state.manageSub === 'logs') {
      const res = await api(`/api/audit-logs?limit=150&q=${encodeURIComponent(state.logSearch)}`);
      state.auditLogs = res.logs || [];
      renderManageLogs();
      return;
    }

    const [monthsInfo, rateInfo, workersRes] = await Promise.all([
      api('/api/months'),
      api('/api/settings/overtime-rate'),
      api('/api/workers')
    ]);
    state.monthsInfo = monthsInfo;
    state.overtimeRate = rateInfo;
    state.workersList = workersRes.users || [];

    if (state.manageSub === 'staff') renderManageStaff();
    else if (state.manageSub === 'rate') renderManageRate();
    else if (state.manageSub === 'cutoff') renderManageCutoff();
    else renderManageMenu();
  }

  function renderManageMenu() {
    const isAdmin = state.user.role === 'admin';
    renderHeader('Yönetim', `Ilgın Belediyesi • v${state.appVersion}`);

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="menu-list">
        <button type="button" class="menu-item" data-sub="staff">
          <div class="menu-item-left">
            <span class="menu-icon">👥</span>
            <div>
              <div class="menu-item-title">Kadro & Yetkiler (${state.workersList.length} Kişi)</div>
              <div class="menu-item-sub">${isAdmin ? 'Personel ekle, TC/telefon ve çavuş yetkisi düzenle' : 'Kadro listesini görüntüle'}</div>
            </div>
          </div>
          <span class="chevron">›</span>
        </button>

        <button type="button" class="menu-item" data-sub="rate">
          <div class="menu-item-left">
            <span class="menu-icon">₺</span>
            <div>
              <div class="menu-item-title">Mesai Ücreti & Bayram Çarpanı</div>
              <div class="menu-item-sub">${fmtTL(state.overtimeRate.hourly_rate)}/saat • Bayram ${state.overtimeRate.holiday_multiplier}x</div>
            </div>
          </div>
          <span class="chevron">›</span>
        </button>

        <button type="button" class="menu-item" data-sub="cutoff">
          <div class="menu-item-left">
            <span class="menu-icon">🔒</span>
            <div>
              <div class="menu-item-title">Ay Sonu Kesimi & 3 Ay Temizliği</div>
              <div class="menu-item-sub">Aktif ay: ${esc(fmtMonthTr(state.monthsInfo.active_month))}</div>
            </div>
          </div>
          <span class="chevron">›</span>
        </button>

        <button type="button" class="menu-item" data-sub="logs">
          <div class="menu-item-left">
            <span class="menu-icon">📋</span>
            <div>
              <div class="menu-item-title">Değişiklik Kayıtları (Log)</div>
              <div class="menu-item-sub">Tüm vardiya ve onay hareketlerinin geçmişi</div>
            </div>
          </div>
          <span class="chevron">›</span>
        </button>

        <button type="button" class="menu-item" id="btn-menu-updater">
          <div class="menu-item-left">
            <span class="menu-icon">⬇</span>
            <div>
              <div class="menu-item-title">Uygulama Güncelleme</div>
              <div class="menu-item-sub">Mevcut sürüm: v${esc(state.appVersion)}</div>
            </div>
          </div>
          <span class="chevron">›</span>
        </button>
      </div>
    `;

    main.querySelectorAll('.menu-item[data-sub]').forEach((btn) => {
      btn.onclick = async () => {
        state.manageSub = btn.dataset.sub;
        await loadManageTab();
      };
    });
    document.getElementById('btn-menu-updater').onclick = openUpdaterSheet;
  }

  function renderManageStaff() {
    const isAdmin = state.user.role === 'admin';
    renderHeader('Kadro & Yetkiler', `${state.workersList.length} kayıtlı personel`);

    const q = state.staffSearch.trim().toLowerCase();
    const list = q
      ? state.workersList.filter((u) => u.full_name.toLowerCase().includes(q) || (u.title || '').toLowerCase().includes(q))
      : state.workersList;

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="back-bar">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-back-menu">‹ Yönetim</button>
        ${isAdmin ? '<button type="button" class="btn btn-primary btn-sm" id="btn-add-worker">+ Yeni Personel</button>' : ''}
      </div>

      <div class="search-input-wrap">
        <span class="search-icon">🔍</span>
        <input type="text" id="staff-search" class="input" value="${esc(state.staffSearch)}" placeholder="İsim veya görev ara..." />
      </div>

      <div class="worker-list">
        ${list.map((u) => `
          <div class="puantaj-row" data-uid="${u.id}">
            <div class="worker-card-info">
              <div class="worker-card-name">${esc(u.full_name)} ${renderEmpDot(u)}</div>
              <div class="worker-card-sub">${esc(u.title)} • ${esc(isAdmin ? (u.tc_no || u.tc_masked) : u.tc_masked)}</div>
            </div>
            <div class="puantaj-right">
              <span class="role-tag role-${esc(u.role)}">${esc(u.role_label)}</span>
              ${isAdmin ? '<span class="chevron">›</span>' : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;

    document.getElementById('btn-back-menu').onclick = () => {
      state.manageSub = 'menu';
      renderManageMenu();
    };
    document.getElementById('staff-search').addEventListener('input', (e) => {
      state.staffSearch = e.target.value;
      renderManageStaff();
      const inp = document.getElementById('staff-search');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });

    if (isAdmin) {
      document.getElementById('btn-add-worker').onclick = () => openWorkerSheet(null);
      main.querySelectorAll('.puantaj-row[data-uid]').forEach((row) => {
        row.onclick = () => {
          const u = state.workersList.find((x) => x.id === Number(row.dataset.uid));
          openWorkerSheet(u);
        };
      });
    }
  }

  function renderManageRate() {
    const isAdmin = state.user.role === 'admin';
    const r = state.overtimeRate;
    renderHeader('Mesai Ücreti', '6 aylık güncel tarife');

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="back-bar">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-back-menu">‹ Yönetim</button>
      </div>
      <div class="card">
        <form id="rate-form">
          <div class="form-group">
            <label class="form-label">Saatlik Mesai Ücreti (₺ — Kesintisiz)</label>
            <input type="number" step="0.01" id="set-rate" class="input tabular" value="${r.hourly_rate}" ${isAdmin ? '' : 'disabled'} />
          </div>
          <div class="form-group">
            <label class="form-label">Bayram / Resmi Tatil Çarpanı</label>
            <input type="number" step="0.25" min="1" max="5" id="set-mult" class="input tabular" value="${r.holiday_multiplier}" ${isAdmin ? '' : 'disabled'} />
          </div>
          <div class="form-group">
            <label class="form-label">6 Aylık Dönem Etiketi</label>
            <input type="text" id="set-period" class="input" value="${esc(r.period)}" ${isAdmin ? '' : 'disabled'} />
          </div>
          ${isAdmin ? '<button type="submit" class="btn btn-primary btn-block btn-lg">Ücret ve Çarpanı Kaydet</button>' : ''}
        </form>
      </div>
    `;

    document.getElementById('btn-back-menu').onclick = () => {
      state.manageSub = 'menu';
      renderManageMenu();
    };
    if (isAdmin) {
      document.getElementById('rate-form').onsubmit = async (e) => {
        e.preventDefault();
        try {
          state.overtimeRate = await api('/api/settings/overtime-rate', {
            method: 'PUT',
            body: {
              hourly_rate: document.getElementById('set-rate').value,
              holiday_multiplier: document.getElementById('set-mult').value,
              period: document.getElementById('set-period').value.trim()
            }
          });
          showToast('Mesai ücreti güncellendi.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
    }
  }

  function renderManageCutoff() {
    const isAdmin = state.user.role === 'admin';
    const m = state.monthsInfo;
    renderHeader('Ay Sonu Kesimi', 'Dönem kilitleme & 3 ay kuralı');

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="back-bar">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-back-menu">‹ Yönetim</button>
      </div>
      <div class="card">
        <div style="display:grid;gap:10px;font-size:14px;margin-bottom:18px;">
          <div style="display:flex;justify-content:space-between;">
            <span style="color:var(--muted);">Aktif Dönem</span>
            <strong>${esc(fmtMonthTr(m.active_month))}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:var(--muted);">En Eski Saklanan Ay</span>
            <strong class="tabular">${esc(m.oldest_retained_month)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:var(--muted);">Toplam Kayıt</span>
            <span class="tabular"><strong>${m.counts.shifts}</strong> vardiya • <strong>${m.counts.objections}</strong> talep</span>
          </div>
        </div>
        ${isAdmin ? `
          <div style="display:grid;gap:10px;">
            <button type="button" class="btn btn-amber btn-block btn-lg" id="btn-close-month">
              ${esc(fmtMonthTr(m.active_month))} Kesimini Yap & Yeni Aya Geç
            </button>
            <button type="button" class="btn btn-secondary btn-block" id="btn-purge-old">
              3 Aydan Eski Kayıtları Temizle
            </button>
          </div>
        ` : '<div class="card-sub">Ay kesimi yalnızca Yönetici tarafından yapılabilir.</div>'}
      </div>
    `;

    document.getElementById('btn-back-menu').onclick = () => {
      state.manageSub = 'menu';
      renderManageMenu();
    };
    if (isAdmin) {
      document.getElementById('btn-close-month').onclick = async () => {
        if (!confirm(`${fmtMonthTr(m.active_month)} ayını kesip kilitlemek istediğinize emin misiniz?`)) return;
        try {
          const res = await api(`/api/months/${encodeURIComponent(m.active_month)}/close`, { method: 'POST', body: {} });
          state.activeMonth = res.next_month;
          state.selectedMonth = res.next_month;
          showToast(`${fmtMonthTr(m.active_month)} kesildi. Yeni ay: ${fmtMonthTr(res.next_month)}`, 'success');
          await loadManageTab();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
      document.getElementById('btn-purge-old').onclick = async () => {
        try {
          const res = await api('/api/retention/purge', { method: 'POST' });
          showToast(`${res.total_deleted} eski kayıt temizlendi.`, 'success');
          await loadManageTab();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
    }
  }

  function renderManageLogs() {
    const logs = state.auditLogs || [];
    renderHeader('Değişiklik Kayıtları', 'Son işlem geçmişi');

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="back-bar">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-back-menu">‹ Yönetim</button>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:12px;">
        <input type="text" id="log-search" class="input" value="${esc(state.logSearch)}" placeholder="İsim, tarih veya işlem ara..." />
        <button type="button" class="btn btn-primary" id="btn-log-go">Ara</button>
      </div>
      <div class="worker-list">
        ${logs.length === 0
          ? '<div class="card" style="text-align:center;color:var(--muted);">Kayıt bulunamadı.</div>'
          : logs.map((l) => `
              <div class="card" style="margin-bottom:0;padding:12px 14px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <span class="status-badge badge-navy">${esc(ACTION_LABELS[l.action] || l.action)}</span>
                  <span class="tabular" style="font-size:11.5px;color:var(--muted);">${esc(l.created_at)}</span>
                </div>
                <div style="font-size:13.5px;font-weight:700;margin-top:6px;">
                  ${esc(l.actor_name)} ${l.target_user_name ? `→ ${esc(l.target_user_name)}` : ''}
                </div>
                ${l.before_value || l.after_value ? `
                  <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:3px;">
                    ${l.before_value ? `${esc(l.before_value)} → ` : ''}<strong>${esc(l.after_value || '')}</strong>
                  </div>
                ` : ''}
                ${l.detail ? `<div class="card-sub" style="margin-top:4px;">${esc(l.detail)}</div>` : ''}
              </div>
            `).join('')
        }
      </div>
    `;

    document.getElementById('btn-back-menu').onclick = () => {
      state.manageSub = 'menu';
      renderManageMenu();
    };
    const runSearch = async () => {
      state.logSearch = document.getElementById('log-search').value.trim();
      await loadManageTab();
    };
    document.getElementById('btn-log-go').onclick = runSearch;
    document.getElementById('log-search').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runSearch();
    });
  }

  function openWorkerSheet(existing) {
    const isEdit = Boolean(existing);
    const curEmp = existing?.employment_type || 'kadrolu';
    const curColor = existing?.badge_color || EMPLOYMENT_META[curEmp]?.color || '#059669';

    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">${isEdit ? 'Personel Düzenle' : 'Yeni Personel Ekle'}</h3>
          <div class="sheet-sub">${isEdit ? esc(existing.full_name) : 'Kadroya yeni kişi tanımla'}</div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <form id="worker-form">
        <div class="form-group">
          <label class="form-label">TC Kimlik No (11 Hane)</label>
          <input type="text" inputmode="numeric" maxlength="11" id="wf-tc" class="input tabular" value="${esc(existing?.tc_no || '')}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Ad Soyad</label>
          <input type="text" id="wf-name" class="input" value="${esc(existing?.full_name || '')}" required />
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">Doğum Tarihi</label>
            <input type="date" id="wf-birth" class="input" value="${esc(existing?.birth_date || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Telefon</label>
            <input type="tel" id="wf-phone" class="input tabular" value="${esc(existing?.phone || '')}" placeholder="05XX XXX XX XX" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Çalışma Yeri / Görevi</label>
          <input type="text" id="wf-title" class="input" value="${esc(existing?.title || '')}" required />
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">İstihdam Türü</label>
            <select id="wf-emp" class="select">
              <option value="kadrolu" ${curEmp === 'kadrolu' ? 'selected' : ''}>Kadrolu</option>
              <option value="belediye_sirket" ${curEmp === 'belediye_sirket' ? 'selected' : ''}>Belediye Şirket</option>
              <option value="iskur" ${curEmp === 'iskur' ? 'selected' : ''}>İŞKUR</option>
              <option value="gecici" ${curEmp === 'gecici' ? 'selected' : ''}>Geçici / Mevsimlik</option>
              <option value="taseron" ${curEmp === 'taseron' ? 'selected' : ''}>Yüklenici / Diğer</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Etiket Rengi</label>
            <input type="color" id="wf-color" class="input" style="height:44px;padding:4px;" value="${esc(curColor)}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Yetki / Rol</label>
          <select id="wf-role" class="select">
            <option value="worker" ${(existing?.role || 'worker') === 'worker' ? 'selected' : ''}>Personel</option>
            <option value="foreman" ${existing?.role === 'foreman' ? 'selected' : ''}>Çavuş / Yetkili</option>
            <option value="admin" ${existing?.role === 'admin' ? 'selected' : ''}>Yönetici</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">${isEdit ? 'Yeni 4 Haneli Şifre (Opsiyonel)' : 'Başlangıç 4 Haneli Şifresi'}</label>
          <input type="password" inputmode="numeric" maxlength="4" pattern="\d{4}" id="wf-pw" class="input tabular" placeholder="4 haneli" ${isEdit ? '' : 'required'} />
        </div>
        ${isEdit ? `
          <div class="form-group">
            <label style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;">
              <input type="checkbox" id="wf-active" ${existing.active ? 'checked' : ''} /> Aktif Personel
            </label>
          </div>
        ` : ''}
        <button type="submit" class="btn btn-primary btn-block btn-lg">Kaydet</button>
      </form>
    `);

    document.getElementById('sh-close').onclick = closeSheet;
    document.getElementById('wf-emp').onchange = (e) => {
      const c = EMPLOYMENT_META[e.target.value]?.color;
      if (c) document.getElementById('wf-color').value = c;
    };
    document.getElementById('worker-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        const payload = {
          tc_no: document.getElementById('wf-tc').value.trim(),
          full_name: document.getElementById('wf-name').value.trim(),
          birth_date: document.getElementById('wf-birth').value,
          phone: document.getElementById('wf-phone').value.trim(),
          title: document.getElementById('wf-title').value.trim(),
          employment_type: document.getElementById('wf-emp').value,
          badge_color: document.getElementById('wf-color').value,
          role: document.getElementById('wf-role').value
        };
        if (isEdit) {
          payload.active = document.getElementById('wf-active').checked;
          payload.new_password = document.getElementById('wf-pw').value.trim();
          await api(`/api/workers/${existing.id}`, { method: 'PUT', body: payload });
          showToast('Personel güncellendi.', 'success');
        } else {
          payload.password = document.getElementById('wf-pw').value.trim();
          await api('/api/workers', { method: 'POST', body: payload });
          showToast('Yeni personel eklendi.', 'success');
        }
        closeSheet();
        await loadManageTab();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // =========================================================================
  // 5. WORKER: ÖZETİM & TALEPLERİM (MOCKUP C)
  // =========================================================================
  function renderWorkerHome() {
    const data = state.shiftData;
    const s = data.my_summary;
    const rate = data.overtime_rate || state.overtimeRate;
    const closed = data.month_closed;

    renderHeader(
      `Merhaba, ${firstName(state.user.full_name)}`,
      `${fmtMonthTr(state.selectedMonth)} • ${state.user.title}`
    );

    const shiftsByDate = {};
    (data.shifts || []).forEach((sh) => { shiftsByDate[sh.work_date] = sh; });

    const totalDays = daysInMonth(state.selectedMonth);
    const offset = firstWeekdayMondayIndex(state.selectedMonth);
    const [yr, mo] = state.selectedMonth.split('-');

    let cells = '';
    for (let i = 0; i < offset; i++) cells += '<div class="mini-cal-cell empty"></div>';
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${yr}-${mo}-${pad2(d)}`;
      const sh = shiftsByDate[iso];
      const dotCls = sh ? `dot-${sh.status}` : '';
      cells += `
        <button type="button" class="mini-cal-cell ${iso === state.selectedDate ? 'selected' : ''} ${iso === state.today ? 'today' : ''}" data-iso="${iso}">
          <span class="tabular">${d}</span>
          <span class="cal-dot ${dotCls}"></span>
        </button>
      `;
    }

    const selShift = shiftsByDate[state.selectedDate];
    const coworkers = (data.coworkers_by_date || {})[state.selectedDate] || [];
    let selBadgeText = 'Kayıt yok';
    let selBadgeCls = 'badge-muted';
    if (selShift) {
      if (selShift.status === 'overtime') {
        selBadgeText = `Geldi • +${fmtHours(selShift.overtime_hours)} sa`;
        selBadgeCls = 'badge-pending';
      } else if (selShift.status === 'holiday_work') {
        selBadgeText = `Bayram • +${fmtHours(selShift.overtime_hours)} sa`;
        selBadgeCls = 'badge-pending';
      } else if (selShift.status === 'normal') {
        selBadgeText = 'Geldi';
        selBadgeCls = 'badge-open';
      } else if (selShift.status === 'shortage') {
        selBadgeText = `Eksik • ${fmtHours(selShift.overtime_hours)} sa`;
        selBadgeCls = 'badge-closed';
      } else {
        selBadgeText = STATUS_META[selShift.status]?.label || selShift.status;
        selBadgeCls = 'badge-muted';
      }
    }

    const netOt = Number(s.net_overtime_hours || 0);
    const heroHoursHtml = netOt > 0
      ? `<div class="hero-hours tabular">${fmtHours(netOt)} saat</div>`
      : netOt < 0
        ? `<div class="hero-hours tabular" style="color:#FCA5A5;">${fmtHours(netOt)} saat</div>`
        : `<div class="hero-hours zero">Henüz mesai yok</div>`;

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <section class="worker-hero-card">
        <div class="hero-eyebrow">BU AY FAZLA MESAİNİZ</div>
        <div class="hero-metrics">
          ${heroHoursHtml}
          <div class="hero-pay-wrap">
            <div class="hero-pay tabular">${fmtTL(s.estimated_gross_tl)}</div>
            <div class="hero-pay-sub">Tahmini Tutar (Kesintisiz)</div>
          </div>
        </div>
        <div class="hero-footer tabular">
          <span>${s.days_worked} gün çalışıldı • ${fmtTL(rate.hourly_rate)}/saat</span>
          ${s.holiday_overtime_hours > 0 ? `<span>Bayram: +${fmtHours(s.holiday_overtime_hours)} sa (${rate.holiday_multiplier}x)</span>` : ''}
        </div>
      </section>

      <section class="card">
        <div class="mini-cal-head">
          <button type="button" class="mini-cal-arrow" id="w-prev-mo">‹</button>
          <div class="mini-cal-title">${esc(fmtMonthTr(state.selectedMonth))}</div>
          <button type="button" class="mini-cal-arrow" id="w-next-mo">›</button>
        </div>
        <div class="mini-cal-weekdays">${WEEKDAYS_TR.map((w) => `<div class="mini-cal-wd">${w}</div>`).join('')}</div>
        <div class="mini-cal-grid" id="worker-cal-grid">${cells}</div>
      </section>

      <section class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <h2 class="card-title">${esc(fmtDateWithWeekdayTr(state.selectedDate))}</h2>
          <span class="status-badge ${selBadgeCls} tabular">${esc(selBadgeText)}</span>
        </div>
        ${selShift && selShift.note ? `<div class="card-sub" style="margin-top:6px;">Not: ${esc(selShift.note)}</div>` : ''}

        ${selShift && isPresentStatus(selShift.status) ? `
          <div style="margin-top:12px;">
            <div style="font-size:12.5px;font-weight:700;color:var(--ink-secondary);">Birlikte Çalışanlar</div>
            <div class="coworker-chips">
              ${coworkers.length
                ? coworkers.map((name) => `<span class="coworker-chip">${esc(name)}</span>`).join('')
                : '<span class="card-sub">Başka kayıtlı personel yok.</span>'
              }
            </div>
          </div>
        ` : ''}

        ${!closed ? `
          <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);text-align:center;">
            <button type="button" class="link-btn" id="btn-day-object">Bu güne itiraz et</button>
          </div>
        ` : `<div class="card-sub" style="margin-top:10px;color:var(--rose);">Bu ay kesildiği için bildirim yapılamaz.</div>`}
      </section>
    `;

    document.getElementById('w-prev-mo').onclick = async () => {
      state.selectedMonth = shiftMonth(state.selectedMonth, -1);
      state.selectedDate = `${state.selectedMonth}-01`;
      await loadCurrentTab();
    };
    document.getElementById('w-next-mo').onclick = async () => {
      state.selectedMonth = shiftMonth(state.selectedMonth, 1);
      state.selectedDate = state.today.startsWith(state.selectedMonth) ? state.today : `${state.selectedMonth}-01`;
      await loadCurrentTab();
    };
    document.querySelectorAll('#worker-cal-grid .mini-cal-cell[data-iso]').forEach((btn) => {
      btn.onclick = () => {
        state.selectedDate = btn.dataset.iso;
        renderWorkerHome();
      };
    });
    const objBtn = document.getElementById('btn-day-object');
    if (objBtn) {
      objBtn.onclick = () => openWorkerClaimSheet(state.selectedDate, 'missing_overtime');
    }
  }

  function renderWorkerClaims() {
    const items = state.objections || [];
    renderHeader('Taleplerim', 'Mesai bildirimleri ve itirazlar');

    const main = document.getElementById('main-content');
    main.innerHTML = items.length === 0
      ? '<div class="card" style="text-align:center;color:var(--muted);padding:32px 16px;">Henüz gönderilmiş mesai bildirimi veya itirazınız yok.</div>'
      : items.map((o) => renderApprovalCard(o, false)).join('');
  }

  function openWorkerClaimSheet(workDate, defaultType = 'overtime_claim') {
    const isClaim = defaultType === 'overtime_claim';
    let selHours = 2;

    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">${isClaim ? 'Mesai Bildir' : 'Güne İtiraz Et'}</h3>
          <div class="sheet-sub">Yönetici ve Çavuş onayına gönderilir</div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <form id="claim-form">
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">Tarih</label>
            <input type="date" id="cl-date" class="input" value="${esc(workDate)}" required />
          </div>
          <div class="form-group">
            <label class="form-label">İşlem Türü</label>
            <select id="cl-type" class="select">
              <option value="overtime_claim" ${defaultType === 'overtime_claim' ? 'selected' : ''}>Mesai Bildirimi</option>
              <option value="missing_overtime" ${defaultType === 'missing_overtime' ? 'selected' : ''}>Eksik Mesai İtirazı</option>
              <option value="wrong_shortage" ${defaultType === 'wrong_shortage' ? 'selected' : ''}>Hatalı Eksik Mesai</option>
              <option value="marked_absent" ${defaultType === 'marked_absent' ? 'selected' : ''}>Yok Yazılmışım</option>
              <option value="other">Diğer</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Ekstra Saat</label>
          <div class="hour-grid" style="margin-bottom:8px;">
            ${[1, 2, 3, 4, 8].map((h) => `
              <button type="button" class="hour-tile cl-hr-tile tabular ${h === selHours ? 'active' : ''}" data-hr="${h}">+${h} sa</button>
            `).join('')}
          </div>
          <input type="number" step="0.5" min="0" max="24" id="cl-hours" class="input tabular" value="2" />
        </div>

        <div class="switch-row">
          <div>
            <div class="sheet-section-label">Bayram / Resmi Tatil (${state.overtimeRate.holiday_multiplier}x)</div>
            <div class="card-sub">Resmi tatil çalışması ise açın</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="cl-holiday" />
            <span class="switch-slider"></span>
          </label>
        </div>

        <div class="form-group">
          <label class="form-label">Kısa Açıklama</label>
          <textarea id="cl-reason" class="textarea" placeholder="Örn: Konkasör arızası nedeniyle 20:00'ye kadar çalışıldı" required></textarea>
        </div>
        <button type="submit" class="btn btn-amber btn-block btn-lg">Onaya Gönder</button>
      </form>
    `);

    document.getElementById('sh-close').onclick = closeSheet;
    document.querySelectorAll('.cl-hr-tile').forEach((tile) => {
      tile.onclick = () => {
        document.querySelectorAll('.cl-hr-tile').forEach((t) => t.classList.remove('active'));
        tile.classList.add('active');
        document.getElementById('cl-hours').value = tile.dataset.hr;
      };
    });

    document.getElementById('claim-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        const isHol = document.getElementById('cl-holiday').checked;
        await api('/api/objections', {
          method: 'POST',
          body: {
            work_date: document.getElementById('cl-date').value,
            objection_type: document.getElementById('cl-type').value,
            requested_status: isHol ? 'holiday_work' : 'overtime',
            requested_hours: document.getElementById('cl-hours').value,
            reason: document.getElementById('cl-reason').value.trim()
          }
        });
        closeSheet();
        showToast('Bildiriminiz onaya gönderildi.', 'success');
        await refreshPendingCount();
        if (state.tab === 'claims') await loadCurrentTab();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // =========================================================================
  // 6. PROFILE, PASSWORD & UPDATER SHEETS
  // =========================================================================
  function openProfileSheet() {
    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">${esc(state.user.full_name)}</h3>
          <div class="sheet-sub">${esc(state.user.title)} • <span class="role-tag role-${esc(state.user.role)}">${esc(state.user.role_label)}</span></div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <div class="menu-list">
        <button type="button" class="menu-item" id="prof-pw">
          <div class="menu-item-left">
            <span class="menu-icon">🔑</span>
            <div>
              <div class="menu-item-title">4 Haneli Şifre Değiştir</div>
              <div class="menu-item-sub">Giriş PIN kodunuzu güncelleyin</div>
            </div>
          </div>
          <span class="chevron">›</span>
        </button>
        <button type="button" class="menu-item" id="prof-upd">
          <div class="menu-item-left">
            <span class="menu-icon">⬇</span>
            <div>
              <div class="menu-item-title">Güncelleme Denetle</div>
              <div class="menu-item-sub">Sürüm v${esc(state.appVersion)}</div>
            </div>
          </div>
          <span class="chevron">›</span>
        </button>
        <button type="button" class="menu-item" id="prof-logout">
          <div class="menu-item-left">
            <span class="menu-icon" style="background:var(--rose-soft);color:var(--rose);">⎋</span>
            <div>
              <div class="menu-item-title" style="color:var(--rose);">Çıkış Yap</div>
              <div class="menu-item-sub">Oturumu güvenle kapat</div>
            </div>
          </div>
        </button>
      </div>
    `);

    document.getElementById('sh-close').onclick = closeSheet;
    document.getElementById('prof-pw').onclick = openChangePasswordSheet;
    document.getElementById('prof-upd').onclick = openUpdaterSheet;
    document.getElementById('prof-logout').onclick = async () => {
      await api('/api/logout', { method: 'POST' });
      closeSheet();
      state.user = null;
      setStickyCta('');
      document.getElementById('app-view').classList.add('hidden');
      document.getElementById('login-view').classList.remove('hidden');
      document.getElementById('login-password').value = '';
    };
  }

  function openChangePasswordSheet() {
    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">4 Haneli Şifre Değiştir</h3>
          <div class="sheet-sub">Yalnızca 4 rakam giriniz</div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <form id="pw-form">
        <div class="form-group">
          <label class="form-label">Mevcut Şifre</label>
          <input type="password" inputmode="numeric" maxlength="4" pattern="\d{4}" id="pw-cur" class="input tabular" required />
        </div>
        <div class="form-group">
          <label class="form-label">Yeni Şifre</label>
          <input type="password" inputmode="numeric" maxlength="4" pattern="\d{4}" id="pw-new" class="input tabular" required />
        </div>
        <button type="submit" class="btn btn-primary btn-block btn-lg">Şifreyi Güncelle</button>
      </form>
    `);

    document.getElementById('sh-close').onclick = closeSheet;
    document.getElementById('pw-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api('/api/change-password', {
          method: 'POST',
          body: {
            current_password: document.getElementById('pw-cur').value,
            new_password: document.getElementById('pw-new').value
          }
        });
        closeSheet();
        showToast('Şifreniz güncellendi.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  async function openUpdaterSheet() {
    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">Uygulama Güncelleme</h3>
          <div class="sheet-sub">v${esc(state.appVersion)} • ${esc(state.githubRepo)}</div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <div id="updater-body" style="font-size:14px;color:var(--ink-secondary);padding:8px 0;">
        GitHub Releases kontrol ediliyor...
      </div>
    `);
    document.getElementById('sh-close').onclick = closeSheet;

    try {
      const res = await api('/api/update/check');
      const body = document.getElementById('updater-body');
      if (res.has_update) {
        body.innerHTML = `
          <div style="padding:12px;border-radius:12px;background:var(--emerald-soft);color:var(--emerald-ink);font-weight:800;margin-bottom:12px;">
            Yeni sürüm mevcut: v${esc(res.latest_version)}
          </div>
          <div style="margin-bottom:14px;white-space:pre-wrap;font-size:13.5px;">${esc(res.release_notes || 'Yeni sürüm yayınlandı.')}</div>
          <a href="${esc(res.html_url)}" target="_blank" class="btn btn-primary btn-block btn-lg">Yeni Sürümü İndir</a>
        `;
      } else {
        body.innerHTML = `
          <div style="padding:12px;border-radius:12px;background:var(--navy-soft);color:var(--navy);font-weight:800;margin-bottom:10px;">
            Uygulamanız güncel (v${esc(res.current_version)})
          </div>
          <p style="margin:0;">${esc(res.message || 'En son sürümü kullanıyorsunuz.')}</p>
        `;
      }
    } catch (err) {
      document.getElementById('updater-body').innerHTML = `<div class="alert-error">${esc(err.message)}</div>`;
    }
  }

  // --- Init ---
  loadDemoAccounts();
  checkSession();
})();
