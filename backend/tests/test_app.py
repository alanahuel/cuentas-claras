import importlib, io, json, uuid
from datetime import date
import pytest
from fastapi.testclient import TestClient
from app.tax import percentage, summarize


@pytest.fixture
def env(tmp_path, monkeypatch):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setenv("APP_ORIGIN", "http://testserver")
    import app.main as main

    main = importlib.reload(main)
    with main.db() as con:
        for uid in ["alice", "bob"]:
            con.execute(
                "INSERT INTO users(id,email,name,password) VALUES(?,?,?,?)",
                (
                    uid,
                    uid + "@example.test",
                    uid,
                    main.passwords.hash("a-secure-password"),
                ),
            )
    return main


def client(env, name="alice"):
    c = TestClient(env.app)
    r = c.post(
        "/api/login",
        headers={"Origin": "http://testserver"},
        json={"email": name + "@example.test", "password": "a-secure-password"},
    )
    assert r.status_code == 200
    c.headers.update({"Origin": "http://testserver", "X-CSRF-Token": r.json()["csrf"]})
    return c


def invoice(**kwargs):
    return dict(
        kind="income",
        status="confirmed",
        date="2026-01-10",
        number="2026-01",
        party="Cliente",
        nif="B12345678",
        lines=[dict(base=100000, vat_rate=21)],
        withholding=15000,
        request_id=str(uuid.uuid4()),
        **kwargs,
    )


def test_money_and_accumulated_tax():
    assert percentage(5, 10) == 1
    rows = [
        dict(
            status="confirmed",
            date="2026-01-10",
            kind="income",
            base=100000,
            vat=21000,
            withholding=15000,
        ),
        dict(
            status="confirmed",
            date="2026-04-10",
            kind="income",
            base=200000,
            vat=42000,
            withholding=30000,
        ),
        dict(
            status="confirmed",
            date="2026-04-20",
            kind="expense",
            deductible_base=50000,
            deductible_vat=5000,
            withholding=0,
        ),
        dict(status="draft", date="2026-04-20", kind="income", base=99999999),
    ]
    s = summarize(
        rows,
        2026,
        2,
        {"previous_net": 1200000, "previous_net_year": 2025},
        {"box05": 5000, "negative_prior": 0, "extra_expenses": 0, "vat_credit": 0},
    )
    assert s["income"] == 300000 and s["expenses"] == 50000
    assert s["vat_balance"] == 37000 and s["withheld"] == 45000
    assert s["box07"] == 0 and s["irpf_estimate"] == 0 and s["reduction"] == 2500
    assert s["pending"] == 1


@pytest.mark.parametrize(
    "previous,expected",
    [
        (900000, 10000),
        (900001, 7500),
        (1000000, 7500),
        (1000001, 5000),
        (1100001, 2500),
        (1200001, 0),
        (None, 0),
    ],
)
def test_reduction_boundaries(previous, expected):
    s = summarize(
        [],
        2026,
        1,
        {"previous_net": previous, "previous_net_year": 2025},
        {"box05": 0, "negative_prior": 0, "extra_expenses": 0, "vat_credit": 0},
    )
    assert s["reduction"] == expected


def test_auth_csrf_logout(env):
    unauth = TestClient(env.app)
    assert unauth.get("/api/invoices").status_code == 401
    c = client(env)
    assert "HttpOnly" in c.cookies.__str__() or c.cookies.get("session")
    assert (
        c.post(
            "/api/invoices", json=invoice(), headers={"X-CSRF-Token": "bad"}
        ).status_code
        == 403
    )
    assert (
        c.post(
            "/api/invoices", json=invoice(), headers={"Origin": "https://evil.test"}
        ).status_code
        == 403
    )
    assert c.post("/api/logout").status_code == 200
    assert c.get("/api/invoices").status_code == 401


def test_isolation_duplicates_version_and_export(env):
    alice, bob = client(env), client(env, "bob")
    body = invoice()
    r = alice.post("/api/invoices", json=body)
    assert r.status_code == 200, r.text
    saved = r.json()
    assert saved["total"] == 106000
    assert alice.post("/api/invoices", json=body).json()["id"] == saved["id"]
    body2 = {**body, "request_id": str(uuid.uuid4())}
    assert alice.post("/api/invoices", json=body2).status_code == 409
    assert bob.get("/api/invoices").json() == []
    assert bob.put("/api/invoices/" + saved["id"], json=body).status_code == 404
    assert bob.delete("/api/invoices/" + saved["id"]).status_code == 404
    assert bob.post("/api/invoices", json=body).status_code == 200
    body["party"] = "=SUM(1,1)"
    assert alice.put("/api/invoices/" + saved["id"], json=body).status_code == 200
    assert alice.put("/api/invoices/" + saved["id"], json=body).status_code == 409
    assert alice.delete("/api/invoices/" + saved["id"]).status_code == 409
    csv = alice.get("/api/export?year=2026&quarter=1")
    assert "'=SUM" in csv.text and "no-store" in csv.headers["cache-control"]


def test_multi_rate_partial_deduction_and_validation(env):
    c = client(env)
    body = {
        **invoice(),
        "kind": "expense",
        "withholding": 0,
        "lines": [
            {"base": 10000, "vat_rate": 21, "vat_deduct": 50, "irpf_deduct": 75},
            {"base": 20000, "vat_rate": 10},
        ],
    }
    r = c.post("/api/invoices", json=body).json()
    assert (
        r["vat"] == 4100
        and r["deductible_vat"] == 3050
        and r["deductible_base"] == 27500
    )
    assert c.get("/api/summary?year=2026&quarter=1").json()["input_vat"] == 3050
    assert c.get("/api/summary?year=2026&quarter=5").status_code == 422
    assert (
        c.post(
            "/api/invoices",
            json={**invoice(), "lines": [{"base": -100, "vat_rate": 21}]},
        ).status_code
        == 422
    )
    assert (
        c.post("/api/invoices", json={**invoice(), "date": "2026-02-30"}).status_code
        == 422
    )


def test_document_ownership_and_ocr(env):
    import pymupdf

    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        "Factura F-2026-001\nFecha 01/04/2026\nProveedor B12345678\nBase imponible 100,00 EUR\nIVA 21% 21,00\nTotal 121,00 EUR",
    )
    content = doc.tobytes()
    alice, bob = client(env), client(env, "bob")
    r = alice.post(
        "/api/documents", files={"file": ("factura.pdf", content, "application/pdf")}
    )
    assert r.status_code == 200, r.text
    result = r.json()
    assert result["fields"]["date"] == "2026-04-01"
    assert result["fields"]["nif"] == "B12345678"
    assert result["fields"]["lines"][0]["base"] == 10000
    assert result["fields"]["detected_total"] == 12100
    assert len(alice.get("/api/documents").json()) == 1
    assert bob.get("/api/documents").json() == []
    assert bob.get("/api/documents/" + result["id"] + "/extraction").status_code == 404
    assert bob.get("/api/documents/" + result["id"]).status_code == 404
    assert alice.get("/api/documents/" + result["id"]).content == content
    assert (
        bob.post("/api/invoices", json=invoice(document_id=result["id"])).status_code
        == 404
    )
    assert (
        alice.post(
            "/api/documents",
            files={"file": ("factura.pdf", content, "application/pdf")},
        ).status_code
        == 409
    )
    assert (
        alice.post(
            "/api/documents",
            files={
                "file": ("fake.pdf", b"<script>alert(1)</script>", "application/pdf")
            },
        ).status_code
        == 422
    )
    assert (
        alice.post(
            "/api/documents",
            files={
                "file": ("big.pdf", b"x" * (12 * 1024 * 1024 + 1), "application/pdf")
            },
        ).status_code
        == 413
    )


def test_attempt_limit(env):
    c = TestClient(env.app)
    for _ in range(8):
        assert (
            c.post(
                "/api/login",
                headers={"Origin": "http://testserver"},
                json={"email": "unknown@test.com", "password": "incorrect"},
            ).status_code
            == 401
        )
    assert (
        c.post(
            "/api/login",
            headers={"Origin": "http://testserver"},
            json={"email": "unknown@test.com", "password": "incorrect"},
        ).status_code
        == 429
    )


def test_previous_year_and_vat_credit():
    s = summarize(
        [],
        2027,
        1,
        {"previous_net": 100, "previous_net_year": 2025},
        {"box05": 0, "negative_prior": 0, "extra_expenses": 0, "vat_credit": 10000},
    )
    assert (
        s["reduction"] == 0
        and s["vat_credit_applied"] == 0
        and s["vat_estimate"] == 0
        and s["vat_credit_remaining"] == 10000
    )


def test_password_change_revokes_other_sessions(env):
    first, second = client(env), client(env)
    assert (
        first.put(
            "/api/password",
            json={"current_password": "bad", "new_password": "another-secure-password"},
        ).status_code
        == 400
    )
    assert (
        first.put(
            "/api/password",
            json={
                "current_password": "a-secure-password",
                "new_password": "another-secure-password",
            },
        ).status_code
        == 200
    )
    assert first.get("/api/me").status_code == 200
    assert second.get("/api/me").status_code == 401
    fresh = TestClient(env.app)
    assert (
        fresh.post(
            "/api/login",
            headers={"Origin": "http://testserver"},
            json={"email": "alice@example.test", "password": "another-secure-password"},
        ).status_code
        == 200
    )


def test_snapshot_restores_originals_and_revokes_sessions(env, tmp_path):
    import os, subprocess, sys, pymupdf

    c = client(env)
    pdf = pymupdf.open()
    pdf.new_page().insert_text(
        (72, 72),
        "Factura TEST-01, B12345678, 01/01/2026, Base imponible 10,00, IVA 21%, Total 12,10",
    )
    content = pdf.tobytes()
    document = c.post(
        "/api/documents", files={"file": ("original.pdf", content, "application/pdf")}
    ).json()
    body = invoice(document_id=document["id"])
    assert c.post("/api/invoices", json=body).status_code == 200
    snapshot = tmp_path.parent / (tmp_path.name + "-snapshot")
    restored = tmp_path.parent / (tmp_path.name + "-restored")
    subprocess.run(
        [sys.executable, "-m", "app.backup", str(snapshot)],
        check=True,
        capture_output=True,
    )
    subprocess.run(
        [sys.executable, "-m", "app.restore", str(snapshot), str(restored)],
        check=True,
        capture_output=True,
    )
    import sqlite3

    with sqlite3.connect(restored / "accounts.sqlite") as con:
        assert con.execute("SELECT count(*) FROM invoices").fetchone()[0] == 1
        assert con.execute("SELECT count(*) FROM sessions").fetchone()[0] == 0
        path = con.execute("SELECT path FROM documents").fetchone()[0]
        from pathlib import Path

        assert Path(path).read_bytes() == content
        assert str(restored) in path


def test_registration_validation_and_private_session(env):
    c = TestClient(env.app)
    body = {
        "name": "  Nuevo usuario  ",
        "email": "New@Example.test",
        "password": "my-registration-password",
    }
    assert c.post("/api/register", json=body).status_code == 403
    c.headers["Origin"] = "http://testserver"
    assert (
        c.post("/api/register", json={**body, "password": "short"}).status_code == 422
    )
    assert c.post("/api/register", json={**body, "email": "invalid"}).status_code == 422
    assert c.post("/api/register", json={**body, "name": "   "}).status_code == 422
    result = c.post("/api/register", json=body)
    assert result.status_code == 201, result.text
    user = result.json()
    assert user["email"] == "new@example.test" and user["name"] == "Nuevo usuario"
    assert user["profile"] == {} and "password" not in user
    c.headers["X-CSRF-Token"] = user["csrf"]
    assert c.get("/api/me").json()["id"] == user["id"]
    assert c.get("/api/invoices").json() == []
    with env.db() as con:
        row = con.execute(
            "SELECT password FROM users WHERE id=?", (user["id"],)
        ).fetchone()
        assert row["password"].startswith("$argon2id$")
    assert (
        c.post("/api/register", json={**body, "email": "new@example.test"}).status_code
        == 409
    )
    assert c.post("/api/logout").status_code == 200
    assert c.get("/api/me").status_code == 401
    assert (
        c.post(
            "/api/login",
            json={"email": "new@example.test", "password": body["password"]},
        ).status_code
        == 200
    )


def test_registration_rate_limit(env):
    c = TestClient(env.app, headers={"Origin": "http://testserver"})
    # Failed duplicates count too; changing email cannot bypass the source limit.
    for n in range(10):
        result = c.post(
            "/api/register",
            json={
                "name": "Usuario",
                "email": "alice@example.test",
                "password": "a-secure-password",
            },
        )
        assert result.status_code == 409
    assert (
        c.post(
            "/api/register",
            json={
                "name": "Usuario",
                "email": "other@example.test",
                "password": "a-secure-password",
            },
        ).status_code
        == 429
    )


def test_reserve_does_not_offset_taxes_or_invent_unknowns():
    rows = [
        dict(
            status="confirmed",
            date="2026-01-10",
            kind="income",
            base=100000,
            vat=21000,
            withholding=0,
        ),
        dict(
            status="confirmed",
            date="2026-01-12",
            kind="expense",
            deductible_base=0,
            deductible_vat=42000,
        ),
    ]
    adjustments = {
        "box05": 0,
        "negative_prior": 0,
        "extra_expenses": 0,
        "vat_credit": 0,
    }
    profile = {
        "regime": "direct_normal",
        "vat_regime": "general",
        "irpf_required": "yes",
    }
    s = summarize(rows, 2026, 1, profile, adjustments)
    assert s["vat_estimate"] == -21000 and s["vat_reserve"] == 0
    assert s["irpf_reserve"] == 20000 and s["tax_reserve"] == 20000
    unknown = summarize(rows, 2026, 1, {}, adjustments)
    assert unknown["tax_reserve"] is None and unknown["irpf_reserve"] is None
    partial = summarize(
        rows, 2026, 1, {**profile, "vat_regime": "special"}, adjustments
    )
    assert partial["tax_reserve"] is None and partial["known_reserve"] == 20000
    exempt = summarize(rows, 2026, 1, {**profile, "irpf_required": "no"}, adjustments)
    assert exempt["tax_reserve"] == 0
    modules = summarize(
        rows,
        2026,
        1,
        {**profile, "regime": "modules", "irpf_required": "no"},
        adjustments,
    )
    assert modules["irpf_reserve"] is None


def test_savings_isolation_period_and_persistence(env):
    alice, bob = client(env), client(env, "bob")
    assert (
        alice.put(
            "/api/profile",
            json={
                "regime": "direct_normal",
                "vat_regime": "general",
                "irpf_required": "yes",
            },
        ).status_code
        == 200
    )
    assert (
        alice.post("/api/invoices", json={**invoice(), "withholding": 0}).status_code
        == 200
    )
    assert alice.put("/api/savings/2026/1", json={"amount": 15037}).status_code == 200
    s = alice.get("/api/summary?year=2026&quarter=1").json()
    assert (
        s["tax_reserve"] == 41000
        and s["saved_amount"] == 15037
        and s["remaining_to_save"] == 25963
    )
    assert bob.get("/api/summary?year=2026&quarter=1").json()["saved_amount"] == 0
    assert alice.get("/api/summary?year=2026&quarter=2").json()["saved_amount"] == 0
    assert alice.put("/api/savings/2026/1", json={"amount": 50000}).status_code == 200
    assert (
        alice.get("/api/summary?year=2026&quarter=1").json()["remaining_to_save"] == 0
    )
    assert alice.put("/api/savings/2026/5", json={"amount": 10}).status_code == 422
    assert alice.put("/api/savings/2026/1", json={"amount": -1}).status_code == 422
    assert (
        alice.put(
            "/api/savings/2026/1", json={"amount": 1}, headers={"X-CSRF-Token": "wrong"}
        ).status_code
        == 403
    )


def test_delete_account_requires_confirmation_and_removes_only_owner(env):
    alice, bob = client(env), client(env, "bob")
    assert alice.post("/api/invoices", json=invoice()).status_code == 200
    assert bob.post("/api/invoices", json=invoice()).status_code == 200
    paths = {}
    with env.db() as con:
        for uid in ("alice", "bob"):
            path = env.DATA / "documents" / str(uuid.uuid4())
            path.write_bytes(b"test original")
            paths[uid] = path
            con.execute(
                "INSERT INTO documents VALUES(?,?,?,?,?,?)",
                (str(uuid.uuid4()), uid, "test.pdf", "application/pdf", uid, str(path)),
            )
            con.execute("INSERT INTO savings VALUES(?,?,?,?)", (uid, 2026, 1, 1234))
            con.execute("INSERT INTO adjustments VALUES(?,?,?,?)", (uid, 2026, 1, "{}"))
    body = {"current_password": "a-secure-password", "confirmation": "ELIMINAR"}
    assert (
        alice.request(
            "DELETE", "/api/account", json={**body, "confirmation": ""}
        ).status_code
        == 422
    )
    assert (
        alice.request(
            "DELETE", "/api/account", json={**body, "current_password": "wrong"}
        ).status_code
        == 400
    )
    assert (
        alice.request(
            "DELETE", "/api/account", json=body, headers={"X-CSRF-Token": "wrong"}
        ).status_code
        == 403
    )
    assert paths["alice"].exists()
    response = alice.request("DELETE", "/api/account", json=body)
    assert response.status_code == 200
    assert response.json() == {"ok": True, "documents_pending": False}
    assert not paths["alice"].exists() and paths["bob"].exists()
    assert alice.get("/api/me").status_code == 401
    assert bob.get("/api/me").status_code == 200
    assert len(bob.get("/api/invoices").json()) == 1
    with env.db() as con:
        for table in (
            "sessions",
            "invoices",
            "documents",
            "adjustments",
            "savings",
            "audit",
        ):
            assert (
                con.execute(
                    f"SELECT COUNT(*) FROM {table} WHERE user_id='alice'"
                ).fetchone()[0]
                == 0
            )
        assert (
            con.execute("SELECT COUNT(*) FROM users WHERE id='alice'").fetchone()[0]
            == 0
        )


def test_file_purge_failure_is_durable_and_retried(env, monkeypatch):
    from pathlib import Path

    path = env.DATA / "documents" / "pending-test"
    path.write_bytes(b"original")
    with env.db() as con:
        con.execute("INSERT INTO pending_file_deletions VALUES(?)", (str(path),))
    original = Path.unlink

    def fail(self, *args, **kwargs):
        raise PermissionError("unavailable")

    monkeypatch.setattr(Path, "unlink", fail)
    env.purge_deleted_documents()
    assert path.exists()
    with env.db() as con:
        assert (
            con.execute("SELECT COUNT(*) FROM pending_file_deletions").fetchone()[0]
            == 1
        )
    monkeypatch.setattr(Path, "unlink", original)
    env.purge_deleted_documents()
    assert not path.exists()


def test_templates_private_and_account_deletion(env):
    alice, bob = client(env), client(env, "bob")
    body = dict(
        kind="expense",
        label="Suscripción",
        party="Proveedor",
        nif="B12345678",
        lines=[dict(base=2000, vat_rate=21)],
        withholding=0,
        note="Mensual",
    )
    r = alice.post("/api/templates", json=body)
    assert r.status_code == 200
    tid = r.json()["id"]
    assert bob.get("/api/templates").json() == []
    assert bob.put("/api/templates/" + tid, json=body).status_code == 404
    assert bob.delete("/api/templates/" + tid).status_code == 404
    assert (
        alice.put(
            "/api/templates/" + tid, json={**body, "label": "Actualizada"}
        ).json()["label"]
        == "Actualizada"
    )
    assert (
        alice.request(
            "DELETE",
            "/api/account",
            json=dict(current_password="a-secure-password", confirmation="ELIMINAR"),
        ).status_code
        == 200
    )


def test_quarter_packet_originals_notes_drafts_and_isolation(env):
    import pymupdf, zipfile
    from PIL import Image
    from pathlib import Path

    alice, bob = client(env), client(env, "bob")
    original = pymupdf.open()
    page = original.new_page()
    page.insert_text((40, 40), "ORIGINAL FACTURA 2026")
    pdf = original.tobytes()
    original.close()
    ids = []
    with env.db() as con:
        for index in range(2):
            did = str(uuid.uuid4())
            ids.append(did)
            path = env.DATA / "documents" / did
            if index == 0:
                path.write_bytes(pdf)
            else:
                Image.new("RGB", (60, 100), "white").save(path, format="JPEG")
            con.execute(
                "INSERT INTO documents VALUES(?,?,?,?,?,?)",
                (
                    did,
                    "alice",
                    f"original-{index}",
                    "application/pdf" if index == 0 else "image/jpeg",
                    did,
                    str(path),
                ),
            )
    first = invoice(document_id=ids[0], note="Nota completa para gestor")
    assert alice.post("/api/invoices", json=first).status_code == 200
    second = invoice(document_id=ids[1])
    second.update(status="draft", number="draft-2")
    assert alice.post("/api/invoices", json=second).status_code == 200
    third = invoice()
    third["number"] = "sin-original"
    alice.post("/api/invoices", json=third)
    outside = invoice()
    outside.update(date="2026-04-01", number="otro-trimestre")
    alice.post("/api/invoices", json=outside)
    bob.post("/api/invoices", json=invoice())
    r = alice.get("/api/quarter-packet?year=2026&quarter=1&format=zip")
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    with zipfile.ZipFile(io.BytesIO(r.content)) as archive:
        names = [n for n in archive.namelist() if n.startswith("originales/")]
        assert len(names) == 2
        assert archive.read(next(n for n in names if n.endswith(".pdf"))) == pdf
        data = json.loads(archive.read("datos-completos.json"))
        assert len(data["records"]) == 3
        assert all(row["user_id"] == "alice" for row in data["records"])
        with pymupdf.open(
            stream=archive.read("imprimir-trimestre.pdf"), filetype="pdf"
        ) as output:
            text = "\n".join(p.get_text() for p in output)
            assert "ORIGINAL FACTURA 2026" in text
            assert "Nota completa para gestor" in text
            assert "POR REVISAR" in text
            assert "SIN JUSTIFICANTE" in text
            assert "otro-trimestre" not in text
    other = bob.get("/api/quarter-packet?year=2026&quarter=1")
    with pymupdf.open(stream=other.content, filetype="pdf") as output:
        assert "ORIGINAL FACTURA 2026" not in "".join(p.get_text() for p in output)
    assert alice.get("/api/quarter-packet?year=2026&quarter=4").status_code == 422
    assert alice.get("/api/quarter-packet?year=2026&quarter=5").status_code == 422
    with env.db() as con:
        path = con.execute(
            "SELECT path FROM documents WHERE id=?", (ids[0],)
        ).fetchone()["path"]
    Path(path).unlink()
    assert alice.get("/api/quarter-packet?year=2026&quarter=1").status_code == 409


def test_optional_document_ai_ownership_configuration_and_limits(env, monkeypatch):
    from app import document_ai
    alice, bob = client(env), client(env, 'bob')
    monkeypatch.delenv('OPENAI_API_KEY', raising=False)
    assert alice.get('/api/document-analysis').json()['available'] is False
    import pymupdf
    doc = pymupdf.open()
    doc.new_page().insert_text((72,72),'Factura F-234\nProveedor: Proveedor SL\nNIF B12345678\nCliente: Cliente SL\nNIF 12345678Z')
    upload = alice.post('/api/documents?kind=income',files={'file':('factura.pdf',doc.tobytes(),'application/pdf')})
    assert upload.status_code == 200
    assert upload.json()['fields']['party'] == 'Cliente SL'
    did = upload.json()['id']
    path = f'/api/documents/{did}/ai-extraction?kind=income'
    assert bob.post(path).status_code == 404
    assert alice.post(path).status_code == 503
    assert alice.get(f'/api/documents/{did}/extraction?kind=income').json()['fields']['nif'] == '12345678Z'
    monkeypatch.setenv('OPENAI_API_KEY','synthetic-key')
    monkeypatch.setenv('DOCUMENT_AI_MODEL','test-model')
    calls = []
    def fake_analyze(content, mime, kind):
        calls.append(kind)
        return {'fields':{'party':'Cliente leído'},'parties':{'income':{'party':'Cliente leído'},'expense':{}},'review_required':True}
    monkeypatch.setattr(document_ai,'analyze',fake_analyze)
    assert alice.post(path).json()['fields']['party'] == 'Cliente leído'
    assert calls == ['income']
    assert alice.get('/api/invoices').json() == []
    with env.db() as con:
        con.execute("UPDATE attempts SET count=20 WHERE key='document-ai:alice'")
    assert alice.post(path).json()['cached'] is True
    with env.db() as con:
        con.execute('DELETE FROM document_analyses WHERE document_id=?', (did,))
    assert alice.post(path).status_code == 429
    assert calls == ['income']
    assert alice.post(path.replace('income','invalid')).status_code == 422


def test_dashboard_months_use_all_expenses_and_only_confirmed_invoices(env):
    alice, bob = client(env), client(env, 'bob')
    cases = [
        dict(date='2026-01-05', kind='income', base=100000, status='confirmed'),
        dict(date='2026-01-06', kind='expense', base=40000, status='confirmed'),
        dict(date='2026-02-06', kind='expense', base=20000, status='confirmed'),
        dict(date='2026-12-31', kind='income', base=5000, status='confirmed'),
        dict(date='2025-12-31', kind='income', base=900000, status='confirmed'),
        dict(date='2026-01-10', kind='income', base=900000, status='draft'),
    ]
    for n, row in enumerate(cases):
        body = {**invoice(), **{k: v for k, v in row.items() if k != 'base'},
                'number': f'month-{n}', 'withholding': 0,
                'lines': [dict(base=row['base'], vat_rate=21, irpf_deduct=50)]}
        assert alice.post('/api/invoices', json=body).status_code == 200
    data = alice.get('/api/summary?year=2026&quarter=1').json()
    assert len(data['months']) == 12
    assert data['quarter_expenses'] == 30000
    jan, feb = data['months'][:2]
    assert (jan['income'], jan['expenses'], jan['profit'], jan['count']) == (100000, 40000, 60000, 2)
    assert feb['profit'] == -20000
    assert data['months'][11]['income'] == 5000
    assert data['months'][2]['income'] == 0
    assert all(not m['payments_recorded'] for m in data['months'])
    assert all(m['count'] == 0 for m in bob.get('/api/summary?year=2026&quarter=1').json()['months'])


def test_tax_payments_persist_replace_validate_and_delete_with_account(env):
    alice, bob = client(env), client(env, 'bob')
    url = '/api/tax-payments/2026/1'
    paid = dict(vat=21000, irpf=15000, other=500)
    assert alice.put(url, json=paid, headers={'X-CSRF-Token': 'wrong'}).status_code == 403
    for path, body in [('/api/tax-payments/2026/13', paid), ('/api/tax-payments/1999/1', paid),
                       (url, {**paid, 'vat': -1}), (url, {**paid, 'vat': 1.5}),
                       (url, {**paid, 'vat': 1000000001}), (url, {**paid, 'user_id': 'bob'})]:
        assert alice.put(path, json=body).status_code == 422
    assert alice.put(url, json=paid).status_code == 200
    assert alice.put(url, json={**paid, 'irpf': 17000}).status_code == 200
    month = client(env).get('/api/summary?year=2026&quarter=1').json()['months'][0]
    assert month['tax_paid'] == 38500 and month['payments_recorded'] is True
    assert bob.get('/api/summary?year=2026&quarter=1').json()['months'][0]['tax_paid'] == 0
    assert alice.get('/api/summary?year=2025&quarter=1').json()['months'][0]['payments_recorded'] is False
    assert alice.put('/api/tax-payments/2026/2', json=dict(vat=0, irpf=0, other=0)).status_code == 200
    assert alice.get('/api/summary?year=2026&quarter=1').json()['months'][1]['payments_recorded'] is True
    body = {'current_password': 'a-secure-password', 'confirmation': 'ELIMINAR'}
    assert alice.request('DELETE', '/api/account', json=body).status_code == 200
    with env.db() as con:
        assert con.execute('SELECT count(*) FROM tax_payments WHERE user_id=?', ('alice',)).fetchone()[0] == 0

