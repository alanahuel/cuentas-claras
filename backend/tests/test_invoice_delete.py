import pytest
from test_app import env, client  # noqa: F401
from test_invoice_checks import setup_check


@pytest.mark.parametrize('kind', ['income', 'expense'])
def test_delete_confirmed_recalculates_and_preserves_original(env, monkeypatch, kind):
    c, item, reading, calls = setup_check(env, monkeypatch)
    with env.db() as con:
        con.execute('UPDATE invoices SET kind=? WHERE id=?', (kind, item['id']))
    c.post(f'/api/invoices/{item["id"]}/check')
    route = f'/api/invoices/{item["id"]}'
    assert client(env, 'bob').delete(route+'?version=1').status_code == 404
    assert c.delete(route+'?version=2').status_code == 409
    assert c.delete(route).status_code == 409
    assert c.delete(route+'?version=1').status_code == 200
    assert c.get('/api/invoices').json() == []
    summary = c.get('/api/summary?year=2026&quarter=4').json()
    assert summary['count'] == 0 and summary['vat_balance'] == 0
    assert c.get('/api/documents/original').status_code == 200
    assert c.get('/api/documents').json()[0]['id'] == 'original'
    assert c.get('/api/invoice-checks').json() == []
    with env.db() as con:
        assert con.execute("SELECT 1 FROM audit WHERE action='invoice.delete' AND entity=?", (item['id'],)).fetchone()

