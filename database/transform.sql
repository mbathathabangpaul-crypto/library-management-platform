
-- LIBRARY MANAGEMENT PLATFORM
-- ELT TRANSFORMATION LAYER
-- SQLite

-- 1. Book dimension
CREATE TABLE IF NOT EXISTS dim_books (
    batch_id TEXT NOT NULL,
    book_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    isbn TEXT,
    subject TEXT,
    total_copies INTEGER NOT NULL,
    created_at TEXT,
    transformed_at TEXT NOT NULL,

    PRIMARY KEY (batch_id, book_id),

    FOREIGN KEY (batch_id)
        REFERENCES load_batches(batch_id)
);

-- 2. Member dimension
-- Contact information is deliberately excluded.
CREATE TABLE IF NOT EXISTS dim_members (
    batch_id TEXT NOT NULL,
    member_id INTEGER NOT NULL,
    member_status TEXT NOT NULL,
    joined_at TEXT,
    transformed_at TEXT NOT NULL,

    PRIMARY KEY (batch_id, member_id),

    FOREIGN KEY (batch_id)
        REFERENCES load_batches(batch_id)
);

-- 3. Loan fact table
CREATE TABLE IF NOT EXISTS fact_loans (
    batch_id TEXT NOT NULL,
    loan_id INTEGER NOT NULL,
    book_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,
    loan_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    returned_at TEXT,
    loan_status TEXT NOT NULL,
    transformed_at TEXT NOT NULL,

    PRIMARY KEY (batch_id, loan_id),

    FOREIGN KEY (batch_id, book_id)
        REFERENCES dim_books(batch_id, book_id),

    FOREIGN KEY (batch_id, member_id)
        REFERENCES dim_members(batch_id, member_id)
);

-- 4. Book inventory mart
CREATE TABLE IF NOT EXISTS mart_book_inventory (
    batch_id TEXT NOT NULL,
    book_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    total_copies INTEGER NOT NULL,
    borrowed_copies INTEGER NOT NULL,
    available_copies INTEGER NOT NULL,
    transformed_at TEXT NOT NULL,

    PRIMARY KEY (batch_id, book_id),

    FOREIGN KEY (batch_id, book_id)
        REFERENCES dim_books(batch_id, book_id)
);

-- 5. Loan summary mart
CREATE TABLE IF NOT EXISTS mart_loan_summary (
    batch_id TEXT NOT NULL,
    loan_status TEXT NOT NULL,
    loan_count INTEGER NOT NULL,
    transformed_at TEXT NOT NULL,

    PRIMARY KEY (batch_id, loan_status),

    FOREIGN KEY (batch_id)
        REFERENCES load_batches(batch_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_dim_books_batch
    ON dim_books(batch_id);

CREATE INDEX IF NOT EXISTS idx_dim_members_batch
    ON dim_members(batch_id);

CREATE INDEX IF NOT EXISTS idx_fact_loans_batch
    ON fact_loans(batch_id);

CREATE INDEX IF NOT EXISTS idx_fact_loans_status
    ON fact_loans(batch_id, loan_status);
