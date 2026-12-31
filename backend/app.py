from datetime import date, datetime, timedelta
import os

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import CheckConstraint, UniqueConstraint, func

load_dotenv()

db = SQLAlchemy()


class Book(db.Model):
    __tablename__ = "books"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    author = db.Column(db.String(150), nullable=False)
    isbn = db.Column(db.String(30), unique=True, nullable=True)
    subject = db.Column(db.String(100), nullable=True)
    total_copies = db.Column(db.Integer, nullable=False, default=1)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    __table_args__ = (
        CheckConstraint("total_copies >= 0", name="ck_books_total_copies_nonnegative"),
    )

    def available_copies(self):
        borrowed = Loan.query.filter_by(book_id=self.id, returned_at=None).count()
        return self.total_copies - borrowed

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "author": self.author,
            "isbn": self.isbn,
            "subject": self.subject,
            "total_copies": self.total_copies,
            "available_copies": self.available_copies(),
            "created_at": self.created_at.isoformat(),
        }


class Member(db.Model):
    __tablename__ = "members"

    id = db.Column(db.Integer, primary_key=True)
    membership_number = db.Column(db.String(40), nullable=False, unique=True)
    full_name = db.Column(db.String(160), nullable=False)
    email = db.Column(db.String(254), nullable=False, unique=True)
    phone = db.Column(db.String(30), nullable=True)
    status = db.Column(db.String(20), nullable=False, default="active")
    joined_at = db.Column(db.Date, nullable=False, default=date.today)

    __table_args__ = (
        CheckConstraint("status IN ('active', 'inactive')", name="ck_members_status"),
    )
    def to_dict(self):
        return {
            "id": self.id,
            "membership_number": self.membership_number,
            "full_name": self.full_name,
            "email": self.email,
            "phone": self.phone,
            "status": self.status,
            "joined_at": self.joined_at.isoformat(),
        }


class Loan(db.Model):
    __tablename__ = "loans"

    id = db.Column(db.Integer, primary_key=True)
    book_id = db.Column(db.Integer, db.ForeignKey("books.id", ondelete="RESTRICT"), nullable=False)
    member_id = db.Column(db.Integer, db.ForeignKey("members.id", ondelete="RESTRICT"), nullable=False)
    loan_date = db.Column(db.Date, nullable=False, default=date.today)
    due_date = db.Column(db.Date, nullable=False)
    returned_at = db.Column(db.Date, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    book = db.relationship("Book", backref=db.backref("loans", lazy=True))
    member = db.relationship("Member", backref=db.backref("loans", lazy=True))

    def status(self):
        if self.returned_at:
            return "returned"
        if self.due_date < date.today():
            return "overdue"
        return "borrowed"

    def to_dict(self):
        return {
            "id": self.id,
            "book_id": self.book_id,
            "book_title": self.book.title,
            "member_id": self.member_id,
            "member_name": self.member.full_name,
            "loan_date": self.loan_date.isoformat(),
            "due_date": self.due_date.isoformat(),
            "returned_at": self.returned_at.isoformat() if self.returned_at else None,
            "status": self.status(),
        }


def create_app(test_config=None):
    app = Flask(__name__, instance_relative_config=True)
    os.makedirs(app.instance_path, exist_ok=True)

    default_db = "sqlite:///" + os.path.join(app.instance_path, "library_management.db").replace("\\", "/")
    app.config.update(
        SQLALCHEMY_DATABASE_URI=os.getenv("DATABASE_URL", default_db),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        JSON_SORT_KEYS=False,
    )
    if test_config:
        app.config.update(test_config)

    # Render/Heroku-style PostgreSQL URLs may use postgres://; SQLAlchemy expects postgresql://.
    if app.config["SQLALCHEMY_DATABASE_URI"].startswith("postgres://"):
        app.config["SQLALCHEMY_DATABASE_URI"] = app.config["SQLALCHEMY_DATABASE_URI"].replace(
            "postgres://", "postgresql://", 1
        )

    db.init_app(app)
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "message": "Library Management API is running."})

    @app.get("/api/books")
    def list_books():
        books = Book.query.order_by(Book.title.asc()).all()
        return jsonify([book.to_dict() for book in books])

    @app.post("/api/books")
    def create_book():
        data = request.get_json(silent=True) or {}

        title = str(data.get("title", "")).strip()
        author = str(data.get("author", "")).strip()
        isbn = str(data.get("isbn", "")).strip() or None
        subject = str(data.get("subject", "")).strip() or None

        # Validate total_copies
        raw_total_copies = data.get("total_copies", 1)

        try:
            if isinstance(raw_total_copies, bool):
                raise ValueError

            numeric_total_copies = float(raw_total_copies)

            if not numeric_total_copies.is_integer():
                raise ValueError

            total_copies = int(numeric_total_copies)

        except (TypeError, ValueError, OverflowError):
            return jsonify({
                "error": "total_copies must be a whole number."
            }), 400

        # Validate required fields
        if not title or not author:
            return jsonify({
                "error": "title and author are required."
            }), 400

        # Reject negative copies
        if total_copies < 0:
            return jsonify({
                "error": "total_copies cannot be negative."
            }), 400

        # Check duplicate ISBN
        if isbn and Book.query.filter_by(isbn=isbn).first():
            return jsonify({
                "error": "A book with this ISBN already exists."
            }), 409

        # Create book
        book = Book(
            title=title,
            author=author,
            isbn=isbn,
            subject=subject,
            total_copies=total_copies
        )

        db.session.add(book)
        db.session.commit()

        return jsonify(book.to_dict()), 201


    
    
    @app.put("/api/books/<int:book_id>")
    def update_book(book_id):
        book = db.session.get(Book, book_id)

        if not book:
            return jsonify({"error": "Book not found."}), 404

        data = request.get_json(silent=True) or {}

        title = str(data.get("title", book.title)).strip()
        author = str(data.get("author", book.author)).strip()
        isbn = str(data.get("isbn", book.isbn or "")).strip() or None
        subject = str(data.get("subject", book.subject or "")).strip() or None

        # Validate total_copies
        raw_total_copies = data.get("total_copies", book.total_copies)

        try:
            if isinstance(raw_total_copies, bool):
                raise ValueError

            numeric_total_copies = float(raw_total_copies)

            if not numeric_total_copies.is_integer():
                raise ValueError

            total_copies = int(numeric_total_copies)

        except (TypeError, ValueError, OverflowError):
            return jsonify({
                "error": "total_copies must be a whole number."
            }), 400

        # Validate required fields
        if not title or not author:
            return jsonify({
                "error": "Title and author are required."
            }), 400

        # Check borrowed copies
        borrowed = Loan.query.filter_by(
            book_id=book_id,
            returned_at=None
        ).count()

        if total_copies < 0:
            return jsonify({
                "error": "total_copies cannot be negative."
            }), 400

        if total_copies < borrowed:
            return jsonify({
                "error": "Total copies cannot be lower than the number currently borrowed."
            }), 400

        # Check for duplicate ISBN
        if isbn:
            existing_book = Book.query.filter(
                Book.isbn == isbn,
                Book.id != book_id
            ).first()

            if existing_book:
                return jsonify({
                    "error": "A book with this ISBN already exists."
                }), 409

        # Update book details
        book.title = title
        book.author = author
        book.isbn = isbn
        book.subject = subject
        book.total_copies = total_copies

        db.session.commit()

        return jsonify(book.to_dict()), 200


    

    @app.delete("/api/books/<int:book_id>")
    def delete_book(book_id):
        book = db.session.get(Book, book_id)

        if not book:
            return jsonify({"error": "Book not found."}), 404

        if Loan.query.filter_by(book_id=book_id).first():
            return jsonify({
                "error": "This book has loan history and cannot be deleted."
            }), 409

        db.session.delete(book)
        db.session.commit()

        return jsonify({"message": "Book deleted successfully."})


    @app.get("/api/members")
    def list_members():
        members = Member.query.order_by(Member.full_name.asc()).all()
        return jsonify([member.to_dict() for member in members])

    @app.post("/api/members")
    def create_member():
        data = request.get_json(silent=True) or {}
    
        membership_number = str(data.get("membership_number", "")).strip()
        full_name = str(data.get("full_name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        phone = str(data.get("phone", "")).strip() or None
        status = str(data.get("status", "active")).strip().lower()
    
        if not membership_number or not full_name or not email:
            return jsonify({"error": "Membership number, name and email are required."}), 400
    
        if status not in {"active", "inactive"}:
            return jsonify({"error": "Status must be active or inactive."}), 400
    
        if Member.query.filter(
            (Member.membership_number == membership_number) |
            (Member.email == email)
        ).first():
            return jsonify({"error": "Membership number or email already exists."}), 409
    
        try:
            joined_at = (
                date.fromisoformat(data["joined_at"])
                if data.get("joined_at")
                else date.today()
            )
        except (TypeError, ValueError):
            return jsonify({"error": "Joining date must use YYYY-MM-DD format."}), 400
    
        member = Member(
            membership_number=membership_number,
            full_name=full_name,
            email=email,
            phone=phone,
            status=status,
            joined_at=joined_at
        )
    
        db.session.add(member)
        db.session.commit()
    
        return jsonify(member.to_dict()), 201
    
    @app.put("/api/members/<int:member_id>")
    def update_member(member_id):
        member = db.session.get(Member, member_id)
    
        if not member:
            return jsonify({"error": "Member not found."}), 404
    
        data = request.get_json(silent=True) or {}
    
        membership_number = str(
            data.get("membership_number", member.membership_number)
        ).strip()
    
        full_name = str(data.get("full_name", member.full_name)).strip()
        email = str(data.get("email", member.email)).strip().lower()
        phone = str(data.get("phone", member.phone or "")).strip() or None
        status = str(data.get("status", member.status)).strip().lower()
    
        if not membership_number or not full_name or not email:
            return jsonify({"error": "Membership number, name and email are required."}), 400
    
        if status not in {"active", "inactive"}:
            return jsonify({"error": "Status must be active or inactive."}), 400
    
        duplicate = Member.query.filter(
            ((Member.membership_number == membership_number) |
             (Member.email == email)) &
            (Member.id != member_id)
        ).first()
    
        if duplicate:
            return jsonify({"error": "Membership number or email already exists."}), 409
    
        try:
            joined_at = (
                date.fromisoformat(data["joined_at"])
                if data.get("joined_at")
                else member.joined_at
            )
        except (TypeError, ValueError):
            return jsonify({"error": "Joining date must use YYYY-MM-DD format."}), 400
    
        member.membership_number = membership_number
        member.full_name = full_name
        member.email = email
        member.phone = phone
        member.status = status
        member.joined_at = joined_at
    
        db.session.commit()
    
        return jsonify(member.to_dict())
    
    
    @app.delete("/api/members/<int:member_id>")
    def delete_member(member_id):
        member = db.session.get(Member, member_id)
    
        if not member:
            return jsonify({"error": "Member not found."}), 404
    
        if Loan.query.filter_by(member_id=member_id).first():
            return jsonify({
                "error": "This member has loan history and cannot be deleted."
            }), 409
    
        db.session.delete(member)
        db.session.commit()
    
        return jsonify({"message": "Member deleted successfully."})

    @app.get("/api/loans")
    def list_loans():
        loans = Loan.query.order_by(Loan.loan_date.desc(), Loan.id.desc()).all()
        return jsonify([loan.to_dict() for loan in loans])

    @app.post("/api/loans")
    def create_loan():
        data = request.get_json(silent=True) or {}
        try:
            book_id = int(data.get("book_id"))
            member_id = int(data.get("member_id"))
        except (TypeError, ValueError):
            return jsonify({"error": "Valid book_id and member_id are required."}), 400

        book = db.session.get(Book, book_id)
        member = db.session.get(Member, member_id)
        if not book:
            return jsonify({"error": "Book not found."}), 404
        if not member:
            return jsonify({"error": "Member not found."}), 404
        if member.status != "active":
            return jsonify({"error": "Only active members can borrow books."}), 400
        if book.available_copies() <= 0:
            return jsonify({"error": "No available copies of this book."}), 409

        try:
            loan_date = date.fromisoformat(data["loan_date"]) if data.get("loan_date") else date.today()
            due_date = date.fromisoformat(data["due_date"]) if data.get("due_date") else loan_date + timedelta(days=14)
        except (TypeError, ValueError):
            return jsonify({"error": "Dates must use YYYY-MM-DD format."}), 400
        if due_date < loan_date:
            return jsonify({"error": "due_date cannot be earlier than loan_date."}), 400

        loan = Loan(book_id=book.id, member_id=member.id, loan_date=loan_date, due_date=due_date)
        db.session.add(loan)
        db.session.commit()
        return jsonify(loan.to_dict()), 201

    @app.post("/api/loans/<int:loan_id>/return")
    def return_loan(loan_id):
        loan = db.session.get(Loan, loan_id)
        if not loan:
            return jsonify({"error": "Loan not found."}), 404
        if loan.returned_at:
            return jsonify({"error": "This loan has already been returned."}), 409
        loan.returned_at = date.today()
        db.session.commit()
        return jsonify(loan.to_dict())

    
    with app.app_context():
        db.create_all()

        # Add the phone column to existing SQLite databases if necessary.
        if db.engine.dialect.name == "sqlite":
            with db.engine.begin() as connection:
                columns = [
                    row[1]
                    for row in connection.exec_driver_sql(
                        "PRAGMA table_info(members)"
                    ).fetchall()
                ]

                if "phone" not in columns:
                    connection.exec_driver_sql(
                        "ALTER TABLE members ADD COLUMN phone VARCHAR(30)"
                    )

    return app



app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
