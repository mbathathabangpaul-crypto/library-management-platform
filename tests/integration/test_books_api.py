import pytest


@pytest.mark.integration
def test_list_books_returns_empty_list(client):
    response = client.get("/api/books")

    assert response.status_code == 200
    assert response.get_json() == []


@pytest.mark.integration
def test_create_book_successfully(client):
    response = client.post("/api/books", json={
        "title": "Data Engineering Fundamentals",
        "author": "Alex Morgan",
        "isbn": "9781234567890",
        "subject": "Technology",
        "total_copies": 5
    })

    assert response.status_code == 201

    book = response.get_json()
    assert book["title"] == "Data Engineering Fundamentals"
    assert book["author"] == "Alex Morgan"
    assert book["isbn"] == "9781234567890"
    assert book["subject"] == "Technology"
    assert book["total_copies"] == 5
    assert book["available_copies"] == 5
    assert "id" in book


@pytest.mark.integration
def test_create_book_uses_default_total_copies(client):
    response = client.post("/api/books", json={
        "title": "Introduction to SQL",
        "author": "Jane Smith"
    })

    assert response.status_code == 201
    assert response.get_json()["total_copies"] == 1
    assert response.get_json()["available_copies"] == 1


@pytest.mark.parametrize("payload", [
    {"title": "", "author": "Alex Morgan"},
    {"title": "Data Engineering Fundamentals", "author": ""},
    {"title": "", "author": ""},
])
@pytest.mark.integration
def test_create_book_rejects_missing_required_fields(client, payload):
    response = client.post("/api/books", json=payload)

    assert response.status_code == 400
    assert "error" in response.get_json()


@pytest.mark.parametrize("copies", ["many", -1, 2.5])
@pytest.mark.integration
def test_create_book_rejects_invalid_total_copies(client, copies):
    response = client.post("/api/books", json={
        "title": "Test Book",
        "author": "Test Author",
        "total_copies": copies
    })

    assert response.status_code == 400
    assert "error" in response.get_json()


@pytest.mark.integration
def test_create_book_rejects_duplicate_isbn(client):
    payload = {
        "title": "First Book",
        "author": "Alex Morgan",
        "isbn": "9781111111111"
    }

    first_response = client.post("/api/books", json=payload)
    second_response = client.post("/api/books", json={
        **payload,
        "title": "Second Book"
    })

    assert first_response.status_code == 201
    assert second_response.status_code == 409


@pytest.mark.integration
def test_update_book_successfully(client):
    create_response = client.post("/api/books", json={
        "title": "Old Title",
        "author": "Old Author",
        "total_copies": 3
    })

    book_id = create_response.get_json()["id"]

    response = client.put(f"/api/books/{book_id}", json={
        "title": "Updated Title",
        "author": "Updated Author",
        "subject": "Science",
        "total_copies": 4
    })

    assert response.status_code == 200

    updated_book = response.get_json()
    assert updated_book["title"] == "Updated Title"
    assert updated_book["author"] == "Updated Author"
    assert updated_book["subject"] == "Science"
    assert updated_book["total_copies"] == 4


@pytest.mark.integration
def test_update_nonexistent_book_returns_404(client):
    response = client.put("/api/books/999", json={
        "title": "Unknown Book",
        "author": "Unknown Author"
    })

    assert response.status_code == 404


@pytest.mark.integration
def test_update_book_rejects_blank_title(client):
    create_response = client.post("/api/books", json={
        "title": "Original Title",
        "author": "Alex Morgan"
    })

    book_id = create_response.get_json()["id"]

    response = client.put(f"/api/books/{book_id}", json={
        "title": " ",
        "author": "Alex Morgan"
    })

    assert response.status_code == 400


@pytest.mark.integration
def test_update_book_rejects_copies_below_active_loans(client):
    book_response = client.post("/api/books", json={
        "title": "Borrowed Book",
        "author": "Alex Morgan",
        "total_copies": 1
    })
    book_id = book_response.get_json()["id"]

    member_response = client.post("/api/members", json={
        "membership_number": "MEM-TEST-001",
        "full_name": "Test Member",
        "email": "test.member@example.com"
    })
    member_id = member_response.get_json()["id"]

    loan_response = client.post("/api/loans", json={
        "book_id": book_id,
        "member_id": member_id
    })

    assert loan_response.status_code == 201

    response = client.put(f"/api/books/{book_id}", json={
        "total_copies": 0
    })

    assert response.status_code == 400
    assert "error" in response.get_json()


@pytest.mark.integration
def test_delete_nonexistent_book_returns_404(client):
    response = client.delete("/api/books/999")

    assert response.status_code == 404


@pytest.mark.integration
def test_delete_book_without_loan_history(client):
    create_response = client.post("/api/books", json={
        "title": "Book to Delete",
        "author": "Alex Morgan"
    })

    book_id = create_response.get_json()["id"]

    response = client.delete(f"/api/books/{book_id}")

    assert response.status_code == 200
    assert response.get_json()["message"] == "Book deleted successfully."

    list_response = client.get("/api/books")
    assert list_response.get_json() == []


@pytest.mark.integration
def test_delete_book_with_loan_history_is_rejected(client):
    book_response = client.post("/api/books", json={
        "title": "Book with Loan History",
        "author": "Alex Morgan",
        "total_copies": 1
    })
    book_id = book_response.get_json()["id"]

    member_response = client.post("/api/members", json={
        "membership_number": "MEM-TEST-002",
        "full_name": "Another Test Member",
        "email": "another.member@example.com"
    })
    member_id = member_response.get_json()["id"]

    loan_response = client.post("/api/loans", json={
        "book_id": book_id,
        "member_id": member_id
    })

    assert loan_response.status_code == 201

    response = client.delete(f"/api/books/{book_id}")

    assert response.status_code == 409
    assert "error" in response.get_json()


@pytest.mark.integration
def test_update_book_rejects_fractional_total_copies(client):
    create_response = client.post("/api/books", json={
        "title": "Fractional Copies Test",
        "author": "Alex Morgan",
        "total_copies": 3
    })

    book_id = create_response.get_json()["id"]

    response = client.put(f"/api/books/{book_id}", json={
        "total_copies": 2.5
    })

    assert response.status_code == 400
    assert "error" in response.get_json()
