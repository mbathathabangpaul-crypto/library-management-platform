import pytest
from sqlalchemy import inspect


@pytest.mark.integration
def test_health_endpoint_returns_success(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.get_json()["status"] == "ok"


@pytest.mark.database
def test_test_database_contains_required_tables(app):
    with app.app_context():
        inspector = inspect(app.extensions["sqlalchemy"].engine)
        tables = inspector.get_table_names()

        assert "books" in tables
        assert "members" in tables
        assert "loans" in tables


@pytest.mark.database
def test_test_database_is_in_memory(app):
    database_uri = app.config["SQLALCHEMY_DATABASE_URI"]

    assert database_uri == "sqlite://"
