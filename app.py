import csv
import io
import json
import math
import os
import secrets
import threading
import time
import urllib.error
import urllib.request
from datetime import date, datetime
from functools import wraps

from flask import Flask, Response, jsonify, request, send_from_directory, session

from db import (
    PRESENT_STATUSES,
    ROLE_LABELS,
    STATUS_LABELS,
    build_month_summary,
    enforce_retention_policy,
    get_conn,
    hash_password,
    init_db,
    log_audit,
    mask_tc,
    month_key_from_date,
    oldest_retained_month_key,
    seed_admin_only,
    seed_demo_data,
    shift_month_key,
    verify_password,
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")

APP_VERSION = "2.7.0"
APP_BUILD_DATE = "2026-11-27"
GITHUB_REPO = os.environ.get("VARDIYA_GITHUB_REPO", "lyldz/tasocagi-mt")

DEMO_MODE = os.environ.get("VARDIYA_DEMO_MODE", "1") == "1"

app = Flask(__name__, static_folder=STATIC_DIR, static_url_path="")
_secret = os.environ.get("VARDIYA_SECRET_KEY")
if not _secret and not DEMO_MODE:
    raise RuntimeError("Canlı modda (VARDIYA_DEMO_MODE=0) VARDIYA_SECRET_KEY zorunludur.")
app.secret_key = _secret or secrets.token_hex(32)
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("VARDIYA_COOKIE_SECURE", "0") == "1",
    JSON_AS_ASCII=False,
)

# --- Giriş denemesi sınırı (4 haneli şifre kaba kuvvet koruması) ---
LOGIN_MAX_FAILS = 5
LOGIN_LOCK_SECONDS = 15 * 60
_login_fails: dict[str, tuple[int, float]] = {}
_login_lock = threading.Lock()


def _login_key(tc_no: str) -> str:
    return tc_no


def _login_locked_for(key: str) -> int:
    with _login_lock:
        count, until = _login_fails.get(key, (0, 0.0))
        if count >= LOGIN_MAX_FAILS and until > time.time():
            return int(until - time.time()) + 1
        if count >= LOGIN_MAX_FAILS and until <= time.time():
            _login_fails.pop(key, None)
        return 0


def _login_register_fail(key: str) -> None:
    with _login_lock:
        count, _ = _login_fails.get(key, (0, 0.0))
        _login_fails[key] = (count + 1, time.time() + LOGIN_LOCK_SECONDS)


def _login_reset(key: str) -> None:
    with _login_lock:
        _login_fails.pop(key, None)


def parse_hours(raw) -> float:
    """Saat değerini ayrıştırır: TR virgülü kabul eder, nan/inf reddeder."""
    if raw in (None, ""):
        return 0.0
    try:
        val = float(str(raw).strip().replace(",", "."))
    except (ValueError, TypeError):
        raise ValueError("Mesai saati sayısal olmalıdır.")
    if not math.isfinite(val):
        raise ValueError("Mesai saati sayısal olmalıdır.")
    return val


def format_shift_summary(status: str, overtime_hours: float, note: str = "") -> str:
    label = STATUS_LABELS.get(status, status)
    if overtime_hours > 0:
        hrs_str = f" (+{overtime_hours:g} sa)"
    elif overtime_hours < 0:
        hrs_str = f" ({overtime_hours:g} sa)"
    else:
        hrs_str = ""
    note_str = f" — {note}" if note else ""
    return f"{label}{hrs_str}{note_str}"


def maybe_run_daily_retention(conn) -> None:
    today_str = date.today().isoformat()
    row = conn.execute("SELECT value FROM app_meta WHERE key = 'last_retention_check'").fetchone()
    if not row or row["value"] != today_str:
        enforce_retention_policy(conn, record_log=True)
        conn.commit()


def get_current_user():
    uid = session.get("user_id")
    if not uid:
        return None
    conn = get_conn()
    try:
        user = conn.execute(
            "SELECT id, tc_no, full_name, role, title, active FROM users WHERE id = ?",
            (uid,),
        ).fetchone()
        if not user or not user["active"]:
            session.clear()
            return None
        return dict(user)
    finally:
        conn.close()


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = get_current_user()
        if not user:
            return jsonify({"error": "Oturum açmanız gerekiyor."}), 401
        return fn(user, *args, **kwargs)

    return wrapper


def roles_required(*allowed_roles):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = get_current_user()
            if not user:
                return jsonify({"error": "Oturum açmanız gerekiyor."}), 401
            if user["role"] not in allowed_roles:
                return jsonify({"error": "Bu işlem için yetkiniz bulunmuyor."}), 403
            return fn(user, *args, **kwargs)

        return wrapper

    return decorator


def wants_worker_view(user) -> bool:
    """Personel rolü her zaman kendi verisini görür; Yönetici/Çavuş '?as=worker' ile çalışan ekranını (yalnız kendi verisi) önizleyebilir."""
    return user["role"] == "worker" or request.args.get("as") == "worker"


def is_month_closed(conn, month_key: str) -> bool:
    row = conn.execute(
        "SELECT status FROM month_closures WHERE month_key = ?", (month_key,)
    ).fetchone()
    return bool(row and row["status"] == "closed")


def validate_month_key(month_key: str) -> bool:
    try:
        parts = month_key.split("-")
        if len(parts) != 2:
            return False
        y, m = int(parts[0]), int(parts[1])
        return 2020 <= y <= 2100 and 1 <= m <= 12
    except Exception:
        return False


def validate_work_date(work_date: str) -> date | None:
    try:
        return date.fromisoformat(work_date)
    except Exception:
        return None


# --- Static Frontend ---
@app.route("/")
def index():
    return send_from_directory(STATIC_DIR, "index.html")


# --- Auth Endpoints ---
@app.route("/api/demo-accounts", methods=["GET"])
def api_demo_accounts():
    if not DEMO_MODE:
        return jsonify({"enabled": False, "accounts": []})
    conn = get_conn()
    try:
        rows = conn.execute(
            """
            SELECT tc_no, full_name, role, title
            FROM users
            WHERE active = 1
            ORDER BY CASE role WHEN 'admin' THEN 1 WHEN 'foreman' THEN 2 ELSE 3 END, id ASC
            """
        ).fetchall()
        accounts = [
            {
                "tc_no": r["tc_no"],
                "full_name": r["full_name"],
                "role": r["role"],
                "role_label": ROLE_LABELS[r["role"]],
                "title": r["title"],
            }
            for r in rows
        ]
        return jsonify({"enabled": True, "default_password_hint": "1234", "accounts": accounts})
    finally:
        conn.close()


def _normalize_phone(raw: str) -> str:
    digits = "".join(ch for ch in str(raw or "") if ch.isdigit())
    return digits


def _is_valid_pin(pin: str) -> bool:
    return len(pin) == 4 and pin.isdigit()


@app.route("/api/register", methods=["POST"])
def api_register():
    """İlk girişte personelin TC, Ad Soyad, Doğum Tarihi, Telefon ve kendi 4 haneli şifresi ile kaydı (yalnızca deneme modunda)."""
    if not DEMO_MODE:
        return jsonify({"error": "Kayıt kapalıdır. Personeli Yönetici ekler; giriş için Yöneticiye başvurunuz."}), 403
    data = request.get_json(silent=True) or {}
    tc_no = str(data.get("tc_no", "")).strip()
    full_name = str(data.get("full_name", "")).strip()
    birth_date = str(data.get("birth_date", "")).strip()
    phone = _normalize_phone(data.get("phone", ""))
    title = str(data.get("title", "")).strip() or "Taş Ocağı — Saha Personeli"
    password = str(data.get("password", "")).strip()

    if len(tc_no) != 11 or not tc_no.isdigit():
        return jsonify({"error": "TC Kimlik Numarası 11 haneli rakam olmalıdır."}), 400
    if len(full_name) < 3:
        return jsonify({"error": "Ad Soyad en az 3 karakter olmalıdır."}), 400
    if not validate_work_date(birth_date):
        return jsonify({"error": "Geçerli bir doğum tarihi giriniz."}), 400
    if len(phone) < 10 or len(phone) > 12:
        return jsonify({"error": "Geçerli bir telefon numarası giriniz (en az 10 hane)."}), 400
    if not _is_valid_pin(password):
        return jsonify({"error": "Şifre tam 4 haneli rakam olmalıdır (Örn: 4829)."}), 400

    conn = get_conn()
    try:
        exists = conn.execute("SELECT id FROM users WHERE tc_no = ?", (tc_no,)).fetchone()
        if exists:
            return jsonify({"error": "Bu TC Kimlik Numarası zaten kayıtlı. Giriş Yap sekmesini kullanınız."}), 409

        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        cur = conn.execute(
            """
            INSERT INTO users (tc_no, full_name, role, title, birth_date, phone, password_hash, active, created_at)
            VALUES (?, ?, 'worker', ?, ?, ?, ?, 1, ?)
            """,
            (tc_no, full_name, title[:80], birth_date, phone, hash_password(password), now_str),
        )
        new_id = cur.lastrowid
        log_audit(
            conn,
            actor_id=new_id,
            actor_name=full_name,
            actor_role="worker",
            action="PERSONEL_KAYIT",
            target_user_id=new_id,
            target_user_name=full_name,
            after_value=f"TC: {mask_tc(tc_no)} • Tel: {phone} • Doğum: {birth_date}",
            detail="Personel ilk girişte kendi 4 haneli şifresi ile kayıt oldu.",
        )
        conn.commit()
        session["user_id"] = new_id
        return jsonify(
            {
                "ok": True,
                "user": {
                    "id": new_id,
                    "tc_masked": mask_tc(tc_no),
                    "full_name": full_name,
                    "role": "worker",
                    "role_label": ROLE_LABELS["worker"],
                    "title": title[:80],
                },
            }
        ), 201
    finally:
        conn.close()


@app.route("/api/login", methods=["POST"])
def api_login():
    data = request.get_json(silent=True) or {}
    tc_no = str(data.get("tc_no", "")).strip()
    password = str(data.get("password", ""))

    if len(tc_no) != 11 or not tc_no.isdigit():
        return jsonify({"error": "TC Kimlik Numarası 11 haneli rakam olmalıdır."}), 400
    if not _is_valid_pin(password):
        return jsonify({"error": "Şifre 4 haneli sayı olmalıdır."}), 400

    lock_key = _login_key(tc_no)
    wait = _login_locked_for(lock_key)
    if wait:
        return jsonify({"error": f"Çok fazla hatalı deneme. {max(1, wait // 60)} dakika sonra tekrar deneyiniz."}), 429

    conn = get_conn()
    try:
        maybe_run_daily_retention(conn)
        user = conn.execute(
            "SELECT id, tc_no, full_name, role, title, password_hash, active FROM users WHERE tc_no = ?",
            (tc_no,),
        ).fetchone()
        if not user or not user["active"] or not verify_password(password, user["password_hash"]):
            _login_register_fail(lock_key)
            return jsonify({"error": "TC Kimlik Numarası veya 4 haneli şifre hatalı."}), 401

        _login_reset(lock_key)

        session["user_id"] = user["id"]
        return jsonify(
            {
                "user": {
                    "id": user["id"],
                    "tc_masked": mask_tc(user["tc_no"]),
                    "full_name": user["full_name"],
                    "role": user["role"],
                    "role_label": ROLE_LABELS[user["role"]],
                    "title": user["title"],
                }
            }
        )
    finally:
        conn.close()


@app.route("/api/logout", methods=["POST"])
def api_logout():
    session.clear()
    return jsonify({"ok": True})


@app.route("/api/me", methods=["GET"])
def api_me():
    user = get_current_user()
    if not user:
        return jsonify({"authenticated": False}), 200

    conn = get_conn()
    try:
        maybe_run_daily_retention(conn)
        meta_row = conn.execute("SELECT value FROM app_meta WHERE key = 'active_month'").fetchone()
        active_month = meta_row["value"] if meta_row else month_key_from_date(date.today())

        if user["role"] in ("admin", "foreman"):
            pending_count = conn.execute(
                "SELECT COUNT(*) FROM objections WHERE status = 'pending'"
            ).fetchone()[0]
        else:
            pending_count = conn.execute(
                "SELECT COUNT(*) FROM objections WHERE user_id = ? AND status = 'pending'",
                (user["id"],),
            ).fetchone()[0]

        return jsonify(
            {
                "authenticated": True,
                "user": {
                    "id": user["id"],
                    "tc_masked": mask_tc(user["tc_no"]),
                    "full_name": user["full_name"],
                    "role": user["role"],
                    "role_label": ROLE_LABELS[user["role"]],
                    "title": user["title"],
                },
                "active_month": active_month,
                "today": date.today().isoformat(),
                "oldest_retained_month": oldest_retained_month_key(),
                "pending_objections_count": pending_count,
                "overtime_rate": get_overtime_rate_info(conn),
                "app_version": APP_VERSION,
                "github_repo": GITHUB_REPO,
            }
        )
    finally:
        conn.close()


@app.route("/api/change-password", methods=["POST"])
@login_required
def api_change_password(user):
    data = request.get_json(silent=True) or {}
    current_pw = str(data.get("current_password", "")).strip()
    new_pw = str(data.get("new_password", "")).strip()

    if not _is_valid_pin(new_pw):
        return jsonify({"error": "Yeni şifre tam 4 haneli sayı olmalıdır."}), 400

    conn = get_conn()
    try:
        row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (user["id"],)).fetchone()
        if not verify_password(current_pw, row["password_hash"]):
            return jsonify({"error": "Mevcut 4 haneli şifreniz yanlış."}), 400

        conn.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (hash_password(new_pw), user["id"]),
        )
        log_audit(
            conn,
            actor_id=user["id"],
            actor_name=user["full_name"],
            actor_role=user["role"],
            action="SIFRE_DEGISTIR",
            target_user_id=user["id"],
            target_user_name=user["full_name"],
            detail="Kullanıcı kendi 4 haneli şifresini güncelledi.",
        )
        conn.commit()
        return jsonify({"ok": True})
    finally:
        conn.close()


# --- Shifts / Calendar Endpoints ---
@app.route("/api/shifts", methods=["GET"])
@login_required
def api_get_shifts(user):
    month_key = request.args.get("month") or month_key_from_date(date.today())
    if not validate_month_key(month_key):
        return jsonify({"error": "Geçersiz ay formatı (YYYY-AA)."}), 400

    conn = get_conn()
    try:
        closure_row = conn.execute(
            """
            SELECT mc.month_key, mc.status, mc.closed_at, mc.note, u.full_name AS closed_by_name
            FROM month_closures mc
            LEFT JOIN users u ON u.id = mc.closed_by
            WHERE mc.month_key = ?
            """,
            (month_key,),
        ).fetchone()
        month_closed = bool(closure_row and closure_row["status"] == "closed")
        closure_info = (
            {
                "status": closure_row["status"],
                "closed_at": closure_row["closed_at"],
                "closed_by_name": closure_row["closed_by_name"],
                "note": closure_row["note"],
            }
            if closure_row
            else {"status": "open", "closed_at": None, "closed_by_name": None, "note": ""}
        )

        # STRICT WORKER PRIVACY VIEW
        if wants_worker_view(user):
            my_rows = conn.execute(
                """
                SELECT id, work_date, status, overtime_hours, note, updated_at
                FROM shifts
                WHERE user_id = ? AND month_key = ?
                ORDER BY work_date ASC
                """,
                (user["id"], month_key),
            ).fetchall()

            my_shifts = [dict(r) for r in my_rows]
            present_dates = [r["work_date"] for r in my_rows if r["status"] in PRESENT_STATUSES]

            # ONLY names of coworkers who were ALSO present on the exact days this worker worked.
            # NEVER hours, NEVER overtime, NEVER money, NEVER days this worker did not work.
            coworkers_by_date: dict[str, list[str]] = {}
            if present_dates:
                placeholders = ",".join("?" for _ in present_dates)
                co_rows = conn.execute(
                    f"""
                    SELECT s.work_date, u.full_name
                    FROM shifts s
                    JOIN users u ON u.id = s.user_id
                    WHERE s.work_date IN ({placeholders})
                      AND s.user_id != ?
                      AND s.status IN ('normal', 'overtime', 'shortage', 'holiday_work')
                      AND u.active = 1
                    ORDER BY u.full_name ASC
                    """,
                    (*present_dates, user["id"]),
                ).fetchall()
                for cr in co_rows:
                    coworkers_by_date.setdefault(cr["work_date"], []).append(cr["full_name"])

            days_worked = sum(1 for s in my_shifts if s["status"] in PRESENT_STATUSES)
            normal_overtime_hours = round(
                sum(s["overtime_hours"] for s in my_shifts if s["status"] == "overtime" and s["overtime_hours"] > 0), 2
            )
            holiday_overtime_hours = round(
                sum(s["overtime_hours"] for s in my_shifts if s["status"] == "holiday_work" and s["overtime_hours"] > 0), 2
            )
            overtime_hours = round(normal_overtime_hours + holiday_overtime_hours, 2)
            shortage_hours = round(sum(abs(s["overtime_hours"]) for s in my_shifts if s["overtime_hours"] < 0), 2)
            net_overtime_hours = round(overtime_hours - shortage_hours, 2)
            leave_days = sum(1 for s in my_shifts if s["status"] == "leave")
            excused_days = sum(1 for s in my_shifts if s["status"] == "excused")
            sick_days = sum(1 for s in my_shifts if s["status"] == "sick_leave")
            absent_days = sum(1 for s in my_shifts if s["status"] == "absent")
            rate_info = get_overtime_rate_info(conn)
            h_mult = rate_info["holiday_multiplier"]
            effective_paid_hours = max(
                0.0, round((normal_overtime_hours - shortage_hours) + (holiday_overtime_hours * h_mult), 2)
            )
            estimated_gross_tl = round(effective_paid_hours * rate_info["hourly_rate"], 2)

            return jsonify(
                {
                    "month": month_key,
                    "month_closed": month_closed,
                    "closure": closure_info,
                    "shifts": my_shifts,
                    "coworkers_by_date": coworkers_by_date,
                    "overtime_rate": rate_info,
                    "my_summary": {
                        "days_worked": days_worked,
                        "normal_overtime_hours": normal_overtime_hours,
                        "holiday_overtime_hours": holiday_overtime_hours,
                        "overtime_hours": overtime_hours,
                        "shortage_hours": shortage_hours,
                        "net_overtime_hours": net_overtime_hours,
                        "effective_paid_hours": effective_paid_hours,
                        "estimated_gross_tl": estimated_gross_tl,
                        "leave_days": leave_days,
                        "excused_days": excused_days,
                        "sick_days": sick_days,
                        "absent_days": absent_days,
                    },
                }
            )

        # ADMIN & FOREMAN VIEW (all 20 active staff including Yönetici & Çavuş)
        workers = [
            dict(r)
            for r in conn.execute(
                """
                SELECT id, full_name, title, role, employment_type, badge_color, active
                FROM users
                WHERE active = 1
                ORDER BY id ASC
                """
            ).fetchall()
        ]
        shift_rows = conn.execute(
            """
            SELECT s.id, s.user_id, s.work_date, s.status, s.overtime_hours, s.note,
                   s.updated_at, u.full_name AS updated_by_name
            FROM shifts s
            LEFT JOIN users u ON u.id = s.updated_by
            WHERE s.month_key = ?
            ORDER BY s.work_date ASC, s.user_id ASC
            """,
            (month_key,),
        ).fetchall()

        summary = build_month_summary(conn, month_key)

        return jsonify(
            {
                "month": month_key,
                "month_closed": month_closed,
                "closure": closure_info,
                "workers": workers,
                "shifts": [dict(r) for r in shift_rows],
                "summary": summary,
            }
        )
    finally:
        conn.close()


def _normalize_shift_payload(status: str, overtime_hours_raw) -> tuple[str, float]:
    if status not in STATUS_LABELS:
        raise ValueError("Geçersiz vardiya durumu.")
    hrs = parse_hours(overtime_hours_raw)

    if abs(hrs) > 24:
        raise ValueError("Mesai saati 24 saatten fazla olamaz.")

    if status == "normal":
        hrs = 0.0
    elif status in ("leave", "excused", "sick_leave", "absent"):
        hrs = 0.0
    elif status in ("overtime", "holiday_work"):
        hrs = abs(hrs)
        if hrs == 0:
            hrs = 1.0
    elif status == "shortage":
        hrs = -abs(hrs)
        if hrs == 0:
            hrs = -1.0

    return status, round(hrs, 2)


@app.route("/api/shifts", methods=["POST"])
@roles_required("admin", "foreman")
def api_upsert_shift(user):
    data = request.get_json(silent=True) or {}
    user_id = data.get("user_id")
    work_date_str = str(data.get("work_date", "")).strip()
    note = str(data.get("note", "")).strip()[:240]

    parsed_date = validate_work_date(work_date_str)
    if not parsed_date or not user_id:
        return jsonify({"error": "Personel ve geçerli tarih seçilmelidir."}), 400

    month_key = month_key_from_date(parsed_date)
    if month_key < oldest_retained_month_key():
        return jsonify({"error": "3 aydan eski tarihlere kayıt girilemez."}), 400

    try:
        status, overtime_hours = _normalize_shift_payload(
            str(data.get("status", "")), data.get("overtime_hours", 0)
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    conn = get_conn()
    try:
        if is_month_closed(conn, month_key):
            return jsonify({"error": f"{month_key} ayı kesilmiş ve kilitlenmiştir. Değişiklik yapılamaz."}), 400

        target = conn.execute(
            "SELECT id, full_name, role FROM users WHERE id = ? AND active = 1",
            (user_id,),
        ).fetchone()
        if not target:
            return jsonify({"error": "Personel bulunamadı."}), 404

        existing = conn.execute(
            "SELECT id, status, overtime_hours, note FROM shifts WHERE user_id = ? AND work_date = ?",
            (user_id, work_date_str),
        ).fetchone()

        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        after_str = format_shift_summary(status, overtime_hours, note)

        if existing:
            before_str = format_shift_summary(
                existing["status"], existing["overtime_hours"], existing["note"]
            )
            conn.execute(
                """
                UPDATE shifts
                SET status = ?, overtime_hours = ?, note = ?, updated_by = ?, updated_at = ?
                WHERE id = ?
                """,
                (status, overtime_hours, note, user["id"], now_str, existing["id"]),
            )
            if before_str != after_str:
                log_audit(
                    conn,
                    actor_id=user["id"],
                    actor_name=user["full_name"],
                    actor_role=user["role"],
                    action="VARDIYA_GUNCELLE",
                    target_user_id=target["id"],
                    target_user_name=target["full_name"],
                    work_date=work_date_str,
                    before_value=before_str,
                    after_value=after_str,
                    detail="Takvim üzerinden vardiya/mesai kaydı güncellendi.",
                )
        else:
            conn.execute(
                """
                INSERT INTO shifts (user_id, work_date, month_key, status, overtime_hours, note, updated_by, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, work_date_str, month_key, status, overtime_hours, note, user["id"], now_str),
            )
            log_audit(
                conn,
                actor_id=user["id"],
                actor_name=user["full_name"],
                actor_role=user["role"],
                action="VARDIYA_EKLE",
                target_user_id=target["id"],
                target_user_name=target["full_name"],
                work_date=work_date_str,
                before_value="Kayıt yok",
                after_value=after_str,
                detail="Takvim üzerinden yeni vardiya/mesai kaydı eklendi.",
            )

        conn.commit()
        return jsonify({"ok": True})
    finally:
        conn.close()


@app.route("/api/shifts/bulk", methods=["POST"])
@roles_required("admin", "foreman")
def api_bulk_shifts(user):
    data = request.get_json(silent=True) or {}
    work_date_str = str(data.get("work_date", "")).strip()
    entries = data.get("entries", [])

    parsed_date = validate_work_date(work_date_str)
    if not parsed_date or not isinstance(entries, list):
        return jsonify({"error": "Geçerli tarih ve personel listesi gereklidir."}), 400

    month_key = month_key_from_date(parsed_date)
    if month_key < oldest_retained_month_key():
        return jsonify({"error": "3 aydan eski tarihlere kayıt girilemez."}), 400

    conn = get_conn()
    try:
        if is_month_closed(conn, month_key):
            return jsonify({"error": f"{month_key} ayı kesilmiş ve kilitlenmiştir."}), 400

        workers_map = {
            r["id"]: r["full_name"]
            for r in conn.execute("SELECT id, full_name FROM users WHERE active = 1").fetchall()
        }
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        saved_count = 0

        for item in entries:
            uid = item.get("user_id")
            if uid not in workers_map:
                continue
            raw_status = str(item.get("status", "")).strip()
            note = str(item.get("note", "")).strip()[:240]

            existing = conn.execute(
                "SELECT id, status, overtime_hours, note FROM shifts WHERE user_id = ? AND work_date = ?",
                (uid, work_date_str),
            ).fetchone()

            if raw_status == "" or raw_status == "none":
                if existing:
                    before_str = format_shift_summary(
                        existing["status"], existing["overtime_hours"], existing["note"]
                    )
                    conn.execute("DELETE FROM shifts WHERE id = ?", (existing["id"],))
                    log_audit(
                        conn,
                        actor_id=user["id"],
                        actor_name=user["full_name"],
                        actor_role=user["role"],
                        action="VARDIYA_SIL",
                        target_user_id=uid,
                        target_user_name=workers_map[uid],
                        work_date=work_date_str,
                        before_value=before_str,
                        after_value="Silindi",
                        detail="Toplu günlük giriş ile kayıt kaldırıldı.",
                    )
                    saved_count += 1
                continue

            try:
                status, overtime_hours = _normalize_shift_payload(
                    raw_status, item.get("overtime_hours", 0)
                )
            except ValueError as exc:
                return jsonify({"error": f"{workers_map[uid]}: {exc}"}), 400

            after_str = format_shift_summary(status, overtime_hours, note)
            if existing:
                before_str = format_shift_summary(
                    existing["status"], existing["overtime_hours"], existing["note"]
                )
                if before_str != after_str:
                    conn.execute(
                        """
                        UPDATE shifts
                        SET status = ?, overtime_hours = ?, note = ?, updated_by = ?, updated_at = ?
                        WHERE id = ?
                        """,
                        (status, overtime_hours, note, user["id"], now_str, existing["id"]),
                    )
                    log_audit(
                        conn,
                        actor_id=user["id"],
                        actor_name=user["full_name"],
                        actor_role=user["role"],
                        action="VARDIYA_GUNCELLE",
                        target_user_id=uid,
                        target_user_name=workers_map[uid],
                        work_date=work_date_str,
                        before_value=before_str,
                        after_value=after_str,
                        detail="Toplu günlük giriş ile güncellendi.",
                    )
                    saved_count += 1
            else:
                conn.execute(
                    """
                    INSERT INTO shifts (user_id, work_date, month_key, status, overtime_hours, note, updated_by, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (uid, work_date_str, month_key, status, overtime_hours, note, user["id"], now_str),
                )
                log_audit(
                    conn,
                    actor_id=user["id"],
                    actor_name=user["full_name"],
                    actor_role=user["role"],
                    action="VARDIYA_EKLE",
                    target_user_id=uid,
                    target_user_name=workers_map[uid],
                    work_date=work_date_str,
                    before_value="Kayıt yok",
                    after_value=after_str,
                    detail="Toplu günlük giriş ile eklendi.",
                )
                saved_count += 1

        conn.commit()
        return jsonify({"ok": True, "saved_count": saved_count})
    finally:
        conn.close()


@app.route("/api/shifts", methods=["DELETE"])
@roles_required("admin", "foreman")
def api_delete_shift(user):
    data = request.get_json(silent=True) or {}
    user_id = data.get("user_id")
    work_date_str = str(data.get("work_date", "")).strip()
    parsed_date = validate_work_date(work_date_str)
    if not parsed_date or not user_id:
        return jsonify({"error": "Personel ve tarih gereklidir."}), 400

    month_key = month_key_from_date(parsed_date)
    conn = get_conn()
    try:
        if is_month_closed(conn, month_key):
            return jsonify({"error": f"{month_key} ayı kilitlidir, silme yapılamaz."}), 400

        existing = conn.execute(
            """
            SELECT s.id, s.status, s.overtime_hours, s.note, u.full_name
            FROM shifts s
            JOIN users u ON u.id = s.user_id
            WHERE s.user_id = ? AND s.work_date = ?
            """,
            (user_id, work_date_str),
        ).fetchone()
        if not existing:
            return jsonify({"error": "Silinecek kayıt bulunamadı."}), 404

        before_str = format_shift_summary(
            existing["status"], existing["overtime_hours"], existing["note"]
        )
        conn.execute("DELETE FROM shifts WHERE id = ?", (existing["id"],))
        log_audit(
            conn,
            actor_id=user["id"],
            actor_name=user["full_name"],
            actor_role=user["role"],
            action="VARDIYA_SIL",
            target_user_id=user_id,
            target_user_name=existing["full_name"],
            work_date=work_date_str,
            before_value=before_str,
            after_value="Silindi",
            detail="Vardiya kaydı silindi.",
        )
        conn.commit()
        return jsonify({"ok": True})
    finally:
        conn.close()


# --- Objections (İtirazlar — Personel açar, Yönetici & Çavuş ortak görür ve karara bağlar) ---
@app.route("/api/objections", methods=["GET"])
@login_required
def api_get_objections(user):
    status_filter = request.args.get("status", "").strip()
    month_filter = request.args.get("month", "").strip()

    conn = get_conn()
    try:
        query = """
            SELECT o.*, u.full_name AS worker_name, u.title AS worker_title,
                   r.full_name AS resolved_by_name, r.role AS resolved_by_role,
                   s.status AS current_shift_status, s.overtime_hours AS current_shift_hours,
                   s.note AS current_shift_note
            FROM objections o
            JOIN users u ON u.id = o.user_id
            LEFT JOIN users r ON r.id = o.resolved_by
            LEFT JOIN shifts s ON s.user_id = o.user_id AND s.work_date = o.work_date
            WHERE 1=1
        """
        params = []
        if wants_worker_view(user):
            query += " AND o.user_id = ?"
            params.append(user["id"])
        if status_filter in ("pending", "approved", "rejected"):
            query += " AND o.status = ?"
            params.append(status_filter)
        if month_filter and validate_month_key(month_filter):
            query += " AND o.month_key = ?"
            params.append(month_filter)

        query += " ORDER BY CASE o.status WHEN 'pending' THEN 0 ELSE 1 END, o.created_at DESC"
        rows = conn.execute(query, params).fetchall()
        return jsonify({"objections": [dict(r) for r in rows]})
    finally:
        conn.close()


@app.route("/api/objections", methods=["POST"])
@roles_required("worker", "admin", "foreman")
def api_create_objection(user):
    data = request.get_json(silent=True) or {}
    work_date_str = str(data.get("work_date", "")).strip()
    objection_type = str(data.get("objection_type", "other")).strip()
    requested_status = str(data.get("requested_status", "")).strip()
    requested_hours_raw = data.get("requested_hours")
    reason = str(data.get("reason", "")).strip()

    parsed_date = validate_work_date(work_date_str)
    if not parsed_date:
        return jsonify({"error": "Geçerli bir tarih seçiniz."}), 400
    if objection_type not in ("overtime_claim", "missing_overtime", "wrong_shortage", "marked_absent", "other"):
        return jsonify({"error": "Geçersiz bildirim/itiraz türü."}), 400
    if len(reason) < 5:
        return jsonify({"error": "Açıklama girmek zorunludur (en az 5 karakter)."}), 400

    if requested_status not in STATUS_LABELS:
        return jsonify({"error": "Geçersiz talep durumu."}), 400
    if parsed_date > date.today():
        return jsonify({"error": "Gelecek tarih için bildirim veya itiraz açılamaz."}), 400
    if month_key_from_date(parsed_date) < oldest_retained_month_key():
        return jsonify({"error": "3 aydan eski tarihler için bildirim veya itiraz açılamaz."}), 400

    requested_hours = None
    if requested_hours_raw not in (None, ""):
        try:
            requested_hours = round(parse_hours(requested_hours_raw), 2)
        except ValueError:
            return jsonify({"error": "Talep edilen saat sayısal olmalıdır."}), 400
    if requested_status != "normal":
        if requested_hours is None or requested_hours <= 0 or requested_hours > 24:
            return jsonify({"error": "Mesai saati girmek zorunludur (0,5 ile 24 saat arası)."}), 400

    month_key = month_key_from_date(parsed_date)
    conn = get_conn()
    try:
        if is_month_closed(conn, month_key):
            return jsonify({"error": f"{month_key} ayı kesildiği için bildirim veya itiraz açılamaz."}), 400

        dup = conn.execute(
            "SELECT id FROM objections WHERE user_id = ? AND work_date = ? AND objection_type = ? AND status = 'pending'",
            (user["id"], work_date_str, objection_type),
        ).fetchone()
        if dup:
            return jsonify({"error": "Bu tarih ve tür için zaten bekleyen bir talebiniz var."}), 409

        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        cur = conn.execute(
            """
            INSERT INTO objections (
                user_id, work_date, month_key, objection_type, requested_status,
                requested_hours, reason, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
            """,
            (
                user["id"],
                work_date_str,
                month_key,
                objection_type,
                requested_status,
                requested_hours,
                reason[:500],
                now_str,
            ),
        )
        is_claim = objection_type == "overtime_claim"
        log_audit(
            conn,
            actor_id=user["id"],
            actor_name=user["full_name"],
            actor_role=user["role"],
            action="MESAI_BILDIR" if is_claim else "ITIRAZ_OLUSTUR",
            target_user_id=user["id"],
            target_user_name=user["full_name"],
            work_date=work_date_str,
            after_value=reason[:160],
            detail=(
                "Personel tarafından mesai bildirimi Yönetici ve Çavuş onayına gönderildi."
                if is_claim
                else "Personel tarafından Yönetici ve Çavuş'a itiraz iletildi."
            ),
        )
        conn.commit()
        return jsonify({"ok": True, "id": cur.lastrowid}), 201
    finally:
        conn.close()


@app.route("/api/objections/<int:obj_id>/note", methods=["POST"])
@roles_required("admin", "foreman")
def api_objection_note(user, obj_id: int):
    """Yönetici ve Çavuş'un ortak nokta bulması için karşılıklı görüş notu eklemesi."""
    data = request.get_json(silent=True) or {}
    note = str(data.get("note", "")).strip()[:400]

    conn = get_conn()
    try:
        obj = conn.execute(
            """
            SELECT o.*, u.full_name AS worker_name
            FROM objections o JOIN users u ON u.id = o.user_id
            WHERE o.id = ?
            """,
            (obj_id,),
        ).fetchone()
        if not obj:
            return jsonify({"error": "İtiraz bulunamadı."}), 404

        col = "admin_note" if user["role"] == "admin" else "foreman_note"
        conn.execute(f"UPDATE objections SET {col} = ? WHERE id = ?", (note, obj_id))
        log_audit(
            conn,
            actor_id=user["id"],
            actor_name=user["full_name"],
            actor_role=user["role"],
            action="ITIRAZ_NOTU",
            target_user_id=obj["user_id"],
            target_user_name=obj["worker_name"],
            work_date=obj["work_date"],
            after_value=note,
            detail=f"{ROLE_LABELS[user['role']]} görüş notu ekledi (#{obj_id}).",
        )
        conn.commit()
        return jsonify({"ok": True})
    finally:
        conn.close()


@app.route("/api/objections/<int:obj_id>/resolve", methods=["POST"])
@roles_required("admin", "foreman")
def api_resolve_objection(user, obj_id: int):
    data = request.get_json(silent=True) or {}
    decision = str(data.get("decision", "")).strip()
    resolution_note = str(data.get("resolution_note", "")).strip()[:400]
    apply_shift = bool(data.get("apply_shift", False))

    if decision not in ("approved", "rejected"):
        return jsonify({"error": "Karar 'approved' veya 'rejected' olmalıdır."}), 400
    if decision == "rejected" and len(resolution_note) < 5:
        return jsonify({"error": "Red verirken açıklama girmek zorunludur (en az 5 karakter)."}), 400

    conn = get_conn()
    try:
        obj = conn.execute(
            """
            SELECT o.*, u.full_name AS worker_name
            FROM objections o JOIN users u ON u.id = o.user_id
            WHERE o.id = ?
            """,
            (obj_id,),
        ).fetchone()
        if not obj:
            return jsonify({"error": "İtiraz bulunamadı."}), 404
        if obj["status"] != "pending":
            return jsonify({"error": "Bu itiraz zaten sonuçlandırılmış."}), 400
        if is_month_closed(conn, obj["month_key"]):
            return jsonify({"error": f"{obj['month_key']} ayı kilitli olduğu için işlem yapılamaz."}), 400

        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        if decision == "approved" and apply_shift:
            try:
                new_status, new_hours = _normalize_shift_payload(
                    str(data.get("shift_status", "normal")),
                    data.get("shift_overtime_hours", 0),
                )
            except ValueError as exc:
                return jsonify({"error": str(exc)}), 400

            shift_note = str(data.get("shift_note", "")).strip()[:240] or "İtiraz üzerine güncellendi"
            existing = conn.execute(
                "SELECT id, status, overtime_hours, note FROM shifts WHERE user_id = ? AND work_date = ?",
                (obj["user_id"], obj["work_date"]),
            ).fetchone()
            after_str = format_shift_summary(new_status, new_hours, shift_note)

            if existing:
                before_str = format_shift_summary(
                    existing["status"], existing["overtime_hours"], existing["note"]
                )
                conn.execute(
                    """
                    UPDATE shifts
                    SET status = ?, overtime_hours = ?, note = ?, updated_by = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (new_status, new_hours, shift_note, user["id"], now_str, existing["id"]),
                )
            else:
                before_str = "Kayıt yok"
                conn.execute(
                    """
                    INSERT INTO shifts (user_id, work_date, month_key, status, overtime_hours, note, updated_by, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        obj["user_id"],
                        obj["work_date"],
                        obj["month_key"],
                        new_status,
                        new_hours,
                        shift_note,
                        user["id"],
                        now_str,
                    ),
                )

            log_audit(
                conn,
                actor_id=user["id"],
                actor_name=user["full_name"],
                actor_role=user["role"],
                action="VARDIYA_GUNCELLE",
                target_user_id=obj["user_id"],
                target_user_name=obj["worker_name"],
                work_date=obj["work_date"],
                before_value=before_str,
                after_value=after_str,
                detail=f"#{obj_id} numaralı itiraz onaylanarak vardiya güncellendi.",
            )

        conn.execute(
            """
            UPDATE objections
            SET status = ?, resolution_note = ?, resolved_by = ?, resolved_at = ?
            WHERE id = ?
            """,
            (decision, resolution_note, user["id"], now_str, obj_id),
        )
        log_audit(
            conn,
            actor_id=user["id"],
            actor_name=user["full_name"],
            actor_role=user["role"],
            action="ITIRAZ_ONAYLA" if decision == "approved" else "ITIRAZ_REDDET",
            target_user_id=obj["user_id"],
            target_user_name=obj["worker_name"],
            work_date=obj["work_date"],
            before_value="Beklemede",
            after_value="Onaylandı" if decision == "approved" else "Reddedildi",
            detail=resolution_note or "İtiraz sonuçlandırıldı.",
        )
        conn.commit()
        return jsonify({"ok": True})
    finally:
        conn.close()


# --- Month-End Cutoff & Retention (Ay Sonu Kesimi & 3 Aylık Kayıt Politikası) ---
@app.route("/api/months", methods=["GET"])
@roles_required("admin", "foreman")
def api_list_months(user):
    conn = get_conn()
    try:
        closures = [
            dict(r)
            for r in conn.execute(
                """
                SELECT mc.month_key, mc.status, mc.closed_at, mc.note, u.full_name AS closed_by_name
                FROM month_closures mc
                LEFT JOIN users u ON u.id = mc.closed_by
                ORDER BY mc.month_key DESC
                """
            ).fetchall()
        ]
        meta_row = conn.execute("SELECT value FROM app_meta WHERE key = 'active_month'").fetchone()
        active_month = meta_row["value"] if meta_row else month_key_from_date(date.today())

        counts = {
            "shifts": conn.execute("SELECT COUNT(*) FROM shifts").fetchone()[0],
            "objections": conn.execute("SELECT COUNT(*) FROM objections").fetchone()[0],
            "audit_logs": conn.execute("SELECT COUNT(*) FROM audit_logs").fetchone()[0],
        }
        return jsonify(
            {
                "active_month": active_month,
                "oldest_retained_month": oldest_retained_month_key(),
                "closures": closures,
                "counts": counts,
            }
        )
    finally:
        conn.close()


@app.route("/api/months/<month_key>/close", methods=["POST"])
@roles_required("admin")
def api_close_month(user, month_key: str):
    if not validate_month_key(month_key):
        return jsonify({"error": "Geçersiz ay formatı."}), 400

    data = request.get_json(silent=True) or {}
    note = str(data.get("note", "")).strip()[:300]

    conn = get_conn()
    try:
        if is_month_closed(conn, month_key):
            return jsonify({"error": f"{month_key} ayı zaten kesilmiş."}), 400

        pending_in_month = conn.execute(
            "SELECT COUNT(*) FROM objections WHERE month_key = ? AND status = 'pending'",
            (month_key,),
        ).fetchone()[0]
        if pending_in_month > 0 and not data.get("force", False):
            return jsonify(
                {
                    "error": f"{month_key} ayında {pending_in_month} adet bekleyen itiraz var. Önce itirazları sonuçlandırın.",
                    "pending_count": pending_in_month,
                }
            ), 400

        summary = build_month_summary(conn, month_key)
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        next_month = shift_month_key(month_key, 1)

        conn.execute(
            """
            INSERT OR REPLACE INTO month_closures (month_key, status, closed_by, closed_at, summary_json, note)
            VALUES (?, 'closed', ?, ?, ?, ?)
            """,
            (
                month_key,
                user["id"],
                now_str,
                json.dumps(summary, ensure_ascii=False),
                note or f"{month_key} ay sonu kesimi yapıldı.",
            ),
        )
        cur_active = conn.execute("SELECT value FROM app_meta WHERE key = 'active_month'").fetchone()
        if not cur_active or next_month > cur_active["value"]:
            conn.execute(
                "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('active_month', ?)",
                (next_month,),
            )
        log_audit(
            conn,
            actor_id=user["id"],
            actor_name=user["full_name"],
            actor_role=user["role"],
            action="AY_KESIMI",
            before_value=f"{month_key} (Açık)",
            after_value=f"{month_key} (Kesildi) → Yeni Ay: {next_month}",
            detail=note or "Ay sonu kesimi tamamlandı, işlemler yeni aya aktarıldı.",
        )
        retention_result = enforce_retention_policy(conn, actor=user, record_log=True)
        conn.commit()
        return jsonify(
            {
                "ok": True,
                "closed_month": month_key,
                "next_month": next_month,
                "retention": retention_result,
            }
        )
    finally:
        conn.close()


@app.route("/api/months/<month_key>/export", methods=["GET"])
@roles_required("admin", "foreman")
def api_export_month_csv(user, month_key: str):
    if not validate_month_key(month_key):
        return jsonify({"error": "Geçersiz ay formatı."}), 400

    conn = get_conn()
    try:
        summary = build_month_summary(conn, month_key)
        output = io.StringIO()
        output.write("\ufeff")  # UTF-8 BOM for Turkish characters in Excel
        writer = csv.writer(output, delimiter=";")
        writer.writerow(
            [
                "Personel Adı Soyadı",
                "Görevi",
                "Çalışılan Gün",
                "Fazla Mesai (Saat)",
                "Eksik Mesai (Saat)",
                "Net Mesai (Saat)",
                "İzin / Rapor (Gün)",
                "Gelmedi (Gün)",
            ]
        )
        for row in summary:
            writer.writerow(
                [
                    row["full_name"],
                    row["title"],
                    row["days_worked"],
                    row["overtime_hours"],
                    row["shortage_hours"],
                    row["net_overtime_hours"],
                    row["leave_days"],
                    row["absent_days"],
                ]
            )

        return Response(
            output.getvalue(),
            mimetype="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="tas-ocagi-puantaj-{month_key}.csv"'
            },
        )
    finally:
        conn.close()


def _collect_official_report_data(conn, month_key: str) -> tuple[list[dict], list[dict], dict]:
    """Belediye içi resmi puantaj & mesai aktarımı için TC, Ad Soyad, Tarih ve Saat verilerini hazırlar."""
    users = conn.execute(
        "SELECT id, tc_no, full_name, title, role FROM users WHERE active = 1 ORDER BY id ASC"
    ).fetchall()
    shifts = conn.execute(
        """
        SELECT s.user_id, s.work_date, s.status, s.overtime_hours, s.note,
               u.tc_no, u.full_name, u.title
        FROM shifts s
        JOIN users u ON u.id = s.user_id
        WHERE s.month_key = ?
        ORDER BY s.work_date ASC, u.id ASC
        """,
        (month_key,),
    ).fetchall()

    by_user: dict[int, list] = {}
    detail_rows: list[dict] = []
    for s in shifts:
        by_user.setdefault(s["user_id"], []).append(s)
        if s["overtime_hours"] != 0 or s["status"] in ("overtime", "holiday_work", "shortage"):
            detail_rows.append(
                {
                    "work_date": s["work_date"],
                    "tc_no": s["tc_no"],
                    "full_name": s["full_name"],
                    "title": s["title"],
                    "status_label": STATUS_LABELS.get(s["status"], s["status"]),
                    "hours": s["overtime_hours"],
                    "note": s["note"],
                }
            )

    rate_info = get_overtime_rate_info(conn)
    h_mult = rate_info["holiday_multiplier"]

    summary_rows: list[dict] = []
    for idx, u in enumerate(users, start=1):
        entries = by_user.get(u["id"], [])
        days_worked = sum(1 for e in entries if e["status"] in PRESENT_STATUSES)
        normal_ot = round(sum(e["overtime_hours"] for e in entries if e["status"] == "overtime" and e["overtime_hours"] > 0), 2)
        holiday_ot = round(sum(e["overtime_hours"] for e in entries if e["status"] == "holiday_work" and e["overtime_hours"] > 0), 2)
        shortage = round(sum(abs(e["overtime_hours"]) for e in entries if e["overtime_hours"] < 0), 2)
        net_ot = round((normal_ot + holiday_ot) - shortage, 2)
        effective_ot = max(0.0, round((normal_ot - shortage) + (holiday_ot * h_mult), 2))
        summary_rows.append(
            {
                "sira": idx,
                "tc_no": u["tc_no"],
                "full_name": u["full_name"],
                "title": u["title"],
                "days_worked": days_worked,
                "normal_overtime": normal_ot,
                "holiday_overtime": holiday_ot,
                "shortage": shortage,
                "net_overtime": net_ot,
                "effective_overtime": effective_ot,
            }
        )

    return summary_rows, detail_rows, rate_info


@app.route("/api/months/<month_key>/export.xlsx", methods=["GET"])
@roles_required("admin", "foreman")
def api_export_month_xlsx(user, month_key: str):
    if not validate_month_key(month_key):
        return jsonify({"error": "Geçersiz ay formatı."}), 400

    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill

    conn = get_conn()
    try:
        summary_rows, detail_rows, rate_info = _collect_official_report_data(conn, month_key)
        wb = Workbook()

        header_fill = PatternFill(start_color="0F4C81", end_color="0F4C81", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF", size=11)
        title_font = Font(bold=True, size=13, color="0F4C81")

        # Sheet 1: Aylık Özet
        ws1 = wb.active
        ws1.title = "Aylık Mesai Özeti"
        ws1.append([f"ILGIN BELEDİYESİ FEN İŞLERİ — TAŞ OCAĞI AYLIK MESAİ LİSTESİ ({month_key})"])
        ws1["A1"].font = title_font
        ws1.append([f"Bayram/Tatil Çarpanı: {rate_info['holiday_multiplier']:g}x | Oluşturulma: {datetime.now().strftime('%d.%m.%Y %H:%M')}"])
        ws1.append([])

        headers1 = [
            "Sıra",
            "TC Kimlik No",
            "Ad Soyad",
            "Çalışma Yeri / Görevi",
            "Çalışılan Gün",
            "Normal Mesai (Saat)",
            "Bayram/Tatil (Saat)",
            "Eksik Mesai (Saat)",
            "Net Mesai (Saat)",
            f"Çarpanlı Toplam ({rate_info['holiday_multiplier']:g}x)",
        ]
        ws1.append(headers1)
        for col_idx in range(1, len(headers1) + 1):
            cell = ws1.cell(row=4, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center")

        for r in summary_rows:
            ws1.append(
                [
                    r["sira"],
                    r["tc_no"],
                    r["full_name"],
                    r["title"],
                    r["days_worked"],
                    r["normal_overtime"],
                    r["holiday_overtime"],
                    r["shortage"],
                    r["net_overtime"],
                    r["effective_overtime"],
                ]
            )

        widths1 = [6, 15, 22, 30, 13, 18, 18, 17, 16, 19]
        for idx, w in enumerate(widths1, start=1):
            ws1.column_dimensions[chr(64 + idx)].width = w

        # Sheet 2: Tarih Bazlı Mesai Detayı (Belediye personeli için tarih + TC + Ad Soyad + Saat)
        ws2 = wb.create_sheet(title="Tarih Bazlı Mesai Listesi")
        ws2.append([f"TARİH BAZLI MESAİ DÖKÜMÜ ({month_key})"])
        ws2["A1"].font = title_font
        ws2.append([])
        headers2 = ["Tarih", "TC Kimlik No", "Ad Soyad", "Çalışma Yeri / Görevi", "Mesai Türü", "Saat", "Açıklama"]
        ws2.append(headers2)
        for col_idx in range(1, len(headers2) + 1):
            cell = ws2.cell(row=3, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center")

        for d in detail_rows:
            ws2.append(
                [
                    d["work_date"],
                    d["tc_no"],
                    d["full_name"],
                    d["title"],
                    d["status_label"],
                    d["hours"],
                    d["note"],
                ]
            )

        widths2 = [13, 15, 22, 30, 18, 10, 32]
        for idx, w in enumerate(widths2, start=1):
            ws2.column_dimensions[chr(64 + idx)].width = w

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return Response(
            buf.getvalue(),
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f'attachment; filename="ilgin-tasocagi-mesai-{month_key}.xlsx"'
            },
        )
    finally:
        conn.close()


@app.route("/api/months/<month_key>/export.docx", methods=["GET"])
@roles_required("admin", "foreman")
def api_export_month_docx(user, month_key: str):
    if not validate_month_key(month_key):
        return jsonify({"error": "Geçersiz ay formatı."}), 400

    from docx import Document
    from docx.enum.table import WD_TABLE_ALIGNMENT
    from docx.shared import Pt

    conn = get_conn()
    try:
        summary_rows, detail_rows, rate_info = _collect_official_report_data(conn, month_key)
        doc = Document()

        title = doc.add_heading(f"ILGIN BELEDİYESİ FEN İŞLERİ MÜDÜRLÜĞÜ", level=1)
        title.runs[0].font.size = Pt(14)
        p_sub = doc.add_paragraph(
            f"Taş Ocağı Aylık Vardiya ve Mesai Bildirim Listesi — Dönem: {month_key}\n"
            f"Bayram/Resmi Tatil Çarpanı: {rate_info['holiday_multiplier']:g}x  |  "
            f"Düzenleme Tarihi: {datetime.now().strftime('%d.%m.%Y %H:%M')}"
        )
        p_sub.runs[0].font.size = Pt(9.5)

        doc.add_heading("1. Personel Aylık Mesai Özeti (TC Kimlik No ile)", level=2)
        t1 = doc.add_table(rows=1, cols=8)
        t1.style = "Table Grid"
        t1.alignment = WD_TABLE_ALIGNMENT.CENTER
        hdr1 = ["No", "TC Kimlik No", "Ad Soyad", "Çalışma Yeri", "Gün", "Normal (sa)", "Bayram (sa)", "Toplam (sa)"]
        for idx, text in enumerate(hdr1):
            cell = t1.rows[0].cells[idx]
            cell.text = text
            for p in cell.paragraphs:
                for run in p.runs:
                    run.bold = True
                    run.font.size = Pt(8.5)

        for r in summary_rows:
            row_cells = t1.add_row().cells
            vals = [
                str(r["sira"]),
                r["tc_no"],
                r["full_name"],
                r["title"],
                str(r["days_worked"]),
                f"{r['normal_overtime']:g}",
                f"{r['holiday_overtime']:g}",
                f"{r['effective_overtime']:g}",
            ]
            for idx, v in enumerate(vals):
                row_cells[idx].text = v
                for p in row_cells[idx].paragraphs:
                    for run in p.runs:
                        run.font.size = Pt(8.5)

        doc.add_paragraph("")
        doc.add_heading("2. Tarih Bazlı Mesai Dökümü", level=2)
        if detail_rows:
            t2 = doc.add_table(rows=1, cols=6)
            t2.style = "Table Grid"
            hdr2 = ["Tarih", "TC Kimlik No", "Ad Soyad", "Mesai Türü", "Saat", "Açıklama"]
            for idx, text in enumerate(hdr2):
                cell = t2.rows[0].cells[idx]
                cell.text = text
                for p in cell.paragraphs:
                    for run in p.runs:
                        run.bold = True
                        run.font.size = Pt(8.5)
            for d in detail_rows:
                row_cells = t2.add_row().cells
                vals = [
                    d["work_date"],
                    d["tc_no"],
                    d["full_name"],
                    d["status_label"],
                    f"{d['hours']:+g}" if d["hours"] != 0 else "0",
                    d["note"] or "-",
                ]
                for idx, v in enumerate(vals):
                    row_cells[idx].text = v
                    for p in row_cells[idx].paragraphs:
                        for run in p.runs:
                            run.font.size = Pt(8.5)
        else:
            doc.add_paragraph("Bu ay için kayıtlı fazla veya eksik mesai bulunmamaktadır.")

        doc.add_paragraph("")
        sig_table = doc.add_table(rows=1, cols=2)
        sig_table.rows[0].cells[0].text = "Düzenleyen (Taş Ocağı Çavuşu)\n\nİmza: ........................"
        sig_table.rows[0].cells[1].text = "Onaylayan (Fen İşleri Yöneticisi — Lütfi Yıldız)\n\nİmza: ........................"

        buf = io.BytesIO()
        doc.save(buf)
        buf.seek(0)
        return Response(
            buf.getvalue(),
            mimetype="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={
                "Content-Disposition": f'attachment; filename="ilgin-tasocagi-mesai-{month_key}.docx"'
            },
        )
    finally:
        conn.close()


@app.route("/api/retention/purge", methods=["POST"])
@roles_required("admin")
def api_retention_purge(user):
    conn = get_conn()
    try:
        result = enforce_retention_policy(conn, actor=user, record_log=True)
        conn.commit()
        return jsonify({"ok": True, **result})
    finally:
        conn.close()


# --- Audit Logs (ONLY Yönetici & Çavuş) ---
@app.route("/api/audit-logs", methods=["GET"])
@roles_required("admin", "foreman")
def api_audit_logs(user):
    action_filter = request.args.get("action", "").strip()
    search = request.args.get("q", "").strip()
    limit = min(int(request.args.get("limit", 150)), 500)

    conn = get_conn()
    try:
        query = "SELECT * FROM audit_logs WHERE 1=1"
        params = []
        if action_filter:
            query += " AND action = ?"
            params.append(action_filter)
        if search:
            query += " AND (actor_name LIKE ? OR target_user_name LIKE ? OR detail LIKE ? OR work_date LIKE ?)"
            like = f"%{search}%"
            params.extend([like, like, like, like])
        query += " ORDER BY id DESC LIMIT ?"
        params.append(limit)
        rows = [dict(r) for r in conn.execute(query, params).fetchall()]
        return jsonify({"logs": rows})
    finally:
        conn.close()


# --- Worker Management (Yönetici only) ---
@app.route("/api/workers", methods=["GET"])
@roles_required("admin", "foreman")
def api_list_workers(user):
    conn = get_conn()
    try:
        rows = conn.execute(
            """
            SELECT id, tc_no, full_name, role, title, birth_date, phone,
                   employment_type, badge_color, active, created_at
            FROM users
            ORDER BY CASE role WHEN 'admin' THEN 1 WHEN 'foreman' THEN 2 ELSE 3 END, id ASC
            """
        ).fetchall()
        result = []
        for r in rows:
            item = {
                "id": r["id"],
                "tc_masked": mask_tc(r["tc_no"]),
                "full_name": r["full_name"],
                "role": r["role"],
                "role_label": ROLE_LABELS[r["role"]],
                "title": r["title"],
                "employment_type": r["employment_type"] or "kadrolu",
                "badge_color": r["badge_color"] or "",
                "active": bool(r["active"]),
                "created_at": r["created_at"],
            }
            if user["role"] == "admin":
                item["tc_no"] = r["tc_no"]
                item["birth_date"] = r["birth_date"] or ""
                item["phone"] = r["phone"] or ""
            result.append(item)
        return jsonify({"users": result})
    finally:
        conn.close()


@app.route("/api/workers", methods=["POST"])
@roles_required("admin")
def api_create_worker(user):
    data = request.get_json(silent=True) or {}
    tc_no = str(data.get("tc_no", "")).strip()
    full_name = str(data.get("full_name", "")).strip()
    title = str(data.get("title", "Saha Personeli")).strip()
    birth_date = str(data.get("birth_date", "")).strip()
    phone = _normalize_phone(data.get("phone", ""))
    employment_type = str(data.get("employment_type", "kadrolu")).strip() or "kadrolu"
    badge_color = str(data.get("badge_color", "")).strip()[:16]
    role = str(data.get("role", "worker")).strip()
    password = str(data.get("password", "1234")).strip()

    if len(tc_no) != 11 or not tc_no.isdigit():
        return jsonify({"error": "TC Kimlik No 11 haneli rakam olmalıdır."}), 400
    if len(full_name) < 3:
        return jsonify({"error": "Ad Soyad en az 3 karakter olmalıdır."}), 400
    if birth_date and not validate_work_date(birth_date):
        return jsonify({"error": "Geçerli bir doğum tarihi giriniz."}), 400
    if phone and (len(phone) < 10 or len(phone) > 12):
        return jsonify({"error": "Telefon numarası en az 10 hane olmalıdır."}), 400
    if role not in ("worker", "foreman", "admin"):
        return jsonify({"error": "Geçersiz rol."}), 400
    if not _is_valid_pin(password):
        return jsonify({"error": "Şifre tam 4 haneli sayı olmalıdır."}), 400

    conn = get_conn()
    try:
        exists = conn.execute("SELECT id FROM users WHERE tc_no = ?", (tc_no,)).fetchone()
        if exists:
            return jsonify({"error": "Bu TC Kimlik Numarası zaten kayıtlı."}), 409

        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        cur = conn.execute(
            """
            INSERT INTO users (
                tc_no, full_name, role, title, birth_date, phone,
                employment_type, badge_color, password_hash, active, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (tc_no, full_name, role, title, birth_date, phone, employment_type, badge_color, hash_password(password), now_str),
        )
        log_audit(
            conn,
            actor_id=user["id"],
            actor_name=user["full_name"],
            actor_role=user["role"],
            action="PERSONEL_EKLE",
            target_user_id=cur.lastrowid,
            target_user_name=full_name,
            after_value=f"{ROLE_LABELS[role]} — {title} ({employment_type})",
            detail="Yeni personel kaydı oluşturuldu.",
        )
        conn.commit()
        return jsonify({"ok": True, "id": cur.lastrowid}), 201
    finally:
        conn.close()


@app.route("/api/workers/<int:target_id>", methods=["PUT"])
@roles_required("admin")
def api_update_worker(user, target_id: int):
    data = request.get_json(silent=True) or {}
    conn = get_conn()
    try:
        target = conn.execute("SELECT * FROM users WHERE id = ?", (target_id,)).fetchone()
        if not target:
            return jsonify({"error": "Kullanıcı bulunamadı."}), 404

        tc_no = str(data.get("tc_no", target["tc_no"])).strip()
        full_name = str(data.get("full_name", target["full_name"])).strip()
        title = str(data.get("title", target["title"])).strip()
        birth_date = str(data.get("birth_date", target["birth_date"] or "")).strip()
        phone = _normalize_phone(data.get("phone", target["phone"] or ""))
        employment_type = str(data.get("employment_type", target["employment_type"] or "kadrolu")).strip() or "kadrolu"
        badge_color = str(data.get("badge_color", target["badge_color"] or "")).strip()[:16]
        role = str(data.get("role", target["role"])).strip()
        active = 1 if data.get("active", bool(target["active"])) else 0
        new_password = str(data.get("new_password", "")).strip()

        if len(tc_no) != 11 or not tc_no.isdigit():
            return jsonify({"error": "TC Kimlik No 11 haneli rakam olmalıdır."}), 400
        if tc_no != target["tc_no"]:
            dup = conn.execute("SELECT id FROM users WHERE tc_no = ? AND id != ?", (tc_no, target_id)).fetchone()
            if dup:
                return jsonify({"error": "Bu TC Kimlik Numarası başka bir personelde kayıtlı."}), 409
        if birth_date and not validate_work_date(birth_date):
            return jsonify({"error": "Geçerli bir doğum tarihi giriniz."}), 400
        if phone and (len(phone) < 10 or len(phone) > 12):
            return jsonify({"error": "Telefon numarası en az 10 hane olmalıdır."}), 400
        if role not in ("worker", "foreman", "admin"):
            return jsonify({"error": "Geçersiz rol."}), 400
        if target_id == user["id"] and role != "admin":
            return jsonify({"error": "Yönetici kendi yönetici yetkisini kaldıramaz."}), 400
        if target_id == user["id"] and not active:
            return jsonify({"error": "Yönetici kendi hesabını pasife alamaz."}), 400

        if new_password:
            if not _is_valid_pin(new_password):
                return jsonify({"error": "Yeni şifre tam 4 haneli sayı olmalıdır."}), 400
            conn.execute(
                """
                UPDATE users
                SET tc_no = ?, full_name = ?, title = ?, birth_date = ?, phone = ?,
                    employment_type = ?, badge_color = ?, role = ?, active = ?, password_hash = ?
                WHERE id = ?
                """,
                (tc_no, full_name, title, birth_date, phone, employment_type, badge_color, role, active, hash_password(new_password), target_id),
            )
            detail = "Personel bilgileri, yetkisi ve 4 haneli şifresi güncellendi."
        else:
            conn.execute(
                """
                UPDATE users
                SET tc_no = ?, full_name = ?, title = ?, birth_date = ?, phone = ?,
                    employment_type = ?, badge_color = ?, role = ?, active = ?
                WHERE id = ?
                """,
                (tc_no, full_name, title, birth_date, phone, employment_type, badge_color, role, active, target_id),
            )
            detail = "Personel bilgileri ve yetkisi güncellendi."

        tc_note = f" (TC değişti: {mask_tc(target['tc_no'])} → {mask_tc(tc_no)})" if tc_no != target["tc_no"] else ""
        log_audit(
            conn,
            actor_id=user["id"],
            actor_name=user["full_name"],
            actor_role=user["role"],
            action="PERSONEL_GUNCELLE",
            target_user_id=target_id,
            target_user_name=full_name,
            before_value=f"{target['full_name']} [{ROLE_LABELS[target['role']]}] ({target['employment_type'] or 'kadrolu'})",
            after_value=f"{full_name} [{ROLE_LABELS[role]}] ({employment_type}){tc_note}",
            detail=detail,
        )
        conn.commit()
        return jsonify({"ok": True})
    finally:
        conn.close()


def _parse_semver(tag: str) -> tuple[int, int, int]:
    cleaned = tag.strip().lstrip("vV")
    parts = cleaned.split("-")[0].split(".")
    nums = []
    for p in parts[:3]:
        try:
            nums.append(int(p))
        except ValueError:
            nums.append(0)
    while len(nums) < 3:
        nums.append(0)
    return tuple(nums)


def get_overtime_rate_info(conn) -> dict:
    rate_row = conn.execute("SELECT value FROM app_meta WHERE key = 'overtime_hourly_rate'").fetchone()
    mult_row = conn.execute("SELECT value FROM app_meta WHERE key = 'holiday_multiplier'").fetchone()
    period_row = conn.execute("SELECT value FROM app_meta WHERE key = 'overtime_rate_period'").fetchone()
    updated_row = conn.execute("SELECT value FROM app_meta WHERE key = 'overtime_rate_updated_at'").fetchone()
    rate = float(rate_row["value"]) if rate_row else 250.0
    mult = float(mult_row["value"]) if mult_row else 2.0
    period = period_row["value"] if period_row else "2026 / 2. Altı Aylık Dönem"
    updated_at = updated_row["value"] if updated_row else APP_BUILD_DATE
    return {
        "hourly_rate": round(rate, 2),
        "holiday_multiplier": round(mult, 2),
        "period": period,
        "updated_at": updated_at,
    }


@app.route("/api/settings/overtime-rate", methods=["GET"])
@login_required
def api_get_overtime_rate(user):
    conn = get_conn()
    try:
        return jsonify(get_overtime_rate_info(conn))
    finally:
        conn.close()


@app.route("/api/settings/overtime-rate", methods=["PUT"])
@roles_required("admin")
def api_update_overtime_rate(user):
    data = request.get_json(silent=True) or {}
    try:
        hourly_rate = round(float(data.get("hourly_rate", 0)), 2)
    except (ValueError, TypeError):
        return jsonify({"error": "Saatlik mesai ücreti sayısal olmalıdır."}), 400

    try:
        holiday_multiplier = round(float(data.get("holiday_multiplier", 2.0)), 2)
    except (ValueError, TypeError):
        return jsonify({"error": "Bayram/Tatil çarpanı sayısal olmalıdır."}), 400

    if hourly_rate < 0 or hourly_rate > 100000:
        return jsonify({"error": "Geçerli bir saatlik mesai ücreti giriniz."}), 400
    if holiday_multiplier < 1.0 or holiday_multiplier > 5.0:
        return jsonify({"error": "Bayram/Tatil çarpanı 1.0 ile 5.0 arasında olmalıdır."}), 400

    period = str(data.get("period", "")).strip()[:80] or "6 Aylık Dönem"
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    conn = get_conn()
    try:
        old_info = get_overtime_rate_info(conn)
        conn.execute(
            "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('overtime_hourly_rate', ?)",
            (f"{hourly_rate:.2f}",),
        )
        conn.execute(
            "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('holiday_multiplier', ?)",
            (f"{holiday_multiplier:.2f}",),
        )
        conn.execute(
            "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('overtime_rate_period', ?)",
            (period,),
        )
        conn.execute(
            "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('overtime_rate_updated_at', ?)",
            (now_str,),
        )
        log_audit(
            conn,
            actor_id=user["id"],
            actor_name=user["full_name"],
            actor_role=user["role"],
            action="UCRET_GUNCELLE",
            before_value=(
                f"{old_info['hourly_rate']:.2f} TL/sa, Bayram {old_info['holiday_multiplier']:g}x ({old_info['period']})"
            ),
            after_value=f"{hourly_rate:.2f} TL/sa, Bayram {holiday_multiplier:g}x ({period})",
            detail="6 aylık mesai saat ücreti ve bayram/tatil çarpanı güncellendi.",
        )
        conn.commit()
        return jsonify({"ok": True, **get_overtime_rate_info(conn)})
    finally:
        conn.close()


@app.route("/api/version", methods=["GET"])
def api_version():
    return jsonify(
        {
            "version": APP_VERSION,
            "build_date": APP_BUILD_DATE,
            "github_repo": GITHUB_REPO,
            "release_url": f"https://github.com/{GITHUB_REPO}/releases",
        }
    )


@app.route("/api/update/check", methods=["GET"])
@login_required
def api_check_update(user):
    api_url = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"
    req = urllib.request.Request(
        api_url,
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": f"Ilgin-TasOcagi-Vardiya/{APP_VERSION}",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        latest_tag = str(payload.get("tag_name") or APP_VERSION)
        latest_clean = latest_tag.lstrip("vV")
        has_update = _parse_semver(latest_tag) > _parse_semver(APP_VERSION)
        assets = [
            {
                "name": a.get("name"),
                "download_url": a.get("browser_download_url"),
                "size": a.get("size"),
            }
            for a in (payload.get("assets") or [])
        ]
        return jsonify(
            {
                "status": "ok",
                "current_version": APP_VERSION,
                "latest_version": latest_clean,
                "has_update": has_update,
                "release_name": payload.get("name") or latest_tag,
                "release_notes": payload.get("body") or "",
                "published_at": payload.get("published_at") or "",
                "html_url": payload.get("html_url") or f"https://github.com/{GITHUB_REPO}/releases",
                "assets": assets,
                "github_repo": GITHUB_REPO,
            }
        )
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return jsonify(
                {
                    "status": "no_release",
                    "current_version": APP_VERSION,
                    "latest_version": APP_VERSION,
                    "has_update": False,
                    "github_repo": GITHUB_REPO,
                    "message": f"GitHub deposunda ({GITHUB_REPO}) henüz yayınlanmış sürüm bulunamadı. Mevcut sürüm (v{APP_VERSION}) günceldir.",
                }
            )
        return jsonify(
            {
                "status": "error",
                "current_version": APP_VERSION,
                "has_update": False,
                "github_repo": GITHUB_REPO,
                "message": f"Güncelleme sunucusuna ulaşılamadı (HTTP {exc.code}).",
            }
        )
    except Exception:
        return jsonify(
            {
                "status": "offline",
                "current_version": APP_VERSION,
                "has_update": False,
                "github_repo": GITHUB_REPO,
                "message": f"İnternet/GitHub bağlantısı kurulamadı. Mevcut sürüm (v{APP_VERSION}) ile çalışmaya devam edebilirsiniz.",
            }
        )


def bootstrap() -> None:
    """Deneme modu: 20 kişilik örnek kadro. Canlı mod: yalnızca gerçek Yönetici (diğerlerini Yönetici ekler)."""
    init_db()
    if DEMO_MODE:
        seed_demo_data()
        return
    admin_tc = os.environ.get("VARDIYA_ADMIN_TC", "").strip()
    admin_pin = os.environ.get("VARDIYA_ADMIN_PIN", "").strip()
    admin_name = os.environ.get("VARDIYA_ADMIN_NAME", "Lütfi Yıldız").strip() or "Lütfi Yıldız"
    conn = get_conn()
    try:
        has_users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] > 0
    finally:
        conn.close()
    if has_users:
        return
    if len(admin_tc) != 11 or not admin_tc.isdigit() or not _is_valid_pin(admin_pin):
        raise RuntimeError("İlk canlı kurulum için VARDIYA_ADMIN_TC (11 hane) ve VARDIYA_ADMIN_PIN (4 hane) gereklidir.")
    seed_admin_only(admin_tc, admin_pin, admin_name)


if not DEMO_MODE:
    bootstrap()  # gunicorn "app:app" ile de veritabanı hazırlansın


if __name__ == "__main__":
    bootstrap()
    port = int(os.environ.get("PORT", "5055"))
    app.run(host="0.0.0.0", port=port, debug=False)
