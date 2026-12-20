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
