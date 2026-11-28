(() => {
  'use strict';

  const MONTHS_TR = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];
  const WEEKDAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

  const STATUS_META = {
    normal: { label: 'Normal Vardiya', short: 'G', pill: 'pill-normal' },
    overtime: { label: 'Fazla Mesai', short: '+', pill: 'pill-overtime' },
    holiday_work: { label: 'Bayram / Tatil Mesaisi', short: 'B+', pill: 'pill-holiday' },
    shortage: { label: 'Eksik Mesai', short: '-', pill: 'pill-shortage' },
    leave: { label: 'İzinli / Raporlu', short: 'İZ', pill: 'pill-leave' },
    absent: { label: 'Gelmedi', short: 'Y', pill: 'pill-absent' }
  };

  const OBJ_TYPE_LABELS = {
    overtime_claim: 'Mesai Bildirimi',
    missing_overtime: 'Eksik Yazılan Mesai İtirazı',
    wrong_shortage: 'Hatalı Eksik Mesai İtirazı',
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
    PERSONEL_KAYIT: 'İlk Kayıt',
    PERSONEL_GUNCELLE: 'Personel Güncelle',
    SIFRE_DEGISTIR: 'Şifre Değiştir',
    SISTEM_KURULUM: 'Sistem Kurulum'
  };

  const EMPLOYMENT_META = {
    kadrolu: { label: 'Kadrolu', color: '#059669' },
    belediye_sirket: { label: 'Belediye Şirket', color: '#0284C7' },
    iskur: { label: 'İŞKUR', color: '#D97706' },
    gecici: { label: 'Geçici / Mevsimlik', color: '#7C3AED' },
    taseron: { label: 'Yüklenici / Diğer', color: '#475569' }
  };

  function renderEmpBadge(u) {
    const key = u?.employment_type || 'kadrolu';
    const meta = EMPLOYMENT_META[key] || { label: key, color: '#475569' };
    const color = u?.badge_color || meta.color;
    return `<span style="display:inline-block;font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:999px;background:${esc(color)}1A;color:${esc(color)};border:1px solid ${esc(color)}44;margin-left:5px;">${esc(meta.label)}</span>`;
  }

  const state = {
    user: null,
    appVersion: '1.3.0',
    githubRepo: 'lyldz/tasocagi-mt',
    today: '',
    activeMonth: '',
    selectedMonth: '',
    selectedDate: '',
    oldestRetainedMonth: '',
    pendingCount: 0,
    overtimeRate: { hourly_rate: 250, holiday_multiplier: 2, period: '', updated_at: '' },
    tab: 'calendar',
    shiftData: null,
    objections: [],
    auditLogs: [],
    monthsInfo: null,
    workersList: [],
    bulkDraft: {}
  };

  // --- Helpers ---
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtMonthTr(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    return `${MONTHS_TR[m - 1]} ${y}`;
  }

  function fmtDateTr(iso) {
    if (!iso) return '-';
    const [y, m, d] = iso.split('-').map(Number);
    return `${String(d).padStart(2, '0')} ${MONTHS_TR[m - 1]} ${y}`;
  }

  function fmtTL(val) {
    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(Number(val || 0)) + ' TL';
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
    return `${String(ny).padStart(4, '0')}-${String(nm).padStart(2, '0')}`;
  }

  function daysInMonth(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }

  function firstWeekdayMondayIndex(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    const jsDay = new Date(y, m - 1, 1).getDay(); // 0=Sun
    return (jsDay + 6) % 7; // 0=Mon..6=Sun
  }

  let toastTimer = null;
  function showToast(msg, type = '') {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.className = `toast ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3400);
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

  function openModal(html) {
    const bd = document.getElementById('modal-backdrop');
    const box = document.getElementById('modal-box');
    box.innerHTML = html;
    bd.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
  }

  document.getElementById('modal-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  // --- Bootstrap & Auth ---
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
    } catch (_) {
      // ignore
    }
  }

  document.getElementById('demo-toggle').addEventListener('click', () => {
    const list = document.getElementById('demo-list');
    const arrow = document.getElementById('demo-arrow');
    const hidden = list.classList.toggle('hidden');
    arrow.textContent = hidden ? '▾' : '▴';
  });

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    const tc_no = document.getElementById('login-tc').value.trim();
    const password = document.getElementById('login-password').value.trim();
    try {
      await api('/api/login', { method: 'POST', body: { tc_no, password } });
      await checkSession();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  const authTabLogin = document.getElementById('auth-tab-login');
  const authTabRegister = document.getElementById('auth-tab-register');
  const loginFormEl = document.getElementById('login-form');
  const registerFormEl = document.getElementById('register-form');

  authTabLogin.addEventListener('click', () => {
    loginFormEl.classList.remove('hidden');
    registerFormEl.classList.add('hidden');
    authTabLogin.className = 'btn btn-primary btn-sm';
    authTabRegister.className = 'btn btn-ghost btn-sm';
    document.getElementById('login-error').classList.add('hidden');
  });

  authTabRegister.addEventListener('click', () => {
    registerFormEl.classList.remove('hidden');
    loginFormEl.classList.add('hidden');
    authTabRegister.className = 'btn btn-primary btn-sm';
    authTabLogin.className = 'btn btn-ghost btn-sm';
    document.getElementById('login-error').classList.add('hidden');
  });

  registerFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    const pin1 = document.getElementById('reg-pin').value.trim();
    const pin2 = document.getElementById('reg-pin2').value.trim();
    if (pin1 !== pin2) {
      errEl.textContent = 'Girdiğiniz 4 haneli şifreler birbiriyle eşleşmiyor.';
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

  async function quickLogin(tc_no) {
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    try {
      await api('/api/login', { method: 'POST', body: { tc_no, password: '1234' } });
      await checkSession();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  }

  document.getElementById('btn-quick-admin').addEventListener('click', () => quickLogin('10000000001'));
  document.getElementById('btn-quick-worker').addEventListener('click', () => quickLogin('10000000003'));
  document.getElementById('btn-quick-foreman').addEventListener('click', () => quickLogin('10000000002'));

  document.getElementById('btn-quick-switch').addEventListener('click', async () => {
    const targetTc = state.user?.role === 'worker' ? '10000000001' : '10000000003';
    try {
      await api('/api/login', { method: 'POST', body: { tc_no: targetTc, password: '1234' } });
      showToast(targetTc === '10000000001' ? 'Yönetici paneline geçildi.' : 'Personel ekranına geçildi.', 'success');
      await checkSession();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('btn-logout').addEventListener('click', async () => {
    await api('/api/logout', { method: 'POST' });
    state.user = null;
    document.getElementById('app-view').classList.add('hidden');
    document.getElementById('login-view').classList.remove('hidden');
    document.getElementById('login-password').value = '';
  });

  document.getElementById('btn-change-pw').addEventListener('click', openChangePasswordModal);
  document.getElementById('btn-updater').addEventListener('click', openUpdaterModal);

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
    state.appVersion = me.app_version || '1.2.2';
    state.githubRepo = me.github_repo || 'lyldz/tasocagi-mt';
    if (!state.selectedMonth) state.selectedMonth = state.activeMonth;
    if (!state.selectedDate || !state.selectedDate.startsWith(state.selectedMonth)) {
      state.selectedDate = state.today.startsWith(state.selectedMonth)
        ? state.today
        : `${state.selectedMonth}-01`;
    }

    document.getElementById('top-user-name').textContent = state.user.full_name;
    const roleEl = document.getElementById('top-user-role');
    roleEl.textContent = state.user.role_label;
    roleEl.className = `role-tag role-${state.user.role}`;
    document.getElementById('top-version').textContent = state.appVersion;
    const switchBtn = document.getElementById('btn-quick-switch');
    switchBtn.textContent = state.user.role === 'worker' ? '→ Yönetici' : '→ Personel';

    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('app-view').classList.remove('hidden');
    state.tab = 'calendar';
    renderNav();
    await loadCurrentTab();
  }

  function renderNav() {
    const nav = document.getElementById('nav-tabs');
    const isStaff = state.user.role === 'worker';
    const badge = state.pendingCount > 0
      ? `<span class="badge-count">${state.pendingCount}</span>`
      : '';

    const tabs = isStaff
      ? [
          { id: 'calendar', label: 'Aktif Takvimim' },
          { id: 'objections', label: `Mesai Bildirimlerim & İtirazlarım ${badge}` }
        ]
      : [
          { id: 'calendar', label: 'Aktif Takvim & Hızlı Giriş' },
          { id: 'puantaj', label: 'Aylık Puantaj & Paylaş' },
          { id: 'objections', label: `Onay & İtirazlar ${badge}` },
          { id: 'logs', label: 'Değişiklik Kayıtları (Log)' },
          { id: 'settings', label: state.user.role === 'admin' ? 'Yönetim & Ayarlar' : 'Ücret & Sürüm' }
        ];

    nav.innerHTML = tabs.map((t) => `
      <button type="button" class="nav-tab ${state.tab === t.id ? 'active' : ''}" data-tab="${t.id}">
        ${t.label}
      </button>
    `).join('');

    nav.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.tab = btn.dataset.tab;
        renderNav();
        await loadCurrentTab();
      });
    });
  }

  async function refreshPendingCount() {
    try {
      const me = await api('/api/me');
      if (me.authenticated) {
        state.pendingCount = me.pending_objections_count || 0;
        state.overtimeRate = me.overtime_rate || state.overtimeRate;
        state.activeMonth = me.active_month;
        renderNav();
      }
    } catch (_) {
      // ignore
    }
  }

  async function loadCurrentTab() {
    const main = document.getElementById('main-content');
    main.innerHTML = '<div class="card" style="text-align:center;color:var(--muted);">Yükleniyor...</div>';
    try {
      if (state.tab === 'calendar') {
        state.shiftData = await api(`/api/shifts?month=${encodeURIComponent(state.selectedMonth)}`);
        if (state.user.role === 'worker') {
          renderWorkerCalendarView();
        } else {
          renderManagerCalendarView();
        }
      } else if (state.tab === 'puantaj') {
        state.shiftData = await api(`/api/shifts?month=${encodeURIComponent(state.selectedMonth)}`);
        renderPuantajView();
      } else if (state.tab === 'objections') {
        const res = await api('/api/objections');
        state.objections = res.objections || [];
        renderObjectionsView();
      } else if (state.tab === 'logs') {
        const res = await api('/api/audit-logs?limit=200');
        state.auditLogs = res.logs || [];
        renderAuditLogsView();
      } else if (state.tab === 'settings') {
        const [monthsInfo, rateInfo, workersRes] = await Promise.all([
          api('/api/months'),
          api('/api/settings/overtime-rate'),
          api('/api/workers')
        ]);
        state.monthsInfo = monthsInfo;
        state.overtimeRate = rateInfo;
        state.workersList = workersRes.users || [];
        renderSettingsView();
      }
    } catch (err) {
      main.innerHTML = `<div class="alert-error">${esc(err.message)}</div>`;
    }
  }

  // --- Shared Month Toolbar ---
  function buildMonthToolbarHtml(extraRightHtml = '') {
    const closed = state.shiftData?.month_closed;
    const badge = closed
      ? `<span class="status-badge status-closed">Ay Kesildi (Kilitli)</span>`
      : `<span class="status-badge status-open">Aktif Dönem</span>`;

    return `
      <div class="month-toolbar no-print">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <div class="month-nav">
            <button type="button" class="btn btn-ghost btn-sm" id="btn-prev-month">‹ Önceki</button>
            <div class="month-label">${esc(fmtMonthTr(state.selectedMonth))}</div>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-next-month">Sonraki ›</button>
          </div>
          ${badge}
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${extraRightHtml}
        </div>
      </div>
    `;
  }

  function bindMonthNav() {
    const prev = document.getElementById('btn-prev-month');
    const next = document.getElementById('btn-next-month');
    if (prev) {
      prev.addEventListener('click', async () => {
        state.selectedMonth = shiftMonth(state.selectedMonth, -1);
        state.selectedDate = `${state.selectedMonth}-01`;
        await loadCurrentTab();
      });
    }
    if (next) {
      next.addEventListener('click', async () => {
        state.selectedMonth = shiftMonth(state.selectedMonth, 1);
        state.selectedDate = state.today.startsWith(state.selectedMonth)
          ? state.today
          : `${state.selectedMonth}-01`;
        await loadCurrentTab();
      });
    }
  }

  // =========================================================================
  // 1. WORKER VIEW (Ultra-simple Hero + Kesintisiz Mesai Hesabı + Aktif Takvim)
  // =========================================================================
  function renderWorkerCalendarView() {
    const data = state.shiftData;
    const s = data.my_summary;
    const rate = data.overtime_rate || state.overtimeRate;
    const closed = data.month_closed;

    let heroHeadline = '';
    if (s.net_overtime_hours > 0) {
      heroHeadline = `Şu an bu ay ekstra <span class="accent-amber tabular">${fmtHours(s.net_overtime_hours)} saat</span> çalıştınız`;
    } else if (s.net_overtime_hours < 0) {
      heroHeadline = `Bu ay <span class="accent-rose tabular">${fmtHours(Math.abs(s.net_overtime_hours))} saat</span> eksik mesainiz görünüyor`;
    } else {
      heroHeadline = `<span class="accent-muted">Bu ay henüz fazla mesainiz yok</span>`;
    }

    const formulaParts = [];
    if (s.normal_overtime_hours > 0) {
      formulaParts.push(`Normal Mesai: ${fmtHours(s.normal_overtime_hours)} sa × ${fmtTL(rate.hourly_rate)}`);
    }
    if (s.holiday_overtime_hours > 0) {
      formulaParts.push(`Bayram/Tatil: ${fmtHours(s.holiday_overtime_hours)} sa × ${fmtTL(rate.hourly_rate)} × ${rate.holiday_multiplier}x`);
    }
    if (s.shortage_hours > 0) {
      formulaParts.push(`Eksik: -${fmtHours(s.shortage_hours)} sa`);
    }
    const formulaText = formulaParts.length
      ? formulaParts.join('  •  ')
      : `6 aylık güncel saat ücreti: ${fmtTL(rate.hourly_rate)} (Bayram/Tatil: ${rate.holiday_multiplier}x)`;

    const shiftsByDate = {};
    (data.shifts || []).forEach((sh) => { shiftsByDate[sh.work_date] = sh; });

    const totalDays = daysInMonth(state.selectedMonth);
    const offset = firstWeekdayMondayIndex(state.selectedMonth);
    const [yr, mo] = state.selectedMonth.split('-');

    let cellsHtml = '';
    for (let i = 0; i < offset; i++) {
      cellsHtml += '<div class="cal-cell empty"></div>';
    }
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${yr}-${mo}-${String(d).padStart(2, '0')}`;
      const wd = (offset + d - 1) % 7;
      const isWeekend = wd >= 5;
      const sh = shiftsByDate[iso];
      const isSelected = iso === state.selectedDate;
      const isToday = iso === state.today;

      let pillHtml = '';
      if (sh) {
        if (sh.status === 'overtime') {
          pillHtml = `<span class="cal-pill pill-overtime tabular">+${fmtHours(sh.overtime_hours)} sa</span>`;
        } else if (sh.status === 'holiday_work') {
          pillHtml = `<span class="cal-pill pill-holiday tabular">Bayram +${fmtHours(sh.overtime_hours)} sa</span>`;
        } else if (sh.status === 'shortage') {
          pillHtml = `<span class="cal-pill pill-shortage tabular">${fmtHours(sh.overtime_hours)} sa</span>`;
        } else if (sh.status === 'normal') {
          pillHtml = `<span class="cal-pill pill-normal">Geldi</span>`;
        } else if (sh.status === 'leave') {
          pillHtml = `<span class="cal-pill pill-leave">İzinli</span>`;
        } else if (sh.status === 'absent') {
          pillHtml = `<span class="cal-pill pill-absent">Gelmedi</span>`;
        }
      }

      cellsHtml += `
        <button type="button" class="cal-cell ${isWeekend ? 'weekend' : ''} ${sh ? 'st-' + sh.status : ''} ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}" data-date="${iso}">
          <span class="cal-day-num tabular">${d}</span>
          ${pillHtml}
        </button>
      `;
    }

    const selShift = shiftsByDate[state.selectedDate];
    const coworkers = (data.coworkers_by_date || {})[state.selectedDate] || [];
    const selStatusLabel = selShift ? (STATUS_META[selShift.status]?.label || selShift.status) : 'Kayıt girilmemiş';

    const main = document.getElementById('main-content');
    main.innerHTML = `
      ${buildMonthToolbarHtml('')}

      <section class="worker-hero">
        <div class="worker-hero-eyebrow">${esc(fmtMonthTr(state.selectedMonth))} • Çalışılan Gün: ${s.days_worked}</div>
        <h1 class="worker-hero-headline">${heroHeadline}</h1>

        <div class="worker-hero-pay">
          <div>
            <div class="pay-meta">Tahmini Mesai Tutarı (Kesintisiz)</div>
            <div class="pay-amount tabular">${fmtTL(s.estimated_gross_tl)}</div>
            <div class="pay-formula">${esc(formulaText)}</div>
          </div>
        </div>

        ${!closed
          ? `<button type="button" class="btn btn-amber btn-block" id="btn-report-overtime" style="margin-top:16px;padding:13px 16px;font-size:15px;">+ Mesai Bildir (Onaya Gönder)</button>`
          : ''
        }
      </section>

      <div class="cal-layout">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Aktif Takvimim</h2>
              <div class="card-subtitle">Detay görmek, birlikte gelenleri incelemek veya itiraz etmek için güne tıklayın</div>
            </div>
          </div>
          <div class="cal-weekdays">
            ${WEEKDAYS_TR.map((w) => `<div class="cal-weekday">${w}</div>`).join('')}
          </div>
          <div class="cal-grid" id="worker-cal-grid">
            ${cellsHtml}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">${esc(fmtDateTr(state.selectedDate))}</h2>
              <div class="card-subtitle">Seçili gün kaydınız</div>
            </div>
          </div>

          <div style="padding:14px;border-radius:10px;background:var(--surface-soft);border:1px solid var(--border);margin-bottom:14px;">
            <div style="font-size:12px;color:var(--muted);font-weight:600;">DURUMUNUZ</div>
            <div style="font-size:17px;font-weight:800;margin-top:4px;">
              ${esc(selStatusLabel)}
              ${selShift && selShift.overtime_hours !== 0 ? `<span class="tabular"> (${selShift.overtime_hours > 0 ? '+' : ''}${fmtHours(selShift.overtime_hours)} saat)</span>` : ''}
            </div>
            ${selShift && selShift.note ? `<div style="font-size:13px;color:var(--ink-secondary);margin-top:6px;">Not: ${esc(selShift.note)}</div>` : ''}
          </div>

          ${selShift && ['normal', 'overtime', 'shortage', 'holiday_work'].includes(selShift.status)
            ? `
              <div style="margin-bottom:16px;">
                <div style="font-size:12.5px;font-weight:700;color:var(--ink-secondary);">Bu Gün Sizinle Birlikte Gelenler (${coworkers.length})</div>
                <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">Gizlilik gereği yalnızca aynı gün görev yapan çalışma arkadaşlarınızın isimleri gösterilir.</div>
                <div class="coworker-chips">
                  ${coworkers.length
                    ? coworkers.map((name) => `<span class="coworker-chip">${esc(name)}</span>`).join('')
                    : '<span style="font-size:13px;color:var(--muted);">Başka kayıtlı personel yok.</span>'}
                </div>
              </div>
            `
            : `<div style="font-size:13px;color:var(--muted);margin-bottom:16px;">Bu gün çalışma kaydınız bulunmadığı için diğer personel listesi görüntülenmez.</div>`
          }

          ${!closed
            ? `
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-amber btn-sm" id="btn-day-claim">Bu Gün İçin Mesai Bildir</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-day-object">Bu Güne İtiraz Et</button>
              </div>
            `
            : `<div style="font-size:12.5px;color:var(--rose);font-weight:600;">Bu ay kesildiği için bildirim veya itiraz yapılamaz.</div>`
          }
        </div>
      </div>

      <div class="version-footer">
        Ilgın Belediyesi Fen İşleri — Taş Ocağı Vardiya Takip v${esc(state.appVersion)} • En fazla 3 aylık kayıt saklanır (${esc(state.oldestRetainedMonth)} sonrası)
      </div>
    `;

    bindMonthNav();
    document.querySelectorAll('#worker-cal-grid .cal-cell[data-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedDate = btn.dataset.date;
        renderWorkerCalendarView();
      });
    });

    const btnReport = document.getElementById('btn-report-overtime');
    if (btnReport) {
      btnReport.addEventListener('click', () => openWorkerClaimModal(state.today.startsWith(state.selectedMonth) ? state.today : state.selectedDate, 'overtime_claim'));
    }
    const btnDayClaim = document.getElementById('btn-day-claim');
    if (btnDayClaim) {
      btnDayClaim.addEventListener('click', () => openWorkerClaimModal(state.selectedDate, 'overtime_claim'));
    }
    const btnDayObj = document.getElementById('btn-day-object');
    if (btnDayObj) {
      btnDayObj.addEventListener('click', () => openWorkerClaimModal(state.selectedDate, 'missing_overtime'));
    }
  }

  function openWorkerClaimModal(workDate, defaultType = 'overtime_claim') {
    const isClaim = defaultType === 'overtime_claim';
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">${isClaim ? 'Mesai Bildir (Onaya Gönder)' : 'Vardiya / Mesai İtirazı'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="m-close">✕</button>
      </div>
      <p style="font-size:13px;color:var(--ink-secondary);margin-bottom:14px;">
        Talebiniz hem <strong>Yönetici</strong> hem de <strong>Çavuş</strong> ekranına düşer. Onaylanmadan mesai kaydınıza eklenmez.
      </p>
      <form id="claim-form">
        <div class="form-group">
          <label class="form-label">Tarih</label>
          <input type="date" id="cl-date" class="input" value="${esc(workDate)}" required />
        </div>
        <div class="form-group">
          <label class="form-label">İşlem Türü</label>
          <select id="cl-type" class="select">
            <option value="overtime_claim" ${defaultType === 'overtime_claim' ? 'selected' : ''}>Mesai Bildirimi (Fazla / Bayram Mesaisi)</option>
            <option value="missing_overtime" ${defaultType === 'missing_overtime' ? 'selected' : ''}>Fazla Mesaim Eksik İşlenmiş</option>
            <option value="wrong_shortage" ${defaultType === 'wrong_shortage' ? 'selected' : ''}>Eksik Mesai Hatalı İşlenmiş</option>
            <option value="marked_absent" ${defaultType === 'marked_absent' ? 'selected' : ''}>Geldiğim Gün Yok Görünüyor</option>
            <option value="other">Diğer İtiraz</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Mesai Tipi</label>
          <select id="cl-status" class="select">
            <option value="overtime">Normal Fazla Mesai (1x)</option>
            <option value="holiday_work">Bayram / Resmi Tatil Mesaisi (${state.overtimeRate.holiday_multiplier}x)</option>
            <option value="normal">Normal Vardiya (Mesaisiz)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Çalışılan Ekstra Saat</label>
          <div class="chip-row" style="margin-bottom:8px;">
            ${[1, 2, 3, 4, 6, 8].map((h) => `<button type="button" class="chip cl-hr-chip" data-hr="${h}">+${h} saat</button>`).join('')}
          </div>
          <input type="number" step="0.5" min="0" max="24" id="cl-hours" class="input tabular" value="2" placeholder="Örn: 2 veya 3.5" />
        </div>
        <div class="form-group">
          <label class="form-label">Açıklama (Yapılan iş / neden)</label>
          <textarea id="cl-reason" class="textarea" placeholder="Örn: Konkasör arızası nedeniyle 20:00'ye kadar çalışıldı" required></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="m-cancel">Vazgeç</button>
          <button type="submit" class="btn btn-primary">Yönetici ve Çavuş'a Gönder</button>
        </div>
      </form>
    `);

    document.getElementById('m-close').onclick = closeModal;
    document.getElementById('m-cancel').onclick = closeModal;
    document.querySelectorAll('.cl-hr-chip').forEach((c) => {
      c.addEventListener('click', () => {
        document.getElementById('cl-hours').value = c.dataset.hr;
      });
    });

    document.getElementById('claim-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/objections', {
          method: 'POST',
          body: {
            work_date: document.getElementById('cl-date').value,
            objection_type: document.getElementById('cl-type').value,
            requested_status: document.getElementById('cl-status').value,
            requested_hours: document.getElementById('cl-hours').value,
            reason: document.getElementById('cl-reason').value.trim()
          }
        });
        closeModal();
        showToast('Bildiriminiz Yönetici ve Çavuş onayına gönderildi.', 'success');
        await refreshPendingCount();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // =========================================================================
  // 2. MANAGER & FOREMAN VIEW — Aktif Takvim & Hızlı Günlük Giriş (20 Kişi)
  // =========================================================================
  function renderManagerCalendarView() {
    const data = state.shiftData;
    const workers = data.workers || [];
    const shifts = data.shifts || [];
    const closed = data.month_closed;

    const byDate = {};
    shifts.forEach((sh) => {
      if (!byDate[sh.work_date]) byDate[sh.work_date] = [];
      byDate[sh.work_date].push(sh);
    });

    const totalDays = daysInMonth(state.selectedMonth);
    const offset = firstWeekdayMondayIndex(state.selectedMonth);
    const [yr, mo] = state.selectedMonth.split('-');

    let cellsHtml = '';
    for (let i = 0; i < offset; i++) cellsHtml += '<div class="cal-cell empty"></div>';
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${yr}-${mo}-${String(d).padStart(2, '0')}`;
      const wd = (offset + d - 1) % 7;
      const isWeekend = wd >= 5;
      const dayShifts = byDate[iso] || [];
      const presentCount = dayShifts.filter((x) => ['normal', 'overtime', 'shortage', 'holiday_work'].includes(x.status)).length;
      const otCount = dayShifts.filter((x) => x.overtime_hours > 0).length;
      const isSelected = iso === state.selectedDate;
      const isToday = iso === state.today;

      cellsHtml += `
        <button type="button" class="cal-cell ${isWeekend ? 'weekend' : ''} ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}" data-date="${iso}">
          <span class="cal-day-num tabular">${d}</span>
          <div style="display:flex;flex-direction:column;gap:2px;">
            ${presentCount > 0 ? `<span class="cal-pill pill-normal tabular">${presentCount} kişi</span>` : '<span class="cal-pill pill-muted">—</span>'}
            ${otCount > 0 ? `<span class="cal-pill pill-overtime tabular">${otCount} mesai</span>` : ''}
          </div>
        </button>
      `;
    }

    // Build draft for selected date
    const dayShiftMap = {};
    (byDate[state.selectedDate] || []).forEach((sh) => { dayShiftMap[sh.user_id] = sh; });
    state.bulkDraft = {};
    workers.forEach((w) => {
      const ex = dayShiftMap[w.id];
      state.bulkDraft[w.id] = ex
        ? { status: ex.status, overtime_hours: ex.overtime_hours, note: ex.note || '' }
        : { status: 'none', overtime_hours: 0, note: '' };
    });

    const main = document.getElementById('main-content');
    main.innerHTML = `
      ${buildMonthToolbarHtml(`
        <button type="button" class="btn btn-secondary btn-sm" id="btn-go-puantaj">Aylık Puantaj & Paylaş</button>
      `)}

      <div class="cal-layout">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Aktif Takvim (${workers.length} Kişi)</h2>
              <div class="card-subtitle">Hızlı vardiya ve mesai girişi yapmak için takvimden bir gün seçin</div>
            </div>
          </div>
          <div class="cal-weekdays">
            ${WEEKDAYS_TR.map((w) => `<div class="cal-weekday">${w}</div>`).join('')}
          </div>
          <div class="cal-grid" id="mgr-cal-grid">
            ${cellsHtml}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">${esc(fmtDateTr(state.selectedDate))}</h2>
              <div class="card-subtitle">Tek tıkla vardiya & mesai işaretle</div>
            </div>
            ${!closed
              ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-mark-all-normal">Herkesi Geldi İşaretle</button>`
              : `<span class="status-badge status-closed">Kilitli</span>`
            }
          </div>

          <div id="quick-list" class="quick-list"></div>

          ${!closed
            ? `
              <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px;">
                <button type="button" class="btn btn-primary btn-block" id="btn-save-day">
                  ${esc(fmtDateTr(state.selectedDate))} Kayıtlarını Kaydet
                </button>
              </div>
            `
            : ''
          }
        </div>
      </div>
    `;

    bindMonthNav();
    document.getElementById('btn-go-puantaj').onclick = async () => {
      state.tab = 'puantaj';
      renderNav();
      await loadCurrentTab();
    };

    document.querySelectorAll('#mgr-cal-grid .cal-cell[data-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedDate = btn.dataset.date;
        renderManagerCalendarView();
      });
    });

    renderQuickList(workers, closed);

    const markAllBtn = document.getElementById('btn-mark-all-normal');
    if (markAllBtn) {
      markAllBtn.addEventListener('click', () => {
        workers.forEach((w) => {
          if (state.bulkDraft[w.id].status === 'none') {
            state.bulkDraft[w.id] = { status: 'normal', overtime_hours: 0, note: '' };
          }
        });
        renderQuickList(workers, closed);
      });
    }

    const saveDayBtn = document.getElementById('btn-save-day');
    if (saveDayBtn) {
      saveDayBtn.addEventListener('click', async () => {
        saveDayBtn.disabled = true;
        saveDayBtn.textContent = 'Kaydediliyor...';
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
          showToast(`${fmtDateTr(state.selectedDate)} kaydedildi (${res.saved_count} değişiklik loglandı).`, 'success');
          await loadCurrentTab();
        } catch (err) {
          showToast(err.message, 'error');
          saveDayBtn.disabled = false;
          saveDayBtn.textContent = `${fmtDateTr(state.selectedDate)} Kayıtlarını Kaydet`;
        }
      });
    }
  }

  function renderQuickList(workers, closed) {
    const container = document.getElementById('quick-list');
    container.innerHTML = workers.map((w) => {
      const d = state.bulkDraft[w.id];
      const badge = d.status === 'none'
        ? '<span class="cal-pill pill-muted">Girilmedi</span>'
        : d.status === 'overtime'
          ? `<span class="cal-pill pill-overtime tabular">+${fmtHours(d.overtime_hours)} sa</span>`
          : d.status === 'holiday_work'
            ? `<span class="cal-pill pill-holiday tabular">Bayram +${fmtHours(d.overtime_hours)} sa</span>`
            : d.status === 'shortage'
              ? `<span class="cal-pill pill-shortage tabular">${fmtHours(d.overtime_hours)} sa</span>`
              : `<span class="cal-pill ${STATUS_META[d.status]?.pill || 'pill-muted'}">${STATUS_META[d.status]?.label || d.status}</span>`;

      return `
        <div class="quick-row" data-uid="${w.id}">
          <div class="quick-row-head">
            <div>
              <div class="worker-name">${esc(w.full_name)} ${renderEmpBadge(w)}</div>
              <div class="worker-place">${esc(w.title)}</div>
            </div>
            ${badge}
          </div>
          ${!closed ? `
            <div class="chip-row">
              <button type="button" class="chip ${d.status === 'normal' ? 'active-normal' : ''}" data-act="normal">Geldi</button>
              <button type="button" class="chip ${d.status === 'overtime' && d.overtime_hours === 1 ? 'active-overtime' : ''}" data-act="ot" data-hr="1">+1 sa</button>
              <button type="button" class="chip ${d.status === 'overtime' && d.overtime_hours === 2 ? 'active-overtime' : ''}" data-act="ot" data-hr="2">+2 sa</button>
              <button type="button" class="chip ${d.status === 'overtime' && d.overtime_hours === 3 ? 'active-overtime' : ''}" data-act="ot" data-hr="3">+3 sa</button>
              <button type="button" class="chip ${d.status === 'overtime' && d.overtime_hours === 4 ? 'active-overtime' : ''}" data-act="ot" data-hr="4">+4 sa</button>
              <button type="button" class="chip ${d.status === 'holiday_work' ? 'active-holiday' : ''}" data-act="holiday">Bayram</button>
              <button type="button" class="chip ${d.status === 'shortage' ? 'active-shortage' : ''}" data-act="shortage">-1 sa</button>
              <button type="button" class="chip ${d.status === 'leave' ? 'active-leave' : ''}" data-act="leave">İzin</button>
              <button type="button" class="chip ${d.status === 'absent' ? 'active-absent' : ''}" data-act="absent">Yok</button>
              <button type="button" class="chip" data-act="custom" title="Özel saat ve not">Detay…</button>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    if (closed) return;

    container.querySelectorAll('.quick-row').forEach((row) => {
      const uid = Number(row.dataset.uid);
      const worker = workers.find((x) => x.id === uid);
      row.querySelectorAll('.chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          const act = chip.dataset.act;
          const cur = state.bulkDraft[uid];
          if (act === 'normal') {
            state.bulkDraft[uid] = { status: cur.status === 'normal' ? 'none' : 'normal', overtime_hours: 0, note: cur.note };
          } else if (act === 'ot') {
            const hr = Number(chip.dataset.hr);
            state.bulkDraft[uid] = { status: 'overtime', overtime_hours: hr, note: cur.note };
          } else if (act === 'holiday') {
            const nextHr = cur.status === 'holiday_work' ? (cur.overtime_hours === 8 ? 4 : 8) : 8;
            state.bulkDraft[uid] = { status: 'holiday_work', overtime_hours: nextHr, note: cur.note || 'Bayram / Resmi Tatil' };
          } else if (act === 'shortage') {
            state.bulkDraft[uid] = { status: 'shortage', overtime_hours: -1, note: cur.note };
          } else if (act === 'leave') {
            state.bulkDraft[uid] = { status: 'leave', overtime_hours: 0, note: cur.note };
          } else if (act === 'absent') {
            state.bulkDraft[uid] = { status: 'absent', overtime_hours: 0, note: cur.note };
          } else if (act === 'custom') {
            openSingleShiftModal(worker, state.selectedDate, cur);
            return;
          }
          renderQuickList(workers, closed);
        });
      });
    });
  }

  function openSingleShiftModal(worker, workDate, existing) {
    const st = existing?.status && existing.status !== 'none' ? existing.status : 'normal';
    const hrs = Math.abs(existing?.overtime_hours || 0);
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">${esc(worker.full_name)} — ${esc(fmtDateTr(workDate))}</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="m-close">✕</button>
      </div>
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:14px;">${esc(worker.title)}</div>
      <form id="single-shift-form">
        <div class="form-group">
          <label class="form-label">Vardiya Durumu</label>
          <select id="ss-status" class="select">
            <option value="normal" ${st === 'normal' ? 'selected' : ''}>Normal Vardiya (Geldi)</option>
            <option value="overtime" ${st === 'overtime' ? 'selected' : ''}>Fazla Mesai (+saat)</option>
            <option value="holiday_work" ${st === 'holiday_work' ? 'selected' : ''}>Bayram / Resmi Tatil Mesaisi (${state.overtimeRate.holiday_multiplier}x)</option>
            <option value="shortage" ${st === 'shortage' ? 'selected' : ''}>Eksik Mesai (-saat)</option>
            <option value="leave" ${st === 'leave' ? 'selected' : ''}>İzinli / Raporlu</option>
            <option value="absent" ${st === 'absent' ? 'selected' : ''}>Gelmedi (Devamsız)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Mesai Saati (Fazla / Bayram / Eksik için)</label>
          <input type="number" step="0.5" min="0" max="24" id="ss-hours" class="input tabular" value="${hrs || 2}" />
        </div>
        <div class="form-group">
          <label class="form-label">Açıklama (İsteğe bağlı)</label>
          <input type="text" id="ss-note" class="input" value="${esc(existing?.note || '')}" placeholder="Örn: Konkasör bakımı, mıcır sevkiyatı..." />
        </div>
        <div class="modal-footer" style="justify-content:space-between;">
          <button type="button" class="btn btn-ghost btn-sm" id="ss-delete" style="color:var(--rose);">Kaydı Sil</button>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-secondary" id="m-cancel">İptal</button>
            <button type="submit" class="btn btn-primary">Kaydet</button>
          </div>
        </div>
      </form>
    `);

    document.getElementById('m-close').onclick = closeModal;
    document.getElementById('m-cancel').onclick = closeModal;

    document.getElementById('ss-delete').onclick = async () => {
      try {
        await api('/api/shifts', { method: 'DELETE', body: { user_id: worker.id, work_date: workDate } });
        closeModal();
        showToast('Vardiya kaydı silindi ve loglandı.', 'success');
        await loadCurrentTab();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };

    document.getElementById('single-shift-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api('/api/shifts', {
          method: 'POST',
          body: {
            user_id: worker.id,
            work_date: workDate,
            status: document.getElementById('ss-status').value,
            overtime_hours: document.getElementById('ss-hours').value,
            note: document.getElementById('ss-note').value.trim()
          }
        });
        closeModal();
        showToast('Vardiya kaydı güncellendi ve loglandı.', 'success');
        await loadCurrentTab();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // =========================================================================
  // 3. PUANTAJ & WHATSAPP / DOCX / EXCEL EXPORT VIEW
  // =========================================================================
  function renderPuantajView() {
    const data = state.shiftData;
    const workers = data.workers || [];
    const summary = data.summary || [];
    const shifts = data.shifts || [];
    const totalDays = daysInMonth(state.selectedMonth);
    const [yr, mo] = state.selectedMonth.split('-');

    const shiftMap = {};
    shifts.forEach((sh) => { shiftMap[`${sh.user_id}_${sh.work_date}`] = sh; });

    const main = document.getElementById('main-content');
    main.innerHTML = `
      ${buildMonthToolbarHtml(`
        <a href="/api/months/${encodeURIComponent(state.selectedMonth)}/export.docx" class="btn btn-primary btn-sm">Word (.docx) İndir</a>
        <a href="/api/months/${encodeURIComponent(state.selectedMonth)}/export.xlsx" class="btn btn-emerald btn-sm">Excel (.xlsx) İndir</a>
        <button type="button" class="btn btn-amber btn-sm" id="btn-wa-share">WhatsApp Paylaş (.docx)</button>
        <button type="button" class="btn btn-secondary btn-sm" onclick="window.print()">Yazdır</button>
      `)}

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Aylık Personel Puantaj Özeti — ${esc(fmtMonthTr(state.selectedMonth))}</h2>
            <div class="card-subtitle">Word (.docx) ve Excel (.xlsx) çıktılarında belediye muhasebesi için TC Kimlik No ve tarih bazlı mesai listesi yer alır</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Ad Soyad & Çalışma Yeri</th>
                <th>Çalışılan Gün</th>
                <th>Fazla Mesai</th>
                <th>Eksik Mesai</th>
                <th>Net Mesai</th>
                <th>İzin</th>
                <th>Yok</th>
              </tr>
            </thead>
            <tbody>
              ${summary.map((r, idx) => `
                <tr>
                  <td class="tabular">${idx + 1}</td>
                  <td>
                    <div class="worker-name">${esc(r.full_name)} ${renderEmpBadge(r)}</div>
                    <div class="worker-place">${esc(r.title)}</div>
                  </td>
                  <td class="tabular"><strong>${r.days_worked}</strong> gün</td>
                  <td class="tabular" style="color:var(--amber);font-weight:700;">+${fmtHours(r.overtime_hours)} sa</td>
                  <td class="tabular" style="color:var(--rose);">${r.shortage_hours > 0 ? '-' + fmtHours(r.shortage_hours) + ' sa' : '0'}</td>
                  <td class="tabular"><strong>${r.net_overtime_hours >= 0 ? '+' : ''}${fmtHours(r.net_overtime_hours)} sa</strong></td>
                  <td class="tabular">${r.leave_days}</td>
                  <td class="tabular">${r.absent_days}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card no-print">
        <div class="card-header">
          <div>
            <h2 class="card-title">Günlük Takvim Matrisi (Tıklayarak Düzenle)</h2>
            <div class="card-subtitle">G: Geldi • +X: Fazla Mesai • B+X: Bayram/Tatil • -X: Eksik • İZ: İzin • Y: Gelmedi</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="sticky-col">Personel</th>
                ${Array.from({ length: totalDays }, (_, i) => `<th style="text-align:center;">${i + 1}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${workers.map((w) => `
                <tr>
                  <td class="sticky-col">
                    <div class="worker-name">${esc(w.full_name)}</div>
                  </td>
                  ${Array.from({ length: totalDays }, (_, i) => {
                    const iso = `${yr}-${mo}-${String(i + 1).padStart(2, '0')}`;
                    const sh = shiftMap[`${w.id}_${iso}`];
                    let text = '·';
                    let bg = '';
                    if (sh) {
                      if (sh.status === 'normal') { text = 'G'; bg = 'background:var(--emerald-soft);color:var(--emerald);'; }
                      else if (sh.status === 'overtime') { text = '+' + fmtHours(sh.overtime_hours); bg = 'background:var(--amber-soft);color:#92400E;'; }
                      else if (sh.status === 'holiday_work') { text = 'B+' + fmtHours(sh.overtime_hours); bg = 'background:var(--holiday-soft);color:#9A3412;'; }
                      else if (sh.status === 'shortage') { text = fmtHours(sh.overtime_hours); bg = 'background:var(--rose-soft);color:var(--rose);'; }
                      else if (sh.status === 'leave') { text = 'İZ'; bg = 'background:var(--sky-soft);color:var(--sky);'; }
                      else if (sh.status === 'absent') { text = 'Y'; bg = 'background:var(--rose-soft);color:var(--rose);'; }
                    }
                    return `<td class="matrix-cell tabular" style="${bg}" data-uid="${w.id}" data-date="${iso}">${text}</td>`;
                  }).join('')}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    bindMonthNav();

    // WhatsApp Share (.docx)
    document.getElementById('btn-wa-share').addEventListener('click', async () => {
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
        // Fallback for desktop: download .docx + open WhatsApp web with summary text
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        window.open(`https://wa.me/?text=${encodeURIComponent(shareText + '\n\n(Detaylı TC ve tarih listesi .docx dosyası indirildi, sohbete ekleyebilirsiniz.)')}`, '_blank');
        showToast('.docx indirildi ve WhatsApp paylaşım ekranı açıldı.', 'success');
      } catch (err) {
        if (err.name !== 'AbortError') showToast('Paylaşım sırasında hata oluştu.', 'error');
      }
    });

    if (!data.month_closed) {
      document.querySelectorAll('.matrix-cell').forEach((cell) => {
        cell.addEventListener('click', () => {
          const uid = Number(cell.dataset.uid);
          const iso = cell.dataset.date;
          const worker = workers.find((x) => x.id === uid);
          const ex = shiftMap[`${uid}_${iso}`];
          openSingleShiftModal(worker, iso, ex);
        });
      });
    }
  }

  // =========================================================================
  // 4. OBJECTIONS & OVERTIME CLAIMS VIEW (Dual Yönetici + Çavuş Coordination)
  // =========================================================================
  function renderObjectionsView() {
    const isManager = state.user.role === 'admin' || state.user.role === 'foreman';
    const items = state.objections || [];

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${isManager ? 'Onay Bekleyen Mesai Bildirimleri & İtirazlar' : 'Mesai Bildirimlerim & İtirazlarım'}</h2>
            <div class="card-subtitle">
              ${isManager
                ? 'Her talep hem Yönetici hem Çavuş ekranına düşer. Görüş notu ekleyip ortak kararla onaylayabilir veya reddedebilirsiniz.'
                : 'Gönderdiğiniz mesai bildirimleri Yönetici veya Çavuş onayladığında anında aylık toplamınıza eklenir.'}
            </div>
          </div>
          ${!isManager
            ? `<button type="button" class="btn btn-amber btn-sm" id="btn-new-claim-tab">+ Mesai Bildir</button>`
            : ''
          }
        </div>

        ${items.length === 0
          ? '<div style="padding:24px;text-align:center;color:var(--muted);">Henüz kayıtlı mesai bildirimi veya itiraz bulunmuyor.</div>'
          : items.map((o) => renderObjectionCard(o, isManager)).join('')
        }
      </div>
    `;

    const newBtn = document.getElementById('btn-new-claim-tab');
    if (newBtn) newBtn.onclick = () => openWorkerClaimModal(state.today, 'overtime_claim');

    if (isManager) {
      document.querySelectorAll('.btn-save-note').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.id;
          const note = document.getElementById(`note-input-${id}`).value.trim();
          try {
            await api(`/api/objections/${id}/note`, { method: 'POST', body: { note } });
            showToast('Görüş notu kaydedildi.', 'success');
            await loadCurrentTab();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      document.querySelectorAll('.btn-approve-obj').forEach((btn) => {
        btn.addEventListener('click', () => {
          const obj = items.find((x) => x.id === Number(btn.dataset.id));
          openResolveModal(obj, 'approved');
        });
      });

      document.querySelectorAll('.btn-reject-obj').forEach((btn) => {
        btn.addEventListener('click', () => {
          const obj = items.find((x) => x.id === Number(btn.dataset.id));
          openResolveModal(obj, 'rejected');
        });
      });
    }
  }

  function renderObjectionCard(o, isManager) {
    const statusBadge = o.status === 'pending'
      ? '<span class="status-badge status-pending">Onay Bekliyor</span>'
      : o.status === 'approved'
        ? '<span class="status-badge status-open">Onaylandı</span>'
        : '<span class="status-badge status-closed">Reddedildi</span>';

    const curShiftText = o.current_shift_status
      ? `${STATUS_META[o.current_shift_status]?.label || o.current_shift_status}${o.current_shift_hours ? ` (${o.current_shift_hours > 0 ? '+' : ''}${fmtHours(o.current_shift_hours)} sa)` : ''}`
      : 'Henüz kayıt yok';

    const myNoteVal = state.user.role === 'admin' ? o.admin_note : o.foreman_note;

    return `
      <div class="obj-card ${esc(o.status)}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-size:15px;font-weight:800;">
              ${esc(o.worker_name)} <span style="font-weight:500;color:var(--muted);font-size:13px;">• ${esc(fmtDateTr(o.work_date))}</span>
            </div>
            <div style="font-size:12px;color:var(--primary);font-weight:700;margin-top:2px;">
              ${esc(OBJ_TYPE_LABELS[o.objection_type] || o.objection_type)}
              ${o.requested_hours != null ? ` • Talep: +${fmtHours(o.requested_hours)} saat` : ''}
            </div>
          </div>
          ${statusBadge}
        </div>

        <p style="margin-top:10px;font-size:14px;color:var(--ink);">${esc(o.reason)}</p>
        <div style="font-size:12px;color:var(--muted);margin-top:6px;">
          Mevcut Kayıt: <strong>${esc(curShiftText)}</strong> • Gönderim: ${esc(o.created_at)}
        </div>

        ${isManager ? `
          <div class="obj-notes-grid">
            <div class="note-box">
              <div style="font-weight:700;font-size:11.5px;color:var(--primary);margin-bottom:4px;">YÖNETİCİ GÖRÜŞ NOTU</div>
              <div>${o.admin_note ? esc(o.admin_note) : '<span style="color:var(--muted);">Henüz not yok</span>'}</div>
            </div>
            <div class="note-box">
              <div style="font-weight:700;font-size:11.5px;color:var(--amber);margin-bottom:4px;">ÇAVUŞ GÖRÜŞ NOTU</div>
              <div>${o.foreman_note ? esc(o.foreman_note) : '<span style="color:var(--muted);">Henüz not yok</span>'}</div>
            </div>
          </div>
        ` : ''}

        ${o.status === 'pending' && isManager ? `
          <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input type="text" id="note-input-${o.id}" class="input" style="flex:1;min-width:200px;padding:8px 10px;font-size:13px;" value="${esc(myNoteVal || '')}" placeholder="Ortak karar için kendi görüş notunuzu yazın..." />
            <button type="button" class="btn btn-secondary btn-sm btn-save-note" data-id="${o.id}">Notu Kaydet</button>
            <button type="button" class="btn btn-emerald btn-sm btn-approve-obj" data-id="${o.id}">Onayla & İşle</button>
            <button type="button" class="btn btn-danger btn-sm btn-reject-obj" data-id="${o.id}">Reddet</button>
          </div>
        ` : ''}

        ${o.status !== 'pending' ? `
          <div style="margin-top:10px;padding:10px;border-radius:8px;background:var(--surface-soft);font-size:12.5px;">
            <strong>Sonuç (${esc(o.resolved_by_name || '')} • ${esc(o.resolved_at || '')}):</strong>
            ${esc(o.resolution_note || 'Sonuçlandırıldı.')}
          </div>
        ` : ''}
      </div>
    `;
  }

  function openResolveModal(obj, decision) {
    const isApprove = decision === 'approved';
    const defStatus = obj.requested_status || 'overtime';
    const defHours = obj.requested_hours != null ? obj.requested_hours : 2;

    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">${isApprove ? 'Onayla ve Mesaiyi İşle' : 'Talebi Reddet'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="m-close">✕</button>
      </div>
      <div style="font-size:13px;color:var(--ink-secondary);margin-bottom:14px;">
        <strong>${esc(obj.worker_name)}</strong> — ${esc(fmtDateTr(obj.work_date))}
      </div>
      <form id="resolve-form">
        ${isApprove ? `
          <div class="form-group">
            <label class="form-label">İşlenecek Vardiya / Mesai Durumu</label>
            <select id="res-status" class="select">
              <option value="overtime" ${defStatus === 'overtime' ? 'selected' : ''}>Fazla Mesai (1x)</option>
              <option value="holiday_work" ${defStatus === 'holiday_work' ? 'selected' : ''}>Bayram / Resmi Tatil Mesaisi (${state.overtimeRate.holiday_multiplier}x)</option>
              <option value="normal" ${defStatus === 'normal' ? 'selected' : ''}>Normal Vardiya</option>
              <option value="shortage" ${defStatus === 'shortage' ? 'selected' : ''}>Eksik Mesai</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Onaylanan Saat</label>
            <input type="number" step="0.5" min="0" max="24" id="res-hours" class="input tabular" value="${defHours}" />
          </div>
        ` : ''}
        <div class="form-group">
          <label class="form-label">Ortak Karar Açıklaması</label>
          <textarea id="res-note" class="textarea" placeholder="Örn: Çavuş ve Yönetici görüşülerek onaylandı." required></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="m-cancel">Vazgeç</button>
          <button type="submit" class="btn ${isApprove ? 'btn-emerald' : 'btn-danger'}">
            ${isApprove ? 'Onayla & Takvime İşle' : 'Reddet'}
          </button>
        </div>
      </form>
    `);

    document.getElementById('m-close').onclick = closeModal;
    document.getElementById('m-cancel').onclick = closeModal;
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
        closeModal();
        showToast(isApprove ? 'Onaylandı ve mesai kaydı güncellendi.' : 'Talep reddedildi.', 'success');
        await refreshPendingCount();
        await loadCurrentTab();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // =========================================================================
  // 5. AUDIT LOGS VIEW (ONLY Yönetici & Çavuş)
  // =========================================================================
  function renderAuditLogsView() {
    const logs = state.auditLogs || [];
    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Değişiklik Kayıtları (Denetim Logu)</h2>
            <div class="card-subtitle">Haksızlık ve yanlışlık olmaması için her işlem otomatik kaydedilir — yalnızca Yönetici ve Çavuş görebilir</div>
          </div>
          <div style="display:flex;gap:8px;">
            <input type="text" id="log-search" class="input" style="width:220px;padding:7px 10px;font-size:13px;" placeholder="İsim, tarih veya işlem ara..." />
            <button type="button" class="btn btn-secondary btn-sm" id="btn-log-search">Ara</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tarih / Saat</th>
                <th>İşlemi Yapan</th>
                <th>İşlem</th>
                <th>İlgili Personel</th>
                <th>Önceki → Yeni</th>
                <th>Açıklama</th>
              </tr>
            </thead>
            <tbody>
              ${logs.map((l) => `
                <tr>
                  <td class="tabular" style="font-size:12px;color:var(--muted);">${esc(l.created_at)}</td>
                  <td>
                    <strong>${esc(l.actor_name)}</strong>
                    <div style="font-size:11px;color:var(--muted);">${esc(l.actor_role)}</div>
                  </td>
                  <td><span class="cal-pill pill-muted">${esc(ACTION_LABELS[l.action] || l.action)}</span></td>
                  <td>${esc(l.target_user_name || '-')} ${l.work_date ? `<div style="font-size:11px;color:var(--muted);">${esc(l.work_date)}</div>` : ''}</td>
                  <td style="font-size:12px;">
                    ${l.before_value ? `<span style="color:var(--muted);">${esc(l.before_value)}</span> → ` : ''}
                    <strong>${esc(l.after_value || '-')}</strong>
                  </td>
                  <td style="white-space:normal;min-width:180px;font-size:12.5px;">${esc(l.detail)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const doSearch = async () => {
      const q = document.getElementById('log-search').value.trim();
      const res = await api(`/api/audit-logs?limit=200&q=${encodeURIComponent(q)}`);
      state.auditLogs = res.logs || [];
      renderAuditLogsView();
      document.getElementById('log-search').value = q;
    };
    document.getElementById('btn-log-search').onclick = doSearch;
    document.getElementById('log-search').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') doSearch();
    });
  }

  // =========================================================================
  // 6. SETTINGS, MONTH-END CUTOFF, 3-MONTH RETENTION, RATE & 20 STAFF
  // =========================================================================
  function renderSettingsView() {
    const isAdmin = state.user.role === 'admin';
    const mInfo = state.monthsInfo;
    const rate = state.overtimeRate;
    const users = state.workersList || [];

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="settings-grid">
        <!-- 6-Month Overtime Rate & Holiday Multiplier -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">6 Aylık Mesai Ücreti & Bayram Çarpanı</h2>
              <div class="card-subtitle">Personel ekranındaki kesintisiz mesai hesabında kullanılır</div>
            </div>
          </div>
          <form id="rate-form">
            <div class="form-group">
              <label class="form-label">Saatlik Mesai Ücreti (TL — Kesintisiz)</label>
              <input type="number" step="0.01" id="set-rate" class="input tabular" value="${rate.hourly_rate}" ${isAdmin ? '' : 'disabled'} />
            </div>
            <div class="form-group">
              <label class="form-label">Bayram / Resmi Tatil Çarpanı (Örn: 2 = 2x)</label>
              <input type="number" step="0.25" min="1" max="5" id="set-mult" class="input tabular" value="${rate.holiday_multiplier}" ${isAdmin ? '' : 'disabled'} />
            </div>
            <div class="form-group">
              <label class="form-label">6 Aylık Dönem Etiketi</label>
              <input type="text" id="set-period" class="input" value="${esc(rate.period)}" ${isAdmin ? '' : 'disabled'} />
            </div>
            ${isAdmin ? '<button type="submit" class="btn btn-primary btn-block">Ücret ve Çarpanı Güncelle</button>' : ''}
          </form>
        </div>

        <!-- Month-End Cutoff & 3-Month Retention -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Ay Sonu Kesimi & 3 Aylık Veri Saklama</h2>
              <div class="card-subtitle">Kesilen ay kilitlenir, yeni aya geçilir; 3 aydan eski kayıtlar otomatik silinir</div>
            </div>
          </div>
          <div style="font-size:13.5px;display:grid;gap:8px;margin-bottom:16px;">
            <div>Aktif Ay: <strong>${esc(fmtMonthTr(mInfo.active_month))}</strong></div>
            <div>En Eski Tutulan Ay (3 Ay Kuralı): <strong class="tabular">${esc(mInfo.oldest_retained_month)}</strong></div>
            <div>Toplam Kayıt: <span class="tabular">${mInfo.counts.shifts} vardiya • ${mInfo.counts.objections} itiraz • ${mInfo.counts.audit_logs} log</span></div>
          </div>
          ${isAdmin ? `
            <div style="display:grid;gap:8px;">
              <button type="button" class="btn btn-amber btn-block" id="btn-close-active-month">
                ${esc(fmtMonthTr(mInfo.active_month))} Ay Sonu Kesimini Yap & Yeni Aya Geç
              </button>
              <button type="button" class="btn btn-secondary btn-block" id="btn-run-purge">
                3 Aydan Eski Kayıtları Şimdi Temizle
              </button>
            </div>
          ` : ''}
        </div>

        <!-- In-App Updater Card -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Uygulama İçi Güncelleyici</h2>
              <div class="card-subtitle">GitHub Releases üzerinden yeni sürüm denetimi</div>
            </div>
          </div>
          <div style="font-size:13.5px;display:grid;gap:6px;margin-bottom:16px;">
            <div>Mevcut Sürüm: <strong>v${esc(state.appVersion)}</strong></div>
            <div>GitHub Deposu: <code style="font-size:12.5px;">${esc(state.githubRepo)}</code></div>
          </div>
          <button type="button" class="btn btn-primary btn-block" id="btn-check-update-card">
            Güncellemeleri Denetle
          </button>
        </div>
      </div>

      <!-- 20-Person Roster Management -->
      <div class="card" style="margin-top:16px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">Taş Ocağı Kadrosu (${users.length} Kişi) & Çalışma Yerleri</h2>
            <div class="card-subtitle">1 Yönetici + 1 Çavuş + 18 Personel — çalışma yerleri ve şifreler buradan yönetilir</div>
          </div>
          ${isAdmin ? '<button type="button" class="btn btn-primary btn-sm" id="btn-add-worker">+ Yeni Personel Ekle</button>' : ''}
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Ad Soyad & İstihdam</th>
                <th>Çalışma Yeri / Görevi</th>
                <th>Rol</th>
                <th>TC Kimlik No</th>
                ${isAdmin ? '<th>Doğum Tarihi & Telefon</th>' : ''}
                <th>Durum</th>
                ${isAdmin ? '<th>İşlem</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${users.map((u, idx) => `
                <tr>
                  <td class="tabular">${idx + 1}</td>
                  <td><strong>${esc(u.full_name)}</strong> ${renderEmpBadge(u)}</td>
                  <td>${esc(u.title)}</td>
                  <td><span class="role-tag role-${esc(u.role)}">${esc(u.role_label)}</span></td>
                  <td class="tabular">${esc(isAdmin ? (u.tc_no || u.tc_masked) : u.tc_masked)}</td>
                  ${isAdmin ? `<td class="tabular" style="font-size:12px;"><div>${esc(u.birth_date || '-')}</div><div style="color:var(--muted);">${esc(u.phone || '-')}</div></td>` : ''}
                  <td>${u.active ? '<span class="status-badge status-open">Aktif</span>' : '<span class="status-badge status-closed">Pasif</span>'}</td>
                  ${isAdmin ? `<td><button type="button" class="btn btn-secondary btn-sm btn-edit-worker" data-id="${u.id}">Düzenle</button></td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('btn-check-update-card').onclick = openUpdaterModal;

    if (isAdmin) {
      document.getElementById('rate-form').onsubmit = async (e) => {
        e.preventDefault();
        try {
          const res = await api('/api/settings/overtime-rate', {
            method: 'PUT',
            body: {
              hourly_rate: document.getElementById('set-rate').value,
              holiday_multiplier: document.getElementById('set-mult').value,
              period: document.getElementById('set-period').value.trim()
            }
          });
          state.overtimeRate = res;
          showToast('6 aylık mesai saat ücreti ve bayram çarpanı güncellendi.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      };

      document.getElementById('btn-close-active-month').onclick = async () => {
        const m = mInfo.active_month;
        if (!confirm(`${fmtMonthTr(m)} ayını kesip kilitlemek ve yeni aya geçmek istediğinize emin misiniz?`)) return;
        try {
          const res = await api(`/api/months/${encodeURIComponent(m)}/close`, { method: 'POST', body: {} });
          state.activeMonth = res.next_month;
          state.selectedMonth = res.next_month;
          showToast(`${fmtMonthTr(m)} kesildi. Yeni aktif ay: ${fmtMonthTr(res.next_month)}`, 'success');
          await loadCurrentTab();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };

      document.getElementById('btn-run-purge').onclick = async () => {
        try {
          const res = await api('/api/retention/purge', { method: 'POST' });
          showToast(`Temizlik tamamlandı (${res.total_deleted} eski kayıt silindi, en eski ay: ${res.oldest_retained_month}).`, 'success');
          await loadCurrentTab();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };

      document.getElementById('btn-add-worker').onclick = () => openWorkerModal(null);
      document.querySelectorAll('.btn-edit-worker').forEach((btn) => {
        btn.addEventListener('click', () => {
          const u = users.find((x) => x.id === Number(btn.dataset.id));
          openWorkerModal(u);
        });
      });
    }
  }

  function openWorkerModal(existing) {
    const isEdit = Boolean(existing);
    const curEmp = existing?.employment_type || 'kadrolu';
    const curColor = existing?.badge_color || (EMPLOYMENT_META[curEmp]?.color || '#059669');
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">${isEdit ? 'Personel Düzenle (TC & Yetki)' : 'Yeni Personel Ekle'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="m-close">✕</button>
      </div>
      <form id="worker-form">
        <div class="form-group">
          <label class="form-label">TC Kimlik Numarası (11 Hane — Yönetici Düzeltebilir)</label>
          <input type="text" inputmode="numeric" maxlength="11" id="wf-tc" class="input tabular" value="${esc(existing?.tc_no || '')}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Ad Soyad</label>
          <input type="text" id="wf-name" class="input" value="${esc(existing?.full_name || '')}" required />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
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
          <input type="text" id="wf-title" class="input" value="${esc(existing?.title || '')}" placeholder="Örn: Konkasör — Kırıcı Operatörü" required />
        </div>
        <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:10px;">
          <div class="form-group">
            <label class="form-label">İstihdam Türü / Unvan Etiketi</label>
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
            <option value="worker" ${(existing?.role || 'worker') === 'worker' ? 'selected' : ''}>Personel (Sadece Takip & Mesai Bildir/İtiraz)</option>
            <option value="foreman" ${existing?.role === 'foreman' ? 'selected' : ''}>Çavuş / Yetkili (Mesai Giriş, Onay, Paylaşım)</option>
            <option value="admin" ${existing?.role === 'admin' ? 'selected' : ''}>Yönetici (Tam Yetki)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">${isEdit ? 'Yeni 4 Haneli Şifre (Değiştirmek istemiyorsanız boş bırakın)' : 'Başlangıç 4 Haneli Şifresi'}</label>
          <input type="password" inputmode="numeric" maxlength="4" pattern="\d{4}" id="wf-pw" class="input tabular" placeholder="${isEdit ? 'Opsiyonel (4 haneli sayı)' : 'Örn: 1234'}" ${isEdit ? '' : 'required'} />
        </div>
        ${isEdit ? `
          <div class="form-group">
            <label style="display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:600;">
              <input type="checkbox" id="wf-active" ${existing.active ? 'checked' : ''} /> Aktif Personel
            </label>
          </div>
        ` : ''}
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="m-cancel">İptal</button>
          <button type="submit" class="btn btn-primary">Kaydet</button>
        </div>
      </form>
    `);

    document.getElementById('m-close').onclick = closeModal;
    document.getElementById('m-cancel').onclick = closeModal;
    document.getElementById('wf-emp').addEventListener('change', (e) => {
      const defColor = EMPLOYMENT_META[e.target.value]?.color;
      if (defColor) document.getElementById('wf-color').value = defColor;
    });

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
          showToast('Personel bilgileri, TC ve yetkisi güncellendi.', 'success');
        } else {
          payload.password = document.getElementById('wf-pw').value.trim();
          await api('/api/workers', { method: 'POST', body: payload });
          showToast('Yeni personel eklendi.', 'success');
        }
        closeModal();
        await loadCurrentTab();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // --- Change Password Modal ---
  function openChangePasswordModal() {
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">4 Haneli Şifre Değiştir</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="m-close">✕</button>
      </div>
      <form id="pw-form">
        <div class="form-group">
          <label class="form-label">Mevcut 4 Haneli Şifre</label>
          <input type="password" inputmode="numeric" maxlength="4" pattern="\d{4}" id="pw-cur" class="input tabular" required />
        </div>
        <div class="form-group">
          <label class="form-label">Yeni 4 Haneli Şifre (Sadece Rakam)</label>
          <input type="password" inputmode="numeric" maxlength="4" pattern="\d{4}" id="pw-new" class="input tabular" required />
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="m-cancel">İptal</button>
          <button type="submit" class="btn btn-primary">Şifreyi Güncelle</button>
        </div>
      </form>
    `);
    document.getElementById('m-close').onclick = closeModal;
    document.getElementById('m-cancel').onclick = closeModal;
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
        closeModal();
        showToast('Şifreniz başarıyla güncellendi.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  }

  // --- In-App Updater Modal ---
  async function openUpdaterModal() {
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">Uygulama İçi Güncelleyici</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="m-close">✕</button>
      </div>
      <div id="updater-body" style="font-size:13.5px;color:var(--ink-secondary);">
        GitHub Releases (${esc(state.githubRepo)}) kontrol ediliyor...
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" id="m-cancel">Kapat</button>
      </div>
    `);
    document.getElementById('m-close').onclick = closeModal;
    document.getElementById('m-cancel').onclick = closeModal;

    try {
      const res = await api('/api/update/check');
      const body = document.getElementById('updater-body');
      if (res.has_update) {
        body.innerHTML = `
          <div style="padding:12px;border-radius:10px;background:var(--emerald-soft);color:#065F46;font-weight:700;margin-bottom:12px;">
            Yeni sürüm mevcut: v${esc(res.latest_version)} (Mevcut: v${esc(res.current_version)})
          </div>
          <div style="margin-bottom:12px;white-space:pre-wrap;">${esc(res.release_notes || 'Yeni sürüm yayınlandı.')}</div>
          <a href="${esc(res.html_url)}" target="_blank" class="btn btn-primary btn-block">Yeni Sürümü İndir / Görüntüle</a>
        `;
      } else {
        body.innerHTML = `
          <div style="padding:12px;border-radius:10px;background:var(--primary-soft);color:var(--primary);font-weight:700;margin-bottom:10px;">
            Uygulamanız güncel: v${esc(res.current_version)}
          </div>
          <p>${esc(res.message || 'En son sürümü kullanıyorsunuz.')}</p>
          <p style="margin-top:8px;font-size:12px;color:var(--muted);">Depo: <code>${esc(res.github_repo)}</code></p>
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
