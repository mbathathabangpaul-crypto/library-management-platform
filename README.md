# Library Management Platform — Phase 7 Backend Foundation

This phase adds a Flask API and a relational database foundation to the existing frontend project.

## Technology choices

- Python 3.12+
- Flask REST API
- SQLAlchemy database models
- SQLite for the first local run (no separate database installation required)
- PostgreSQL schema supplied in `database/schema.sql` for the later database setup

The same Flask models can use PostgreSQL by setting `DATABASE_URL`. No cloud account or paid service is required for this phase.

## Database structure

### books

Stores book details and the total number of owned copies.

### members

Stores membership number, name, email, status and join date.

### loans

Connects one member to one book and stores the loan date, due date and return date.

Inventory is calculated from `books.total_copies` minus the number of loans that have not been returned. This avoids storing a second, conflicting available-copies value.

## Windows PowerShell setup

Open PowerShell and move to the project folder. If you extracted this phase ZIP separately, copy the `backend` folder, `database` folder, `requirements.txt`, `.env.example` and `.gitignore` into the root of your existing `library-management-platform` project.

```powershell
Set-Location "$HOME\Desktop\library-management-platform"

$PYTHON = "C:\Users\thabang.mbathi\AppData\Local\Programs\Python\Python312\python.exe"

& $PYTHON --version
```

Create a virtual environment:

```powershell
& $PYTHON -m venv .venv
```

Install the packages:

```powershell
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Start the Flask API:

```powershell
.\.venv\Scripts\python.exe .\backend\app.py
```

You should see Flask report that it is running at `http://127.0.0.1:5000`.

Keep that PowerShell window open while testing.

## First checks

Open these addresses in your browser:

- `http://127.0.0.1:5000/api/health`
- `http://127.0.0.1:5000/api/books`
- `http://127.0.0.1:5000/api/members`
- `http://127.0.0.1:5000/api/loans`

The first address should return a JSON message confirming that the API is running. The lists should initially be empty. The local SQLite database is automatically created at `backend/instance/library_management.db`.

## API endpoints in this phase

| Method | Endpoint                 | Purpose          |
| ------ | ------------------------ | ---------------- |
| GET    | `/api/health`            | Check API status |
| GET    | `/api/books`             | List books       |
| POST   | `/api/books`             | Create a book    |
| GET    | `/api/members`           | List members     |
| POST   | `/api/members`           | Create a member  |
| GET    | `/api/loans`             | List loans       |
| POST   | `/api/loans`             | Create a loan    |
| POST   | `/api/loans/<id>/return` | Record a return  |

The API validates required fields, duplicate ISBNs and member details, active member status, available book copies and loan dates.

## Important

- This phase does not yet connect the existing HTML frontend to the API. That is the next integration step.
- Do not enter real personal information while testing. Use fictional sample records.
- The local SQLite database is for development. Back it up before deleting or replacing it.
- Do not put database passwords or `.env` files on GitHub.
- The PostgreSQL schema is provided for the later PostgreSQL setup. Do not run it against an existing database containing important tables without reviewing the database first.

## Important

The current backend already supports listing and creating books. The two extra routes in `backend/book-routes-to-add.txt` are required for editing and deleting. Add them inside `create_app()`, immediately after the existing `create_book()` route and before `list_members()`. Keep the indentation exactly as shown.

The API uses SQLite at `backend/instance/library_management.db` by default. Existing browser-local sample books are not automatically copied into SQLite. An empty catalogue is expected until books are added through the connected app.

This phase connects Book Catalogue CRUD and the Inventory stock adjustment to the book API. Members and Loans are still using their earlier browser-local prototype logic and will be connected in later phases. Avoid using the Loans module until its API integration is completed, because its records are not yet saved in SQLite.
