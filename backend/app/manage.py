import argparse, getpass, uuid
from .main import db, passwords

NO_LOGIN = "!no-login"
parser = argparse.ArgumentParser()
parser.add_argument("command", choices=["create-user", "reset-password", "managed-clients"])
parser.add_argument("--email")
parser.add_argument("--name")
parser.add_argument(
    "--delete-empty",
    action="store_true",
    help="managed-clients: delete accounts without login that hold no records.",
)
args = parser.parse_args()


def managed_clients():
    """Accounts created by the former agency layer: no password, no own access."""
    with db() as con:
        rows = con.execute("SELECT id FROM users WHERE password=?", (NO_LOGIN,)).fetchall()
        report = []
        for row in rows:
            counts = {
                table: con.execute(f"SELECT count(*) FROM {table} WHERE user_id=?", (row["id"],)).fetchone()[0]
                for table in ("invoices", "documents", "templates", "adjustments", "savings", "tax_payments", "report_shares")
            }
            report.append((row["id"], counts))
        print(f"Cuentas sin acceso propio: {len(report)}")
        for index, (uid, counts) in enumerate(report, 1):
            empty = not any(counts.values())
            print(f"  {index}. {'vacía' if empty else 'con datos'} · " + ", ".join(f"{k} {v}" for k, v in counts.items()))
            if empty and args.delete_empty:
                for table in ("sessions", "audit"):
                    con.execute(f"DELETE FROM {table} WHERE user_id=?", (uid,))
                con.execute("DELETE FROM users WHERE id=? AND password=?", (uid, NO_LOGIN))
                print("     eliminada")
        if any(any(c.values()) for _, c in report):
            print("Las cuentas con datos no se tocan: asígnales correo y contraseña o exporta su carpeta antes de retirarlas.")


if args.command == "managed-clients":
    managed_clients()
    raise SystemExit(0)

if not args.email:
    raise SystemExit("Indica --email.")
password = getpass.getpass("Contraseña (mínimo 12 caracteres): ")
if len(password) < 12:
    raise SystemExit("Usa al menos 12 caracteres.")
if password != getpass.getpass("Repite la contraseña: "):
    raise SystemExit("Las contraseñas no coinciden.")
email = args.email.strip().lower()
if "@" not in email:
    raise SystemExit("Correo no válido.")
with db() as con:
    if args.command == "create-user":
        if not args.name:
            raise SystemExit("Indica --name.")
        con.execute(
            "INSERT INTO users(id,email,name,password) VALUES(?,?,?,?)",
            (str(uuid.uuid4()), email, args.name, passwords.hash(password)),
        )
    else:
        row = con.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone()
        if not row:
            raise SystemExit("Cuenta no encontrada.")
        con.execute(
            "UPDATE users SET password=? WHERE id=?",
            (passwords.hash(password), row["id"]),
        )
        con.execute("DELETE FROM sessions WHERE user_id=?", (row["id"],))
print("Cuenta actualizada.")
