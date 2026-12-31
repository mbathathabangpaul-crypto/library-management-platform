-- LIBRARY MANAGEMENT PLATFORM
-- DIMENSIONS, FACTS AND DATA MARTS
-- SQLite transformation layer

CREATE TABLE IF NOT EXISTS dim_books (
    batch_id TEXT NOT NULL,
    book_id INTEGER NOT NULL,
    title TEXT,
    author TEXT,
    isbn TEXT,
    subject TEXT,
    total_copies INTEGER,
    created_at TEXT,
    transformed_at TEXT NOT NULL,
    PRIMARY KEY (batch_id, book_id),
    FOREIGN KEY (batch_id) REFERENCES load_batches(batch_id)
);

CREATE TABLE IF NOT EXISTS dim_members (
    batch_id TEXT NOT NULL,
    member_id INTEGER NOT NULL,
    member_status TEXT,
    joined_at TEXT,
    transformed_at TEXT NOT NULL,
    PRIMARY KEY (batch_id, member_id),
    FOREIGN KEY (batch_id) REFERENCES load_batches(batch_id)
);

CREATE TABLE IF NOT EXISTS fact_loans (
    batch_id TEXT NOT NULL,
    loan_id INTEGER NOT NULL,
    book_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,
    loan_date TEXT,
    due_date TEXT,
    returned_at TEXT,
    loan_status TEXT NOT NULL,
    transformed_at TEXT NOT NULL,
    PRIMARY KEY (batch_id, loan_id),
    FOREIGN KEY (batch_id, book_id)
        REFERENCES dim_books(batch_id, book_id),
    FOREIGN KEY (batch_id, member_id)
        REFERENCES dim_members(batch_id, member_id)
);

CREATE TABLE IF NOT EXISTS mart_book_inventory (
    batch_id TEXT NOT NULL,
    book_id INTEGER NOT NULL,
    title TEXT,
    total_copies INTEGER NOT NULL,
    borrowed_copies INTEGER NOT NULL,
    available_copies INTEGER NOT NULL,
    transformed_at TEXT NOT NULL,
    PRIMARY KEY (batch_id, book_id),
    FOREIGN KEY (batch_id, book_id)
        REFERENCES dim_books(batch_id, book_id)
);

CREATE TABLE IF NOT EXISTS mart_loan_summary (
    batch_id TEXT NOT NULL,
    loan_status TEXT NOT NULL,
    loan_count INTEGER NOT NULL,
    transformed_at TEXT NOT NULL,
    PRIMARY KEY (batch_id, loan_status),
    FOREIGN KEY (batch_id) REFERENCES load_batches(batch_id)
);

CREATE INDEX IF NOT EXISTS idx_dim_books_batch
    ON dim_books(batch_id);

CREATE INDEX IF NOT EXISTS idx_dim_members_batch
    ON dim_members(batch_id);

CREATE INDEX IF NOT EXISTS idx_fact_loans_batch
    ON fact_loans(batch_id);

CREATE INDEX IF NOT EXISTS idx_fact_loans_status
    ON fact_loans(batch_id, loan_status);

CREATE INDEX IF NOT EXISTS idx_mart_inventory_batch
    ON mart_book_inventory(batch_id);

-- BOOK DIMENSION
INSERT INTO dim_books (
    batch_id, book_id, title, author, isbn, subject,
    total_copies, created_at, transformed_at
)
SELECT
    batch_id,
    CAST(source_id AS INTEGER),
    title,
    author,
    isbn,
    subject,
    CAST(total_copies AS INTEGER),
    created_at,
    :transformed_at
FROM raw_books
WHERE batch_id = :batch_id;

-- MEMBER DIMENSION
INSERT INTO dim_members (
    batch_id, member_id, member_status, joined_at, transformed_at
)
SELECT
    batch_id,
    CAST(source_id AS INTEGER),
    status,
    joined_at,
    :transformed_at
FROM raw_members
WHERE batch_id = :batch_id;

-- LOAN FACT TABLE
INSERT INTO fact_loans (
    batch_id, loan_id, book_id, member_id,
    loan_date, due_date, returned_at, loan_status, transformed_at
)
SELECT
    batch_id,
    CAST(source_id AS INTEGER),
    CAST(book_id AS INTEGER),
    CAST(member_id AS INTEGER),
    loan_date,
    due_date,
    NULLIF(TRIM(returned_at), ''),
    CASE
        WHEN NULLIF(TRIM(returned_at), '') IS NOT NULL
            THEN 'returned'
        WHEN date(due_date) < date('now')
            THEN 'overdue'
        ELSE 'borrowed'
    END,
    :transformed_at
FROM raw_loans
WHERE batch_id = :batch_id;

-- BOOK INVENTORY MART
INSERT INTO mart_book_inventory (
    batch_id, book_id, title,
    total_copies, borrowed_copies, available_copies, transformed_at
)
SELECT
    b.batch_id,
    b.book_id,
    b.title,
    b.total_copies,
    COUNT(f.loan_id),
    b.total_copies - COUNT(f.loan_id),
    :transformed_at
FROM dim_books AS b
LEFT JOIN fact_loans AS f
    ON f.batch_id = b.batch_id
    AND f.book_id = b.book_id
    AND f.loan_status IN ('borrowed', 'overdue')
WHERE b.batch_id = :batch_id
GROUP BY
    b.batch_id,
    b.book_id,
    b.title,
    b.total_copies;

-- LOAN SUMMARY MART
INSERT INTO mart_loan_summary (
    batch_id, loan_status, loan_count, transformed_at
)
SELECT
    batch_id,
    loan_status,
    COUNT(*),
    :transformed_at
FROM fact_loans
WHERE batch_id = :batch_id
GROUP BY batch_id, loan_status;
