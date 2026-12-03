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
    normal: { label: 'Geldi (G)', short: 'G' },
    overtime: { label: 'Fazla Mesai', short: '+' },
    holiday_work: { label: 'Bayram Mesaisi', short: 'B+' },
    shortage: { label: 'Eksik Mesai', short: '-' },
    leave: { label: 'İzinli (İ)', short: 'İ' },
    excused: { label: 'Mazeretli (M)', short: 'M' },
    sick_leave: { label: 'Raporlu (R)', short: 'R' },
    absent: { label: 'Gelmedi (Y)', short: 'Y' }
  };

  const LEGEND_HTML = `
    <div class="legend-note">
      <span><b class="open-cal-badge oc-g">G</b> Geldi</span>
      <span><b class="open-cal-badge oc-lv">İ</b> İzinli</span>
      <span><b class="open-cal-badge oc-ex">M</b> Mazeretli</span>
      <span><b class="open-cal-badge oc-sk">R</b> Raporlu</span>
      <span><b class="open-cal-badge oc-ab">Y</b> Gelmedi</span>
    </div>
  `;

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
    puantaj: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
    manage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    claims: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>'
  };

  const state = {
    viewAs: null,
    workerView: 'calendar',
    user: null,
    appVersion: '2.1.0',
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
    const clean = String(name || '').replace(/\([^)]*\)/g, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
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
    if (state.viewAs === 'worker' && (!cfg.method || cfg.method === 'GET') && /^\/api\/(shifts|objections)(\?|$)/.test(url)) {
      url += (url.includes('?') ? '&' : '?') + 'as=worker';
    }
    const resp = await fetch(url, cfg);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `İstek başarısız (${resp.status})`);
    }
    return data;
  }

  // --- Modal / Sheet ---
  function isSheetOpen() {
    return !document.getElementById('sheet-backdrop').classList.contains('hidden');
  }

  function openSheet(html) {
    const bd = document.getElementById('sheet-backdrop');
    const box = document.getElementById('sheet-box');
    box.innerHTML = html;
    bd.classList.remove('hidden');
    bd.scrollTop = 0;
    document.body.classList.add('sheet-open');
    if (window.AndroidBridge && typeof window.AndroidBridge.setModalOpen === 'function') {
      window.AndroidBridge.setModalOpen(true);
    }
  }

  function closeSheet() {
    document.getElementById('sheet-backdrop').classList.add('hidden');
    document.body.classList.remove('sheet-open');
    if (window.AndroidBridge && typeof window.AndroidBridge.setModalOpen === 'function') {
      window.AndroidBridge.setModalOpen(false);
    }
  }

  function openConfirmSheet(title, message, confirmLabel, onConfirm) {
    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">${esc(title)}</h3>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <p style="margin:0 0 16px;font-size:14px;color:var(--ink-secondary);">${esc(message)}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" class="btn btn-secondary" id="cf-cancel">Vazgeç</button>
        <button type="button" class="btn btn-amber" id="cf-ok">${esc(confirmLabel)}</button>
      </div>
    `);
    document.getElementById('sh-close').onclick = closeSheet;
    document.getElementById('cf-cancel').onclick = closeSheet;
    document.getElementById('cf-ok').onclick = async () => {
      closeSheet();
      await onConfirm();
    };
  }

  window.__handleAndroidBack = () => {
    if (isSheetOpen()) {
      closeSheet();
      return true;
    }
    if (state.user && state.tab === 'manage' && state.manageSub !== 'menu') {
      state.manageSub = 'menu';
      renderManageMenu();
      return true;
    }
    return false;
  };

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
      if (!res.enabled) {
        // Canlı mod: kayıt kapalı, personeli Yönetici ekler
        const regTab = document.getElementById('auth-tab-register');
        if (regTab) regTab.classList.add('hidden');
        return;
      }
      if (!res.accounts.length) return;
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

  function resetUserState() {
    state.user = null;
    state.viewAs = null;
    state.selectedMonth = '';
    state.selectedDate = '';
    state.shiftData = null;
    state.objections = [];
    state.auditLogs = [];
    state.monthsInfo = null;
    state.workersList = [];
    state.bulkDraft = {};
    state.draftDirty = false;
    state.manageSub = 'menu';
    state.approvalsFilter = 'pending';
    state.puantajSearch = '';
    state.staffSearch = '';
    state.logSearch = '';
  }

  async function checkSession() {
    const me = await api('/api/me');
    if (!me.authenticated) {
      resetUserState();
      setStickyCta('');
      document.getElementById('app-view').classList.add('hidden');
      document.getElementById('login-view').classList.remove('hidden');
      return;
    }
    resetUserState();
    state.user = me.user;
    state.today = me.today;
    state.activeMonth = me.active_month;
    state.oldestRetainedMonth = me.oldest_retained_month;
    state.pendingCount = me.pending_objections_count || 0;
    state.overtimeRate = me.overtime_rate || state.overtimeRate;
    state.appVersion = me.app_version || '2.2.0';
    state.githubRepo = me.github_repo || 'lyldz/tasocagi-mt';
    state.selectedMonth = state.activeMonth;
    state.selectedDate = state.today.startsWith(state.selectedMonth)
      ? state.today
      : `${state.selectedMonth}-01`;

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

  // --- Hava Durumu (Ilgın / Konya — sabit konum, Open-Meteo) ---
  const WEATHER_LAT = 38.2833;
  const WEATHER_LON = 31.9167;
  const WEATHER_CACHE_KEY = 'tasocagi_weather_v1';
  const WEATHER_TTL_MS = 30 * 60 * 1000;
  const WMO_TR = {
    0: ['Açık', '☀️'], 1: ['Az bulutlu', '🌤️'], 2: ['Parçalı bulutlu', '⛅'], 3: ['Kapalı', '☁️'],
    45: ['Sisli', '🌫️'], 48: ['Kırağılı sis', '🌫️'],
    51: ['Hafif çisenti', '🌦️'], 53: ['Çisenti', '🌦️'], 55: ['Yoğun çisenti', '🌧️'],
    56: ['Dondurucu çisenti', '🌧️'], 57: ['Dondurucu çisenti', '🌧️'],
    61: ['Hafif yağmur', '🌦️'], 63: ['Yağmur', '🌧️'], 65: ['Kuvvetli yağmur', '🌧️'],
    66: ['Dondurucu yağmur', '🌧️'], 67: ['Dondurucu yağmur', '🌧️'],
    71: ['Hafif kar', '🌨️'], 73: ['Kar', '❄️'], 75: ['Yoğun kar', '❄️'], 77: ['Kar taneleri', '❄️'],
    80: ['Sağanak', '🌦️'], 81: ['Sağanak', '🌧️'], 82: ['Kuvvetli sağanak', '⛈️'],
    85: ['Kar sağanağı', '🌨️'], 86: ['Yoğun kar sağanağı', '🌨️'],
    95: ['Gök gürültülü fırtına', '⛈️'], 96: ['Dolu ihtimalli fırtına', '⛈️'], 99: ['Dolu ihtimalli fırtına', '⛈️']
  };
  const wmo = (code) => WMO_TR[code] || ['—', '🌡️'];
  const WEATHER_DAYS_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

  function readWeatherCache() {
    try {
      const c = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || 'null');
      return c && c.data && c.data.daily ? c : null;
    } catch (_) { return null; }
  }

  async function fetchWeather() {
    const cached = readWeatherCache();
    if (cached && Date.now() - cached.ts < WEATHER_TTL_MS) return { ...cached, stale: false };
    const url = 'https://api.open-meteo.com/v1/forecast'
      + `?latitude=${WEATHER_LAT}&longitude=${WEATHER_LON}`
      + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max'
      + '&timezone=Europe%2FIstanbul&forecast_days=7&wind_speed_unit=kmh';
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) throw new Error('weather http ' + res.status);
      const data = await res.json();
      if (!data || !data.daily || !data.current) throw new Error('weather payload');
      const entry = { ts: Date.now(), data };
      try { localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(entry)); } catch (_) { /* ignore */ }
      return { ...entry, stale: false };
    } catch (_) {
      if (cached) return { ...cached, stale: true };
      return null;
    }
  }

  function weatherTimeLabel(ts) {
    const d = new Date(ts);
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function weatherCardInner(w) {
    if (!w) {
      return `<div class="wx-main"><span class="wx-icon">🌡️</span>
        <div><div class="wx-title">Ilgın, Konya</div><div class="wx-sub">Hava durumu alınamadı. Dokunup tekrar deneyin.</div></div></div>`;
    }
    const c = w.data.current;
    const d = w.data.daily;
    const [desc, icon] = wmo(c.weather_code);
    return `
      <div class="wx-main">
        <span class="wx-icon">${icon}</span>
        <div>
          <div class="wx-title">Ilgın, Konya <span class="wx-temp tabular">${Math.round(c.temperature_2m)}°C</span></div>
          <div class="wx-sub">${esc(desc)} • Bugün ${Math.round(d.temperature_2m_max[0])}° / ${Math.round(d.temperature_2m_min[0])}°${w.stale ? ' • çevrimdışı' : ''}</div>
        </div>
      </div>
      <span class="wx-chev">Haftalık ›</span>`;
  }

  function openWeeklyWeatherSheet(w) {
    if (!w) return;
    const d = w.data.daily;
    const c = w.data.current;
    const rows = d.time.map((iso, i) => {
      const [desc, icon] = wmo(d.weather_code[i]);
      const [y, m, day] = iso.split('-').map(Number);
      const dow = new Date(y, m - 1, day).getDay();
      const label = i === 0 ? 'Bugün' : (i === 1 ? 'Yarın' : WEATHER_DAYS_TR[dow]);
      return `
        <div class="wx-row">
          <div class="wx-row-day"><strong>${label}</strong><span class="tabular">${pad2(day)}.${pad2(m)}</span></div>
          <div class="wx-row-ic">${icon}</div>
          <div class="wx-row-desc">${esc(desc)}<small>💧 %${Math.round(d.precipitation_probability_max[i] ?? 0)} • 💨 ${Math.round(d.wind_speed_10m_max[i] ?? 0)} km/s</small></div>
          <div class="wx-row-t tabular"><strong>${Math.round(d.temperature_2m_max[i])}°</strong> <span>${Math.round(d.temperature_2m_min[i])}°</span></div>
        </div>`;
    }).join('');
    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">Ilgın, Konya — Haftalık Hava</h3>
          <div class="header-sub">Şu an ${Math.round(c.temperature_2m)}°C • Hissedilen ${Math.round(c.apparent_temperature)}° • Nem %${Math.round(c.relative_humidity_2m)} • Rüzgâr ${Math.round(c.wind_speed_10m)} km/s</div>
        </div>
        <button type="button" class="sheet-close" id="wx-close">✕</button>
      </div>
      <div class="wx-list">${rows}</div>
      <div class="wx-foot">Kaynak: Open-Meteo • Son güncelleme ${weatherTimeLabel(w.ts)}${w.stale ? ' (çevrimdışı veri)' : ''}</div>
    `);
    document.getElementById('wx-close').onclick = closeSheet;
  }

  // Ana ekranların en üstüne hava durumu kartını ekler (tüm roller görür).
  async function mountWeather() {
    const main = document.getElementById('main-content');
    if (!main || document.getElementById('wx-card')) return;
    const card = document.createElement('button');
    card.type = 'button';
    card.id = 'wx-card';
    card.className = 'wx-card';
    card.innerHTML = '<div class="wx-main"><span class="wx-icon">🌡️</span><div><div class="wx-title">Ilgın, Konya</div><div class="wx-sub">Hava durumu yükleniyor...</div></div></div>';
    main.insertBefore(card, main.firstChild);
    let current = null;
    const load = async () => {
      current = await fetchWeather();
      if (!card.isConnected) return;
      card.innerHTML = weatherCardInner(current);
    };
    card.onclick = () => { if (current) openWeeklyWeatherSheet(current); else load(); };
    await load();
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

  // Yönetici/Çavuş: çalışanların gördüğü ekranı (kendi verisiyle) önizleme
  function inWorkerView() {
    return Boolean(state.user) && (state.user.role === 'worker' || state.viewAs === 'worker');
  }

  async function setViewAs(mode) {
    state.viewAs = mode === 'worker' ? 'worker' : null;
    state.tab = inWorkerView() ? 'home' : 'today';
    state.manageSub = 'menu';
    renderBottomNav();
    await loadCurrentTab();
  }

  function viewAsBannerHtml() {
    if (!state.user || state.user.role === 'worker' || state.viewAs !== 'worker') return '';
    return `
      <div class="card" style="padding:10px 12px;margin-bottom:12px;background:var(--navy-soft);border-color:var(--navy);display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div style="font-size:13.5px;font-weight:700;color:var(--navy);">Personel görünümündesiniz</div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-exit-view-as">Yönetici görünümüne dön</button>
      </div>`;
  }

  function bindViewAsBanner() {
    const b = document.getElementById('btn-exit-view-as');
    if (b) b.onclick = () => setViewAs(null);
  }

  function renderBottomNav() {
    const nav = document.getElementById('bottom-nav');
    nav.className = 'bottom-nav no-print';
    if (inWorkerView()) {
      nav.innerHTML = `
        <button type="button" class="bnav-item tab-home ${state.tab === 'home' ? 'active' : ''}" data-tab="home">
          <span class="bnav-icon">${ICONS.home}</span>
          <span>Takvimim</span>
        </button>
        <button type="button" class="bnav-item tab-claims ${state.tab === 'claims' ? 'active' : ''}" data-tab="claims">
          <span class="bnav-icon">${ICONS.claims}</span>
          <span>Taleplerim</span>
          ${state.pendingCount > 0 ? `<span class="bnav-badge">${state.pendingCount}</span>` : ''}
        </button>
      `;
    } else {
      const items = [
        { id: 'today', label: 'Takvim', icon: ICONS.today },
        { id: 'approvals', label: 'Onaylar', icon: ICONS.approvals, badge: state.pendingCount },
        { id: 'puantaj', label: 'Aylık Liste', icon: ICONS.puantaj },
        { id: 'manage', label: 'Ayarlar', icon: ICONS.manage }
      ];
      nav.innerHTML = items.map((it) => `
        <button type="button" class="bnav-item tab-${it.id} ${state.tab === it.id ? 'active' : ''}" data-tab="${it.id}">
          <span class="bnav-icon">${it.icon}</span>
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

  function seenKey() {
    return `tasocagi_seen_res_${state.user?.id || 0}`;
  }

  function getSeenIds() {
    try {
      return new Set(JSON.parse(localStorage.getItem(seenKey()) || '[]'));
    } catch (_) {
      return new Set();
    }
  }

  function markResolutionsSeen(ids) {
    const s = getSeenIds();
    ids.forEach((id) => s.add(Number(id)));
    try {
      localStorage.setItem(seenKey(), JSON.stringify([...s]));
    } catch (_) { /* ignore */ }
  }

  function getUnreadWorkerResolutions() {
    if (!inWorkerView()) return [];
    const seen = getSeenIds();
    return (state.objections || []).filter((o) => o.status !== 'pending' && !seen.has(Number(o.id)));
  }

  async function loadCurrentTab() {
    setStickyCta('');
    const main = document.getElementById('main-content');
    main.innerHTML = '<div class="card" style="text-align:center;color:var(--muted);padding:28px;">Yükleniyor...</div>';
    try {
      if (state.tab === 'home') {
        const [shRes, objRes] = await Promise.all([
          api(`/api/shifts?month=${encodeURIComponent(state.selectedMonth)}`),
          api('/api/objections')
        ]);
        state.shiftData = shRes;
        state.objections = objRes.objections || [];
        const unread = getUnreadWorkerResolutions().length;
        state.pendingCount = unread > 0 ? unread : state.objections.filter((o) => o.status === 'pending').length;
        renderBottomNav();
        renderWorkerHome();
      } else if (state.tab === 'claims') {
        const res = await api('/api/objections');
        state.objections = res.objections || [];
        const resolvedIds = state.objections.filter((o) => o.status !== 'pending').map((o) => o.id);
        if (resolvedIds.length) markResolutionsSeen(resolvedIds);
        state.pendingCount = state.objections.filter((o) => o.status === 'pending').length;
        renderBottomNav();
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
      'Taş Ocağı',
      '',
      `<div class="month-inline-nav">
        <button type="button" id="m-prev-mo" title="Önceki ay">‹</button>
        <span>${esc(fmtMonthTr(state.selectedMonth))}</span>
        <button type="button" id="m-next-mo" title="Sonraki ay">›</button>
      </div>`
    );

    document.getElementById('m-prev-mo').onclick = async () => {
      state.selectedMonth = shiftMonth(state.selectedMonth, -1);
      state.selectedDate = state.today.startsWith(state.selectedMonth) ? state.today : `${state.selectedMonth}-01`;
      await loadCurrentTab();
    };
    document.getElementById('m-next-mo').onclick = async () => {
      state.selectedMonth = shiftMonth(state.selectedMonth, 1);
      state.selectedDate = state.today.startsWith(state.selectedMonth) ? state.today : `${state.selectedMonth}-01`;
      await loadCurrentTab();
    };

    const totalDays = daysInMonth(state.selectedMonth);
    const offset = firstWeekdayMondayIndex(state.selectedMonth);
    const [yr, mo] = state.selectedMonth.split('-');
    let calCells = '';
    for (let i = 0; i < offset; i++) calCells += '<div class="mini-cal-cell empty"></div>';
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${yr}-${mo}-${pad2(d)}`;
      const ds = byDate[iso] || [];
      const hasOt = ds.some((x) => Number(x.overtime_hours || 0) > 0);
      const hasPresent = ds.some((x) => isPresentStatus(x.status));
      const dotCls = hasOt ? 'dot-overtime' : (hasPresent ? 'dot-normal' : '');
      calCells += `
        <button type="button" class="mini-cal-cell ${iso === state.selectedDate ? 'selected' : ''} ${iso === state.today ? 'today' : ''}" data-iso="${iso}">
          <span class="tabular">${d}</span>
          <span class="cal-dot ${dotCls}"></span>
        </button>
      `;
    }

    const isTodaySel = state.selectedDate === state.today;
    const dayTitle = `${fmtDayShortTr(state.selectedDate)}${isTodaySel ? ' (Bugün)' : ''}`;
    const missingCount = workers.filter((w) => state.bulkDraft[w.id]?.status === 'none').length;

    const reminderHtml = (!closed && isTodaySel && missingCount > 0 && !state.reminderDismissed)
      ? `
        <div class="daily-reminder">
          <div class="daily-reminder-title">Günlük Yoklama Hatırlatması</div>
          <div class="daily-reminder-sub">
            Bugün (${esc(fmtDayShortTr(state.today))}) için <strong>${missingCount} personel</strong> için Geldi (G), İzin (İ), Mazeret (M) veya Rapor (R) girişi yapılmadı.
          </div>
          <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-amber btn-sm" id="btn-filter-missing">
              ${state.onlyMissingToday ? 'Tümünü Göster' : `Eksikleri Göster (${missingCount})`}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-dismiss-rem">Kapat</button>
          </div>
        </div>
      `
      : '';

    const main = document.getElementById('main-content');
    main.innerHTML = `
      ${reminderHtml}

      <section class="card" style="padding:12px 12px 6px;">
        <div class="mini-cal-weekdays">${WEEKDAYS_TR.map((w) => `<div class="mini-cal-wd">${w}</div>`).join('')}</div>
        <div class="mini-cal-grid" id="mgr-open-cal">${calCells}</div>
        ${LEGEND_HTML}
      </section>

      <div class="today-bar">
        <div class="today-count tabular" id="today-present-count">${esc(dayTitle)} • 0/${workers.length}</div>
        ${!closed
          ? `<button type="button" class="btn btn-emerald-soft btn-sm" id="btn-mark-all">Tümünü Geldi (G)</button>`
          : `<span class="status-badge badge-closed">Ay Kilitli</span>`
        }
      </div>

      <div id="today-worker-list" class="worker-list"></div>
    `;
    mountWeather();

    const fltBtn = document.getElementById('btn-filter-missing');
    if (fltBtn) {
      fltBtn.onclick = () => {
        state.onlyMissingToday = !state.onlyMissingToday;
        renderManagerToday();
      };
    }
    const disBtn = document.getElementById('btn-dismiss-rem');
    if (disBtn) {
      disBtn.onclick = () => {
        state.reminderDismissed = true;
        state.onlyMissingToday = false;
        renderManagerToday();
      };
    }

    document.querySelectorAll('#mgr-open-cal .mini-cal-cell[data-iso]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.onlyMissingToday = false;
        selectManagerDate(btn.dataset.iso);
      });
    });

    const markAll = document.getElementById('btn-mark-all');
    if (markAll) {
      markAll.onclick = async () => {
        markAll.disabled = true;
        const entries = workers
          .filter((w) => state.bulkDraft[w.id].status === 'none')
          .map((w) => ({ user_id: w.id, status: 'normal', overtime_hours: 0, note: '' }));
        if (!entries.length) {
          showToast('Tüm personel için kayıt zaten girilmiş.', '');
          markAll.disabled = false;
          return;
        }
        try {
          await api('/api/shifts/bulk', {
            method: 'POST',
            body: { work_date: state.selectedDate, entries }
          });
          state.onlyMissingToday = false;
          showToast(`${entries.length} personel Geldi (G) olarak kaydedildi.`, 'success');
          await loadCurrentTab();
        } catch (err) {
          showToast(err.message, 'error');
          markAll.disabled = false;
        }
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
    setStickyCta('');
    const presentCount = workers.filter((w) => isPresentStatus(state.bulkDraft[w.id]?.status)).length;
    const isTodaySel = state.selectedDate === state.today;
    const dayTitle = `${fmtDayShortTr(state.selectedDate)}${isTodaySel ? ' (Bugün)' : ''}`;
    const countEl = document.getElementById('today-present-count');
    if (countEl) countEl.textContent = `${dayTitle} • ${presentCount}/${workers.length}`;

    const visibleWorkers = (state.onlyMissingToday && isTodaySel)
      ? workers.filter((w) => state.bulkDraft[w.id]?.status === 'none')
      : workers;

    const list = document.getElementById('today-worker-list');
    list.innerHTML = visibleWorkers.map((w) => {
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
        pillText = 'İzin (İ)';
        pillCls = 'has-leave';
      } else if (d.status === 'excused') {
        pillText = 'Mazeret (M)';
        pillCls = 'has-excused';
      } else if (d.status === 'sick_leave') {
        pillText = 'Rapor (R)';
        pillCls = 'has-sick';
      } else if (d.status === 'absent') {
        pillText = 'Yok (Y)';
        pillCls = 'has-absent';
      }

      const off = !on && d.status !== 'none';   // İzin / Mazeret / Rapor / Yok => "Gelmedi"
      const ABS = [['leave', 'İzin'], ['excused', 'Mazeret'], ['sick_leave', 'Rapor'], ['absent', 'Yok']];
      return `
        <div class="worker-card ${off ? 'is-off' : ''}" data-uid="${w.id}">
          <div class="worker-card-info" data-act="sheet">
            <div class="worker-card-name">${esc(w.full_name)} ${renderEmpDot(w)}</div>
            <div class="worker-card-sub">${esc(w.title)}${d.note ? ` • ${esc(d.note)}` : ''}</div>
          </div>
          ${!closed ? `
            <div class="worker-card-actions">
              <button type="button" class="geldi-toggle ${on ? 'on' : ''} ${off ? 'off-red' : ''}" data-act="toggle" aria-pressed="${on}">
                <span>${off ? 'Gelmedi' : 'Geldi'}</span>
                <span class="knob"></span>
              </button>
              ${off ? '' : `<button type="button" class="ot-pill-btn tabular ${pillCls}" data-act="sheet">${pillText}</button>`}
            </div>
            ${off ? `
              <div class="absence-row" role="group" aria-label="Gelmeme nedeni">
                ${ABS.map(([k, label]) => `<button type="button" class="absence-chip abs-${k} ${d.status === k ? 'sel' : ''}" data-act="absence" data-status="${k}">${label}</button>`).join('')}
              </div>` : ''}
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
        const toggleBtn = card.querySelector('[data-act="toggle"]');
        toggleBtn.addEventListener('click', async () => {
          toggleBtn.disabled = true;
          const cur = state.bulkDraft[uid];
          try {
            if (isPresentStatus(cur.status)) {
              // Geldi -> Gelmedi: varsayılan "Yok", sebep aşağıdaki seçeneklerden seçilir
              await api('/api/shifts', {
                method: 'POST',
                body: { user_id: uid, work_date: state.selectedDate, status: 'absent', overtime_hours: 0, note: cur.note || '' }
              });
              state.bulkDraft[uid] = { status: 'absent', overtime_hours: 0, note: cur.note || '' };
            } else {
              await api('/api/shifts', {
                method: 'POST',
                body: { user_id: uid, work_date: state.selectedDate, status: 'normal', overtime_hours: 0, note: cur.note || '' }
              });
              state.bulkDraft[uid] = { status: 'normal', overtime_hours: 0, note: cur.note || '' };
            }
            state.shiftData = await api(`/api/shifts?month=${encodeURIComponent(state.selectedMonth)}`);
            renderManagerToday();
          } catch (err) {
            showToast(err.message, 'error');
            toggleBtn.disabled = false;
          }
        });
        const ABS_LABEL = { leave: 'İzin', excused: 'Mazeret', sick_leave: 'Rapor', absent: 'Yok' };
        const saveAbsenceDays = async (status, days, btn) => {
          const note = state.bulkDraft[uid].note || '';
          let done = 0;
          try {
            for (let i = 0; i < days; i++) {
              await api('/api/shifts', {
                method: 'POST',
                body: { user_id: uid, work_date: addDaysIso(state.selectedDate, i), status, overtime_hours: 0, note }
              });
              done++;
              if (btn) btn.textContent = `${done}/${days}`;
            }
            showToast(`${worker.full_name}: ${done} gün ${ABS_LABEL[status]} işlendi`, 'success');
          } catch (err) {
            showToast(done ? `${done} gün işlendi, sonra durdu: ${err.message}` : err.message, 'error');
          }
          state.bulkDraft[uid] = { status: done ? status : state.bulkDraft[uid].status, overtime_hours: 0, note };
          state.shiftData = await api(`/api/shifts?month=${encodeURIComponent(state.selectedMonth)}`);
          renderManagerToday();
        };

        const QUICK_DAYS = { leave: [7, 10, 14], excused: [1, 2], sick_leave: [5, 10, 15, 30] };
        const openDaysBox = (status) => {
          card.querySelectorAll('[data-act="absence"]').forEach((c) => c.classList.toggle('sel', c.dataset.status === status));
          card.querySelector('.absence-days')?.remove();
          const box = document.createElement('div');
          box.className = 'absence-days';
          box.innerHTML = `
            <div class="ad-label">Kaç gün ${ABS_LABEL[status]}?</div>
            <div class="ad-ctl">
              <button type="button" class="ad-step" data-d="-1" aria-label="Azalt">−</button>
              <input type="number" class="ad-input tabular" inputmode="numeric" min="1" max="366" value="1" aria-label="Gün sayısı" />
              <button type="button" class="ad-step" data-d="1" aria-label="Artır">+</button>
              <button type="button" class="btn btn-primary ad-apply">Uygula</button>
            </div>
            ${(QUICK_DAYS[status] || []).length ? `<div class="ad-quick">${QUICK_DAYS[status].map((n) => `<button type="button" class="ad-q" data-n="${n}">${n} gün</button>`).join('')}</div>` : ''}
            <div class="ad-range"></div>`;
          card.appendChild(box);
          const input = box.querySelector('.ad-input');
          const range = box.querySelector('.ad-range');
          const read = () => Math.max(1, Math.min(366, parseInt(input.value, 10) || 1));
          const refresh = () => {
            const n = read();
            range.textContent = n === 1
              ? fmtDayShortTr(state.selectedDate)
              : `${fmtDayShortTr(state.selectedDate)} → ${fmtDayShortTr(addDaysIso(state.selectedDate, n - 1))} (${n} gün)`;
          };
          box.querySelectorAll('.ad-step').forEach((btn) => {
            btn.onclick = () => { input.value = Math.max(1, Math.min(366, read() + Number(btn.dataset.d))); refresh(); };
          });
          box.querySelectorAll('.ad-q').forEach((btn) => {
            btn.onclick = () => { input.value = btn.dataset.n; refresh(); };
          });
          input.addEventListener('input', refresh);
          input.addEventListener('focus', () => input.select());
          box.querySelector('.ad-apply').onclick = async (ev) => {
            ev.target.disabled = true;
            await saveAbsenceDays(status, read(), ev.target);
          };
          refresh();
          input.focus();
        };

        card.querySelectorAll('[data-act="absence"]').forEach((chip) => {
          chip.addEventListener('click', async () => {
            const status = chip.dataset.status;
            if (status !== 'absent') { openDaysBox(status); return; }   // İzin / Mazeret / Rapor: gün sayısı sor
            card.querySelector('.absence-days')?.remove();
            if (state.bulkDraft[uid].status === 'absent') return;
            card.querySelectorAll('[data-act="absence"]').forEach((c) => { c.disabled = true; });
            await saveAbsenceDays('absent', 1);
          });
        });
        card.querySelectorAll('[data-act="sheet"]').forEach((el) => {
          el.addEventListener('click', () => {
            openQuickShiftSheet(worker, state.selectedDate, state.bulkDraft[uid], async () => {
              state.shiftData = await api(`/api/shifts?month=${encodeURIComponent(state.selectedMonth)}`);
              renderManagerToday();
            }, true);
          });
        });
      });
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
    else if (existing?.status === 'excused') statusGroup = 'excused';
    else if (existing?.status === 'sick_leave') statusGroup = 'sick_leave';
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
            <span class="sheet-section-label">Durum (Yalnızca Yönetici / Çavuş)</span>
          </div>
          <div class="status-grid-5">
            <button type="button" class="status-choice-btn ${statusGroup === 'present' ? 'active-g' : ''}" data-sg="present"><b>G</b><span>Geldi</span></button>
            <button type="button" class="status-choice-btn ${statusGroup === 'leave' ? 'active-i' : ''}" data-sg="leave"><b>İ</b><span>İzin</span></button>
            <button type="button" class="status-choice-btn ${statusGroup === 'excused' ? 'active-m' : ''}" data-sg="excused"><b>M</b><span>Mazeret</span></button>
            <button type="button" class="status-choice-btn ${statusGroup === 'sick_leave' ? 'active-r' : ''}" data-sg="sick_leave"><b>R</b><span>Rapor</span></button>
            <button type="button" class="status-choice-btn ${statusGroup === 'absent' ? 'active-y' : ''}" data-sg="absent"><b>Y</b><span>Yok</span></button>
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
        } else if (statusGroup === 'excused') {
          finalStatus = 'excused';
        } else if (statusGroup === 'sick_leave') {
          finalStatus = 'sick_leave';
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
        <div style="margin-top:6px;font-size:12px;color:var(--muted);">
          Mevcut Kayıt: <strong>${esc(o.current_shift_status ? `${STATUS_META[o.current_shift_status]?.label || o.current_shift_status}${o.current_shift_hours ? ` (${o.current_shift_hours > 0 ? '+' : ''}${fmtHours(o.current_shift_hours)} sa)` : ''}` : 'Kayıt yok')}</strong>
        </div>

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
          <h3 class="sheet-title">${isApprove ? 'Onayla ve İşle' : 'Mesaiyi Reddet'}</h3>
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
              <label class="form-label">Onaylanan Saat (Zorunlu)</label>
              <input type="number" step="0.5" min="0.5" max="24" id="res-hours" class="input tabular" value="${defHours}" required />
            </div>
          </div>
        ` : `
          <div style="padding:10px 12px;border-radius:10px;background:var(--rose-soft);color:var(--rose-ink);font-size:12.5px;font-weight:700;margin-bottom:12px;">
            Red gerekçeniz personele bildirim olarak geri düşecektir.
          </div>
        `}
        <div class="form-group">
          <label class="form-label">${isApprove ? 'Onay Açıklaması' : 'Red Gerekçesi (Zorunlu — en az 5 karakter)'}</label>
          <textarea id="res-note" class="textarea" minlength="5" placeholder="${isApprove ? 'Örn: Ortak kararla onaylandı.' : 'Örn: Bu tarihte mesai kaydı bulunmuyor, saati kontrol edip tekrar gönderin.'}" required></textarea>
        </div>
        <button type="submit" class="btn ${isApprove ? 'btn-emerald' : 'btn-danger'} btn-block btn-lg">
          ${isApprove ? 'Onayla ve Takvime İşle' : 'Reddet ve Personele Bildir'}
        </button>
      </form>
    `);

    document.getElementById('sh-close').onclick = closeSheet;
    document.getElementById('resolve-form').onsubmit = async (e) => {
      e.preventDefault();
      const note = document.getElementById('res-note').value.trim();
      if (!isApprove && note.length < 5) {
        showToast('Red verirken en az 5 karakterlik açıklama girmek zorunludur.', 'error');
        return;
      }
      try {
        await api(`/api/objections/${obj.id}/resolve`, {
          method: 'POST',
          body: {
            decision,
            apply_shift: isApprove,
            shift_status: isApprove ? document.getElementById('res-status').value : undefined,
            shift_overtime_hours: isApprove ? document.getElementById('res-hours').value : undefined,
            resolution_note: note
          }
        });
        closeSheet();
        showToast(isApprove ? 'Onaylandı ve personele bildirildi.' : 'Reddedildi ve personele bildirim gönderildi.', 'success');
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
      'Aylık Mesai Listesi',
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

    const sorted = [...summary].sort((a, b) => Number(b.net_overtime_hours || 0) - Number(a.net_overtime_hours || 0));

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="card" style="padding:14px;">
        <div style="text-align:center;font-size:14.5px;font-weight:700;color:var(--ink);margin-bottom:12px;">
          Toplam: <strong class="tabular" style="color:var(--navy);">${fmtHours(totalOt)} sa</strong> <span style="color:var(--muted);">(${workers.length} kişi)</span>
        </div>
        <div class="export-row">
          <button type="button" class="export-pill export-wa" id="btn-wa-share">WhatsApp</button>
          <button type="button" class="export-pill export-docx" id="btn-word-share">Word</button>
          <button type="button" class="export-pill export-xlsx" id="btn-excel-share">Excel</button>
        </div>
      </div>

      <div class="monthly-table-card" id="puantaj-list">
        <div class="monthly-table-head">
          <span>Personel</span>
          <span style="text-align:center;">Gün</span>
          <span style="text-align:right;">Mesai</span>
          <span></span>
        </div>
        ${sorted.map((r) => {
          const net = Number(r.net_overtime_hours || 0);
          const badgeCls = net > 0 ? '' : (net < 0 ? 'neg' : 'zero');
          const badgeTxt = net > 0 ? `+${fmtHours(net)} sa` : (net < 0 ? `${fmtHours(net)} sa` : '0 sa');
          return `
            <div class="monthly-table-row" data-uid="${r.user_id}">
              <div style="min-width:0;overflow:hidden;">
                <div class="worker-card-name" style="font-size:13.5px;"><span class="name-text">${esc(r.full_name)}</span>${renderEmpDot(r)}</div>
              </div>
              <span class="tabular" style="text-align:center;font-size:13px;font-weight:700;color:var(--ink-secondary);">${r.days_worked} gün</span>
              <span style="text-align:right;"><span class="ot-badge tabular ${badgeCls}">${badgeTxt}</span></span>
              <span class="chevron" style="text-align:right;">›</span>
            </div>
          `;
        }).join('')}
      </div>
    `;

    document.getElementById('btn-wa-share').onclick = () => shareWhatsAppSummary(sorted);
    document.getElementById('btn-word-share').onclick = () => exportOrShareDoc(sorted, workers);
    document.getElementById('btn-excel-share').onclick = () => exportOrShareExcel(sorted, workers);

    document.querySelectorAll('#puantaj-list .monthly-table-row').forEach((row) => {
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
    const rate = state.overtimeRate || { hourly_rate: 250, holiday_multiplier: 2 };
    const estTl = rowSum.estimated_gross_tl != null
      ? rowSum.estimated_gross_tl
      : Math.max(0, Number(rowSum.net_overtime_hours || 0)) * Number(rate.hourly_rate || 250);

    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">${esc(worker.full_name)}</h3>
          <div class="sheet-sub">${esc(worker.title || '')} • ${esc(fmtMonthTr(state.selectedMonth))}</div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:12px;text-align:center;">
        <div style="padding:8px 4px;border-radius:10px;background:var(--surface-soft);">
          <div style="font-size:11px;color:var(--muted);font-weight:700;">Çalışılan</div>
          <div class="tabular" style="font-size:15px;font-weight:800;color:var(--ink);">${rowSum.days_worked} gün</div>
        </div>
        <div style="padding:8px 4px;border-radius:10px;background:var(--amber-soft);">
          <div style="font-size:11px;color:var(--amber-ink);font-weight:700;">Net Mesai</div>
          <div class="tabular" style="font-size:15px;font-weight:800;color:var(--amber-ink);">${rowSum.net_overtime_hours >= 0 ? '+' : ''}${fmtHours(rowSum.net_overtime_hours)} sa</div>
        </div>
        <div style="padding:8px 4px;border-radius:10px;background:var(--navy-soft);">
          <div style="font-size:11px;color:var(--navy);font-weight:700;">Tahmini</div>
          <div class="tabular" style="font-size:14px;font-weight:800;color:var(--navy);">${fmtTL(estTl)}</div>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;font-size:12px;color:var(--muted);flex-wrap:wrap;">
        <span class="tabular">İzin(İ): <strong>${rowSum.leave_days || 0}</strong> • Mazeret(M): <strong>${rowSum.excused_days || 0}</strong> • Rapor(R): <strong>${rowSum.sick_days || 0}</strong> • Yok(Y): <strong>${rowSum.absent_days || 0}</strong></span>
        ${!closed ? '<button type="button" class="btn btn-primary btn-sm" id="btn-add-worker-day">+ Gün Ekle</button>' : ''}
      </div>

      <div class="worker-list" style="margin-bottom:4px;">
        ${wShifts.length === 0
          ? '<div style="text-align:center;color:var(--muted);padding:18px;">Bu ay kayıtlı gün yok.</div>'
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
      const addDayBtn = document.getElementById('btn-add-worker-day');
      if (addDayBtn) {
        addDayBtn.onclick = () => {
          const defDate = state.today.startsWith(state.selectedMonth) ? state.today : `${state.selectedMonth}-01`;
          const ex = wShifts.find((x) => x.work_date === defDate);
          openQuickShiftSheet(worker, defDate, ex, () => loadCurrentTab(), true);
        };
      }
      document.querySelectorAll('#sheet-box .puantaj-row[data-date]').forEach((row) => {
        row.onclick = () => {
          const dt = row.dataset.date;
          const ex = wShifts.find((x) => x.work_date === dt);
          openQuickShiftSheet(worker, dt, ex, () => loadCurrentTab(), true);
        };
      });
    }
  }

  function buildShareText(summary) {
    const month = state.selectedMonth;
    const totalOt = summary.reduce((acc, r) => acc + Number(r.net_overtime_hours || 0), 0);
    const activeRows = summary.filter((r) => Number(r.net_overtime_hours || 0) !== 0 || Number(r.days_worked || 0) > 0);
    const lines = [
      `*Ilgın Belediyesi Fen İşleri — Taş Ocağı Aylık Mesai Listesi (${fmtMonthTr(month)})*`,
      `Toplam Fazla Mesai: *${fmtHours(totalOt)} saat*`,
      '',
      ...(activeRows.length
        ? activeRows.map((r, i) => `${i + 1}. ${r.full_name} — ${r.days_worked} gün | ${r.net_overtime_hours > 0 ? '+' : ''}${fmtHours(r.net_overtime_hours)} sa`)
        : ['Bu ay için henüz mesai kaydı bulunmuyor.'])
    ];
    return lines.join('\n');
  }

  async function shareWhatsAppSummary(summary) {
    const shareText = buildShareText(summary);
    if (window.AndroidBridge && typeof window.AndroidBridge.shareText === 'function') {
      window.AndroidBridge.shareText(shareText, true);
      return;
    }
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Taş Ocağı Mesai Listesi (${fmtMonthTr(state.selectedMonth)})`,
          text: shareText
        });
        return;
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank');
    } catch (err) {
      if (err.name !== 'AbortError') showToast('WhatsApp paylaşımı açılamadı.', 'error');
    }
  }

  function exportOrShareDoc(summary, workers) {
    const month = state.selectedMonth;
    if (window.location.protocol !== 'file:') {
      window.location.href = `/api/months/${encodeURIComponent(month)}/export.docx`;
      return;
    }
    const wMap = {};
    workers.forEach((w) => { wMap[w.id] = w; });
    const rowsHtml = summary.map((r, i) => {
      const w = wMap[r.user_id] || {};
      return `<tr><td>${i + 1}</td><td>${esc(w.tc_no || w.tc_masked || '')}</td><td>${esc(r.full_name)}</td><td>${esc(r.title || '')}</td><td>${r.days_worked}</td><td>${fmtHours(r.overtime_hours)}</td><td>${fmtHours(r.shortage_hours)}</td><td><b>${fmtHours(r.net_overtime_hours)}</b></td></tr>`;
    }).join('');
    const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif}table{border-collapse:collapse;width:100%}th,td{border:1px solid #333;padding:6px;font-size:12px}th{background:#EBF3FA}</style></head><body><h3>Ilgın Belediyesi Fen İşleri — Taş Ocağı Mesai Listesi (${esc(fmtMonthTr(month))})</h3><table><thead><tr><th>#</th><th>TC Kimlik No</th><th>Ad Soyad</th><th>Görevi</th><th>Gün</th><th>Fazla (sa)</th><th>Eksik (sa)</th><th>Net (sa)</th></tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;
    const fileName = `ilgin-tasocagi-mesai-${month}.doc`;
    if (window.AndroidBridge && typeof window.AndroidBridge.shareFileContent === 'function') {
      window.AndroidBridge.shareFileContent(fileName, 'application/msword', htmlDoc, buildShareText(summary));
      return;
    }
    const blob = new Blob([htmlDoc], { type: 'application/msword;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
  }

  function exportOrShareExcel(summary, workers) {
    const month = state.selectedMonth;
    if (window.location.protocol !== 'file:') {
      window.location.href = `/api/months/${encodeURIComponent(month)}/export.xlsx`;
      return;
    }
    const wMap = {};
    workers.forEach((w) => { wMap[w.id] = w; });
    const header = ['#', 'TC Kimlik No', 'Ad Soyad', 'Görevi', 'Çalışılan Gün', 'Fazla Mesai (sa)', 'Eksik (sa)', 'Net Mesai (sa)'].join(';');
    const lines = summary.map((r, i) => {
      const w = wMap[r.user_id] || {};
      return [i + 1, w.tc_no || w.tc_masked || '', r.full_name, r.title || '', r.days_worked, fmtHours(r.overtime_hours), fmtHours(r.shortage_hours), fmtHours(r.net_overtime_hours)]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';');
    });
    const csvContent = '\uFEFF' + [header, ...lines].join('\r\n');
    const fileName = `ilgin-tasocagi-mesai-${month}.csv`;
    if (window.AndroidBridge && typeof window.AndroidBridge.shareFileContent === 'function') {
      window.AndroidBridge.shareFileContent(fileName, 'text/csv', csvContent, buildShareText(summary));
      return;
    }
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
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
          <div class="puantaj-row" data-uid="${u.id}" style="${u.active ? '' : 'opacity:0.65;'}">
            <div class="worker-card-info">
              <div class="worker-card-name">${esc(u.full_name)} ${renderEmpDot(u)} ${u.active ? '' : '<span class="status-badge badge-closed" style="margin-left:6px;">Pasif</span>'}</div>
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
      document.getElementById('btn-close-month').onclick = () => {
        openConfirmSheet(
          'Ay Sonu Kesimi',
          `${fmtMonthTr(m.active_month)} ayını kesip kilitlemek ve yeni aya geçmek istediğinize emin misiniz?`,
          'Evet, Kes ve Kilitle',
          async () => {
            try {
              const res = await api(`/api/months/${encodeURIComponent(m.active_month)}/close`, { method: 'POST', body: {} });
              state.activeMonth = res.next_month;
              state.selectedMonth = res.next_month;
              showToast(`${fmtMonthTr(m.active_month)} kesildi. Yeni ay: ${fmtMonthTr(res.next_month)}`, 'success');
              await loadManageTab();
            } catch (err) {
              showToast(err.message, 'error');
            }
          }
        );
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
  // Personel ekranı: harf yerine okunur kelimeler
  function workerStatusInfo(sh) {
    const h = fmtHours(sh.overtime_hours);
    switch (sh.status) {
      case 'normal': return { cls: 'oc-g', short: 'Geldi', long: 'Geldi' };
      case 'overtime': return { cls: 'oc-ot', short: `+${h} sa`, long: `Mesai +${h} sa` };
      case 'holiday_work': return { cls: 'oc-hol', short: `+${h} sa`, long: `Bayram +${h} sa` };
      case 'shortage': return { cls: 'oc-ab', short: `${h} sa`, long: `Eksik ${h} sa` };
      case 'leave': return { cls: 'oc-lv', short: 'İzin', long: 'İzinli' };
      case 'excused': return { cls: 'oc-ex', short: 'Mazeret', long: 'Mazeretli' };
      case 'sick_leave': return { cls: 'oc-sk', short: 'Rapor', long: 'Raporlu' };
      case 'absent': return { cls: 'oc-ab', short: 'Yok', long: 'Gelmedi' };
      default: return { cls: 'oc-g', short: '', long: sh.status };
    }
  }

  const WORKER_LEGEND_HTML = `
    <div class="wk-legend">
      <span><i class="wk-dot oc-g"></i>Geldi</span>
      <span><i class="wk-dot oc-ot"></i>Fazla mesai (+saat)</span>
      <span><i class="wk-dot oc-lv"></i>İzin</span>
      <span><i class="wk-dot oc-ex"></i>Mazeret</span>
      <span><i class="wk-dot oc-sk"></i>Rapor</span>
      <span><i class="wk-dot oc-ab"></i>Gelmedi</span>
    </div>`;

  function workerListHtml(shiftsByDate, totalDays, yr, mo) {
    const rows = [];
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${yr}-${mo}-${pad2(d)}`;
      const sh = shiftsByDate[iso];
      if (!sh) continue;
      const info = workerStatusInfo(sh);
      rows.push(`
        <button type="button" class="wk-row" data-iso="${iso}">
          <span class="wk-row-date">${esc(fmtDateWithWeekdayTr(iso))}</span>
          <span class="wk-row-status ${info.cls}">${esc(info.long)}</span>
        </button>`);
    }
    return rows.length
      ? `<div class="wk-list">${rows.join('')}</div>`
      : '<div style="text-align:center;padding:24px 8px;color:var(--muted);font-size:15px;">Bu ay için kayıt yok.</div>';
  }

  // Personel: bu ayın toplam mesai özeti (takvimin altında büyük kart)
  function workerOvertimeCardHtml(s, data) {
    const net = Number(s.net_overtime_hours || 0);
    const normal = Number(s.normal_overtime_hours || 0);
    const holiday = Number(s.holiday_overtime_hours || 0);
    const shortage = Number(s.shortage_hours || 0);
    const mult = Number((data.overtime_rate || state.overtimeRate || {}).holiday_multiplier || 2);
    const monthName = fmtMonthTr(state.selectedMonth);
    const headline = net > 0
      ? `<div class="tabular" style="font-size:34px;font-weight:800;color:var(--amber-ink);line-height:1.1;">+${fmtHours(net)} <span style="font-size:18px;">saat</span></div>`
      : net < 0
        ? `<div class="tabular" style="font-size:34px;font-weight:800;color:var(--rose-ink);line-height:1.1;">${fmtHours(net)} <span style="font-size:18px;">saat</span></div>`
        : `<div style="font-size:17px;font-weight:700;color:var(--ink);">Bu ay henüz fazla mesainiz yok</div>`;
    const money = Number(s.estimated_gross_tl || 0) > 0
      ? `<div class="tabular" style="margin-top:4px;font-size:14px;color:var(--muted);">Tahmini brüt: <strong>${esc(fmtTL(s.estimated_gross_tl))}</strong></div>`
      : '';
    const cell = (label, val) => `
      <div style="flex:1;text-align:center;">
        <div class="tabular" style="font-size:17px;font-weight:800;color:var(--ink);">${val}</div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${label}</div>
      </div>`;
    return `
      <section class="card" style="padding:16px 14px;margin-top:12px;text-align:center;">
        <div style="font-size:12.5px;font-weight:700;color:var(--muted);margin-bottom:6px;">${esc(monthName)} • Toplam Fazla Mesai</div>
        ${headline}
        ${money}
        <div style="display:flex;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
          ${cell('Normal mesai', `${fmtHours(normal)} sa`)}
          ${cell(`Bayram (${mult}x)`, `${fmtHours(holiday)} sa`)}
          ${cell('Eksik', `${fmtHours(shortage)} sa`)}
        </div>
      </section>`;
  }

  function renderWorkerHome() {
    const data = state.shiftData;
    const s = data.my_summary;
    const rate = data.overtime_rate || state.overtimeRate;
    const closed = data.month_closed;

    const netOt = Number(s.net_overtime_hours || 0);
    const pillSummary = netOt > 0
      ? `+${fmtHours(netOt)} sa • ${fmtTL(s.estimated_gross_tl)}`
      : netOt < 0
        ? `${fmtHours(netOt)} sa`
        : `0 sa • 0 ₺`;

    const cleanWorkerName = String(state.user.full_name || '').replace(/\([^)]*\)/g, '').trim() || state.user.full_name;
    renderHeader(
      cleanWorkerName,
      state.user.role_label || 'Personel',
      `<span class="summary-pill-amber tabular">${esc(pillSummary)}</span>`
    );

    const shiftsByDate = {};
    (data.shifts || []).forEach((sh) => { shiftsByDate[sh.work_date] = sh; });

    const totalDays = daysInMonth(state.selectedMonth);
    const offset = firstWeekdayMondayIndex(state.selectedMonth);
    const [yr, mo] = state.selectedMonth.split('-');

    let cells = '';
    for (let i = 0; i < offset; i++) cells += '<div class="open-cal-cell empty"></div>';
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${yr}-${mo}-${pad2(d)}`;
      const sh = shiftsByDate[iso];
      const badgeHtml = sh ? `<span class="open-cal-badge ${workerStatusInfo(sh).cls} tabular">${esc(workerStatusInfo(sh).short)}</span>` : '';
      cells += `
        <button type="button" class="open-cal-cell ${iso === state.selectedDate ? 'selected' : ''} ${iso === state.today ? 'today' : ''}" data-iso="${iso}">
          <span class="oc-num tabular">${d}</span>
          ${badgeHtml}
        </button>
      `;
    }

    const unreadAlerts = getUnreadWorkerResolutions();
    const alertsHtml = unreadAlerts.map((o) => {
      const isRej = o.status === 'rejected';
      return `
        <div class="obj-card ${esc(o.status)}" style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong style="font-size:14px;color:${isRej ? 'var(--rose-ink)' : 'var(--emerald-ink)'};">
              ${isRej ? 'Mesai Talebiniz Reddedildi' : 'Mesai Talebiniz Onaylandı'}
            </strong>
            <span class="tabular" style="font-size:12px;color:var(--muted);">${esc(fmtDayShortTr(o.work_date))} ${o.requested_hours ? `(+${fmtHours(o.requested_hours)} sa)` : ''}</span>
          </div>
          <div style="margin-top:6px;font-size:13.5px;color:var(--ink);">
            <strong>${esc(o.resolved_by_name || 'Yönetici')}:</strong> ${esc(o.resolution_note || (isRej ? 'Reddedildi.' : 'Onaylandı.'))}
          </div>
          <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
            ${isRej ? `<button type="button" class="btn btn-amber btn-sm btn-alert-resubmit" data-id="${o.id}" data-date="${esc(o.work_date)}" data-hr="${o.requested_hours || 2}">Düzeltip Tekrar Gönder</button>` : ''}
            <button type="button" class="btn btn-secondary btn-sm btn-alert-seen" data-id="${o.id}">Gördüm</button>
          </div>
        </div>
      `;
    }).join('');

    const main = document.getElementById('main-content');
    main.innerHTML = `
      ${viewAsBannerHtml()}
      ${alertsHtml}

      <section class="card" style="padding:14px 12px 8px;">
        <div class="mini-cal-head">
          <button type="button" class="mini-cal-arrow" id="w-prev-mo">‹</button>
          <div class="mini-cal-title">${esc(fmtMonthTr(state.selectedMonth))}</div>
          <button type="button" class="mini-cal-arrow" id="w-next-mo">›</button>
        </div>
        <div class="wk-toggle">
          <button type="button" class="wk-toggle-btn ${state.workerView === 'calendar' ? 'active' : ''}" id="wk-view-cal">Takvim</button>
          <button type="button" class="wk-toggle-btn ${state.workerView === 'list' ? 'active' : ''}" id="wk-view-list">Liste</button>
        </div>
        ${state.workerView === 'list'
          ? workerListHtml(shiftsByDate, totalDays, yr, mo)
          : `<div class="mini-cal-weekdays">${WEEKDAYS_TR.map((w) => `<div class="mini-cal-wd">${w}</div>`).join('')}</div>
        <div class="open-cal-grid wk-cal" id="worker-cal-grid">${cells}</div>
        ${WORKER_LEGEND_HTML}`}
      </section>

      ${workerOvertimeCardHtml(s, data)}

      <div style="text-align:center;font-size:12.5px;color:var(--muted);padding:4px 8px;">
        <div><strong>Mesai eklemek</strong> veya <strong>düzeltme göndermek</strong> için takvimden bir güne dokunun.</div>
        <div class="tabular" style="margin-top:4px;">Geldi: <strong>${s.days_worked} gün</strong> • İzin: <strong>${s.leave_days || 0}</strong> • Mazeret: <strong>${s.excused_days || 0}</strong> • Rapor: <strong>${s.sick_days || 0}</strong></div>
      </div>
    `;

    mountWeather();

    bindViewAsBanner();
    document.querySelectorAll('.btn-alert-seen').forEach((btn) => {
      btn.onclick = () => {
        markResolutionsSeen([Number(btn.dataset.id)]);
        const unread = getUnreadWorkerResolutions().length;
        state.pendingCount = unread > 0 ? unread : state.objections.filter((o) => o.status === 'pending').length;
        renderBottomNav();
        renderWorkerHome();
      };
    });

    document.querySelectorAll('.btn-alert-resubmit').forEach((btn) => {
      btn.onclick = () => {
        markResolutionsSeen([Number(btn.dataset.id)]);
        openWorkerClaimSheet(btn.dataset.date, 'missing_overtime', Number(btn.dataset.hr || 2));
      };
    });

    document.getElementById('w-prev-mo').onclick = async () => {
      state.selectedMonth = shiftMonth(state.selectedMonth, -1);
      state.selectedDate = state.today.startsWith(state.selectedMonth) ? state.today : `${state.selectedMonth}-01`;
      await loadCurrentTab();
    };
    document.getElementById('w-next-mo').onclick = async () => {
      state.selectedMonth = shiftMonth(state.selectedMonth, 1);
      state.selectedDate = state.today.startsWith(state.selectedMonth) ? state.today : `${state.selectedMonth}-01`;
      await loadCurrentTab();
    };
    document.getElementById('wk-view-cal').onclick = () => { state.workerView = 'calendar'; renderWorkerHome(); };
    document.getElementById('wk-view-list').onclick = () => { state.workerView = 'list'; renderWorkerHome(); };
    document.querySelectorAll('#worker-cal-grid .open-cal-cell[data-iso], .wk-row[data-iso]').forEach((btn) => {
      btn.onclick = () => {
        const iso = btn.dataset.iso;
        state.selectedDate = iso;
        renderWorkerHome();
        const selShift = shiftsByDate[iso];
        const coworkers = (data.coworkers_by_date || {})[iso] || [];
        openWorkerDaySheet(iso, selShift, coworkers, closed);
      };
    });
  }

  function openWorkerDaySheet(workDate, selShift, coworkers, closed) {
    let selHours = 2;
    let statusText = '';
    if (selShift) {
      if (selShift.status === 'overtime') statusText = `Mevcut: Geldi • +${fmtHours(selShift.overtime_hours)} sa`;
      else if (selShift.status === 'holiday_work') statusText = `Mevcut: Bayram • +${fmtHours(selShift.overtime_hours)} sa`;
      else if (selShift.status === 'normal') statusText = 'Mevcut: Geldi';
      else statusText = `Mevcut: ${STATUS_META[selShift.status]?.label || selShift.status}`;
    }

    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">${esc(fmtDateWithWeekdayTr(workDate))}${closed ? '' : ' — Mesai Ekle'}</h3>
          ${statusText ? `<div class="sheet-sub">${esc(statusText)}${selShift?.note ? ` • ${esc(selShift.note)}` : ''}</div>` : ''}
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>

      ${selShift && isPresentStatus(selShift.status) && coworkers.length ? `
        <div style="margin-bottom:14px;padding:8px 11px;border-radius:10px;background:var(--surface-soft);font-size:12.5px;color:var(--ink-secondary);">
          <strong>Birlikte:</strong> ${esc(coworkers.join(', '))}
        </div>
      ` : ''}

      ${closed ? `
        <div class="alert-error">Bu ay kesildiği için mesai ekleme veya düzeltme yapılamaz.</div>
      ` : `
        <form id="quick-worker-claim">
          <div class="form-group">
            <label class="form-label">Mesai Saati (Zorunlu)</label>
            <div class="hour-grid-4" style="margin-bottom:8px;">
              ${[1, 2, 3, 4].map((h) => `
                <button type="button" class="hour-tile qw-hr-tile tabular ${h === selHours ? 'active' : ''}" data-hr="${h}">+${h} sa</button>
              `).join('')}
            </div>
            <input type="number" step="0.5" min="0.5" max="24" id="qw-hours" class="input tabular" value="${selHours}" required />
          </div>

          <div class="switch-row" style="margin:10px 0 12px;padding:10px 0;">
            <span class="sheet-section-label">Bayram / Resmi Tatil (${state.overtimeRate.holiday_multiplier}x)</span>
            <label class="switch">
              <input type="checkbox" id="qw-holiday" />
              <span class="switch-slider"></span>
            </label>
          </div>

          <div class="form-group">
            <label class="form-label">Açıklama (Zorunlu — en az 5 karakter)</label>
            <input type="text" id="qw-reason" class="input" minlength="5" placeholder="Yapılan işi yazınız..." required />
          </div>

          <button type="submit" class="btn btn-primary btn-block btn-lg">Onaya Gönder</button>

          <div style="text-align:center;margin-top:8px;">
            <button type="button" class="link-btn" id="qw-other-obj">Gün & Saat Düzeltme / İtiraz Gönder</button>
          </div>
        </form>
      `}
    `);

    document.getElementById('sh-close').onclick = closeSheet;
    if (closed) return;

    document.querySelectorAll('.qw-hr-tile').forEach((tile) => {
      tile.onclick = () => {
        document.querySelectorAll('.qw-hr-tile').forEach((t) => t.classList.remove('active'));
        tile.classList.add('active');
        selHours = Number(tile.dataset.hr);
        document.getElementById('qw-hours').value = selHours;
      };
    });

    document.getElementById('qw-other-obj').onclick = () => {
      openWorkerClaimSheet(workDate, 'missing_overtime', Number(document.getElementById('qw-hours').value || 2));
    };

    document.getElementById('quick-worker-claim').onsubmit = async (e) => {
      e.preventDefault();
      const hrs = Number(document.getElementById('qw-hours').value);
      const reason = document.getElementById('qw-reason').value.trim();
      if (!hrs || hrs <= 0 || hrs > 24) {
        showToast('Mesai saati girmek zorunludur (0,5 – 24 saat).', 'error');
        return;
      }
      if (reason.length < 5) {
        showToast('Açıklama girmek zorunludur (en az 5 karakter).', 'error');
        return;
      }
      try {
        const isHol = document.getElementById('qw-holiday').checked;
        await api('/api/objections', {
          method: 'POST',
          body: {
            work_date: workDate,
            objection_type: 'overtime_claim',
            requested_status: isHol ? 'holiday_work' : 'overtime',
            requested_hours: hrs,
            reason
          }
        });
        closeSheet();
        showToast('Mesai bildiriminiz Yönetici ve Çavuş onayına gönderildi.', 'success');
        await loadCurrentTab();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  function renderWorkerClaims() {
    const items = state.objections || [];
    renderHeader('Taleplerim', 'Onay, red ve düzeltme geçmişiniz');

    const main = document.getElementById('main-content');
    main.innerHTML = viewAsBannerHtml() + (items.length === 0
      ? '<div class="card" style="text-align:center;color:var(--muted);padding:32px 16px;">Henüz gönderilmiş mesai bildirimi veya düzeltme talebiniz yok.</div>'
      : items.map((o) => `
          ${renderApprovalCard(o, false)}
          ${o.status === 'rejected' ? `
            <div style="margin:-4px 0 12px;text-align:right;">
              <button type="button" class="btn btn-amber btn-sm btn-claim-resubmit" data-date="${esc(o.work_date)}" data-hr="${o.requested_hours || 2}">
                Düzeltip Tekrar Gönder
              </button>
            </div>
          ` : ''}
        `).join(''));
    bindViewAsBanner();

    document.querySelectorAll('.btn-claim-resubmit').forEach((btn) => {
      btn.onclick = () => openWorkerClaimSheet(btn.dataset.date, 'missing_overtime', Number(btn.dataset.hr || 2));
    });
  }

  function openWorkerClaimSheet(workDate, defaultType = 'overtime_claim', defaultHours = 2) {
    const isClaim = defaultType === 'overtime_claim';
    const selHours = defaultHours || 2;

    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">${isClaim ? 'Mesai Bildir' : 'Mesai Düzeltme / İtiraz'}</h3>
          <div class="sheet-sub">Gün, saat ve açıklama girmek zorunludur</div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <form id="claim-form">
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">Gün / Tarih (Zorunlu)</label>
            <input type="date" id="cl-date" class="input" value="${esc(workDate)}" required />
          </div>
          <div class="form-group">
            <label class="form-label">İşlem Türü</label>
            <select id="cl-type" class="select">
              <option value="overtime_claim" ${defaultType === 'overtime_claim' ? 'selected' : ''}>Mesai Bildirimi</option>
              <option value="missing_overtime" ${defaultType === 'missing_overtime' ? 'selected' : ''}>Mesai Düzeltme</option>
              <option value="wrong_shortage" ${defaultType === 'wrong_shortage' ? 'selected' : ''}>Hatalı Eksik Mesai</option>
              <option value="marked_absent" ${defaultType === 'marked_absent' ? 'selected' : ''}>Yok Yazılmışım</option>
              <option value="other">Diğer İtiraz</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Mesai Saati (Zorunlu)</label>
          <div class="hour-grid" style="margin-bottom:8px;">
            ${[1, 2, 3, 4, 8].map((h) => `
              <button type="button" class="hour-tile cl-hr-tile tabular ${h === selHours ? 'active' : ''}" data-hr="${h}">+${h} sa</button>
            `).join('')}
          </div>
          <input type="number" step="0.5" min="0.5" max="24" id="cl-hours" class="input tabular" value="${selHours}" required />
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
          <label class="form-label">Açıklama (Zorunlu — en az 5 karakter)</label>
          <textarea id="cl-reason" class="textarea" minlength="5" placeholder="Örn: Konkasör arızası nedeniyle 20:00'ye kadar çalışıldı" required></textarea>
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
      const dt = document.getElementById('cl-date').value;
      const hrs = Number(document.getElementById('cl-hours').value);
      const reason = document.getElementById('cl-reason').value.trim();
      if (!dt) {
        showToast('Gün (tarih) seçmek zorunludur.', 'error');
        return;
      }
      if (!hrs || hrs <= 0 || hrs > 24) {
        showToast('Mesai saati girmek zorunludur (0,5 – 24 saat).', 'error');
        return;
      }
      if (reason.length < 5) {
        showToast('Açıklama girmek zorunludur (en az 5 karakter).', 'error');
        return;
      }
      try {
        const isHol = document.getElementById('cl-holiday').checked;
        await api('/api/objections', {
          method: 'POST',
          body: {
            work_date: dt,
            objection_type: document.getElementById('cl-type').value,
            requested_status: isHol ? 'holiday_work' : 'overtime',
            requested_hours: hrs,
            reason
          }
        });
        closeSheet();
        showToast('Düzeltme / mesai talebiniz onaya gönderildi.', 'success');
        await loadCurrentTab();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // =========================================================================
  // 6. PROFILE, PASSWORD & UPDATER SHEETS
  // =========================================================================
  function openProfileSheet() {
    const hasAndroidServer = Boolean(window.AndroidBridge && typeof window.AndroidBridge.openServerSettings === 'function');
    openSheet(`
      <div class="sheet-header">
        <div>
          <h3 class="sheet-title">${esc(state.user.full_name)}</h3>
          <div class="sheet-sub">${esc(state.user.title)} • <span class="role-tag role-${esc(state.user.role)}">${esc(state.user.role_label)}</span></div>
        </div>
        <button type="button" class="sheet-close" id="sh-close">✕</button>
      </div>
      <div class="menu-list">
        ${state.user.role !== 'worker' ? `
        <button type="button" class="menu-item" id="prof-viewas">
          <div class="menu-item-left">
            <span class="menu-icon">👁</span>
            <div>
              <div class="menu-item-title">${state.viewAs === 'worker' ? 'Yönetici Görünümüne Dön' : 'Personel Görünümüne Geç'}</div>
              <div class="menu-item-sub">${state.viewAs === 'worker' ? 'Yönetim ekranlarına geri dön' : 'Çalışanların gördüğü ekranı kendi verinizle görün'}</div>
            </div>
          </div>
          <span class="chevron">›</span>
        </button>` : ''}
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
        ${hasAndroidServer ? `
          <button type="button" class="menu-item" id="prof-server">
            <div class="menu-item-left">
              <span class="menu-icon">🌐</span>
              <div>
                <div class="menu-item-title">Sunucu / Bağlantı Modu</div>
                <div class="menu-item-sub">Cihaz içi mod veya belediye sunucusu</div>
              </div>
            </div>
            <span class="chevron">›</span>
          </button>
        ` : ''}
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
    const viewAsBtn = document.getElementById('prof-viewas');
    if (viewAsBtn) viewAsBtn.onclick = () => { closeSheet(); setViewAs(state.viewAs === 'worker' ? null : 'worker'); };
    document.getElementById('prof-pw').onclick = openChangePasswordSheet;
    document.getElementById('prof-upd').onclick = openUpdaterSheet;
    const srvBtn = document.getElementById('prof-server');
    if (srvBtn) {
      srvBtn.onclick = () => {
        closeSheet();
        window.AndroidBridge.openServerSettings();
      };
    }
    document.getElementById('prof-logout').onclick = async () => {
      await api('/api/logout', { method: 'POST' });
      closeSheet();
      resetUserState();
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
    if (window.AndroidBridge && typeof window.AndroidBridge.checkUpdate === 'function') {
      closeSheet();
      showToast('Güncellemeler kontrol ediliyor...', '');
      window.AndroidBridge.checkUpdate();
      return;
    }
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
