import os

# Force the test process to use an in-memory SQLite database.
# This is set before importing the application.
os.environ["DATABASE_URL"] = "sqlite://"

import pytest

from backend.app import create_app, db


@pytest.fixture
def app():
    test_app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": "sqlite://",
        "SQLALCHEMY_TRACK_MODIFICATIONS": False,
    })

    with test_app.app_context():
        yield test_app

        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()
