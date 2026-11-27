"""The app serves one account per person: no agency, team, chat or assistant layer."""
import importlib, sqlite3, subprocess, sys, uuid
from pathlib import Path
from fastapi.testclient import TestClient

BACKEND = Path(__file__).resolve().parents[1]


def legacy_database(path):
    """Minimal schema of a database written by the former multi-client version."""
    con = sqlite3.connect(path / "accounts.sqlite")
    con.executescript("""
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,profile TEXT NOT NULL DEFAULT '{}',account_scope TEXT NOT NULL DEFAULT 'personal');
    CREATE TABLE documents(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),name TEXT NOT NULL,mime TEXT NOT NULL,digest TEXT NOT NULL,path TEXT NOT NULL,UNIQUE(user_id,digest));
    CREATE TABLE invoices(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),document_id TEXT REFERENCES documents(id),kind TEXT NOT NULL,status TEXT NOT NULL,date TEXT NOT NULL,number TEXT NOT NULL,party TEXT NOT NULL,nif TEXT NOT NULL,category TEXT NOT NULL,lines TEXT NOT NULL,withholding INTEGER NOT NULL,base INTEGER NOT NULL,vat INTEGER NOT NULL,deductible_base INTEGER NOT NULL,deductible_vat INTEGER NOT NULL,total INTEGER NOT NULL,note TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,request_id TEXT NOT NULL,review_state TEXT NOT NULL DEFAULT 'draft',review_note TEXT NOT NULL DEFAULT '',UNIQUE(user_id,request_id));
    CREATE TABLE agencies(user_id TEXT PRIMARY KEY REFERENCES users(id),name TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE client_access(manager_id TEXT NOT NULL REFERENCES users(id),client_id TEXT NOT NULL REFERENCES users(id),managed INTEGER NOT NULL DEFAULT 0,archived INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(manager_id,client_id));
    CREATE TABLE chats(id TEXT PRIMARY KEY);
    CREATE TABLE chat_messages(id INTEGER PRIMARY KEY, chat_id TEXT, attachment BLOB);
    CREATE TABLE assistant_usage(user_id TEXT);
    """)
    row = "INSERT INTO invoices(id,user_id,kind,status,date,number,party,nif,category,lines,withholding,base,vat,deductible_base,deductible_vat,total,note,request_id,review_state,review_note) VALUES(?,?,'expense','draft','2026-02-01','F-1','Proveedor','B1','Otros','[]',0,100,21,100,21,121,?,?,?,?)"
    con.executemany("INSERT INTO users(id,email,name,password,account_scope) VALUES(?,?,?,?,?)", [
        ("owner", "owner@example.test", "Owner", "x", "personal"),
        ("managed", "m@managed.invalid", "Managed", "!no-login", "agency_client"),
    ])
    con.execute(row, ("returned", "owner", "", "r1", "changes_requested", "Falta el NIF"))
    con.execute(row, ("noted", "owner", "Nota propia", "r2", "changes_requested", "Revisa la fecha"))
    con.execute(row, ("plain", "owner", "", "r3", "submitted", ""))
    con.execute("INSERT INTO agencies VALUES('owner','Gestoría',1)")
    con.execute("INSERT INTO client_access VALUES('owner','managed',1,0)")
    con.commit()
    con.close()


def load(tmp_path, monkeypatch):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setenv("APP_ORIGIN", "http://testserver")
    import app.main as main
    return importlib.reload(main)


def test_migration_drops_agency_layer_and_keeps_returned_instructions(tmp_path, monkeypatch):
    legacy_database(tmp_path)
    main = load(tmp_path, monkeypatch)
    with main.db() as con:
        tables = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        assert not tables & {"agencies", "client_access", "chats", "chat_messages", "assistant_usage", "team_members", "service_requests"}
        columns = {r[1] for r in con.execute("PRAGMA table_info(invoices)")}
        assert "review_state" not in columns and "review_note" not in columns
        assert "account_scope" not in {r[1] for r in con.execute("PRAGMA table_info(users)")}
        notes = dict(con.execute("SELECT id,note FROM invoices").fetchall())
    assert notes["returned"] == "Cambios pedidos por la gestoría: Falta el NIF"
    assert notes["noted"] == "Nota propia\nCambios pedidos por la gestoría: Revisa la fecha"
    assert notes["plain"] == ""
    # Startup migration is idempotent.
    main = load(tmp_path, monkeypatch)
    with main.db() as con:
        assert con.execute("SELECT count(*) FROM invoices").fetchone()[0] == 3


def test_managed_clients_command_deletes_only_empty_accounts(tmp_path, monkeypatch):
    legacy_database(tmp_path)
    main = load(tmp_path, monkeypatch)
    with main.db() as con:
        con.execute("INSERT INTO users(id,email,name,password) VALUES('kept','k@managed.invalid','Kept','!no-login')")
        con.execute("INSERT INTO templates(id,user_id,kind,label,data) VALUES('t','kept','expense','Plantilla','{}')")
    run = lambda *extra: subprocess.run(
        [sys.executable, "-m", "app.manage", "managed-clients", *extra],
        cwd=BACKEND, env={"DATA_DIR": str(tmp_path), "PATH": ""}, capture_output=True, text=True, check=True,
    ).stdout
    assert "Cuentas sin acceso propio: 2" in run()
    with main.db() as con:
        assert con.execute("SELECT count(*) FROM users WHERE password='!no-login'").fetchone()[0] == 2
    out = run("--delete-empty")
    assert "eliminada" in out and "no se tocan" in out
    with main.db() as con:
        assert [r[0] for r in con.execute("SELECT id FROM users WHERE password='!no-login'")] == ["kept"]
        assert con.execute("SELECT count(*) FROM users WHERE id='owner'").fetchone()[0] == 1


def test_no_login_accounts_cannot_sign_in(tmp_path, monkeypatch):
    main = load(tmp_path, monkeypatch)
    with main.db() as con:
        con.execute("INSERT INTO users(id,email,name,password) VALUES('m','m@managed.invalid','M','!no-login')")
    c = TestClient(main.app)
    r = c.post("/api/login", headers={"Origin": "http://testserver"}, json={"email": "m@managed.invalid", "password": "!no-login"})
    assert r.status_code == 401


def test_stale_workspace_selector_and_agency_endpoints_are_rejected(tmp_path, monkeypatch):
    main = load(tmp_path, monkeypatch)
    c = TestClient(main.app)
    r = c.post("/api/register", headers={"Origin": "http://testserver"}, json={"name": "Solo", "email": "solo@example.test", "password": "a-secure-password"})
    assert r.status_code == 201
    me = r.json()
    assert "account_scope" not in me
    c.headers.update({"Origin": "http://testserver", "X-CSRF-Token": me["csrf"]})
    assert c.get("/api/invoices").status_code == 200
    assert c.get("/api/invoices", headers={"X-Workspace-Id": me["id"]}).status_code == 200
    assert c.get("/api/invoices", headers={"X-Workspace-Id": "someone-else"}).status_code == 409
    assert c.get("/api/summary?year=2026&quarter=1&workspace=someone-else").status_code == 409
    for method, path in [("get", "/api/workspaces"), ("get", "/api/team"), ("get", "/api/review-policy"), ("get", "/api/chat"), ("get", "/api/assistant"), ("put", "/api/agency")]:
        assert getattr(c, method)(path).status_code in (404, 405), path
    # Registration no longer creates agencies.
    assert TestClient(main.app).post("/api/register", headers={"Origin": "http://testserver"}, json={"account_type": "agency", "name": "Ag", "email": "ag@example.test", "password": "a-secure-password"}).status_code == 422


def test_offline_drafts_from_older_clients_still_sync_and_confirm(tmp_path, monkeypatch):
    main = load(tmp_path, monkeypatch)
    c = TestClient(main.app)
    r = c.post("/api/register", headers={"Origin": "http://testserver"}, json={"name": "Solo", "email": "solo@example.test", "password": "a-secure-password"})
    c.headers.update({"Origin": "http://testserver", "X-CSRF-Token": r.json()["csrf"]})
    body = dict(kind="expense", status="draft", date="2026-02-02", number="F-9", party="Proveedor", nif="B1", lines=[dict(base=1000, vat_rate=21)], request_id=str(uuid.uuid4()), review_action="save")
    saved = c.post("/api/invoices", json=body)
    assert saved.status_code == 200, saved.text
    assert "review_state" not in saved.json()
    confirmed = c.put(f"/api/invoices/{saved.json()['id']}", json={**body, "status": "confirmed", "version": saved.json()["version"]})
    assert confirmed.status_code == 200 and confirmed.json()["status"] == "confirmed"
    assert c.post("/api/invoices", json={**body, "request_id": str(uuid.uuid4()), "review_action": "submit"}).status_code == 422


def test_client_routes_serve_the_app_but_api_and_assets_stay_404(tmp_path, monkeypatch):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><div id=root></div>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    monkeypatch.setenv("FRONTEND_DIR", str(dist))
    main = load(tmp_path / "data", monkeypatch)
    c = TestClient(main.app)
    for route in ("/", "/facturas", "/facturas/pendientes", "/impuestos", "/cuenta/informacion"):
        r = c.get(route)
        assert r.status_code == 200 and "id=root" in r.text, route
        assert r.headers["cache-control"] == "no-store" or route != "/"
    assert c.get("/assets/app.js").status_code == 200
    assert c.get("/assets/missing.js").status_code == 404
    assert c.get("/api/does-not-exist").status_code == 404
