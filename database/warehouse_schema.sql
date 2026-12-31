
-- LIBRARY MANAGEMENT PLATFORM
-- RAW DATA WAREHOUSE SCHEMA
-- SQLite

CREATE TABLE IF NOT EXISTS load_batches (
    batch_id TEXT PRIMARY KEY,
    extraction_timestamp TEXT NOT NULL,
    source_database TEXT NOT NULL,
    loaded_at TEXT NOT NULL,
    books_count INTEGER NOT NULL,
    members_count INTEGER NOT NULL,
    loans_count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS raw_books (
    batch_id TEXT NOT NULL,
    source_id TEXT NOT NULL,
    title TEXT,
    author TEXT,
    isbn TEXT,
    subject TEXT,
    total_copies TEXT,
    created_at TEXT,
    source_file TEXT NOT NULL,
    loaded_at TEXT NOT NULL,

    PRIMARY KEY (batch_id, source_id),

    FOREIGN KEY (batch_id)
        REFERENCES load_batches(batch_id)
);

CREATE TABLE IF NOT EXISTS raw_members (
    batch_id TEXT NOT NULL,
    source_id TEXT NOT NULL,
    membership_number TEXT,
    full_name TEXT,
    email TEXT,
    status TEXT,
    joined_at TEXT,
    phone TEXT,
    source_file TEXT NOT NULL,
    loaded_at TEXT NOT NULL,

    PRIMARY KEY (batch_id, source_id),

    FOREIGN KEY (batch_id)
        REFERENCES load_batches(batch_id)
);

CREATE TABLE IF NOT EXISTS raw_loans (
    batch_id TEXT NOT NULL,
    source_id TEXT NOT NULL,
    book_id TEXT,
    member_id TEXT,
    loan_date TEXT,
    due_date TEXT,
    returned_at TEXT,
    created_at TEXT,
    source_file TEXT NOT NULL,
    loaded_at TEXT NOT NULL,

    PRIMARY KEY (batch_id, source_id),

    FOREIGN KEY (batch_id)
        REFERENCES load_batches(batch_id)
);

CREATE INDEX IF NOT EXISTS idx_raw_books_batch
    ON raw_books(batch_id);

CREATE INDEX IF NOT EXISTS idx_raw_members_batch
    ON raw_members(batch_id);

CREATE INDEX IF NOT EXISTS idx_raw_loans_batch
    ON raw_loans(batch_id);
