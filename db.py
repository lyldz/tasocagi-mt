import hashlib
import hmac
import json
import os
import random
import secrets
import sqlite3
from datetime import date, datetime, timedelta

DB_PATH = os.environ.get(
    "VARDIYA_DB_PATH",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "vardiya.db"),
)

ROLE_LABELS = {
    "admin": "Yönetici",
    "foreman": "Çavuş",
    "worker": "Personel",
}

STATUS_LABELS = {
    "normal": "Normal Vardiya",
    "overtime": "Fazla Mesai",
    "shortage": "Eksik Mesai",
    "holiday_work": "Tatil Mesaisi",
    "leave": "İzinli (İ)",
    "excused": "Mazeretli (M)",
    "sick_leave": "Raporlu (R)",
    "absent": "Gelmedi (Y)",
}

PRESENT_STATUSES = {"normal", "overtime", "shortage", "holiday_work"}


def hash_password(password: str, salt: str | None = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, hex_digest = stored_hash.split("$", 1)
    except ValueError:
        return False
    expected = hash_password(password, salt)
    return hmac.compare_digest(expected, stored_hash)


def mask_tc(tc_no: str) -> str:
    if not tc_no or len(tc_no) < 5:
        return "***"
    return f"{tc_no[:3]}***** {tc_no[-3:]}"


def get_conn(db_path: str | None = None) -> sqlite3.Connection:
    path = db_path or DB_PATH
    os.makedirs(os.path.dirname(path), exist_ok=True)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def month_key_from_date(d: date) -> str:
    return f"{d.year:04d}-{d.month:02d}"


def shift_month_key(month_key: str, delta_months: int) -> str:
    year, month = map(int, month_key.split("-"))
    total = year * 12 + (month - 1) + delta_months
    new_year = total // 12
    new_month = (total % 12) + 1
    return f"{new_year:04d}-{new_month:02d}"


def oldest_retained_month_key(ref_date: date | None = None) -> str:
    """En fazla 3 aylık kayıt tutulur (bulunulan ay + önceki 2 ay)."""
    today = ref_date or date.today()
    return shift_month_key(month_key_from_date(today), -2)


def init_db(db_path: str | None = None) -> None:
    conn = get_conn(db_path)
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tc_no TEXT UNIQUE NOT NULL,
                full_name TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('admin', 'foreman', 'worker')),
                title TEXT NOT NULL,
                birth_date TEXT NOT NULL DEFAULT '',
                phone TEXT NOT NULL DEFAULT '',
                employment_type TEXT NOT NULL DEFAULT 'kadrolu',
                badge_color TEXT NOT NULL DEFAULT '',
                password_hash TEXT NOT NULL,
                active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS shifts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                work_date TEXT NOT NULL,
                month_key TEXT NOT NULL,
                status TEXT NOT NULL CHECK(status IN ('normal', 'overtime', 'shortage', 'holiday_work', 'leave', 'excused', 'sick_leave', 'absent')),
                overtime_hours REAL NOT NULL DEFAULT 0.0,
                note TEXT NOT NULL DEFAULT '',
                updated_by INTEGER REFERENCES users(id),
                updated_at TEXT NOT NULL,
                UNIQUE(user_id, work_date)
            );

            CREATE INDEX IF NOT EXISTS idx_shifts_month ON shifts(month_key);
            CREATE INDEX IF NOT EXISTS idx_shifts_date ON shifts(work_date);
            CREATE INDEX IF NOT EXISTS idx_shifts_user_month ON shifts(user_id, month_key);

            CREATE TABLE IF NOT EXISTS objections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                work_date TEXT NOT NULL,
                month_key TEXT NOT NULL,
                objection_type TEXT NOT NULL CHECK(objection_type IN ('overtime_claim', 'missing_overtime', 'wrong_shortage', 'marked_absent', 'other')),
                requested_status TEXT DEFAULT '',
                requested_hours REAL,
                reason TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
                admin_note TEXT NOT NULL DEFAULT '',
                foreman_note TEXT NOT NULL DEFAULT '',
                resolution_note TEXT NOT NULL DEFAULT '',
                resolved_by INTEGER REFERENCES users(id),
                created_at TEXT NOT NULL,
                resolved_at TEXT
            );

            CREATE INDEX IF NOT EXISTS idx_objections_status ON objections(status);
            CREATE INDEX IF NOT EXISTS idx_objections_month ON objections(month_key);

            CREATE TABLE IF NOT EXISTS month_closures (
                month_key TEXT PRIMARY KEY,
                status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'closed')),
                closed_by INTEGER REFERENCES users(id),
                closed_at TEXT,
                summary_json TEXT NOT NULL DEFAULT '{}',
                note TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                actor_id INTEGER REFERENCES users(id),
                actor_name TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                action TEXT NOT NULL,
                target_user_id INTEGER,
                target_user_name TEXT NOT NULL DEFAULT '',
                work_date TEXT NOT NULL DEFAULT '',
                before_value TEXT NOT NULL DEFAULT '',
                after_value TEXT NOT NULL DEFAULT '',
                detail TEXT NOT NULL DEFAULT ''
            );

            CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);

            CREATE TABLE IF NOT EXISTS app_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )
        existing_cols = {
            r[1] for r in conn.execute("PRAGMA table_info(users)").fetchall()
        }
        if "birth_date" not in existing_cols:
            conn.execute("ALTER TABLE users ADD COLUMN birth_date TEXT NOT NULL DEFAULT ''")
        if "phone" not in existing_cols:
            conn.execute("ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT ''")
        if "employment_type" not in existing_cols:
            conn.execute("ALTER TABLE users ADD COLUMN employment_type TEXT NOT NULL DEFAULT 'kadrolu'")
        if "badge_color" not in existing_cols:
            conn.execute("ALTER TABLE users ADD COLUMN badge_color TEXT NOT NULL DEFAULT ''")
        conn.commit()
    finally:
        conn.close()


def log_audit(
    conn: sqlite3.Connection,
    *,
    actor_id: int | None,
    actor_name: str,
    actor_role: str,
    action: str,
    target_user_id: int | None = None,
    target_user_name: str = "",
    work_date: str = "",
    before_value: str = "",
    after_value: str = "",
    detail: str = "",
) -> None:
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn.execute(
        """
        INSERT INTO audit_logs (
            created_at, actor_id, actor_name, actor_role, action,
            target_user_id, target_user_name, work_date, before_value, after_value, detail
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            now_str,
            actor_id,
            actor_name,
            actor_role,
            action,
            target_user_id,
            target_user_name,
            work_date,
            before_value,
            after_value,
            detail,
        ),
    )


def enforce_retention_policy(
    conn: sqlite3.Connection,
    *,
    ref_date: date | None = None,
    actor: dict | None = None,
    record_log: bool = True,
) -> dict:
    """En fazla 3 aylık kayıt saklanır; daha eski vardiya, itiraz, kesim ve log kayıtları silinir."""
    today = ref_date or date.today()
    oldest_month = oldest_retained_month_key(today)
    log_cutoff = (today - timedelta(days=92)).strftime("%Y-%m-%d 00:00:00")

    cur = conn.execute("SELECT COUNT(*) FROM shifts WHERE month_key < ?", (oldest_month,))
    deleted_shifts = cur.fetchone()[0]
    conn.execute("DELETE FROM shifts WHERE month_key < ?", (oldest_month,))

    cur = conn.execute("SELECT COUNT(*) FROM objections WHERE month_key < ?", (oldest_month,))
    deleted_objections = cur.fetchone()[0]
    conn.execute("DELETE FROM objections WHERE month_key < ?", (oldest_month,))

    cur = conn.execute("SELECT COUNT(*) FROM month_closures WHERE month_key < ?", (oldest_month,))
    deleted_closures = cur.fetchone()[0]
    conn.execute("DELETE FROM month_closures WHERE month_key < ?", (oldest_month,))

    cur = conn.execute("SELECT COUNT(*) FROM audit_logs WHERE created_at < ?", (log_cutoff,))
    deleted_logs = cur.fetchone()[0]
    conn.execute("DELETE FROM audit_logs WHERE created_at < ?", (log_cutoff,))

    total_deleted = deleted_shifts + deleted_objections + deleted_closures + deleted_logs
    conn.execute(
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('last_retention_check', ?)",
        (today.isoformat(),),
    )

    if record_log and (total_deleted > 0 or actor is not None):
        log_audit(
            conn,
            actor_id=actor["id"] if actor else None,
            actor_name=actor["full_name"] if actor else "Sistem (Otomatik)",
            actor_role=actor["role"] if actor else "system",
            action="ESKI_KAYIT_TEMIZLE",
            detail=(
                f"3 aylık saklama politikası uygulandı (En eski tutulan ay: {oldest_month}). "
                f"Silinen: {deleted_shifts} vardiya, {deleted_objections} itiraz, "
                f"{deleted_closures} ay kesimi, {deleted_logs} log."
            ),
        )

    return {
        "oldest_retained_month": oldest_month,
        "deleted_shifts": deleted_shifts,
        "deleted_objections": deleted_objections,
        "deleted_closures": deleted_closures,
        "deleted_logs": deleted_logs,
        "total_deleted": total_deleted,
    }


SAMPLE_WORKERS = [
    ("10000000003", "Lütfi Yıldız (Personel)", "Taş Ocağı — Saha Personeli (Test)"),
    ("20000000101", "Ahmet Yılmaz", "Konkasör — Kırıcı Operatörü"),
    ("20000000202", "Mehmet Kaya", "Ocak Aynası — Ekskavatör Operatörü"),
    ("20000000303", "Mustafa Demir", "Sevkiyat — Kamyon Şoförü"),
    ("20000000404", "Hasan Çelik", "Stok Sahası — Loder Operatörü"),
    ("20000000505", "Hüseyin Şahin", "Sevkiyat — Kamyon Şoförü"),
    ("20000000606", "İbrahim Yıldız", "Ocak Aynası — Delici Operatörü"),
    ("20000000707", "İsmail Öztürk", "Bakım Atölyesi — Bakım Teknisyeni"),
    ("20000000808", "Ali Aydın", "Sevkiyat — Kamyon Şoförü"),
    ("20000000909", "Osman Arslan", "Konkasör — Saha Personeli"),
    ("20000001010", "Yusuf Doğan", "Giriş — Kantar Görevlisi"),
    ("20000001111", "Ramazan Kılıç", "Konkasör — Kırıcı Yardımcısı"),
    ("20000001212", "Ömer Aslan", "Sevkiyat — Kamyon Şoförü"),
    ("20000001313", "Süleyman Çetin", "Ocak Aynası — Ekskavatör Operatörü"),
    ("20000001414", "Murat Koç", "Bakım Atölyesi — Kaynak Ustası"),
    ("20000001515", "Kadir Kurt", "Stok Sahası — Saha Personeli"),
    ("20000001616", "Fatih Özdemir", "Stok Sahası — Loder Operatörü"),
    ("20000001717", "Emre Aksoy", "Sevkiyat — Kamyon Şoförü"),
]


def seed_admin_only(tc_no: str, pin: str, full_name: str = "Lütfi Yıldız", db_path: str | None = None) -> bool:
    """Canlı kurulum: yalnızca gerçek Yönetici oluşturulur (demo personel/vardiya yok). Diğer kişileri Yönetici ekler."""
    conn = get_conn(db_path)
    try:
        if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] > 0:
            return False
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        conn.execute(
            """
            INSERT INTO users (tc_no, full_name, role, title, password_hash, active, created_at)
            VALUES (?, ?, 'admin', ?, ?, 1, ?)
            """,
            (tc_no, full_name, "Taş Ocağı — Yönetici & Saha", hash_password(pin), now_str),
        )
        conn.commit()
        return True
    finally:
        conn.close()


def seed_demo_data(db_path: str | None = None, ref_date: date | None = None) -> None:
    """İlk kurulumda 1 Yönetici (Lütfi Yıldız) + 1 Çavuş + 18 Personel = 20 kişilik taş ocağı kadrosu oluşturur."""
    conn = get_conn(db_path)
    try:
        existing = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if existing > 0:
            enforce_retention_policy(conn, ref_date=ref_date, record_log=False)
            conn.commit()
            return

        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        today = ref_date or date.today()
        rng = random.Random(42)

        # 1. Yönetici (hem çalışan hem yönetici) & Çavuş (hem çalışan hem çavuş) — varsayılan 4 haneli şifre: 1234
        admin_hash = hash_password("1234")
        foreman_hash = hash_password("1234")
        worker_hash = hash_password("1234")

        cur = conn.execute(
            """
            INSERT INTO users (tc_no, full_name, role, title, birth_date, phone, password_hash, active, created_at)
            VALUES (?, ?, 'admin', ?, ?, ?, ?, 1, ?)
            """,
            ("10000000001", "Lütfi Yıldız", "Taş Ocağı — Yönetici & Saha", "1985-05-15", "05321000001", admin_hash, now_str),
        )
        admin_id = cur.lastrowid

        cur = conn.execute(
            """
            INSERT INTO users (tc_no, full_name, role, title, birth_date, phone, password_hash, active, created_at)
            VALUES (?, ?, 'foreman', ?, ?, ?, ?, 1, ?)
            """,
            ("10000000002", "Kemal Özkan", "Taş Ocağı — Çavuş & Saha", "1982-08-20", "05321000002", foreman_hash, now_str),
        )
        foreman_id = cur.lastrowid

        worker_ids: list[tuple[int, str]] = [
            (admin_id, "Lütfi Yıldız"),
            (foreman_id, "Kemal Özkan"),
        ]
        for idx, (tc_no, full_name, title) in enumerate(SAMPLE_WORKERS, start=1):
            b_year = 1978 + (idx % 18)
            b_month = ((idx * 3) % 12) + 1
            b_day = ((idx * 5) % 26) + 1
            birth_date = f"{b_year:04d}-{b_month:02d}-{b_day:02d}"
            phone = f"0533{1000000 + idx * 111}"
            if idx in (9, 15):
                emp_type, b_color = "iskur", "#D97706"
            elif idx in (11, 18):
                emp_type, b_color = "gecici", "#7C3AED"
            elif idx in (5, 8, 12):
                emp_type, b_color = "belediye_sirket", "#0284C7"
            else:
                emp_type, b_color = "kadrolu", "#059669"
            cur = conn.execute(
                """
                INSERT INTO users (
                    tc_no, full_name, role, title, birth_date, phone,
                    employment_type, badge_color, password_hash, active, created_at
                )
                VALUES (?, ?, 'worker', ?, ?, ?, ?, ?, ?, 1, ?)
                """,
                (tc_no, full_name, title, birth_date, phone, emp_type, b_color, worker_hash, now_str),
            )
            worker_ids.append((cur.lastrowid, full_name))

        # Generate sample shifts for previous month (closed) and current month (open up to today)
        cur_month_key = month_key_from_date(today)
        prev_month_key = shift_month_key(cur_month_key, -1)

        def populate_month(m_key: str, max_day: int, close_month: bool) -> None:
            y, m = map(int, m_key.split("-"))
            notes_overtime = [
                "Konkasör yükleme",
                "Kırıcı bant bakımı",
                "Akşam mıcır sevkiyatı",
                "Yol asfalt hazırlığı",
                "Gece kamyon yükleme",
            ]
            notes_shortage = ["Erken ayrıldı (sağlık)", "Geç giriş", "Öğleden sonra izin"]
            notes_leave = ["Yıllık izin", "Sağlık raporu", "Mazeret izni"]

            for day in range(1, max_day + 1):
                try:
                    d = date(y, m, day)
                except ValueError:
                    break
                is_sunday = d.weekday() == 6
                is_saturday = d.weekday() == 5
                for uid, _uname in worker_ids:
                    roll = rng.random()
                    if is_sunday:
                        # Only ~25% work on Sunday (holiday work)
                        if roll < 0.25:
                            hrs = rng.choice([4.0, 6.0, 8.0])
                            conn.execute(
                                """
                                INSERT INTO shifts (user_id, work_date, month_key, status, overtime_hours, note, updated_by, updated_at)
                                VALUES (?, ?, ?, 'holiday_work', ?, ?, ?, ?)
                                """,
                                (uid, d.isoformat(), m_key, hrs, "Pazar nöbet / yükleme", foreman_id, now_str),
                            )
                        continue

                    if is_saturday:
                        if roll < 0.55:
                            status, hrs, note = "normal", 0.0, ""
                        elif roll < 0.78:
                            status, hrs, note = "overtime", rng.choice([2.0, 3.0, 4.0]), rng.choice(notes_overtime)
                        elif roll < 0.90:
                            status, hrs, note = "leave", 0.0, "Hafta sonu izin"
                        else:
                            continue
                    else:
                        if roll < 0.68:
                            status, hrs, note = "normal", 0.0, ""
                        elif roll < 0.87:
                            status, hrs, note = "overtime", rng.choice([1.0, 2.0, 3.0, 4.0]), rng.choice(notes_overtime)
                        elif roll < 0.92:
                            status, hrs, note = "shortage", rng.choice([-1.0, -2.0]), rng.choice(notes_shortage)
                        elif roll < 0.97:
                            status, hrs, note = "leave", 0.0, rng.choice(notes_leave)
                        else:
                            status, hrs, note = "absent", 0.0, "Habersiz devamsızlık"

                    conn.execute(
                        """
                        INSERT INTO shifts (user_id, work_date, month_key, status, overtime_hours, note, updated_by, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (uid, d.isoformat(), m_key, status, hrs, note, foreman_id, now_str),
                    )

            if close_month:
                summary = build_month_summary(conn, m_key)
                conn.execute(
                    """
                    INSERT INTO month_closures (month_key, status, closed_by, closed_at, summary_json, note)
                    VALUES (?, 'closed', ?, ?, ?, ?)
                    """,
                    (
                        m_key,
                        admin_id,
                        now_str,
                        json.dumps(summary, ensure_ascii=False),
                        "Ay sonu puantaj kesimi tamamlandı ve Fen İşleri'ne aktarıldı.",
                    ),
                )

        populate_month(prev_month_key, 31, close_month=True)
        populate_month(cur_month_key, today.day, close_month=False)

        # Sample pending objections in current month so Yönetici & Çavuş can see how it works
        sample_day_1 = date(today.year, today.month, max(1, today.day - 2)).isoformat()
        sample_day_2 = date(today.year, today.month, max(1, today.day - 4)).isoformat()

        conn.execute(
            """
            INSERT INTO objections (
                user_id, work_date, month_key, objection_type, requested_status, requested_hours,
                reason, status, foreman_note, created_at
            ) VALUES (?, ?, ?, 'missing_overtime', 'overtime', 3.0, ?, 'pending', ?, ?)
            """,
            (
                worker_ids[2][0],
                sample_day_1,
                cur_month_key,
                "Akşam konkasör arızasında 20:00'ye kadar kaldım, +3 saat fazla mesai eklenmesini rica ederim.",
                "Çavuş notu: Ahmet usta gerçekten 20:00'ye kadar kaldı, onaylayabiliriz.",
                now_str,
            ),
        )

        conn.execute(
            """
            INSERT INTO objections (
                user_id, work_date, month_key, objection_type, requested_status, requested_hours,
                reason, status, created_at
            ) VALUES (?, ?, ?, 'wrong_shortage', 'normal', 0.0, ?, 'pending', ?)
            """,
            (
                worker_ids[4][0],
                sample_day_2,
                cur_month_key,
                "Eksik mesai işlenmiş ancak belediye şantiyesine mıcır sevkiyatındaydım.",
                now_str,
            ),
        )

        log_audit(
            conn,
            actor_id=admin_id,
            actor_name="Lütfi Yıldız",
            actor_role="admin",
            action="SISTEM_KURULUM",
            detail="Taş Ocağı Vardiya Takip sistemi başlatıldı, 20 personel ve örnek kayıtlar oluşturuldu.",
        )
        log_audit(
            conn,
            actor_id=admin_id,
            actor_name="Lütfi Yıldız",
            actor_role="admin",
            action="AY_KESIMI",
            detail=f"{prev_month_key} ayı kesildi ve kilitlendi; yeni ay {cur_month_key} açıldı.",
        )
        log_audit(
            conn,
            actor_id=foreman_id,
            actor_name="Kemal Özkan",
            actor_role="foreman",
            action="VARDIYA_EKLE",
            target_user_id=worker_ids[0][0],
            target_user_name=worker_ids[0][1],
            work_date=sample_day_1,
            before_value="Kayıt yok",
            after_value="Normal Vardiya (0 saat)",
            detail="Günlük vardiya girişi yapıldı.",
        )

        conn.execute(
            "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('active_month', ?)",
            (cur_month_key,),
        )
        enforce_retention_policy(conn, ref_date=today, record_log=False)
        conn.commit()
    finally:
        conn.close()


def build_month_summary(conn: sqlite3.Connection, month_key: str) -> list[dict]:
    workers = conn.execute(
        "SELECT id, full_name, title, role, employment_type, badge_color FROM users WHERE active = 1 ORDER BY id ASC"
    ).fetchall()
    rows = conn.execute(
        "SELECT user_id, status, overtime_hours FROM shifts WHERE month_key = ?",
        (month_key,),
    ).fetchall()

    by_user: dict[int, list[sqlite3.Row]] = {}
    for r in rows:
        by_user.setdefault(r["user_id"], []).append(r)

    summary = []
    for w in workers:
        entries = by_user.get(w["id"], [])
        days_worked = sum(1 for e in entries if e["status"] in PRESENT_STATUSES)
        overtime_total = round(sum(e["overtime_hours"] for e in entries if e["overtime_hours"] > 0), 2)
        shortage_total = round(sum(abs(e["overtime_hours"]) for e in entries if e["overtime_hours"] < 0), 2)
        leave_days = sum(1 for e in entries if e["status"] == "leave")
        excused_days = sum(1 for e in entries if e["status"] == "excused")
        sick_days = sum(1 for e in entries if e["status"] == "sick_leave")
        absent_days = sum(1 for e in entries if e["status"] == "absent")
        summary.append(
            {
                "user_id": w["id"],
                "full_name": w["full_name"],
                "title": w["title"],
                "employment_type": w["employment_type"],
                "badge_color": w["badge_color"],
                "days_worked": days_worked,
                "overtime_hours": overtime_total,
                "shortage_hours": shortage_total,
                "net_overtime_hours": round(overtime_total - shortage_total, 2),
                "leave_days": leave_days,
                "excused_days": excused_days,
                "sick_days": sick_days,
                "absent_days": absent_days,
            }
        )
    return summary
