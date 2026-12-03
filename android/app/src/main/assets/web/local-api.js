/*
 * Cihaz İçi (Sunucusuz / Offline) API Katmanı
 * Yalnızca Android APK içinden (file:// protokolü) açıldığında devreye girer.
 * Gerçek sunucuya bağlanıldığında (http:// veya https://) hiç müdahale etmez.
 */
(() => {
  'use strict';

  if (window.location.protocol !== 'file:') return;

  const STORAGE_KEY = 'tasocagi_mt_local_db_v121';
  const SESSION_KEY = 'tasocagi_mt_local_session_v121';
  const APP_VERSION = '2.7.0';
  const GITHUB_REPO = 'lyldz/tasocagi-mt';
  const PRESENT = new Set(['normal', 'overtime', 'shortage', 'holiday_work']);
  const ROLE_LABELS = { admin: 'Yönetici', foreman: 'Çavuş', worker: 'Personel' };
  const STATUS_LABELS = {
    normal: 'Geldi (G)',
    overtime: 'Fazla Mesai',
    shortage: 'Eksik Mesai',
    holiday_work: 'Bayram / Tatil Mesaisi',
    leave: 'İzinli (İ)',
    excused: 'Mazeretli (M)',
    sick_leave: 'Raporlu (R)',
    absent: 'Gelmedi (Y)'
  };

  function pad2(n) { return String(n).padStart(2, '0'); }
  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  function nowStr() {
    const d = new Date();
    return `${todayIso()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  }
  function monthKeyFromIso(iso) { return iso.slice(0, 7); }
  function shiftMonthKey(mk, delta) {
    const [y, m] = mk.split('-').map(Number);
    const t = y * 12 + (m - 1) + delta;
    return `${String(Math.floor(t / 12)).padStart(4, '0')}-${pad2((t % 12) + 1)}`;
  }
  function maskTc(tc) {
    if (!tc || tc.length < 5) return '***';
    return `${tc.slice(0, 3)}***** ${tc.slice(-3)}`;
  }

  const SAMPLE_WORKERS = [
    ['10000000003', 'Lütfi Yıldız (Personel)', 'Taş Ocağı — Saha Personeli (Test)', 'kadrolu', '#059669'],
    ['20000000101', 'Ahmet Yılmaz', 'Konkasör — Kırıcı Operatörü', 'kadrolu', '#059669'],
    ['20000000202', 'Mehmet Kaya', 'Ocak Aynası — Ekskavatör Operatörü', 'kadrolu', '#059669'],
    ['20000000303', 'Mustafa Demir', 'Sevkiyat — Kamyon Şoförü', 'kadrolu', '#059669'],
    ['20000000404', 'Hasan Çelik', 'Stok Sahası — Loder Operatörü', 'kadrolu', '#059669'],
    ['20000000505', 'Hüseyin Şahin', 'Sevkiyat — Kamyon Şoförü', 'belediye_sirket', '#0284C7'],
    ['20000000606', 'İbrahim Yıldız', 'Ocak Aynası — Delici Operatörü', 'kadrolu', '#059669'],
    ['20000000707', 'İsmail Öztürk', 'Bakım Atölyesi — Bakım Teknisyeni', 'kadrolu', '#059669'],
    ['20000000808', 'Ali Aydın', 'Sevkiyat — Kamyon Şoförü', 'belediye_sirket', '#0284C7'],
    ['20000000909', 'Osman Arslan', 'Konkasör — Saha Personeli', 'iskur', '#D97706'],
    ['20000001010', 'Yusuf Doğan', 'Giriş — Kantar Görevlisi', 'kadrolu', '#059669'],
    ['20000001111', 'Ramazan Kılıç', 'Konkasör — Kırıcı Yardımcısı', 'gecici', '#7C3AED'],
    ['20000001212', 'Ömer Aslan', 'Sevkiyat — Kamyon Şoförü', 'belediye_sirket', '#0284C7'],
    ['20000001313', 'Süleyman Çetin', 'Ocak Aynası — Ekskavatör Operatörü', 'kadrolu', '#059669'],
    ['20000001414', 'Murat Koç', 'Bakım Atölyesi — Kaynak Ustası', 'kadrolu', '#059669'],
    ['20000001515', 'Kadir Kurt', 'Stok Sahası — Saha Personeli', 'iskur', '#D97706'],
    ['20000001616', 'Fatih Özdemir', 'Stok Sahası — Loder Operatörü', 'kadrolu', '#059669'],
    ['20000001717', 'Emre Aksoy', 'Sevkiyat — Kamyon Şoförü', 'kadrolu', '#059669']
  ];

  function createSeedDb() {
    const today = todayIso();
    const curMonth = monthKeyFromIso(today);
    const curDay = Number(today.slice(8, 10));
    const users = [
      {
        id: 1, tc_no: '10000000001', full_name: 'Lütfi Yıldız', role: 'admin',
        title: 'Taş Ocağı — Yönetici & Saha', birth_date: '1985-05-15', phone: '05321000001',
        employment_type: 'kadrolu', badge_color: '#059669', pin: '1234', active: true, created_at: nowStr()
      },
      {
        id: 2, tc_no: '10000000002', full_name: 'Kemal Özkan', role: 'foreman',
        title: 'Taş Ocağı — Çavuş & Saha', birth_date: '1982-08-20', phone: '05321000002',
        employment_type: 'kadrolu', badge_color: '#059669', pin: '1234', active: true, created_at: nowStr()
      }
    ];
    SAMPLE_WORKERS.forEach((w, idx) => {
      const id = idx + 3;
      users.push({
        id, tc_no: w[0], full_name: w[1], role: 'worker', title: w[2],
        birth_date: `${1978 + (idx % 18)}-${pad2(((idx * 3) % 12) + 1)}-${pad2(((idx * 5) % 25) + 1)}`,
        phone: `0533${1000000 + id * 111}`,
        employment_type: w[3], badge_color: w[4], pin: '1234', active: true, created_at: nowStr()
      });
    });

    const shifts = [];
    let sid = 1;
    for (let d = 1; d <= Math.min(curDay, 28); d++) {
      const iso = `${curMonth}-${pad2(d)}`;
      const wd = new Date(iso + 'T12:00:00').getDay();
      if (wd === 0) continue; // Pazar
      users.forEach((u) => {
        const hash = (u.id * 17 + d * 13) % 20;
        let status = 'normal', hours = 0, note = '';
        if (hash === 0 || hash === 7) { status = 'overtime'; hours = 2; note = 'Konkasör yükleme'; }
        else if (hash === 3) { status = 'overtime'; hours = 3; note = 'Akşam mıcır sevkiyatı'; }
        else if (hash === 11) { status = 'leave'; hours = 0; note = 'İzinli'; }
        shifts.push({
          id: sid++, user_id: u.id, work_date: iso, month_key: curMonth,
          status, overtime_hours: hours, note, updated_by: 2, updated_at: nowStr()
        });
      });
    }

    const d1 = `${curMonth}-${pad2(Math.max(1, curDay - 1))}`;
    const objections = [
      {
        id: 1, user_id: 3, work_date: d1, month_key: curMonth,
        objection_type: 'overtime_claim', requested_status: 'overtime', requested_hours: 3,
        reason: 'Akşam konkasör arızasında 20:00\'ye kadar çalıştım, +3 saat mesai bildirimi.',
        status: 'pending', admin_note: '', foreman_note: 'Çavuş notu: Ahmet usta 20:00\'ye kadar kaldı, onaylayabiliriz.',
        resolution_note: '', resolved_by: null, created_at: nowStr(), resolved_at: null
      }
    ];

    const audit_logs = [
      {
        id: 1, created_at: nowStr(), actor_id: 1, actor_name: 'Lütfi Yıldız', actor_role: 'admin',
        action: 'SISTEM_KURULUM', target_user_id: null, target_user_name: '', work_date: '',
        before_value: '', after_value: `v${APP_VERSION}`, detail: 'Cihaz içi taş ocağı vardiya takip veritabanı oluşturuldu (20 personel).'
      }
    ];

    return {
      nextIds: { user: 21, shift: sid, obj: 2, log: 2 },
      users,
      shifts,
      objections,
      closures: {},
      audit_logs,
      meta: {
        active_month: curMonth,
        hourly_rate: 250.0,
        holiday_multiplier: 2.0,
        period: '2026 / 2. Altı Aylık Dönem',
        updated_at: today
      }
    };
  }

  function loadDb() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    const seeded = createSeedDb();
    saveDb(seeded);
    return seeded;
  }

  function saveDb(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  function currentUser(db) {
    const uid = Number(localStorage.getItem(SESSION_KEY) || 0);
    if (!uid) return null;
    return db.users.find((u) => u.id === uid && u.active) || null;
  }

  function addLog(db, actor, action, extra = {}) {
    db.audit_logs.unshift({
      id: db.nextIds.log++,
      created_at: nowStr(),
      actor_id: actor?.id || null,
      actor_name: actor?.full_name || 'Sistem',
      actor_role: actor?.role || 'system',
      action,
      target_user_id: extra.target_user_id || null,
      target_user_name: extra.target_user_name || '',
      work_date: extra.work_date || '',
      before_value: extra.before_value || '',
      after_value: extra.after_value || '',
      detail: extra.detail || ''
    });
  }

  function buildSummary(db, monthKey) {
    return db.users.filter((u) => u.active).map((w) => {
      const list = db.shifts.filter((s) => s.user_id === w.id && s.month_key === monthKey);
      const days_worked = list.filter((s) => PRESENT.has(s.status)).length;
      const normal_overtime_hours = Number(list.filter((s) => s.status === 'overtime' && s.overtime_hours > 0).reduce((a, b) => a + b.overtime_hours, 0).toFixed(2));
      const holiday_overtime_hours = Number(list.filter((s) => s.status === 'holiday_work' && s.overtime_hours > 0).reduce((a, b) => a + b.overtime_hours, 0).toFixed(2));
      const overtime_hours = Number((normal_overtime_hours + holiday_overtime_hours).toFixed(2));
      const shortage_hours = Number(list.filter((s) => s.overtime_hours < 0).reduce((a, b) => a + Math.abs(b.overtime_hours), 0).toFixed(2));
      const eff = Math.max(0, (normal_overtime_hours - shortage_hours) + holiday_overtime_hours * db.meta.holiday_multiplier);
      return {
        user_id: w.id, full_name: w.full_name, title: w.title,
        employment_type: w.employment_type, badge_color: w.badge_color,
        days_worked, normal_overtime_hours, holiday_overtime_hours,
        overtime_hours, shortage_hours,
        net_overtime_hours: Number((overtime_hours - shortage_hours).toFixed(2)),
        estimated_gross_tl: Number((eff * db.meta.hourly_rate).toFixed(2)),
        leave_days: list.filter((s) => s.status === 'leave').length,
        excused_days: list.filter((s) => s.status === 'excused').length,
        sick_days: list.filter((s) => s.status === 'sick_leave').length,
        absent_days: list.filter((s) => s.status === 'absent').length
      };
    });
  }

  function jsonResp(data, status = 200) {
    return new Response(JSON.stringify(data), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, opts = {}) => {
    const urlStr = typeof input === 'string' ? input : input.url;
    if (!urlStr.startsWith('/api/')) return realFetch(input, opts);

    const method = (opts.method || 'GET').toUpperCase();
    const u = new URL(urlStr, 'http://local.app');
    const path = u.pathname;
    const body = opts.body ? (typeof opts.body === 'string' ? JSON.parse(opts.body) : opts.body) : {};
    const db = loadDb();
    const me = currentUser(db);

    // --- Public endpoints ---
    if (path === '/api/version') {
      return jsonResp({ version: APP_VERSION, build_date: todayIso(), github_repo: GITHUB_REPO });
    }
    if (path === '/api/demo-accounts') {
      return jsonResp({
        enabled: true,
        default_password_hint: '1234',
        accounts: db.users.filter((x) => x.active).map((x) => ({
          tc_no: x.tc_no, full_name: x.full_name, role: x.role, role_label: ROLE_LABELS[x.role], title: x.title
        }))
      });
    }
    if (path === '/api/login' && method === 'POST') {
      const tc = String(body.tc_no || '').trim();
      const pin = String(body.password || '').trim();
      const found = db.users.find((x) => x.tc_no === tc && x.pin === pin && x.active);
      if (!found) return jsonResp({ error: 'TC Kimlik Numarası veya 4 haneli şifre hatalı.' }, 401);
      localStorage.setItem(SESSION_KEY, String(found.id));
      return jsonResp({ user: { id: found.id, tc_masked: maskTc(found.tc_no), full_name: found.full_name, role: found.role, role_label: ROLE_LABELS[found.role], title: found.title } });
    }
    if (path === '/api/register' && method === 'POST') {
      const tc = String(body.tc_no || '').trim();
      const full_name = String(body.full_name || '').trim();
      const birth_date = String(body.birth_date || '').trim();
      const phone = String(body.phone || '').replace(/\D/g, '');
      const pin = String(body.password || '').trim();
      if (!/^\d{11}$/.test(tc)) return jsonResp({ error: 'TC Kimlik No 11 haneli rakam olmalıdır.' }, 400);
      if (full_name.length < 3) return jsonResp({ error: 'Ad Soyad en az 3 karakter olmalıdır.' }, 400);
      if (!birth_date) return jsonResp({ error: 'Doğum tarihi zorunludur.' }, 400);
      if (phone.length < 10) return jsonResp({ error: 'Geçerli bir telefon numarası giriniz.' }, 400);
      if (!/^\d{4}$/.test(pin)) return jsonResp({ error: 'Şifre tam 4 haneli sayı olmalıdır.' }, 400);
      if (db.users.some((x) => x.tc_no === tc)) return jsonResp({ error: 'Bu TC zaten kayıtlı.' }, 409);
      const nu = {
        id: db.nextIds.user++, tc_no: tc, full_name, role: 'worker',
        title: String(body.title || '').trim() || 'Taş Ocağı — Saha Personeli',
        birth_date, phone, employment_type: 'kadrolu', badge_color: '#059669',
        pin, active: true, created_at: nowStr()
      };
      db.users.push(nu);
      addLog(db, nu, 'PERSONEL_KAYIT', { target_user_id: nu.id, target_user_name: full_name, after_value: `TC: ${maskTc(tc)} • Tel: ${phone}`, detail: 'İlk giriş kaydı oluşturuldu.' });
      saveDb(db);
      localStorage.setItem(SESSION_KEY, String(nu.id));
      return jsonResp({ ok: true, user: nu }, 201);
    }
    if (path === '/api/logout' && method === 'POST') {
      localStorage.removeItem(SESSION_KEY);
      return jsonResp({ ok: true });
    }
    if (path === '/api/me') {
      if (!me) return jsonResp({ authenticated: false });
      const pending = me.role === 'worker'
        ? db.objections.filter((o) => o.user_id === me.id && o.status === 'pending').length
        : db.objections.filter((o) => o.status === 'pending').length;
      return jsonResp({
        authenticated: true,
        user: { id: me.id, tc_masked: maskTc(me.tc_no), full_name: me.full_name, role: me.role, role_label: ROLE_LABELS[me.role], title: me.title },
        active_month: db.meta.active_month,
        today: todayIso(),
        oldest_retained_month: shiftMonthKey(monthKeyFromIso(todayIso()), -2),
        pending_objections_count: pending,
        overtime_rate: { hourly_rate: db.meta.hourly_rate, holiday_multiplier: db.meta.holiday_multiplier, period: db.meta.period, updated_at: db.meta.updated_at },
        app_version: APP_VERSION,
        github_repo: GITHUB_REPO
      });
    }

    if (!me) return jsonResp({ error: 'Oturum açmanız gerekiyor.' }, 401);

    if (path === '/api/update/check') {
      if (window.AndroidBridge && window.AndroidBridge.checkUpdate) {
        window.AndroidBridge.checkUpdate();
      }
      return jsonResp({
        status: 'ok', current_version: APP_VERSION, latest_version: APP_VERSION, has_update: false,
        github_repo: GITHUB_REPO,
        message: `Cihaz içi deneme modu aktif (v${APP_VERSION}). Üst bardaki "Güncelle" butonundan GitHub Releases kontrolü yapabilirsiniz.`
      });
    }

    if (path === '/api/change-password' && method === 'POST') {
      const cur = String(body.current_password || '').trim();
      const nw = String(body.new_password || '').trim();
      if (!/^\d{4}$/.test(nw)) return jsonResp({ error: 'Yeni şifre tam 4 haneli sayı olmalıdır.' }, 400);
      if (me.pin !== cur) return jsonResp({ error: 'Mevcut 4 haneli şifre yanlış.' }, 400);
      me.pin = nw;
      addLog(db, me, 'SIFRE_DEGISTIR', { target_user_id: me.id, target_user_name: me.full_name, detail: '4 haneli şifre güncellendi.' });
      saveDb(db);
      return jsonResp({ ok: true });
    }

    if (path === '/api/settings/overtime-rate') {
      if (method === 'GET') {
        return jsonResp({ hourly_rate: db.meta.hourly_rate, holiday_multiplier: db.meta.holiday_multiplier, period: db.meta.period, updated_at: db.meta.updated_at });
      }
      if (me.role !== 'admin') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      db.meta.hourly_rate = Number(body.hourly_rate) || 250;
      db.meta.holiday_multiplier = Number(body.holiday_multiplier) || 2;
      db.meta.period = String(body.period || db.meta.period);
      db.meta.updated_at = nowStr();
      addLog(db, me, 'UCRET_GUNCELLE', { after_value: `${db.meta.hourly_rate} TL/sa, Bayram ${db.meta.holiday_multiplier}x`, detail: '6 aylık mesai ücreti güncellendi.' });
      saveDb(db);
      return jsonResp({ ok: true, ...db.meta });
    }

    if (path === '/api/shifts' && method === 'GET') {
      const mk = u.searchParams.get('month') || db.meta.active_month;
      const closed = db.closures[mk]?.status === 'closed';
      if (me.role === 'worker' || u.searchParams.get('as') === 'worker') {
        const myShifts = db.shifts.filter((s) => s.user_id === me.id && s.month_key === mk);
        const coworkers_by_date = {};
        myShifts.filter((s) => PRESENT.has(s.status)).forEach((s) => {
          coworkers_by_date[s.work_date] = db.shifts
            .filter((o) => o.work_date === s.work_date && o.user_id !== me.id && PRESENT.has(o.status))
            .map((o) => db.users.find((x) => x.id === o.user_id)?.full_name)
            .filter(Boolean)
            .sort();
        });
        const normal_ot = myShifts.filter((s) => s.status === 'overtime' && s.overtime_hours > 0).reduce((a, b) => a + b.overtime_hours, 0);
        const holiday_ot = myShifts.filter((s) => s.status === 'holiday_work' && s.overtime_hours > 0).reduce((a, b) => a + b.overtime_hours, 0);
        const shortage = myShifts.filter((s) => s.overtime_hours < 0).reduce((a, b) => a + Math.abs(b.overtime_hours), 0);
        const eff = Math.max(0, (normal_ot - shortage) + holiday_ot * db.meta.holiday_multiplier);
        return jsonResp({
          month: mk, month_closed: closed, shifts: myShifts, coworkers_by_date,
          overtime_rate: { hourly_rate: db.meta.hourly_rate, holiday_multiplier: db.meta.holiday_multiplier, period: db.meta.period },
          my_summary: {
            days_worked: myShifts.filter((s) => PRESENT.has(s.status)).length,
            normal_overtime_hours: normal_ot, holiday_overtime_hours: holiday_ot,
            overtime_hours: normal_ot + holiday_ot, shortage_hours: shortage,
            net_overtime_hours: Number((normal_ot + holiday_ot - shortage).toFixed(2)),
            effective_paid_hours: eff,
            estimated_gross_tl: Number((eff * db.meta.hourly_rate).toFixed(2)),
            leave_days: myShifts.filter((s) => s.status === 'leave').length,
            excused_days: myShifts.filter((s) => s.status === 'excused').length,
            sick_days: myShifts.filter((s) => s.status === 'sick_leave').length,
            absent_days: myShifts.filter((s) => s.status === 'absent').length
          }
        });
      }
      return jsonResp({
        month: mk, month_closed: closed,
        workers: db.users.filter((x) => x.active),
        shifts: db.shifts.filter((s) => s.month_key === mk),
        summary: buildSummary(db, mk)
      });
    }

    if (path === '/api/shifts' && (method === 'POST' || method === 'DELETE')) {
      if (me.role === 'worker') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      const uid = Number(body.user_id);
      const wd = String(body.work_date || '');
      const mk = monthKeyFromIso(wd);
      if (db.closures[mk]?.status === 'closed') return jsonResp({ error: 'Bu ay kilitlidir.' }, 400);
      const idx = db.shifts.findIndex((s) => s.user_id === uid && s.work_date === wd);
      const target = db.users.find((x) => x.id === uid);
      if (method === 'DELETE') {
        if (idx >= 0) {
          db.shifts.splice(idx, 1);
          addLog(db, me, 'VARDIYA_SIL', { target_user_id: uid, target_user_name: target?.full_name || '', work_date: wd, after_value: 'Silindi', detail: 'Vardiya kaydı silindi.' });
          saveDb(db);
        }
        return jsonResp({ ok: true });
      }
      const st = body.status;
      let hrs = Number(String(body.overtime_hours ?? 0).trim().replace(',', '.'));
      if (!Number.isFinite(hrs)) return jsonResp({ error: 'Mesai saati sayısal olmalıdır.' }, 400);
      if (Math.abs(hrs) > 24) return jsonResp({ error: 'Mesai saati 24 saatten fazla olamaz.' }, 400);
      if (st === 'normal' || st === 'leave' || st === 'excused' || st === 'sick_leave' || st === 'absent') hrs = 0;
      else if (st === 'shortage') hrs = -Math.abs(hrs || 1);
      else hrs = Math.abs(hrs || 1);
      const rec = { id: idx >= 0 ? db.shifts[idx].id : db.nextIds.shift++, user_id: uid, work_date: wd, month_key: mk, status: st, overtime_hours: hrs, note: String(body.note || ''), updated_by: me.id, updated_at: nowStr() };
      if (idx >= 0) db.shifts[idx] = rec; else db.shifts.push(rec);
      addLog(db, me, idx >= 0 ? 'VARDIYA_GUNCELLE' : 'VARDIYA_EKLE', { target_user_id: uid, target_user_name: target?.full_name || '', work_date: wd, after_value: `${STATUS_LABELS[st] || st} (${hrs} sa)`, detail: 'Takvimden kaydedildi.' });
      saveDb(db);
      return jsonResp({ ok: true });
    }

    if (path === '/api/shifts/bulk' && method === 'POST') {
      if (me.role === 'worker') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      const wd = String(body.work_date || '');
      const mk = monthKeyFromIso(wd);
      if (db.closures[mk]?.status === 'closed') return jsonResp({ error: 'Bu ay kilitlidir.' }, 400);
      let saved_count = 0;
      (body.entries || []).forEach((e) => {
        const uid = Number(e.user_id);
        const idx = db.shifts.findIndex((s) => s.user_id === uid && s.work_date === wd);
        if (!e.status || e.status === 'none') {
          if (idx >= 0) { db.shifts.splice(idx, 1); saved_count++; }
          return;
        }
        let hrs = Number(e.overtime_hours || 0);
        if (e.status === 'normal' || e.status === 'leave' || e.status === 'excused' || e.status === 'sick_leave' || e.status === 'absent') hrs = 0;
        else if (e.status === 'shortage') hrs = -Math.abs(hrs || 1);
        else hrs = Math.abs(hrs || 1);
        const rec = { id: idx >= 0 ? db.shifts[idx].id : db.nextIds.shift++, user_id: uid, work_date: wd, month_key: mk, status: e.status, overtime_hours: hrs, note: String(e.note || ''), updated_by: me.id, updated_at: nowStr() };
        if (idx >= 0) db.shifts[idx] = rec; else db.shifts.push(rec);
        saved_count++;
      });
      addLog(db, me, 'VARDIYA_GUNCELLE', { work_date: wd, after_value: `${saved_count} kayıt`, detail: 'Toplu günlük giriş kaydedildi.' });
      saveDb(db);
      return jsonResp({ ok: true, saved_count });
    }

    if (path === '/api/objections' && method === 'GET') {
      const list = ((me.role === 'worker' || u.searchParams.get('as') === 'worker') ? db.objections.filter((o) => o.user_id === me.id) : db.objections).map((o) => {
        const w = db.users.find((x) => x.id === o.user_id);
        const r = db.users.find((x) => x.id === o.resolved_by);
        const sh = db.shifts.find((s) => s.user_id === o.user_id && s.work_date === o.work_date);
        return {
          ...o, worker_name: w?.full_name || '', worker_title: w?.title || '',
          resolved_by_name: r?.full_name || '',
          current_shift_status: sh?.status || null, current_shift_hours: sh?.overtime_hours || 0
        };
      });
      return jsonResp({ objections: list });
    }

    if (path === '/api/objections' && method === 'POST') {
      const wd = String(body.work_date || '').trim();
      const reason = String(body.reason || '').trim();
      const reqStatus = String(body.requested_status || 'overtime').trim();
      const reqHours = body.requested_hours != null && body.requested_hours !== '' ? Number(String(body.requested_hours).trim().replace(',', '.')) : null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(wd)) {
        return jsonResp({ error: 'Geçerli bir gün (tarih) seçmek zorunludur.' }, 400);
      }
      if (reason.length < 5) {
        return jsonResp({ error: 'Açıklama girmek zorunludur (en az 5 karakter).' }, 400);
      }
      if (reqStatus !== 'normal' && (reqHours == null || !Number.isFinite(reqHours) || reqHours <= 0 || reqHours > 24)) {
        return jsonResp({ error: 'Mesai saati girmek zorunludur (0,5 ile 24 saat arası).' }, 400);
      }
      const mk = monthKeyFromIso(wd);
      if (db.closures[mk]?.status === 'closed') {
        return jsonResp({ error: 'Bu ay kesildiği için bildirim veya itiraz yapılamaz.' }, 400);
      }
      const o = {
        id: db.nextIds.obj++, user_id: me.id, work_date: wd, month_key: mk,
        objection_type: body.objection_type || 'overtime_claim',
        requested_status: reqStatus,
        requested_hours: reqHours,
        reason, status: 'pending',
        admin_note: '', foreman_note: '', resolution_note: '', resolved_by: null, created_at: nowStr(), resolved_at: null
      };
      db.objections.unshift(o);
      addLog(db, me, o.objection_type === 'overtime_claim' ? 'MESAI_BILDIR' : 'ITIRAZ_OLUSTUR', { target_user_id: me.id, target_user_name: me.full_name, work_date: wd, after_value: o.reason, detail: 'Yönetici ve Çavuş onayına gönderildi.' });
      saveDb(db);
      return jsonResp({ ok: true, id: o.id }, 201);
    }

    const noteMatch = path.match(/^\/api\/objections\/(\d+)\/note$/);
    if (noteMatch && method === 'POST') {
      if (me.role === 'worker') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      const o = db.objections.find((x) => x.id === Number(noteMatch[1]));
      if (!o) return jsonResp({ error: 'Bulunamadı.' }, 404);
      if (me.role === 'admin') o.admin_note = String(body.note || ''); else o.foreman_note = String(body.note || '');
      saveDb(db);
      return jsonResp({ ok: true });
    }

    const resMatch = path.match(/^\/api\/objections\/(\d+)\/resolve$/);
    if (resMatch && method === 'POST') {
      if (me.role === 'worker') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      const o = db.objections.find((x) => x.id === Number(resMatch[1]));
      if (!o) return jsonResp({ error: 'Bulunamadı.' }, 404);
      const resNote = String(body.resolution_note || '').trim();
      if (body.decision === 'rejected' && resNote.length < 5) {
        return jsonResp({ error: 'Red verirken açıklama girmek zorunludur (en az 5 karakter).' }, 400);
      }
      o.status = body.decision;
      o.resolution_note = resNote;
      o.resolved_by = me.id;
      o.resolved_at = nowStr();
      if (body.decision === 'approved' && body.apply_shift) {
        const idx = db.shifts.findIndex((s) => s.user_id === o.user_id && s.work_date === o.work_date);
        const st = body.shift_status || 'overtime';
        const hrs = st === 'normal' ? 0 : (st === 'shortage' ? -Math.abs(Number(body.shift_overtime_hours || 1)) : Math.abs(Number(body.shift_overtime_hours || 1)));
        const rec = { id: idx >= 0 ? db.shifts[idx].id : db.nextIds.shift++, user_id: o.user_id, work_date: o.work_date, month_key: o.month_key, status: st, overtime_hours: hrs, note: 'Onaylanan mesai bildirimi', updated_by: me.id, updated_at: nowStr() };
        if (idx >= 0) db.shifts[idx] = rec; else db.shifts.push(rec);
      }
      addLog(db, me, body.decision === 'approved' ? 'ITIRAZ_ONAYLA' : 'ITIRAZ_REDDET', { target_user_id: o.user_id, work_date: o.work_date, after_value: o.status, detail: o.resolution_note });
      saveDb(db);
      return jsonResp({ ok: true });
    }

    if (path === '/api/audit-logs') {
      if (me.role === 'worker') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      const q = (u.searchParams.get('q') || '').toLowerCase();
      const logs = q ? db.audit_logs.filter((l) => JSON.stringify(l).toLowerCase().includes(q)) : db.audit_logs;
      return jsonResp({ logs: logs.slice(0, 200) });
    }

    if (path === '/api/months') {
      return jsonResp({
        active_month: db.meta.active_month,
        oldest_retained_month: shiftMonthKey(monthKeyFromIso(todayIso()), -2),
        closures: Object.values(db.closures),
        counts: { shifts: db.shifts.length, objections: db.objections.length, audit_logs: db.audit_logs.length }
      });
    }

    const closeMatch = path.match(/^\/api\/months\/([^/]+)\/close$/);
    if (closeMatch && method === 'POST') {
      if (me.role !== 'admin') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      const mk = closeMatch[1];
      db.closures[mk] = { month_key: mk, status: 'closed', closed_at: nowStr() };
      const next = shiftMonthKey(mk, 1);
      db.meta.active_month = next;
      addLog(db, me, 'AY_KESIMI', { before_value: mk, after_value: `Kesildi → ${next}`, detail: 'Ay sonu kesimi yapıldı.' });
      saveDb(db);
      return jsonResp({ ok: true, closed_month: mk, next_month: next });
    }

    if (path === '/api/retention/purge' && method === 'POST') {
      if (me.role !== 'admin') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      const oldest = shiftMonthKey(monthKeyFromIso(todayIso()), -2);
      const bShifts = db.shifts.length;
      const bObjs = db.objections.length;
      const bLogs = db.audit_logs.length;
      db.shifts = db.shifts.filter((s) => s.month_key >= oldest);
      db.objections = db.objections.filter((o) => o.month_key >= oldest);
      db.audit_logs = db.audit_logs.filter((l) => String(l.created_at || '').slice(0, 7) >= oldest);
      const total_deleted = (bShifts - db.shifts.length) + (bObjs - db.objections.length) + (bLogs - db.audit_logs.length);
      addLog(db, me, 'ESKI_KAYIT_TEMIZLE', { after_value: `${total_deleted} kayıt silindi`, detail: `3 ay kuralı temizliği (en eski ay: ${oldest}).` });
      saveDb(db);
      return jsonResp({ ok: true, total_deleted, oldest_retained_month: oldest });
    }

    if (path === '/api/workers' && method === 'GET') {
      if (me.role === 'worker') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      return jsonResp({
        users: db.users.map((x) => ({
          id: x.id, tc_masked: maskTc(x.tc_no), tc_no: me.role === 'admin' ? x.tc_no : undefined,
          full_name: x.full_name, role: x.role, role_label: ROLE_LABELS[x.role], title: x.title,
          birth_date: me.role === 'admin' ? x.birth_date : undefined, phone: me.role === 'admin' ? x.phone : undefined,
          employment_type: x.employment_type, badge_color: x.badge_color, active: x.active
        }))
      });
    }

    if (path === '/api/workers' && method === 'POST') {
      if (me.role !== 'admin') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      const tc = String(body.tc_no || '').trim();
      const full_name = String(body.full_name || '').trim();
      const pin = String(body.password || '').trim();
      if (!/^\d{11}$/.test(tc)) return jsonResp({ error: 'TC Kimlik No 11 haneli rakam olmalıdır.' }, 400);
      if (full_name.length < 3) return jsonResp({ error: 'Ad Soyad en az 3 karakter olmalıdır.' }, 400);
      if (!/^\d{4}$/.test(pin)) return jsonResp({ error: 'Başlangıç şifresi tam 4 haneli sayı olmalıdır.' }, 400);
      if (db.users.some((x) => x.tc_no === tc)) return jsonResp({ error: 'Bu TC Kimlik Numarası zaten kayıtlı.' }, 409);
      const nu = {
        id: db.nextIds.user++, tc_no: tc, full_name,
        role: body.role || 'worker', title: String(body.title || '').trim() || 'Taş Ocağı — Saha Personeli',
        birth_date: String(body.birth_date || ''), phone: String(body.phone || ''),
        employment_type: body.employment_type || 'kadrolu',
        badge_color: body.badge_color || '#059669', pin, active: true, created_at: nowStr()
      };
      db.users.push(nu);
      addLog(db, me, 'PERSONEL_EKLE', { target_user_id: nu.id, target_user_name: nu.full_name, after_value: `${nu.full_name} [${ROLE_LABELS[nu.role]}]`, detail: 'Yeni personel kadroya eklendi.' });
      saveDb(db);
      return jsonResp({ ok: true, id: nu.id }, 201);
    }

    const wMatch = path.match(/^\/api\/workers\/(\d+)$/);
    if (wMatch && method === 'PUT') {
      if (me.role !== 'admin') return jsonResp({ error: 'Yetkiniz yok.' }, 403);
      const t = db.users.find((x) => x.id === Number(wMatch[1]));
      if (!t) return jsonResp({ error: 'Bulunamadı.' }, 404);
      t.tc_no = String(body.tc_no || t.tc_no);
      t.full_name = String(body.full_name || t.full_name);
      t.title = String(body.title || t.title);
      t.birth_date = String(body.birth_date ?? t.birth_date);
      t.phone = String(body.phone ?? t.phone);
      t.employment_type = body.employment_type || t.employment_type;
      t.badge_color = body.badge_color || t.badge_color;
      t.role = body.role || t.role;
      t.active = body.active !== undefined ? Boolean(body.active) : t.active;
      if (body.new_password) t.pin = String(body.new_password);
      addLog(db, me, 'PERSONEL_GUNCELLE', { target_user_id: t.id, target_user_name: t.full_name, after_value: `${t.full_name} [${ROLE_LABELS[t.role]}]`, detail: 'Personel bilgileri güncellendi.' });
      saveDb(db);
      return jsonResp({ ok: true });
    }

    return jsonResp({ error: 'Cihaz içi modda bu işlem için sunucu bağlantısı gerekir.' }, 400);
  };
})();
