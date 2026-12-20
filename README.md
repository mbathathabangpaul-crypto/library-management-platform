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


## Inventory management (Phase 5)
The Inventory page reports total owned copies, currently available copies, copies on active loans, and titles with no available stock. Users can search, filter and sort inventory and adjust a title's total owned stock. Stock adjustments cannot reduce owned copies below the number currently borrowed. Inventory totals are stored in browser `localStorage` under `libraryManagementPlatform.inventory.v1` and available copies are synchronized with the book catalogue.

This remains a browser-local prototype, not a production inventory system. Multi-user concurrency, audit trails, permissions and database-backed stock transactions will be addressed when the backend is introduced. Use demonstration data only.
