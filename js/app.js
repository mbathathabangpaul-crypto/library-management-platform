// Book Catalogue now uses the Flask API and SQLite as its source of truth.
const API_BASE_URL = "http://127.0.0.1:5000/api";
let books = [];

function saveBooks() {
  /* Book records are persisted through the Flask API, not localStorage. */
}

function normalizeBook(record) {
  return {
    id: String(record.id),
    title: record.title || "",
    author: record.author || "",
    subject: record.subject || "",
    isbn: record.isbn || "",
    copies: Number(record.available_copies ?? record.total_copies ?? 0),
    totalCopies: Number(record.total_copies ?? 0),
    createdAt: record.created_at || "",
  };
}
async function apiRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error(
      "Cannot reach Flask. Make sure the backend is running in its PowerShell window.",
    );
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(payload.error || `Request failed (${response.status}).`);
  return payload;
}
async function refreshBooks() {
  const records = await apiRequest("/books");
  books = records.map(normalizeBook);
  renderBooks();
  if (typeof renderInventory === "function") renderInventory();
  if (typeof populateLoanOptions === "function") populateLoanOptions();
}

const navButtons = document.querySelectorAll(".nav-link");
const pages = document.querySelectorAll(".page");
const breadcrumb = document.getElementById("breadcrumbCurrent");
const modal = document.getElementById("bookModal");
const form = document.getElementById("bookForm");
const toast = document.getElementById("toast");
function showPage(pageName) {
  pages.forEach((page) =>
    page.classList.toggle("active-page", page.id === `${pageName}Page`),
  );
  navButtons.forEach((button) =>
    button.classList.toggle("active", button.dataset.page === pageName),
  );
  const activeButton = [...navButtons].find(
    (button) => button.dataset.page === pageName,
  );
  breadcrumb.textContent = activeButton
    ? activeButton.textContent.trim()
    : "Dashboard";
  document.getElementById("sidebar").classList.remove("open");
  if (pageName === "reports" && typeof renderReports === "function")
    renderReports();
}
navButtons.forEach((button) =>
  button.addEventListener("click", () => showPage(button.dataset.page)),
);
document
  .querySelectorAll("[data-goto]")
  .forEach((button) =>
    button.addEventListener("click", () => showPage(button.dataset.goto)),
  );
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2600);
}
function openModal(book = null) {
  form.reset();
  form.elements.bookId.value = book ? book.id : "";
  document.getElementById("modalTitle").textContent = book
    ? "Edit book details"
    : "Add a new book";
  document.getElementById("saveBookButton").textContent = book
    ? "Update book"
    : "Save book";
  if (book) {
    form.elements.title.value = book.title;
    form.elements.author.value = book.author;
    form.elements.subject.value = book.subject;
    form.elements.isbn.value = book.isbn;
    form.elements.copies.value = book.totalCopies;
  }
  modal.hidden = false;
  form.elements.title.focus();
}
function closeModal() {
  modal.hidden = true;
  form.reset();
}
document
  .getElementById("quickAddBook")
  .addEventListener("click", () => openModal());
document
  .getElementById("addBookButton")
  .addEventListener("click", () => openModal());
document.getElementById("closeModal").addEventListener("click", closeModal);
document.getElementById("cancelModal").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) closeModal();
});
document
  .getElementById("mobileMenu")
  .addEventListener("click", () =>
    document.getElementById("sidebar").classList.toggle("open"),
  );
function makeCell(text, className = "") {
  const cell = document.createElement("td");
  cell.textContent = text;
  if (className) cell.className = className;
  return cell;
}
function renderBooks() {
  const body = document.getElementById("booksTableBody");
  const query = document
    .getElementById("bookSearch")
    .value.trim()
    .toLowerCase();
  const subject = document.getElementById("subjectFilter").value;
  const sortBy = document.getElementById("sortBooks").value;
  let filtered = books.filter(
    (book) =>
      [book.title, book.author, book.subject, book.isbn].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query),
      ) &&
      (!subject || book.subject === subject),
  );
  filtered.sort((a, b) =>
    sortBy === "copies"
      ? b.copies - a.copies
      : String(a[sortBy] || "").localeCompare(String(b[sortBy] || "")),
  );
  body.replaceChildren();
  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = makeCell(
      books.length
        ? "No books match your search. Try another search or subject filter."
        : "No books have been added yet. Select Add book to create the first catalogue record.",
      "no-results",
    );
    cell.colSpan = 6;
    row.append(cell);
    body.append(row);
  }
  filtered.forEach((book, index) => {
    const row = document.createElement("tr");
    const titleCell = document.createElement("td");
    const bookCell = document.createElement("div");
    bookCell.className = "book-cell";
    const cover = document.createElement("span");
    cover.className = `book-cover cover-${["one", "two", "three"][index % 3]}`;
    cover.textContent = String(index + 1).padStart(2, "0");
    const details = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = book.title;
    const author = document.createElement("small");
    author.textContent = book.author;
    details.append(title, author);
    bookCell.append(cover, details);
    titleCell.append(bookCell);
    const subjectCell = document.createElement("td");
    const tag = document.createElement("span");
    tag.className = "subject-tag";
    tag.textContent = book.subject || "Uncategorised";
    subjectCell.append(tag);
    const availableCell = makeCell(
      `${book.copies} ${book.copies === 1 ? "copy" : "copies"}`,
      "availability",
    );
    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "row-actions";
    const editButton = document.createElement("button");
    editButton.className = "table-action";
    editButton.textContent = "Edit";
    editButton.type = "button";
    editButton.addEventListener("click", () => openModal(book));
    const deleteButton = document.createElement("button");
    deleteButton.className = "table-action delete";
    deleteButton.textContent = "Delete";
    deleteButton.type = "button";
    deleteButton.addEventListener("click", () => deleteBook(book.id));
    actions.append(editButton, deleteButton);
    actionsCell.append(actions);
    row.append(
      titleCell,
      makeCell(book.author),
      subjectCell,
      makeCell(book.isbn || "—"),
      availableCell,
      actionsCell,
    );
    body.append(row);
  });
  document.getElementById("resultCount").textContent =
    `Showing ${filtered.length} of ${books.length} titles`;
  document.getElementById("totalTitles").textContent = (
    2450 + books.length
  ).toLocaleString();
}
async function deleteBook(bookId) {
  const book = books.find((item) => item.id === String(bookId));
  if (!book) return;
  if (
    !window.confirm(
      `Delete "${book.title}" from the catalogue? Books with loan history cannot be deleted.`,
    )
  )
    return;
  try {
    await apiRequest(`/books/${book.id}`, { method: "DELETE" });
    await refreshBooks();
    showToast("Book deleted from the database.");
  } catch (error) {
    showToast(error.message);
  }
}
document.getElementById("bookSearch").addEventListener("input", renderBooks);
document
  .getElementById("subjectFilter")
  .addEventListener("change", renderBooks);
document.getElementById("sortBooks").addEventListener("change", renderBooks);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = new FormData(form);
  const existingId = String(values.get("bookId") || "");
  const payload = {
    title: String(values.get("title")).trim(),
    author: String(values.get("author")).trim(),
    subject: String(values.get("subject") || "").trim(),
    isbn: String(values.get("isbn") || "").trim(),
    total_copies: Number(values.get("copies")),
  };
  if (
    !payload.title ||
    !payload.author ||
    !Number.isInteger(payload.total_copies) ||
    payload.total_copies < 0
  ) {
    showToast("Enter a title, author and valid whole number of copies.");
    return;
  }
  const button = document.getElementById("saveBookButton");
  button.disabled = true;
  try {
    await apiRequest(existingId ? `/books/${existingId}` : "/books", {
      method: existingId ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    await refreshBooks();
    closeModal();
    showPage("books");
    showToast(
      existingId
        ? "Book details updated in the database."
        : "Book added to the database.",
    );
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});

document
  .querySelectorAll("[data-demo]")
  .forEach((button) =>
    button.addEventListener("click", () =>
      showToast(
        `${button.dataset.demo} will be added in the next development phase.`,
      ),
    ),
  );
document.getElementById("todayDate").textContent = new Intl.DateTimeFormat(
  "en-ZA",
  { day: "numeric", month: "short", year: "numeric" },
).format(new Date());

refreshBooks().catch((error) => showToast(error.message));

// Member management module (Flask API and SQLite).
let members = [];

// Convert member records from Flask into the format used by the frontend.
function normalizeMember(record) {
  return {
    id: String(record.id),
    name: record.full_name || "",
    email: record.email || "",
    phone: record.phone || "",
    number: record.membership_number || "",
    joinDate: record.joined_at || "",
    status:
      (record.status || "active").toLowerCase() === "active"
        ? "Active"
        : "Inactive",
  };
}

async function refreshMembers() {
  const records = await apiRequest("/members");

  members = records.map(normalizeMember);

  renderMembers();

  // Refresh the member dropdown in Loans & Returns.
  populateLoanOptions();
}

const memberModal = document.getElementById("memberModal");
const memberForm = document.getElementById("memberForm");

function openMemberModal(member = null) {
  memberForm.reset();

  memberForm.elements.memberId.value = member ? member.id : "";

  document.getElementById("memberModalTitle").textContent = member
    ? "Edit member details"
    : "Register a member";

  document.getElementById("saveMemberButton").textContent = member
    ? "Update member"
    : "Save member";

  if (member) {
    memberForm.elements.name.value = member.name;
    memberForm.elements.email.value = member.email;
    memberForm.elements.phone.value = member.phone || "";
    memberForm.elements.number.value = member.number;
    memberForm.elements.joinDate.value = member.joinDate;
    memberForm.elements.status.value = member.status;
  } else {
    memberForm.elements.joinDate.value = new Date().toISOString().slice(0, 10);
  }

  memberModal.hidden = false;
  memberForm.elements.name.focus();
}

function closeMemberModal() {
  memberModal.hidden = true;
  memberForm.reset();
}

document
  .getElementById("addMemberButton")
  .addEventListener("click", () => openMemberModal());

document
  .getElementById("closeMemberModal")
  .addEventListener("click", closeMemberModal);

document
  .getElementById("cancelMemberModal")
  .addEventListener("click", closeMemberModal);

memberModal.addEventListener("click", (event) => {
  if (event.target === memberModal) closeMemberModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !memberModal.hidden) {
    closeMemberModal();
  }
});

function renderMembers() {
  const body = document.getElementById("membersTableBody");
  const query = document
    .getElementById("memberSearch")
    .value.trim()
    .toLowerCase();
  const status = document.getElementById("memberStatusFilter").value;
  const sort = document.getElementById("memberSort").value;

  let filtered = members.filter(
    (member) =>
      [member.name, member.email, member.number, member.phone || ""].some(
        (value) =>
          String(value || "")
            .toLowerCase()
            .includes(query),
      ) &&
      (!status || member.status === status),
  );

  filtered.sort((a, b) =>
    sort === "newest"
      ? b.joinDate.localeCompare(a.joinDate)
      : sort === "number"
        ? a.number.localeCompare(b.number)
        : a.name.localeCompare(b.name),
  );

  body.replaceChildren();

  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = makeCell(
      "No members match your search. Try another search or status filter.",
      "no-results",
    );
    cell.colSpan = 6;
    row.append(cell);
    body.append(row);
  }

  filtered.forEach((member) => {
    const row = document.createElement("tr");
    const memberCell = document.createElement("td");
    const details = document.createElement("div");

    details.className = "member-cell";

    const avatar = document.createElement("span");
    avatar.className = "member-avatar";
    avatar.textContent = member.name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

    const copy = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = member.name;

    const email = document.createElement("small");
    email.textContent = member.email;

    copy.append(name, email);
    details.append(avatar, copy);
    memberCell.append(details);

    const statusCell = document.createElement("td");
    const pill = document.createElement("span");

    pill.className = `status-pill ${
      member.status === "Active" ? "status-active" : "status-inactive"
    }`;

    pill.textContent = member.status;
    statusCell.append(pill);

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "row-actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "table-action";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => openMemberModal(member));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "table-action delete";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteMember(member.id));

    actions.append(edit, remove);
    actionsCell.append(actions);

    row.append(
      memberCell,
      makeCell(member.number),
      makeCell(member.phone || "Not provided"),
      makeCell(
        new Intl.DateTimeFormat("en-ZA", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }).format(new Date(`${member.joinDate}T12:00:00`)),
      ),
      statusCell,
      actionsCell,
    );

    body.append(row);
  });

  const active = members.filter((member) => member.status === "Active").length;
  const now = new Date();

  const newThisMonth = members.filter((member) => {
    const date = new Date(`${member.joinDate}T12:00:00`);

    return (
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear()
    );
  }).length;

  document.getElementById("memberTotal").textContent =
    members.length.toLocaleString();

  document.getElementById("dashboardMemberTotal").textContent =
    members.length.toLocaleString();

  document.getElementById("activeMemberTotal").textContent =
    active.toLocaleString();

  document.getElementById("inactiveMemberTotal").textContent = (
    members.length - active
  ).toLocaleString();

  document.getElementById("newMemberTotal").textContent =
    newThisMonth.toLocaleString();

  document.getElementById("memberResultCount").textContent =
    `Showing ${filtered.length} of ${members.length} members`;
}

async function deleteMember(memberId) {
  const member = members.find((item) => item.id === String(memberId));

  if (
    !member ||
    !window.confirm(`Delete ${member.name} from the library database?`)
  ) {
    return;
  }

  try {
    await apiRequest(`/members/${member.id}`, {
      method: "DELETE",
    });

    await refreshMembers();

    showToast("Member deleted from the database.");
  } catch (error) {
    showToast(error.message);
  }
}

["memberSearch", "memberStatusFilter", "memberSort"].forEach((id) => {
  document
    .getElementById(id)
    .addEventListener(
      id === "memberSearch" ? "input" : "change",
      renderMembers,
    );
});

memberForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const values = new FormData(memberForm);
  const existingId = String(values.get("memberId") || "");

  const payload = {
    membership_number: String(values.get("number")).trim().toUpperCase(),
    full_name: String(values.get("name")).trim(),
    email: String(values.get("email")).trim().toLowerCase(),
    phone: String(values.get("phone")).trim(),
    joined_at: String(values.get("joinDate")),
    status: String(values.get("status")).toLowerCase(),
  };

  const button = document.getElementById("saveMemberButton");

  button.disabled = true;

  try {
    await apiRequest(existingId ? `/members/${existingId}` : "/members", {
      method: existingId ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });

    await refreshMembers();

    closeMemberModal();
    showPage("members");

    showToast(
      existingId
        ? "Member details updated in the database."
        : "Member registered in the database.",
    );
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});

// Load members from Flask when the application starts.
refreshMembers().catch((error) => {
  showToast(error.message);
  console.error("Member loading failed:", error);
});

// Loans and returns module - Flask API and SQLite database.
let loans = [];

const loanModal = document.getElementById("loanModal");
const loanForm = document.getElementById("loanForm");

function normalizeLoan(record) {
  return {
    id: String(record.id),
    bookId: String(record.book_id),
    bookTitle: record.book_title || "",
    memberId: String(record.member_id),
    memberName: record.member_name || "",
    loanDate: record.loan_date || "",
    dueDate: record.due_date || "",
    returnDate: record.returned_at || null,
    status: record.status || "borrowed",
  };
}

async function refreshLoans() {
  const records = await apiRequest("/loans");
  loans = records.map(normalizeLoan);
  renderLoans();

  if (typeof renderInventory === "function") {
    renderInventory();
  }
}

function loanStatus(loan) {
  if (loan.returnDate) return "Returned";

  return loan.dueDate < new Date().toISOString().slice(0, 10)
    ? "Overdue"
    : "Borrowed";
}

function populateLoanOptions() {
  const memberSelect = document.getElementById("loanMemberSelect");
  const bookSelect = document.getElementById("loanBookSelect");

  memberSelect.replaceChildren(new Option("Select an active member", ""));

  bookSelect.replaceChildren(new Option("Select an available book", ""));

  members
    .filter((member) => member.status === "Active")
    .forEach((member) => {
      memberSelect.add(
        new Option(`${member.name} (${member.number})`, member.id),
      );
    });

  books
    .filter((book) => Number(book.copies) > 0)
    .forEach((book) => {
      bookSelect.add(
        new Option(`${book.title} — ${book.copies} available`, book.id),
      );
    });
}

function openLoanModal() {
  populateLoanOptions();
  loanForm.reset();

  const today = new Date().toISOString().slice(0, 10);
  const due = new Date();

  due.setDate(due.getDate() + 14);

  loanForm.elements.loanDate.value = today;
  loanForm.elements.dueDate.value = due.toISOString().slice(0, 10);
  loanForm.elements.dueDate.min = today;

  loanModal.hidden = false;
}

function closeLoanModal() {
  loanModal.hidden = true;
  loanForm.reset();
}

document
  .getElementById("createLoanButton")
  .addEventListener("click", openLoanModal);

document
  .getElementById("closeLoanModal")
  .addEventListener("click", closeLoanModal);

document
  .getElementById("cancelLoanModal")
  .addEventListener("click", closeLoanModal);

loanModal.addEventListener("click", (event) => {
  if (event.target === loanModal) closeLoanModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !loanModal.hidden) {
    closeLoanModal();
  }
});

loanForm.elements.loanDate.addEventListener("change", () => {
  loanForm.elements.dueDate.min = loanForm.elements.loanDate.value;

  if (loanForm.elements.dueDate.value < loanForm.elements.loanDate.value) {
    loanForm.elements.dueDate.value = loanForm.elements.loanDate.value;
  }
});

function formatLoanDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function renderLoans() {
  const body = document.getElementById("loansTableBody");

  const query = document
    .getElementById("loanSearch")
    .value.trim()
    .toLowerCase();

  const filter = document.getElementById("loanStatusFilter").value;
  const sort = document.getElementById("loanSort").value;

  let filtered = loans
    .map((loan) => ({
      ...loan,
      currentStatus: loanStatus(loan),
    }))
    .filter((loan) => {
      const searchable = `${loan.bookTitle} ${loan.memberName}`.toLowerCase();

      return (
        searchable.includes(query) && (!filter || loan.currentStatus === filter)
      );
    });

  filtered.sort((a, b) =>
    sort === "recent"
      ? b.loanDate.localeCompare(a.loanDate)
      : a.dueDate.localeCompare(b.dueDate),
  );

  body.replaceChildren();

  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = makeCell(
      "No loans match your search or filter.",
      "no-results",
    );

    cell.colSpan = 7;
    row.append(cell);
    body.append(row);
  }

  filtered.forEach((loan) => {
    const row = document.createElement("tr");

    const statusCell = document.createElement("td");
    const pill = document.createElement("span");

    pill.className = `status-pill ${
      loan.currentStatus === "Returned"
        ? "status-active"
        : loan.currentStatus === "Overdue"
          ? "status-inactive"
          : "status-borrowed"
    }`;

    pill.textContent = loan.currentStatus;
    statusCell.append(pill);

    const actionsCell = document.createElement("td");

    if (loan.currentStatus !== "Returned") {
      const returnButton = document.createElement("button");

      returnButton.type = "button";
      returnButton.className = "table-action";
      returnButton.textContent = "Record return";

      returnButton.addEventListener("click", () => {
        returnLoan(loan.id);
      });

      actionsCell.append(returnButton);
    } else {
      actionsCell.textContent = "Completed";
    }

    row.append(
      makeCell(loan.bookTitle || "Book record unavailable"),
      makeCell(loan.memberName || "Member record unavailable"),
      makeCell(formatLoanDate(loan.loanDate)),
      makeCell(formatLoanDate(loan.dueDate)),
      makeCell(formatLoanDate(loan.returnDate)),
      statusCell,
      actionsCell,
    );

    body.append(row);
  });

  const active = loans.filter((loan) => loanStatus(loan) !== "Returned").length;

  const overdue = loans.filter((loan) => loanStatus(loan) === "Overdue").length;

  const returned = loans.filter(
    (loan) => loanStatus(loan) === "Returned",
  ).length;

  document.getElementById("activeLoanTotal").textContent =
    active.toLocaleString();

  document.getElementById("overdueLoanTotal").textContent =
    overdue.toLocaleString();

  document.getElementById("returnedLoanTotal").textContent =
    returned.toLocaleString();

  document.getElementById("loanResultCount").textContent =
    `Showing ${filtered.length} of ${loans.length} loans`;
}

async function returnLoan(loanId) {
  const loan = loans.find((item) => item.id === String(loanId));

  if (!loan || loan.returnDate) return;

  if (
    !window.confirm(
      "Record this book as returned and restore one available copy?",
    )
  ) {
    return;
  }

  try {
    await apiRequest(`/loans/${loan.id}/return`, {
      method: "POST",
    });

    await refreshLoans();
    await refreshBooks();

    showToast("Return recorded. One available copy has been restored.");
  } catch (error) {
    showToast(error.message);
  }
}

["loanSearch", "loanStatusFilter", "loanSort"].forEach((id) => {
  document
    .getElementById(id)
    .addEventListener(id === "loanSearch" ? "input" : "change", renderLoans);
});

loanForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const values = new FormData(loanForm);

  const memberId = String(values.get("memberId") || "");
  const bookId = String(values.get("bookId") || "");

  const loanDate = String(values.get("loanDate") || "");
  const dueDate = String(values.get("dueDate") || "");

  const member = members.find((item) => item.id === memberId);

  const book = books.find((item) => item.id === bookId);

  if (!member || member.status !== "Active") {
    showToast("Select an active member before creating a loan.");
    return;
  }

  if (!book || Number(book.copies) < 1) {
    showToast("That book has no available copies.");
    return;
  }

  if (!loanDate || !dueDate || dueDate < loanDate) {
    showToast("The due date must be the same as or later than the loan date.");
    return;
  }

  const button = loanForm.querySelector('[type="submit"]');

  if (button) button.disabled = true;

  try {
    await apiRequest("/loans", {
      method: "POST",
      body: JSON.stringify({
        member_id: Number(memberId),
        book_id: Number(bookId),
        loan_date: loanDate,
        due_date: dueDate,
      }),
    });

    await refreshLoans();
    await refreshBooks();

    closeLoanModal();
    showPage("loans");

    showToast("Loan created and saved in the library database.");
  } catch (error) {
    showToast(error.message);
  } finally {
    if (button) button.disabled = false;
  }
});

// Load existing loans from Flask when the application starts.
refreshLoans().catch((error) => {
  showToast(error.message);
  console.error("Loan loading failed:", error);
});

// Inventory module: owned stock is stored separately from available copies.
const INVENTORY_STORAGE_KEY = "libraryManagementPlatform.inventory.v1";
function loadInventoryTotals() {
  try {
    return JSON.parse(localStorage.getItem(INVENTORY_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}
let inventoryTotals = loadInventoryTotals();
function saveInventoryTotals() {
  localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(inventoryTotals));
}
function activeLoansForBook(bookId) {
  return loans.filter((loan) => loan.bookId === bookId && !loan.returnDate)
    .length;
}
function totalOwnedForBook(book) {
  if (Number.isFinite(book.totalCopies)) return Number(book.totalCopies);
  if (!Number.isInteger(inventoryTotals[book.id]))
    inventoryTotals[book.id] =
      Number(book.copies) + activeLoansForBook(book.id);
  return inventoryTotals[book.id];
}
function inventoryStatus(book) {
  if (totalOwnedForBook(book) === 0) return "No stock";
  if (Number(book.copies) === 0) return "All borrowed";
  return "Available";
}
function renderInventory() {
  const body = document.getElementById("inventoryTableBody");
  if (!body) return;
  const query = document
    .getElementById("inventorySearch")
    .value.trim()
    .toLowerCase();
  const filter = document.getElementById("inventoryAvailabilityFilter").value;
  const sort = document.getElementById("inventorySort").value;
  let rows = books
    .map((book) => ({
      book,
      total: totalOwnedForBook(book),
      borrowed: activeLoansForBook(book.id),
      available: Number(book.copies),
      status: inventoryStatus(book),
    }))
    .filter((item) => {
      const matchesText = [
        item.book.title,
        item.book.author,
        item.book.isbn,
      ].some((value) => value.toLowerCase().includes(query));
      const matchesFilter =
        !filter ||
        (filter === "available" && item.available > 0) ||
        (filter === "borrowed" && item.total > 0 && item.available === 0) ||
        (filter === "none" && item.total === 0);
      return matchesText && matchesFilter;
    });
  rows.sort((a, b) =>
    sort === "total"
      ? b.total - a.total
      : sort === "available"
        ? b.available - a.available
        : a.book.title.localeCompare(b.book.title),
  );
  body.replaceChildren();
  if (!rows.length) {
    const row = document.createElement("tr");
    const cell = makeCell(
      "No inventory records match your search or filter.",
      "no-results",
    );
    cell.colSpan = 7;
    row.append(cell);
    body.append(row);
  }
  rows.forEach((item) => {
    const row = document.createElement("tr");
    const titleCell = document.createElement("td");
    const title = document.createElement("strong");
    title.textContent = item.book.title;
    const author = document.createElement("small");
    author.textContent = item.book.author;
    author.style.display = "block";
    author.style.marginTop = "4px";
    author.style.color = "var(--muted)";
    titleCell.append(title, author);
    const statusCell = document.createElement("td");
    const pill = document.createElement("span");
    pill.className = `status-pill ${item.status === "Available" ? "status-active" : "status-inactive"}`;
    pill.textContent = item.status;
    statusCell.append(pill);
    const actionsCell = document.createElement("td");
    const adjust = document.createElement("button");
    adjust.type = "button";
    adjust.className = "table-action";
    adjust.textContent = "Adjust stock";
    adjust.addEventListener("click", () => openInventoryModal(item.book));
    actionsCell.append(adjust);
    row.append(
      titleCell,
      makeCell(item.book.isbn),
      makeCell(String(item.total)),
      makeCell(String(item.borrowed)),
      makeCell(String(item.available)),
      statusCell,
      actionsCell,
    );
    body.append(row);
  });
  const total = books.reduce((sum, book) => sum + totalOwnedForBook(book), 0);
  const available = books.reduce((sum, book) => sum + Number(book.copies), 0);
  const borrowed = books.reduce(
    (sum, book) => sum + activeLoansForBook(book.id),
    0,
  );
  const out = books.filter((book) => Number(book.copies) === 0).length;
  document.getElementById("inventoryTotalCopies").textContent =
    total.toLocaleString();
  document.getElementById("inventoryAvailableCopies").textContent =
    available.toLocaleString();
  document.getElementById("inventoryBorrowedCopies").textContent =
    borrowed.toLocaleString();
  document.getElementById("inventoryOutOfStock").textContent =
    out.toLocaleString();
  document.getElementById("inventoryResultCount").textContent =
    `Showing ${rows.length} of ${books.length} titles`;
  saveInventoryTotals();
}
const inventoryModal = document.getElementById("inventoryModal");
const inventoryForm = document.getElementById("inventoryForm");
function openInventoryModal(book) {
  const borrowed = activeLoansForBook(book.id);
  inventoryForm.reset();
  inventoryForm.elements.bookId.value = book.id;
  document.getElementById("inventoryBookTitle").value = book.title;
  document.getElementById("inventoryBorrowedInput").value = String(borrowed);
  inventoryForm.elements.totalCopies.min = String(borrowed);
  inventoryForm.elements.totalCopies.value = String(totalOwnedForBook(book));
  inventoryModal.hidden = false;
}
function closeInventoryModal() {
  inventoryModal.hidden = true;
  inventoryForm.reset();
}
document
  .getElementById("closeInventoryModal")
  .addEventListener("click", closeInventoryModal);
document
  .getElementById("cancelInventoryModal")
  .addEventListener("click", closeInventoryModal);
inventoryModal.addEventListener("click", (event) => {
  if (event.target === inventoryModal) closeInventoryModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !inventoryModal.hidden) closeInventoryModal();
});
inventoryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const book = books.find(
    (item) => item.id === inventoryForm.elements.bookId.value,
  );
  const total = Number(inventoryForm.elements.totalCopies.value);
  if (!book || !Number.isInteger(total) || total < 0) {
    showToast("Enter a valid whole number of owned copies.");
    return;
  }
  const borrowed = Math.max(
    activeLoansForBook(book.id),
    book.totalCopies - book.copies,
  );
  if (total < borrowed) {
    showToast(
      `At least ${borrowed} total copies are required because that many are on loan.`,
    );
    return;
  }
  try {
    await apiRequest(`/books/${book.id}`, {
      method: "PUT",
      body: JSON.stringify({
        title: book.title,
        author: book.author,
        subject: book.subject,
        isbn: book.isbn,
        total_copies: total,
      }),
    });
    inventoryTotals[book.id] = total;
    saveInventoryTotals();
    await refreshBooks();
    closeInventoryModal();
    showToast("Inventory stock level updated in the database.");
  } catch (error) {
    showToast(error.message);
  }
});
["inventorySearch", "inventoryAvailabilityFilter", "inventorySort"].forEach(
  (id) => {
    document
      .getElementById(id)
      .addEventListener(
        id === "inventorySearch" ? "input" : "change",
        renderInventory,
      );
  },
);
renderInventory();

// Reports and analytics: calculated from Flask API records.

function reportDate(value) {
  return value ? new Date(`${value}T12:00:00`) : null;
}

function reportPeriodLoans() {
  const period = document.getElementById("reportPeriod").value;

  if (period === "all") return [...loans];

  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setMonth(cutoff.getMonth() - Number(period));

  return loans.filter((loan) => {
    const date = reportDate(loan.loanDate);
    return date && date >= cutoff;
  });
}

function addReportBar(container, label, value, max, detail = "") {
  const item = document.createElement("div");
  item.className = "report-bar-item";

  const heading = document.createElement("div");
  heading.className = "report-bar-heading";

  const name = document.createElement("span");
  name.textContent = label;

  const count = document.createElement("strong");
  count.textContent = detail || String(value);

  heading.append(name, count);

  const track = document.createElement("div");
  track.className = "report-track";

  const fill = document.createElement("i");
  fill.style.width = `${max > 0 ? Math.max(value > 0 ? 2 : 0, (value / max) * 100) : 0}%`;

  track.append(fill);
  item.append(heading, track);
  container.append(item);
}

function renderBreakdown(containerId, rows, total) {
  const container = document.getElementById(containerId);
  container.replaceChildren();

  if (!rows.length || total === 0) {
    const empty = document.createElement("p");
    empty.className = "report-empty";
    empty.textContent = "No records available yet.";
    container.append(empty);
    return;
  }

  rows.forEach((row) => {
    const item = document.createElement("div");
    item.className = "breakdown-row";

    const copy = document.createElement("div");
    copy.className = "breakdown-copy";

    const label = document.createElement("strong");
    label.textContent = row.label;

    const value = document.createElement("span");
    value.textContent = `${row.value.toLocaleString()} (${Math.round((row.value / total) * 100)}%)`;

    copy.append(label, value);

    const track = document.createElement("div");
    track.className = "report-track";

    const fill = document.createElement("i");
    fill.style.width = `${(row.value / total) * 100}%`;

    track.append(fill);
    item.append(copy, track);
    container.append(item);
  });
}

function renderReports() {
  const periodLoans = reportPeriodLoans();
  const statuses = periodLoans.map((loan) => loanStatus(loan));

  const active = statuses.filter((status) => status !== "Returned").length;

  const overdue = statuses.filter((status) => status === "Overdue").length;

  const returned = statuses.filter((status) => status === "Returned").length;

  document.getElementById("reportTotalLoans").textContent =
    periodLoans.length.toLocaleString();

  document.getElementById("reportActiveLoans").textContent =
    active.toLocaleString();

  document.getElementById("reportOverdueLoans").textContent =
    overdue.toLocaleString();

  document.getElementById("reportReturnedLoans").textContent =
    returned.toLocaleString();

  // Monthly borrowing activity.
  const monthly = document.getElementById("monthlyBorrowingChart");
  monthly.replaceChildren();

  const monthCount =
    document.getElementById("reportPeriod").value === "all"
      ? 6
      : Number(document.getElementById("reportPeriod").value);

  const now = new Date();
  const months = [];

  for (let offset = monthCount - 1; offset >= 0; offset--) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);

    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

    months.push({
      key,
      label: new Intl.DateTimeFormat("en-ZA", {
        month: "short",
        year: "2-digit",
      }).format(date),
      value: 0,
    });
  }

  periodLoans.forEach((loan) => {
    const month = months.find(
      (item) => item.key === String(loan.loanDate).slice(0, 7),
    );

    if (month) month.value++;
  });

  const maxMonth = Math.max(1, ...months.map((item) => item.value));

  months.forEach((month) => {
    const column = document.createElement("div");
    column.className = "monthly-column";

    const value = document.createElement("strong");
    value.textContent = String(month.value);

    const track = document.createElement("div");
    track.className = "monthly-track";

    const fill = document.createElement("i");
    fill.style.height = `${month.value ? Math.max(3, (month.value / maxMonth) * 100) : 0}%`;

    track.append(fill);

    const label = document.createElement("small");
    label.textContent = month.label;

    column.append(value, track, label);
    monthly.append(column);
  });

  // Loan status breakdown.
  renderBreakdown(
    "loanStatusReport",
    [
      {
        label: "Borrowed",
        value: statuses.filter((status) => status === "Borrowed").length,
      },
      { label: "Overdue", value: overdue },
      { label: "Returned", value: returned },
    ],
    periodLoans.length,
  );

  // Most borrowed books.
  const counts = new Map();

  periodLoans.forEach((loan) => {
    counts.set(loan.bookId, (counts.get(loan.bookId) || 0) + 1);
  });

  const popular = [...counts.entries()]
    .map(([id, count]) => ({
      book: books.find((book) => book.id === id),
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const ranking = document.getElementById("popularBooksReport");
  ranking.replaceChildren();

  if (!popular.length) {
    const empty = document.createElement("p");
    empty.className = "report-empty";
    empty.textContent = "No borrowing records available yet.";
    ranking.append(empty);
  }

  popular.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "ranking-row";

    const rank = document.createElement("span");
    rank.className = "ranking-number";
    rank.textContent = String(index + 1).padStart(2, "0");

    const title = document.createElement("strong");
    title.textContent = item.book ? item.book.title : "Book record unavailable";

    const count = document.createElement("small");
    count.textContent = `${item.count} ${item.count === 1 ? "loan" : "loans"}`;

    row.append(rank, title, count);
    ranking.append(row);
  });

  // Inventory report.
  const totalCopies = books.reduce(
    (sum, book) => sum + Number(book.totalCopies),
    0,
  );

  const availableCopies = books.reduce(
    (sum, book) => sum + Number(book.copies),
    0,
  );

  const borrowedCopies = books.reduce(
    (sum, book) => sum + activeLoansForBook(book.id),
    0,
  );

  renderBreakdown(
    "inventoryReport",
    [
      { label: "Available copies", value: availableCopies },
      { label: "On loan", value: borrowedCopies },
    ],
    totalCopies,
  );

  // Member report.
  const activeMembers = members.filter(
    (member) => member.status === "Active",
  ).length;

  const inactiveMembers = members.length - activeMembers;

  renderBreakdown(
    "memberReport",
    [
      { label: "Active members", value: activeMembers },
      { label: "Inactive members", value: inactiveMembers },
    ],
    members.length,
  );

  // Report insight.
  const insight = document.getElementById("reportInsightText");

  if (!periodLoans.length) {
    insight.textContent =
      "There are no loan transactions in the selected reporting period. Create a loan from Loans & Returns to begin building borrowing history.";
  } else {
    insight.textContent = `There ${periodLoans.length === 1 ? "is" : "are"} ${periodLoans.length} recorded loan ${periodLoans.length === 1 ? "transaction" : "transactions"} in this period. ${active} ${active === 1 ? "loan is" : "loans are"} still open, including ${overdue} overdue. The catalogue currently contains ${books.length} titles and ${totalCopies} owned copies, with ${availableCopies} available.`;
  }
}

// Export database-backed loan records to CSV.
function exportLoanReport() {
  const rows = [
    [
      "Loan ID",
      "Book",
      "Member",
      "Loan date",
      "Due date",
      "Return date",
      "Status",
    ],
  ];

  reportPeriodLoans().forEach((loan) => {
    const book = books.find((item) => item.id === loan.bookId);
    const member = members.find((item) => item.id === loan.memberId);

    rows.push([
      loan.id,
      book?.title || "Book record unavailable",
      member?.name || "Member record unavailable",
      loan.loanDate,
      loan.dueDate,
      loan.returnDate || "",
      loanStatus(loan),
    ]);
  });

  const csv = rows
    .map((row) =>
      row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
    )
    .join("\r\n");

  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "library-loan-report.csv";

  document.body.append(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  showToast("Loan report exported as CSV.");
}

document
  .getElementById("reportPeriod")
  .addEventListener("change", renderReports);

document
  .getElementById("exportLoansCsv")
  .addEventListener("click", exportLoanReport);

// Refresh reports after the initial database records have loaded.
function refreshAllReports() {
  renderReports();
}

Promise.all([refreshBooks(), refreshMembers(), refreshLoans()])
  .then(refreshAllReports)
  .catch((error) => {
    showToast(error.message);
    console.error("Report data loading failed:", error);
  });
