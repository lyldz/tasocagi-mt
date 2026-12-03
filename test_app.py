import os
import tempfile
import unittest
from datetime import date

import db
import app as vardiya_app


class VardiyaTakipTest(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self.tmp_dir.name, "test_vardiya.db")
        db.DB_PATH = self.db_path
        db.init_db(self.db_path)
        db.seed_demo_data(self.db_path, ref_date=date(2026, 11, 27))
        vardiya_app.app.config["TESTING"] = True
        self.client = vardiya_app.app.test_client()

    def tearDown(self):
        self.tmp_dir.cleanup()

    def login(self, tc_no: str, password: str = "1234"):
        return self.client.post("/api/login", json={"tc_no": tc_no, "password": password})

    def test_roster_is_20_with_lutfi_admin_and_foreman(self):
        r = self.login("10000000001")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json()["user"]["full_name"], "Lütfi Yıldız")

        w_res = self.client.get("/api/workers").get_json()
        self.assertEqual(len(w_res["users"]), 20)
        roles = [u["role"] for u in w_res["users"]]
        self.assertEqual(roles.count("admin"), 1)
        self.assertEqual(roles.count("foreman"), 1)
        self.assertEqual(roles.count("worker"), 18)
        # Yönetici sees full details (TC, birth_date, phone, employment_type)
        self.assertTrue(all("tc_no" in u and "birth_date" in u and "phone" in u for u in w_res["users"]))

    def test_self_register_and_admin_tc_correction_and_iskur_badge(self):
        # Reject non-4-digit PIN
        bad = self.client.post(
            "/api/register",
            json={
                "tc_no": "30000000111",
                "full_name": "Yeni Personel",
                "birth_date": "1992-04-10",
                "phone": "05351234567",
                "password": "123456",
            },
        )
        self.assertEqual(bad.status_code, 400)

        # Valid self-registration with 4-digit PIN
        ok = self.client.post(
            "/api/register",
            json={
                "tc_no": "30000000111",
                "full_name": "Veli Demirtaş",
                "birth_date": "1992-04-10",
                "phone": "05351234567",
                "title": "Stok Sahası — İŞKUR",
                "password": "4829",
            },
        )
        self.assertEqual(ok.status_code, 201)
        new_id = ok.get_json()["user"]["id"]

        # Admin corrects wrong TC and assigns İŞKUR badge + custom color
        self.login("10000000001")
        upd = self.client.put(
            f"/api/workers/{new_id}",
            json={
                "tc_no": "30000000222",
                "full_name": "Veli Demirtaş",
                "birth_date": "1992-04-10",
                "phone": "05351234567",
                "title": "Stok Sahası — İŞKUR",
                "employment_type": "iskur",
                "badge_color": "#D97706",
                "role": "worker",
                "active": True,
            },
        )
        self.assertEqual(upd.status_code, 200)

        # Worker can now log in with corrected TC + 4-digit PIN
        self.assertEqual(self.login("30000000222", "4829").status_code, 200)

    def test_worker_privacy_and_restrictions(self):
        r = self.login("20000000101")  # Ahmet Yılmaz
        self.assertEqual(r.status_code, 200)

        # Worker CANNOT edit shifts, view audit logs, or export Word/Excel
        self.assertEqual(
            self.client.post("/api/shifts", json={"user_id": 3, "work_date": "2026-11-27", "status": "overtime", "overtime_hours": 4}).status_code,
            403,
        )
        self.assertEqual(self.client.get("/api/audit-logs").status_code, 403)
        self.assertEqual(self.client.get("/api/months/2026-11/export.docx").status_code, 403)
        self.assertEqual(self.client.get("/api/months/2026-11/export.xlsx").status_code, 403)

        # Worker sees only their own shifts + names of coworkers on days they worked
        sh_res = self.client.get("/api/shifts?month=2026-11").get_json()
        self.assertIn("my_summary", sh_res)
        self.assertNotIn("workers", sh_res)
        self.assertIn("estimated_gross_tl", sh_res["my_summary"])
        for d, names in sh_res["coworkers_by_date"].items():
            for n in names:
                self.assertIsInstance(n, str)  # Only names, never dicts/hours/money

    def test_mesai_bildir_requires_approval_before_adding(self):
        # Worker submits a Mesai Bildir claim for a holiday
        self.login("20000000101")
        claim_date = "2026-11-28"
        res = self.client.post(
            "/api/objections",
            json={
                "work_date": claim_date,
                "objection_type": "overtime_claim",
                "requested_status": "holiday_work",
                "requested_hours": 4,
                "reason": "Bayram günü konkasör nöbeti tuttum",
            },
        )
        self.assertEqual(res.status_code, 201)
        obj_id = res.get_json()["id"]

        # Verify NOT added to shifts yet!
        sh_before = self.client.get("/api/shifts?month=2026-11").get_json()["shifts"]
        self.assertFalse(any(s["work_date"] == claim_date for s in sh_before))

        # Foreman adds note, Admin approves & applies
        self.login("10000000002")
        self.assertEqual(
            self.client.post(f"/api/objections/{obj_id}/note", json={"note": "Doğru, nöbetteydi."}).status_code,
            200,
        )

        self.login("10000000001")
        approve_res = self.client.post(
            f"/api/objections/{obj_id}/resolve",
            json={
                "decision": "approved",
                "apply_shift": True,
                "shift_status": "holiday_work",
                "shift_overtime_hours": 4,
                "resolution_note": "Çavuş ile teyit edilip onaylandı.",
            },
        )
        self.assertEqual(approve_res.status_code, 200)

        # Now worker sees it immediately AND holiday multiplier (2x) applies!
        self.login("20000000101")
        sh_after = self.client.get("/api/shifts?month=2026-11").get_json()
        matching = [s for s in sh_after["shifts"] if s["work_date"] == claim_date]
        self.assertEqual(len(matching), 1)
        self.assertEqual(matching[0]["status"], "holiday_work")
        self.assertEqual(matching[0]["overtime_hours"], 4.0)

    def test_docx_and_xlsx_exports_and_role_delegation(self):
        self.login("10000000001")
        r_docx = self.client.get("/api/months/2026-11/export.docx")
        self.assertEqual(r_docx.status_code, 200)
        self.assertGreater(len(r_docx.data), 1000)

        r_xlsx = self.client.get("/api/months/2026-11/export.xlsx")
        self.assertEqual(r_xlsx.status_code, 200)
        self.assertGreater(len(r_xlsx.data), 1000)

        # Admin delegates foreman authority to worker #4 (Ahmet Yılmaz)
        r_del = self.client.put(
            "/api/workers/4",
            json={"full_name": "Ahmet Yılmaz", "title": "Konkasör — Kırıcı Operatörü", "role": "foreman", "active": True},
        )
        self.assertEqual(r_del.status_code, 200)

        # Now Ahmet can export .docx too!
        self.login("20000000101")
        self.assertEqual(self.client.get("/api/months/2026-11/export.docx").status_code, 200)

    def test_three_month_retention_purge(self):
        conn = db.get_conn(self.db_path)
        conn.execute(
            """
            INSERT INTO shifts (user_id, work_date, month_key, status, overtime_hours, note, updated_by, updated_at)
            VALUES (1, '2026-07-15', '2026-07', 'normal', 0, 'Eski kayıt', 1, '2026-07-15 18:00:00')
            """
        )
        conn.commit()
        res = db.enforce_retention_policy(conn, ref_date=date(2026, 11, 27), record_log=True)
        conn.commit()
        conn.close()
        self.assertEqual(res["deleted_shifts"], 1)
        self.assertEqual(res["oldest_retained_month"], "2026-09")

    def test_in_app_updater_version_endpoint(self):
        r = self.client.get("/api/version")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json()["version"], "2.7.0")

    def test_tr_comma_decimal_overtime(self):
        self.login("10000000001")
        r = self.client.post(
            "/api/shifts",
            json={"user_id": 3, "work_date": "2026-11-26", "status": "overtime", "overtime_hours": "2,5", "note": "Virgüllü saat"},
        )
        self.assertEqual(r.status_code, 200)
        sh = self.client.get("/api/shifts?month=2026-11").get_json()["shifts"]
        hit = [s for s in sh if s["user_id"] == 3 and s["work_date"] == "2026-11-26"]
        self.assertEqual(len(hit), 1)
        self.assertEqual(hit[0]["overtime_hours"], 2.5)

    def test_rejection_requires_reason_and_claim_requires_hours_and_reason(self):
        self.login("20000000101")
        # 0 hours should fail
        r0 = self.client.post(
            "/api/objections",
            json={
                "work_date": "2026-11-26",
                "objection_type": "overtime_claim",
                "requested_status": "overtime",
                "requested_hours": 0,
                "reason": "Akşam çalışma açıklaması",
            },
        )
        self.assertEqual(r0.status_code, 400)
        # Empty reason should fail
        r1 = self.client.post(
            "/api/objections",
            json={
                "work_date": "2026-11-26",
                "objection_type": "overtime_claim",
                "requested_status": "overtime",
                "requested_hours": 2,
                "reason": "ok",
            },
        )
        self.assertEqual(r1.status_code, 400)
        # Valid claim succeeds
        r2 = self.client.post(
            "/api/objections",
            json={
                "work_date": "2026-11-26",
                "objection_type": "overtime_claim",
                "requested_status": "overtime",
                "requested_hours": 2,
                "reason": "Kırıcı bakımı için 2 saat fazla kaldım",
            },
        )
        self.assertEqual(r2.status_code, 201)
        oid = r2.get_json()["id"]

        # Manager rejecting without reason fails
        self.login("10000000001")
        r3 = self.client.post(
            f"/api/objections/{oid}/resolve",
            json={"decision": "rejected", "resolution_note": ""},
        )
        self.assertEqual(r3.status_code, 400)

        # Manager rejecting WITH reason succeeds
        r4 = self.client.post(
            f"/api/objections/{oid}/resolve",
            json={"decision": "rejected", "resolution_note": "O gün 17:00'de çıkış yapılmış görünüyor."},
        )
        self.assertEqual(r4.status_code, 200)

        # Worker sees rejection feedback immediately
        self.login("20000000101")
        objs = self.client.get("/api/objections").get_json()["objections"]
        mine = next(x for x in objs if x["id"] == oid)
        self.assertEqual(mine["status"], "rejected")
        self.assertIn("17:00", mine["resolution_note"])

    def test_login_lockout_after_5_failures(self):
        c = vardiya_app.app.test_client()
        vardiya_app._login_fails.clear()
        for _ in range(5):
            r = c.post("/api/login", json={"tc_no": "20000000101", "password": "0000"})
            self.assertEqual(r.status_code, 401)
        r = c.post("/api/login", json={"tc_no": "20000000101", "password": "1234"})
        self.assertEqual(r.status_code, 429)
        vardiya_app._login_fails.clear()
        self.assertEqual(self.login("20000000101").status_code, 200)

    def test_nan_hours_rejected_not_500(self):
        self.login("10000000001")
        r = self.client.post("/api/shifts", json={"user_id": 2, "work_date": "2026-11-20", "status": "overtime", "overtime_hours": "nan"})
        self.assertEqual(r.status_code, 400)

    def test_objection_validation_and_comma(self):
        self.login("20000000101")
        base = {"objection_type": "overtime_claim", "requested_status": "overtime", "reason": "deneme açıklama"}
        self.assertEqual(self.client.post("/api/objections", json={**base, "work_date": "2030-01-01", "requested_hours": 2}).status_code, 400)
        self.assertEqual(self.client.post("/api/objections", json={**base, "work_date": "2026-11-20", "requested_status": "BOGUS", "requested_hours": 2}).status_code, 400)
        self.assertEqual(self.client.post("/api/objections", json={**base, "work_date": "2026-11-20", "requested_hours": "nan"}).status_code, 400)
        self.assertEqual(self.client.post("/api/objections", json={**base, "work_date": "2026-11-20", "requested_hours": "2,5"}).status_code, 201)
        self.assertEqual(self.client.post("/api/objections", json={**base, "work_date": "2026-11-20", "requested_hours": 2}).status_code, 409)

    def test_closing_old_month_keeps_active_month(self):
        self.login("10000000001")
        before = self.client.get("/api/me").get_json()["active_month"]
        self.client.post("/api/months/2026-09/close", json={})
        self.assertEqual(self.client.get("/api/me").get_json()["active_month"], before)

    def test_admin_cannot_deactivate_self(self):
        self.login("10000000001")
        me = self.client.get("/api/me").get_json()["user"]["id"]
        self.assertEqual(self.client.put(f"/api/workers/{me}", json={"active": False}).status_code, 400)

    def test_register_closed_in_live_mode(self):
        vardiya_app.DEMO_MODE = False
        try:
            r = self.client.post("/api/register", json={"tc_no": "30000000999", "full_name": "Yeni Kisi", "birth_date": "1990-01-01", "phone": "05350000000", "password": "1234"})
            self.assertEqual(r.status_code, 403)
            self.assertFalse(self.client.get("/api/demo-accounts").get_json()["enabled"])
        finally:
            vardiya_app.DEMO_MODE = True

    def test_admin_only_seed(self):
        p = os.path.join(self.tmp_dir.name, "live.db")
        db.init_db(p)
        self.assertTrue(db.seed_admin_only("12345678901", "4321", db_path=p))
        conn = db.get_conn(p)
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM users").fetchone()[0], 1)
        conn.close()

    def test_admin_worker_view_preview_and_own_objection(self):
        self.login("10000000001")
        mgr = self.client.get("/api/shifts?month=2026-11").get_json()
        self.assertIn("summary", mgr)
        pv = self.client.get("/api/shifts?month=2026-11&as=worker").get_json()
        self.assertIn("my_summary", pv)
        self.assertNotIn("summary", pv)
        # çalışanlar as=worker ile başkasının verisini göremez (parametre etkisiz, hep kendi verisi)
        self.login("20000000101")
        w = self.client.get("/api/shifts?month=2026-11&as=worker").get_json()
        self.assertIn("my_summary", w)
        # Yönetici personel görünümünde kendi mesai bildirimini açabilir
        self.login("10000000001")
        r = self.client.post("/api/objections", json={"work_date": "2026-11-28", "objection_type": "overtime_claim", "requested_status": "overtime", "requested_hours": 2, "reason": "yönetici kendi mesaisi"})
        self.assertEqual(r.status_code, 201)
        own = self.client.get("/api/objections?as=worker").get_json()["objections"]
        self.assertTrue(all(o["user_id"] == self.client.get("/api/me").get_json()["user"]["id"] for o in own))


if __name__ == "__main__":
    unittest.main()
