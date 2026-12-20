const sampleBooks = [
  {id:"b001",title:"Thinking, Fast and Slow",author:"Daniel Kahneman",subject:"Humanities",isbn:"9780374533557",copies:4},
  {id:"b002",title:"The Design of Everyday Things",author:"Don Norman",subject:"Science & Technology",isbn:"9780465050659",copies:2},
  {id:"b003",title:"Introduction to Algorithms",author:"Thomas H. Cormen",subject:"Science & Technology",isbn:"9780262046305",copies:3},
  {id:"b004",title:"The Lean Startup",author:"Eric Ries",subject:"Business",isbn:"9780307887894",copies:5},
  {id:"b005",title:"Things Fall Apart",author:"Chinua Achebe",subject:"Literature",isbn:"9780385474542",copies:1}
];

const STORAGE_KEY = "libraryManagementPlatform.books.v1";
function loadBooks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [...sampleBooks];
  } catch {
    return [...sampleBooks];
  }
}
let books = loadBooks();
const navButtons = document.querySelectorAll(".nav-link");
const pages = document.querySelectorAll(".page");
const breadcrumb = document.getElementById("breadcrumbCurrent");
const modal = document.getElementById("bookModal");
const form = document.getElementById("bookForm");
const toast = document.getElementById("toast");

function saveBooks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
}
function showPage(pageName) {
  pages.forEach(page => page.classList.toggle("active-page", page.id === `${pageName}Page`));
  navButtons.forEach(button => button.classList.toggle("active", button.dataset.page === pageName));
  const activeButton = [...navButtons].find(button => button.dataset.page === pageName);
  breadcrumb.textContent = activeButton ? activeButton.textContent.trim() : "Dashboard";
  document.getElementById("sidebar").classList.remove("open");
  if (pageName === "reports" && typeof renderReports === "function") renderReports();
}
navButtons.forEach(button => button.addEventListener("click", () => showPage(button.dataset.page)));
document.querySelectorAll("[data-goto]").forEach(button => button.addEventListener("click", () => showPage(button.dataset.goto)));

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2600);
}
function openModal(book = null) {
  form.reset();
  form.elements.bookId.value = book ? book.id : "";
  document.getElementById("modalTitle").textContent = book ? "Edit book details" : "Add a new book";
  document.getElementById("saveBookButton").textContent = book ? "Update book" : "Save book";
  if (book) {
    form.elements.title.value = book.title;
    form.elements.author.value = book.author;
    form.elements.subject.value = book.subject;
    form.elements.isbn.value = book.isbn;
    form.elements.copies.value = book.copies;
  }
  modal.hidden = false;
  form.elements.title.focus();
}
function closeModal() {
  modal.hidden = true;
  form.reset();
}
document.getElementById("quickAddBook").addEventListener("click", () => openModal());
document.getElementById("addBookButton").addEventListener("click", () => openModal());
document.getElementById("closeModal").addEventListener("click", closeModal);
document.getElementById("cancelModal").addEventListener("click", closeModal);
modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
document.addEventListener("keydown", event => { if (event.key === "Escape" && !modal.hidden) closeModal(); });
document.getElementById("mobileMenu").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));

function makeCell(text, className = "") {
  const cell = document.createElement("td");
  cell.textContent = text;
  if (className) cell.className = className;
  return cell;
}
function renderBooks() {
  const body = document.getElementById("booksTableBody");
  const query = document.getElementById("bookSearch").value.trim().toLowerCase();
  const subject = document.getElementById("subjectFilter").value;
  const sortBy = document.getElementById("sortBooks").value;
  let filtered = books.filter(book =>
    [book.title, book.author, book.subject, book.isbn].some(value => value.toLowerCase().includes(query)) &&
    (!subject || book.subject === subject)
  );
  filtered.sort((a, b) => {
    if (sortBy === "copies") return b.copies - a.copies;
    return a[sortBy].localeCompare(b[sortBy]);
  });
  body.replaceChildren();

  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = makeCell("No books match your search. Try another search or subject filter.", "no-results");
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
    cover.className = `book-cover cover-${["one","two","three"][index % 3]}`;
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
    tag.textContent = book.subject;
    subjectCell.append(tag);

    const availableCell = makeCell(`${book.copies} ${book.copies === 1 ? "copy" : "copies"}`, "availability");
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

    row.append(titleCell, makeCell(book.author), subjectCell, makeCell(book.isbn), availableCell, actionsCell);
    body.append(row);
  });
  document.getElementById("resultCount").textContent = `Showing ${filtered.length} of ${books.length} titles`;
  document.getElementById("totalTitles").textContent = (2450 + books.length - sampleBooks.length).toLocaleString();
}
function deleteBook(bookId) {
  const book = books.find(item => item.id === bookId);
  if (!book) return;
  if (!window.confirm(`Delete "${book.title}" from this browser's prototype catalogue?`)) return;
  books = books.filter(item => item.id !== bookId);
  saveBooks();
  renderBooks();
  showToast("Book removed from the prototype catalogue.");
}
document.getElementById("bookSearch").addEventListener("input", renderBooks);
document.getElementById("subjectFilter").addEventListener("change", renderBooks);
document.getElementById("sortBooks").addEventListener("change", renderBooks);

form.addEventListener("submit", event => {
  event.preventDefault();
  const values = new FormData(form);
  const existingId = String(values.get("bookId") || "");
  const newBook = {
    id: existingId || `book-${Date.now()}`,
    title: String(values.get("title")).trim(),
    author: String(values.get("author")).trim(),
    subject: String(values.get("subject")),
    isbn: String(values.get("isbn")).trim(),
    copies: Number(values.get("copies"))
  };
  const duplicate = books.some(book => book.isbn === newBook.isbn && book.id !== existingId);
  if (duplicate) {
    showToast("A book with that ISBN already exists.");
    return;
  }
  if (existingId) {
    books = books.map(book => book.id === existingId ? newBook : book);
  } else {
    books.unshift(newBook);
  }
  saveBooks();
  renderBooks();
  closeModal();
  showPage("books");
  showToast(existingId ? "Book details updated." : "Book added to the prototype catalogue.");
});

document.querySelectorAll("[data-demo]").forEach(button =>
  button.addEventListener("click", () => showToast(`${button.dataset.demo} will be added in the next development phase.`))
);
document.getElementById("todayDate").textContent =
  new Intl.DateTimeFormat("en-ZA", {day:"numeric",month:"short",year:"numeric"}).format(new Date());

renderBooks();


// Member management module (browser-local prototype storage).
const MEMBER_STORAGE_KEY = "libraryManagementPlatform.members.v1";
const sampleMembers = [
  {id:"m001",name:"Amara Ndlovu",email:"amara.ndlovu@example.com",phone:"+27 11 555 0101",number:"LIB-2026-001",joinDate:"2026-01-12",status:"Active"},
  {id:"m002",name:"Daniel Mokoena",email:"daniel.mokoena@example.com",phone:"+27 82 555 0102",number:"LIB-2026-002",joinDate:"2026-02-03",status:"Active"},
  {id:"m003",name:"Lerato Khumalo",email:"lerato.khumalo@example.com",phone:"+27 73 555 0103",number:"LIB-2025-084",joinDate:"2025-11-18",status:"Inactive"}
];
function loadMembers() {
  try {
    const saved = localStorage.getItem(MEMBER_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [...sampleMembers];
  } catch { return [...sampleMembers]; }
}
let members = loadMembers();
const memberModal = document.getElementById("memberModal");
const memberForm = document.getElementById("memberForm");
function saveMembers() {
  localStorage.setItem(MEMBER_STORAGE_KEY, JSON.stringify(members));
}
function openMemberModal(member = null) {
  memberForm.reset();
  memberForm.elements.memberId.value = member ? member.id : "";
  document.getElementById("memberModalTitle").textContent = member ? "Edit member details" : "Register a member";
  document.getElementById("saveMemberButton").textContent = member ? "Update member" : "Save member";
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
document.getElementById("addMemberButton").addEventListener("click", () => openMemberModal());
document.getElementById("closeMemberModal").addEventListener("click", closeMemberModal);
document.getElementById("cancelMemberModal").addEventListener("click", closeMemberModal);
memberModal.addEventListener("click", event => { if (event.target === memberModal) closeMemberModal(); });
document.addEventListener("keydown", event => { if (event.key === "Escape" && !memberModal.hidden) closeMemberModal(); });

function renderMembers() {
  const body = document.getElementById("membersTableBody");
  const query = document.getElementById("memberSearch").value.trim().toLowerCase();
  const status = document.getElementById("memberStatusFilter").value;
  const sort = document.getElementById("memberSort").value;
  let filtered = members.filter(member =>
    [member.name, member.email, member.number, member.phone || ""].some(value => value.toLowerCase().includes(query)) &&
    (!status || member.status === status)
  );
  filtered.sort((a, b) => sort === "newest" ? b.joinDate.localeCompare(a.joinDate) :
    sort === "number" ? a.number.localeCompare(b.number) : a.name.localeCompare(b.name));
  body.replaceChildren();
  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = makeCell("No members match your search. Try another search or status filter.", "no-results");
    cell.colSpan = 6;
    row.append(cell);
    body.append(row);
  }
  filtered.forEach(member => {
    const row = document.createElement("tr");
    const memberCell = document.createElement("td");
    const details = document.createElement("div");
    details.className = "member-cell";
    const avatar = document.createElement("span");
    avatar.className = "member-avatar";
    avatar.textContent = member.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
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
    pill.className = `status-pill ${member.status === "Active" ? "status-active" : "status-inactive"}`;
    pill.textContent = member.status;
    statusCell.append(pill);

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "row-actions";
    const edit = document.createElement("button");
    edit.type = "button"; edit.className = "table-action"; edit.textContent = "Edit";
    edit.addEventListener("click", () => openMemberModal(member));
    const remove = document.createElement("button");
    remove.type = "button"; remove.className = "table-action delete"; remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteMember(member.id));
    actions.append(edit, remove); actionsCell.append(actions);

    row.append(memberCell, makeCell(member.number), makeCell(member.phone || "Not provided"),
      makeCell(new Intl.DateTimeFormat("en-ZA", {day:"2-digit",month:"short",year:"numeric"}).format(new Date(`${member.joinDate}T12:00:00`))),
      statusCell, actionsCell);
    body.append(row);
  });
  const active = members.filter(member => member.status === "Active").length;
  const now = new Date();
  const newThisMonth = members.filter(member => {
    const date = new Date(`${member.joinDate}T12:00:00`);
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  }).length;
  document.getElementById("memberTotal").textContent = members.length.toLocaleString();
  document.getElementById("dashboardMemberTotal").textContent = members.length.toLocaleString();
  document.getElementById("activeMemberTotal").textContent = active.toLocaleString();
  document.getElementById("inactiveMemberTotal").textContent = (members.length - active).toLocaleString();
  document.getElementById("newMemberTotal").textContent = newThisMonth.toLocaleString();
  document.getElementById("memberResultCount").textContent = `Showing ${filtered.length} of ${members.length} members`;
}
function deleteMember(memberId) {
  const member = members.find(item => item.id === memberId);
  if (!member || !window.confirm(`Delete ${member.name} from this browser's member register?`)) return;
  members = members.filter(item => item.id !== memberId);
  saveMembers();
  renderMembers();
  showToast("Member removed from the prototype register.");
}
["memberSearch", "memberStatusFilter", "memberSort"].forEach(id => {
  document.getElementById(id).addEventListener(id === "memberSearch" ? "input" : "change", renderMembers);
});
memberForm.addEventListener("submit", event => {
  event.preventDefault();
  const values = new FormData(memberForm);
  const existingId = String(values.get("memberId") || "");
  const member = {
    id: existingId || `member-${Date.now()}`,
    name: String(values.get("name")).trim(),
    email: String(values.get("email")).trim().toLowerCase(),
    phone: String(values.get("phone")).trim(),
    number: String(values.get("number")).trim().toUpperCase(),
    joinDate: String(values.get("joinDate")),
    status: String(values.get("status"))
  };
  const duplicateEmail = members.some(item => item.email.toLowerCase() === member.email && item.id !== existingId);
  const duplicateNumber = members.some(item => item.number.toLowerCase() === member.number.toLowerCase() && item.id !== existingId);
  if (duplicateEmail) { showToast("A member with that email address already exists."); return; }
  if (duplicateNumber) { showToast("That membership number is already in use."); return; }
  if (existingId) members = members.map(item => item.id === existingId ? member : item);
  else members.unshift(member);
  saveMembers();
  renderMembers();
  closeMemberModal();
  showPage("members");
  showToast(existingId ? "Member details updated." : "Member registered successfully.");
});
renderMembers();


// Loans and returns module. A loan reserves one available copy until returned.
const LOAN_STORAGE_KEY = "libraryManagementPlatform.loans.v1";
function loadLoans() {
  try { return JSON.parse(localStorage.getItem(LOAN_STORAGE_KEY) || "[]"); }
  catch { return []; }
}
let loans = loadLoans();
const loanModal = document.getElementById("loanModal");
const loanForm = document.getElementById("loanForm");
function saveLoans() {
  localStorage.setItem(LOAN_STORAGE_KEY, JSON.stringify(loans));
}
function loanStatus(loan) {
  if (loan.returnDate) return "Returned";
  return loan.dueDate < new Date().toISOString().slice(0, 10) ? "Overdue" : "Borrowed";
}
function populateLoanOptions() {
  const memberSelect = document.getElementById("loanMemberSelect");
  const bookSelect = document.getElementById("loanBookSelect");
  memberSelect.replaceChildren(new Option("Select an active member", ""));
  bookSelect.replaceChildren(new Option("Select an available book", ""));
  members.filter(member => member.status === "Active").forEach(member => {
    memberSelect.add(new Option(`${member.name} (${member.number})`, member.id));
  });
  books.filter(book => Number(book.copies) > 0).forEach(book => {
    bookSelect.add(new Option(`${book.title} — ${book.copies} available`, book.id));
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
document.getElementById("createLoanButton").addEventListener("click", openLoanModal);
document.getElementById("closeLoanModal").addEventListener("click", closeLoanModal);
document.getElementById("cancelLoanModal").addEventListener("click", closeLoanModal);
loanModal.addEventListener("click", event => { if (event.target === loanModal) closeLoanModal(); });
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !loanModal.hidden) closeLoanModal();
});
loanForm.elements.loanDate.addEventListener("change", () => {
  loanForm.elements.dueDate.min = loanForm.elements.loanDate.value;
  if (loanForm.elements.dueDate.value < loanForm.elements.loanDate.value) {
    loanForm.elements.dueDate.value = loanForm.elements.loanDate.value;
  }
});
function formatLoanDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-ZA", {day:"2-digit",month:"short",year:"numeric"})
    .format(new Date(`${value}T12:00:00`));
}
function renderLoans() {
  const body = document.getElementById("loansTableBody");
  const query = document.getElementById("loanSearch").value.trim().toLowerCase();
  const filter = document.getElementById("loanStatusFilter").value;
  const sort = document.getElementById("loanSort").value;
  const getBook = loan => books.find(book => book.id === loan.bookId);
  const getMember = loan => members.find(member => member.id === loan.memberId);
  let filtered = loans.map(loan => ({...loan, currentStatus: loanStatus(loan)})).filter(loan => {
    const book = getBook(loan);
    const member = getMember(loan);
    const searchable = `${book?.title || "Deleted book"} ${member?.name || "Deleted member"}`.toLowerCase();
    return searchable.includes(query) && (!filter || loan.currentStatus === filter);
  });
  filtered.sort((a,b) => sort === "recent" ? b.loanDate.localeCompare(a.loanDate) : a.dueDate.localeCompare(b.dueDate));
  body.replaceChildren();
  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = makeCell("No loans match your search or filter.", "no-results");
    cell.colSpan = 7;
    row.append(cell);
    body.append(row);
  }
  filtered.forEach(loan => {
    const book = getBook(loan);
    const member = getMember(loan);
    const statusCell = document.createElement("td");
    const pill = document.createElement("span");
    pill.className = `status-pill ${loan.currentStatus === "Returned" ? "status-active" : loan.currentStatus === "Overdue" ? "status-inactive" : "status-borrowed"}`;
    pill.textContent = loan.currentStatus;
    statusCell.append(pill);
    const actionsCell = document.createElement("td");
    if (loan.currentStatus !== "Returned") {
      const returnButton = document.createElement("button");
      returnButton.type = "button";
      returnButton.className = "table-action";
      returnButton.textContent = "Record return";
      returnButton.addEventListener("click", () => returnLoan(loan.id));
      actionsCell.append(returnButton);
    } else {
      actionsCell.textContent = "Completed";
    }
    body.append(Object.assign(document.createElement("tr"), {}));
    const row = body.lastElementChild;
    row.append(
      makeCell(book ? book.title : "Book record unavailable"),
      makeCell(member ? member.name : "Member record unavailable"),
      makeCell(formatLoanDate(loan.loanDate)),
      makeCell(formatLoanDate(loan.dueDate)),
      makeCell(formatLoanDate(loan.returnDate)),
      statusCell,
      actionsCell
    );
  });
  const active = loans.filter(loan => loanStatus(loan) !== "Returned").length;
  const overdue = loans.filter(loan => loanStatus(loan) === "Overdue").length;
  const returned = loans.filter(loan => loanStatus(loan) === "Returned").length;
  document.getElementById("activeLoanTotal").textContent = active.toLocaleString();
  document.getElementById("overdueLoanTotal").textContent = overdue.toLocaleString();
  document.getElementById("returnedLoanTotal").textContent = returned.toLocaleString();
  document.getElementById("loanResultCount").textContent = `Showing ${filtered.length} of ${loans.length} loans`;
}
function returnLoan(loanId) {
  const loan = loans.find(item => item.id === loanId);
  if (!loan || loan.returnDate) return;
  if (!window.confirm("Record this book as returned and restore one available copy?")) return;
  loan.returnDate = new Date().toISOString().slice(0, 10);
  const book = books.find(item => item.id === loan.bookId);
  if (book) book.copies = Number(book.copies) + 1;
  saveLoans();
  saveBooks();
  renderLoans();
  renderBooks();
  showToast("Return recorded. One available copy has been restored.");
}
["loanSearch", "loanStatusFilter", "loanSort"].forEach(id => {
  document.getElementById(id).addEventListener(id === "loanSearch" ? "input" : "change", renderLoans);
});
loanForm.addEventListener("submit", event => {
  event.preventDefault();
  const values = new FormData(loanForm);
  const member = members.find(item => item.id === values.get("memberId"));
  const book = books.find(item => item.id === values.get("bookId"));
  const loanDate = String(values.get("loanDate"));
  const dueDate = String(values.get("dueDate"));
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
  book.copies = Number(book.copies) - 1;
  loans.unshift({
    id: `loan-${Date.now()}`,
    memberId: member.id,
    bookId: book.id,
    loanDate,
    dueDate,
    returnDate: null
  });
  saveBooks();
  saveLoans();
  renderBooks();
  renderLoans();
  closeLoanModal();
  showPage("loans");
  showToast("Loan created and available book count updated.");
});
renderLoans();


// Inventory module: owned stock is stored separately from available copies.
const INVENTORY_STORAGE_KEY = "libraryManagementPlatform.inventory.v1";
function loadInventoryTotals() {
  try { return JSON.parse(localStorage.getItem(INVENTORY_STORAGE_KEY) || "{}"); }
  catch { return {}; }
}
let inventoryTotals = loadInventoryTotals();
function saveInventoryTotals() {
  localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(inventoryTotals));
}
function activeLoansForBook(bookId) {
  return loans.filter(loan => loan.bookId === bookId && !loan.returnDate).length;
}
function totalOwnedForBook(book) {
  if (!Number.isInteger(inventoryTotals[book.id])) {
    inventoryTotals[book.id] = Number(book.copies) + activeLoansForBook(book.id);
  }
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
  const query = document.getElementById("inventorySearch").value.trim().toLowerCase();
  const filter = document.getElementById("inventoryAvailabilityFilter").value;
  const sort = document.getElementById("inventorySort").value;
  let rows = books.map(book => ({
    book,
    total: totalOwnedForBook(book),
    borrowed: activeLoansForBook(book.id),
    available: Number(book.copies),
    status: inventoryStatus(book)
  })).filter(item => {
    const matchesText = [item.book.title, item.book.author, item.book.isbn].some(value => value.toLowerCase().includes(query));
    const matchesFilter = !filter ||
      (filter === "available" && item.available > 0) ||
      (filter === "borrowed" && item.total > 0 && item.available === 0) ||
      (filter === "none" && item.total === 0);
    return matchesText && matchesFilter;
  });
  rows.sort((a,b) => sort === "total" ? b.total-a.total :
    sort === "available" ? b.available-a.available : a.book.title.localeCompare(b.book.title));
  body.replaceChildren();
  if (!rows.length) {
    const row = document.createElement("tr");
    const cell = makeCell("No inventory records match your search or filter.", "no-results");
    cell.colSpan = 7;
    row.append(cell);
    body.append(row);
  }
  rows.forEach(item => {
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
    row.append(titleCell, makeCell(item.book.isbn), makeCell(String(item.total)),
      makeCell(String(item.borrowed)), makeCell(String(item.available)), statusCell, actionsCell);
    body.append(row);
  });
  const total = books.reduce((sum, book) => sum + totalOwnedForBook(book), 0);
  const available = books.reduce((sum, book) => sum + Number(book.copies), 0);
  const borrowed = books.reduce((sum, book) => sum + activeLoansForBook(book.id), 0);
  const out = books.filter(book => Number(book.copies) === 0).length;
  document.getElementById("inventoryTotalCopies").textContent = total.toLocaleString();
  document.getElementById("inventoryAvailableCopies").textContent = available.toLocaleString();
  document.getElementById("inventoryBorrowedCopies").textContent = borrowed.toLocaleString();
  document.getElementById("inventoryOutOfStock").textContent = out.toLocaleString();
  document.getElementById("inventoryResultCount").textContent = `Showing ${rows.length} of ${books.length} titles`;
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
document.getElementById("closeInventoryModal").addEventListener("click", closeInventoryModal);
document.getElementById("cancelInventoryModal").addEventListener("click", closeInventoryModal);
inventoryModal.addEventListener("click", event => { if (event.target === inventoryModal) closeInventoryModal(); });
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !inventoryModal.hidden) closeInventoryModal();
});
inventoryForm.addEventListener("submit", event => {
  event.preventDefault();
  const book = books.find(item => item.id === inventoryForm.elements.bookId.value);
  const total = Number(inventoryForm.elements.totalCopies.value);
  if (!book || !Number.isInteger(total) || total < 0) {
    showToast("Enter a valid whole number of owned copies.");
    return;
  }
  const borrowed = activeLoansForBook(book.id);
  if (total < borrowed) {
    showToast(`At least ${borrowed} total copies are required because that many are on loan.`);
    return;
  }
  inventoryTotals[book.id] = total;
  book.copies = total - borrowed;
  saveInventoryTotals();
  saveBooks();
  renderInventory();
  renderBooks();
  closeInventoryModal();
  showToast("Inventory stock level updated.");
});
["inventorySearch", "inventoryAvailabilityFilter", "inventorySort"].forEach(id => {
  document.getElementById(id).addEventListener(id === "inventorySearch" ? "input" : "change", renderInventory);
});
renderInventory();


// Reports and analytics: all metrics are calculated from current browser-local records.
function reportDate(value) {
  return value ? new Date(`${value}T12:00:00`) : null;
}
function reportPeriodLoans() {
  const period = document.getElementById("reportPeriod").value;
  if (period === "all") return [...loans];
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setMonth(cutoff.getMonth() - Number(period));
  return loans.filter(loan => {
    const date = reportDate(loan.loanDate);
    return date && date >= cutoff;
  });
}
function addReportBar(container, label, value, max, detail = "") {
  const item = document.createElement("div");
  item.className = "report-bar-item";
  const heading = document.createElement("div");
  heading.className = "report-bar-heading";
  const name = document.createElement("span"); name.textContent = label;
  const count = document.createElement("strong"); count.textContent = detail || String(value);
  heading.append(name, count);
  const track = document.createElement("div"); track.className = "report-track";
  const fill = document.createElement("i");
  fill.style.width = `${max > 0 ? Math.max(value > 0 ? 2 : 0, value / max * 100) : 0}%`;
  track.append(fill); item.append(heading, track); container.append(item);
}
function renderBreakdown(containerId, rows, total) {
  const container = document.getElementById(containerId);
  container.replaceChildren();
  if (!rows.length || total === 0) {
    const empty = document.createElement("p"); empty.className = "report-empty"; empty.textContent = "No records available yet."; container.append(empty); return;
  }
  rows.forEach(row => {
    const item = document.createElement("div"); item.className = "breakdown-row";
    const copy = document.createElement("div"); copy.className = "breakdown-copy";
    const label = document.createElement("strong"); label.textContent = row.label;
    const value = document.createElement("span"); value.textContent = `${row.value.toLocaleString()} (${Math.round(row.value / total * 100)}%)`;
    copy.append(label, value);
    const track = document.createElement("div"); track.className = "report-track";
    const fill = document.createElement("i"); fill.style.width = `${row.value / total * 100}%`;
    track.append(fill); item.append(copy, track); container.append(item);
  });
}
function renderReports() {
  const periodLoans = reportPeriodLoans();
  const statuses = periodLoans.map(loan => loanStatus(loan));
  const active = statuses.filter(status => status !== "Returned").length;
  const overdue = statuses.filter(status => status === "Overdue").length;
  const returned = statuses.filter(status => status === "Returned").length;
  document.getElementById("reportTotalLoans").textContent = periodLoans.length.toLocaleString();
  document.getElementById("reportActiveLoans").textContent = active.toLocaleString();
  document.getElementById("reportOverdueLoans").textContent = overdue.toLocaleString();
  document.getElementById("reportReturnedLoans").textContent = returned.toLocaleString();

  const monthly = document.getElementById("monthlyBorrowingChart"); monthly.replaceChildren();
  const monthCount = document.getElementById("reportPeriod").value === "all" ? 6 : Number(document.getElementById("reportPeriod").value);
  const now = new Date();
  const months = [];
  for (let offset = monthCount - 1; offset >= 0; offset--) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}`;
    months.push({key, label: new Intl.DateTimeFormat("en-ZA", {month:"short", year:"2-digit"}).format(date), value:0});
  }
  periodLoans.forEach(loan => { const month = months.find(item => item.key === String(loan.loanDate).slice(0,7)); if (month) month.value++; });
  const maxMonth = Math.max(1, ...months.map(item => item.value));
  months.forEach(month => {
    const column = document.createElement("div"); column.className = "monthly-column";
    const value = document.createElement("strong"); value.textContent = String(month.value);
    const track = document.createElement("div"); track.className = "monthly-track";
    const fill = document.createElement("i"); fill.style.height = `${month.value ? Math.max(3, month.value / maxMonth * 100) : 0}%`; track.append(fill);
    const label = document.createElement("small"); label.textContent = month.label;
    column.append(value, track, label); monthly.append(column);
  });

  renderBreakdown("loanStatusReport", [
    {label:"Borrowed",value:statuses.filter(status=>status==="Borrowed").length},
    {label:"Overdue",value:overdue},{label:"Returned",value:returned}
  ], periodLoans.length);

  const counts = new Map();
  periodLoans.forEach(loan => counts.set(loan.bookId, (counts.get(loan.bookId) || 0) + 1));
  const popular = [...counts.entries()].map(([id,count]) => ({book:books.find(book=>book.id===id),count}))
    .sort((a,b)=>b.count-a.count).slice(0,5);
  const ranking = document.getElementById("popularBooksReport"); ranking.replaceChildren();
  if (!popular.length) { const empty=document.createElement("p"); empty.className="report-empty"; empty.textContent="No borrowing records available yet."; ranking.append(empty); }
  popular.forEach((item,index)=>{
    const row=document.createElement("div"); row.className="ranking-row";
    const rank=document.createElement("span"); rank.className="ranking-number"; rank.textContent=String(index+1).padStart(2,"0");
    const title=document.createElement("strong"); title.textContent=item.book ? item.book.title : "Book record unavailable";
    const count=document.createElement("small"); count.textContent=`${item.count} ${item.count===1?"loan":"loans"}`;
    row.append(rank,title,count); ranking.append(row);
  });

  const totalCopies=books.reduce((sum,book)=>sum+totalOwnedForBook(book),0);
  const availableCopies=books.reduce((sum,book)=>sum+Number(book.copies),0);
  const borrowedCopies=books.reduce((sum,book)=>sum+activeLoansForBook(book.id),0);
  renderBreakdown("inventoryReport",[{label:"Available copies",value:availableCopies},{label:"On loan",value:borrowedCopies}],totalCopies);
  const activeMembers=members.filter(member=>member.status==="Active").length;
  const inactiveMembers=members.length-activeMembers;
  renderBreakdown("memberReport",[{label:"Active members",value:activeMembers},{label:"Inactive members",value:inactiveMembers}],members.length);

  const insight=document.getElementById("reportInsightText");
  if (!periodLoans.length) insight.textContent="There are no loan transactions in the selected reporting period. Create a loan from Loans & Returns to begin building borrowing history.";
  else insight.textContent=`There ${periodLoans.length===1?"is":"are"} ${periodLoans.length} recorded loan ${periodLoans.length===1?"transaction":"transactions"} in this period. ${active} ${active===1?"loan is":"loans are"} still open, including ${overdue} overdue. The catalogue currently contains ${books.length} titles and ${totalCopies} owned copies, with ${availableCopies} available.`;
}
function exportLoanReport() {
  const rows = [["Loan ID","Book","Member","Loan date","Due date","Return date","Status"]];
  reportPeriodLoans().forEach(loan => {
    const book=books.find(item=>item.id===loan.bookId); const member=members.find(item=>item.id===loan.memberId);
    rows.push([loan.id,book?.title||"Book record unavailable",member?.name||"Member record unavailable",loan.loanDate,loan.dueDate,loan.returnDate||"",loanStatus(loan)]);
  });
  const csv = rows.map(row=>row.map(value=>`"${String(value).replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob); const link=document.createElement("a");
  link.href=url; link.download="library-loan-report.csv"; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  showToast("Loan report exported as CSV.");
}
document.getElementById("reportPeriod").addEventListener("change",renderReports);
document.getElementById("exportLoansCsv").addEventListener("click",exportLoanReport);
renderReports();
