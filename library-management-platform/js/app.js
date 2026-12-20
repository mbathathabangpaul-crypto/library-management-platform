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
