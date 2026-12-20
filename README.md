# Library Management Platform

Academic-style, dark-theme frontend prototype for a library management and analytics platform.

## Current features
- Responsive dashboard and sidebar navigation
- Sample library statistics and borrowing activity visualisation
- Book catalogue with search, subject filtering and sorting
- Add, edit and delete book records
- Duplicate ISBN validation
- Browser-local persistence using localStorage

## Run locally
No Python or database is required for this frontend phase.

1. Extract the ZIP file.
2. Open the `library-management-platform` folder.
3. Double-click `index.html`, or open it in a browser.

For a development workflow, open the folder in Visual Studio Code and use Live Server if available.

## Important
This is still a frontend-only prototype. Book changes are saved in the browser's localStorage on the current browser and device. They are not shared with other users and are not stored in Supabase. Flask API integration, authentication, server-side validation and the ELT pipeline will be added in later phases.


## Member management (Phase 3)
The Members page supports registering, editing, searching, filtering, sorting and deleting member records. It validates duplicate email addresses and membership numbers. Member records are stored separately in browser `localStorage` under `libraryManagementPlatform.members.v1`.

The sample member records are demonstration data. This frontend is not yet connected to a server or shared database. Do not enter real or sensitive personal information into this prototype.


## Loans and returns (Phase 4)
The Loans & Returns page supports creating loans for active members when a book has available copies, setting loan and due dates, automatically identifying overdue loans, searching and filtering loan records, and recording returns. Creating a loan decreases the book's available-copy count; recording a return increases it. Loan records are stored in browser `localStorage` under `libraryManagementPlatform.loans.v1`.

This is still a local frontend prototype. It does not yet enforce shared, multi-user transactions or server-side permissions. Do not use it to manage real library circulation or personal information.
