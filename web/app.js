const navigationButtons = document.querySelectorAll(".nav [data-section]");
const sectionLinks = document.querySelectorAll("[data-section-link]");
const sections = document.querySelectorAll(".app-section");
const pageTitle = document.querySelector("#page-title");
const bookForm = document.querySelector("#book-form");
const bookFormMessage = document.querySelector("#book-form-message");
const bookList = document.querySelector("#book-list");
const bookListEmpty = document.querySelector("#book-list-empty");
const searchSummary = document.querySelector("#search-summary");
const searchInput = document.querySelector("#book-search");
const chatForm = document.querySelector("#chat-form");
const chatInput = document.querySelector("#chat-input");
const chatSendButton = document.querySelector("#chat-send-button");
const chatMessages = document.querySelector("#chat-messages");
const chatSuggestions = document.querySelectorAll("[data-chat-prompt]");
const chatCatalogSearchForm = document.querySelector("#chat-catalog-search-form");
const chatCatalogAuthorInput = document.querySelector("#chat-catalog-author");
const chatCatalogSearchButton = document.querySelector("#chat-catalog-search-button");
const chatWorkflowActions = document.querySelector("#chat-workflow-actions");
const chatWorkflowStarters = document.querySelectorAll("[data-chat-workflow]");
const studentForm = document.querySelector("#student-form");
const studentFormMessage = document.querySelector("#student-form-message");
const studentList = document.querySelector("#student-list");
const studentListEmpty = document.querySelector("#student-list-empty");
const studentSearchInput = document.querySelector("#student-search");
const studentSearchSummary = document.querySelector("#student-search-summary");
const studentHelpForm = document.querySelector("#student-help-form");
const studentHelpInput = document.querySelector("#student-help-input");
const studentHelpMessages = document.querySelector("#student-help-messages");
const studentHelpSuggestions = document.querySelectorAll("[data-student-help]");
const loanForm = document.querySelector("#loan-form");
const loanFormMessage = document.querySelector("#loan-form-message");
const loanBookSelect = document.querySelector("#loan-book");
const loanStudentSelect = document.querySelector("#loan-student");
const loanList = document.querySelector("#loan-list");
const loanListEmpty = document.querySelector("#loan-list-empty");
const loanListSummary = document.querySelector("#loan-list-summary");
const staffForm = document.querySelector("#staff-form");
const staffFormMessage = document.querySelector("#staff-form-message");
const staffList = document.querySelector("#staff-list");
const staffListEmpty = document.querySelector("#staff-list-empty");
const staffSearchInput = document.querySelector("#staff-search");
const staffSearchSummary = document.querySelector("#staff-search-summary");
const staffHandoffsList = document.querySelector("#staff-handoffs-list");
const staffHandoffsEmpty = document.querySelector("#staff-handoffs-empty");
const staffHandoffsSummary = document.querySelector("#staff-handoffs-summary");

const sectionTitles = {
  overview: "Visão geral",
  catalog: "Catalogação técnica",
  collection: "Busca de acervos",
  students: "Cadastro de alunos",
  staff: "Cadastro de servidores",
  loans: "Empréstimos",
  assistant: "Assistente bibliotecário",
  about: "Sobre o sistema",
};

let isChatBusy = false;
let chatWorkflow = null;
let chatHandoffSession = null;
let chatHandoffPollTimer = null;
let staffHandoffRefreshTimer = null;

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("O servidor retornou uma resposta inválida.");
  }
  if (!response.ok) {
    throw new Error(result.error || "A solicitação não foi concluída.");
  }
  return result;
}

function showSection(sectionName) {
  if (!sectionTitles[sectionName]) return;
  sections.forEach((section) => {
    const active = section.id === `section-${sectionName}`;
    section.hidden = !active;
    section.classList.toggle("active", active);
  });
  navigationButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.section === sectionName);
  });
  pageTitle.textContent = sectionTitles[sectionName];
  if (sectionName === "collection") {
    loadCatalog(searchInput.value.trim());
  }
  if (sectionName === "catalog") {
    document.querySelector("#book-title").focus();
  }
  if (sectionName === "students") {
    loadStudents(studentSearchInput.value.trim());
    document.querySelector("#student-name").focus();
  }
  if (sectionName === "staff") {
    loadStaff(staffSearchInput.value.trim());
    loadStaffHandoffs();
    window.clearInterval(staffHandoffRefreshTimer);
    staffHandoffRefreshTimer = window.setInterval(() => loadStaffHandoffs(), 10000);
    document.querySelector("#staff-name").focus();
  } else {
    window.clearInterval(staffHandoffRefreshTimer);
    staffHandoffRefreshTimer = null;
  }
  if (sectionName === "loans") {
    loadLoanOptions();
    loadLoans();
  }
}

navigationButtons.forEach((button) => {
  button.addEventListener("click", () => showSection(button.dataset.section));
});

sectionLinks.forEach((button) => {
  button.addEventListener("click", () => showSection(button.dataset.sectionLink));
});

function setFormMessage(message, isError = false) {
  bookFormMessage.textContent = message;
  bookFormMessage.classList.toggle("error-text", isError);
}

function resetFormUi() {
  bookForm.elements.namedItem("id").value = "";
  bookForm.elements.namedItem("status").value = "available";
  document.querySelector("#catalog-title").textContent = "Catalogação técnica";
  document.querySelector("#save-book-button").textContent = "Salvar registro";
  document.querySelector("#cancel-edit-button").hidden = true;
  setFormMessage("");
}

bookForm.addEventListener("reset", () => {
  window.setTimeout(resetFormUi, 0);
});

document.querySelector("#cancel-edit-button").addEventListener("click", () => {
  bookForm.reset();
  showSection("collection");
});

function createCell(text, className = "") {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = text || "—";
  return cell;
}

function createBookRow(book) {
  const row = document.createElement("tr");
  row.append(createCell(book.tombo));

  const titleCell = document.createElement("td");
  const title = document.createElement("strong");
  title.className = "book-title";
  title.textContent = book.title;
  const author = document.createElement("span");
  author.className = "book-author";
  author.textContent = book.author || "Autoria não informada";
  const secondaryResponsibility = document.createElement("span");
  secondaryResponsibility.className = "book-author";
  secondaryResponsibility.textContent = book.secondary_responsibility
    ? `Resp. secundária: ${book.secondary_responsibility}`
    : "";
  titleCell.append(title, author);
  if (book.secondary_responsibility) titleCell.append(secondaryResponsibility);
  row.append(titleCell);

  row.append(createCell(book.isbn));
  row.append(createCell([book.cdd, book.cdu].filter(Boolean).join(" / ")));
  const publicationDetails = [
    book.edition && `Edição: ${book.edition}`,
    book.publication_place && `Local: ${book.publication_place}`,
    book.publisher && `Editora: ${book.publisher}`,
    book.publication_year && `Ano: ${book.publication_year}`,
  ].filter(Boolean);
  const publicationCell = createCell(publicationDetails.join("\n"), "metadata-cell");
  row.append(publicationCell);
  row.append(createCell(book.physical_description, "metadata-cell"));
  row.append(createCell(book.subject, "metadata-cell"));
  row.append(createCell(book.location));

  const statusCell = document.createElement("td");
  const statusBadge = document.createElement("span");
  statusBadge.className = `badge ${book.status === "available" ? "badge-green" : "badge-gold"}`;
  statusBadge.textContent = book.status === "available" ? "Disponível" : "Emprestado";
  statusCell.append(statusBadge);
  row.append(statusCell);

  const actions = document.createElement("td");
  actions.className = "row-actions";
  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "button small secondary";
  editButton.textContent = "Editar";
  editButton.setAttribute("aria-label", `Editar ${book.title}`);
  editButton.addEventListener("click", () => editBook(book));

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "button small danger";
  deleteButton.textContent = "Remover";
  deleteButton.setAttribute("aria-label", `Remover ${book.title}`);
  deleteButton.addEventListener("click", () => removeBook(book));
  actions.append(editButton, deleteButton);
  row.append(actions);
  return row;
}

function updateStats(stats) {
  document.querySelector("#stat-total").textContent = stats.total;
  document.querySelector("#stat-available").textContent = stats.available;
  document.querySelector("#stat-loaned").textContent = stats.loaned;
}

async function loadCatalog(query = "") {
  searchSummary.textContent = "Carregando registros…";
  try {
    const result = await requestJson(`/api/books?q=${encodeURIComponent(query)}`);
    searchSummary.classList.remove("error-text");
    const rows = document.createDocumentFragment();
    result.books.forEach((book) => rows.append(createBookRow(book)));
    bookList.replaceChildren(rows);
    bookListEmpty.hidden = result.books.length > 0;
    searchSummary.textContent = query
      ? `${result.total} registro(s) encontrado(s) para “${query}”.`
      : `${result.total} registro(s) no catálogo.`;
    updateStats(result.stats);
  } catch (error) {
    bookList.replaceChildren();
    bookListEmpty.hidden = true;
    searchSummary.textContent = error.message;
    searchSummary.classList.add("error-text");
  }
}

function editBook(book) {
  [
    "id",
    "tombo",
    "title",
    "author",
    "secondary_responsibility",
    "edition",
    "publication_place",
    "publisher",
    "publication_year",
    "physical_description",
    "isbn",
    "cdd",
    "cdu",
    "subject",
    "location",
    "status",
  ].forEach((name) => {
    const element = bookForm.elements.namedItem(name);
    if (element) element.value = book[name] || "";
  });
  document.querySelector("#catalog-title").textContent = "Editar registro bibliográfico";
  document.querySelector("#save-book-button").textContent = "Salvar alterações";
  document.querySelector("#cancel-edit-button").hidden = false;
  setFormMessage(`Editando: ${book.title}`);
  showSection("catalog");
}

async function removeBook(book) {
  if (!window.confirm(`Remover “${book.title}” do catálogo? Esta ação não pode ser desfeita.`)) {
    return;
  }
  try {
    await requestJson(`/api/books/${book.id}`, { method: "DELETE" });
    await loadCatalog(searchInput.value.trim());
    setFormMessage(`“${book.title}” foi removido do catálogo.`);
  } catch (error) {
    searchSummary.textContent = error.message;
    searchSummary.classList.add("error-text");
  }
}

function setStudentFormMessage(message, isError = false) {
  studentFormMessage.textContent = message;
  studentFormMessage.classList.toggle("error-text", isError);
}

function resetStudentFormUi() {
  studentForm.elements.namedItem("id").value = "";
  document.querySelector("#student-form-title").textContent = "Novo aluno";
  document.querySelector("#save-student-button").textContent = "Salvar aluno";
  document.querySelector("#cancel-student-edit-button").hidden = true;
  setStudentFormMessage("");
}

studentForm.addEventListener("reset", () => {
  window.setTimeout(resetStudentFormUi, 0);
});

document.querySelector("#cancel-student-edit-button").addEventListener("click", () => {
  studentForm.reset();
});

function createStudentRow(student) {
  const row = document.createElement("tr");
  row.append(createCell(student.name));
  row.append(createCell(student.code));
  row.append(createCell(student.classroom));
  row.append(createCell(student.shift));
  row.append(createCell(student.guardian));

  const actions = document.createElement("td");
  actions.className = "row-actions";
  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "button small secondary";
  editButton.textContent = "Editar";
  editButton.setAttribute("aria-label", `Editar cadastro de ${student.name}`);
  editButton.addEventListener("click", () => editStudent(student));

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "button small danger";
  deleteButton.textContent = "Remover";
  deleteButton.setAttribute("aria-label", `Remover cadastro de ${student.name}`);
  deleteButton.addEventListener("click", () => removeStudent(student));
  actions.append(editButton, deleteButton);
  row.append(actions);
  return row;
}

async function loadStudents(query = "") {
  studentSearchSummary.textContent = "Carregando alunos…";
  try {
    const result = await requestJson(`/api/students?q=${encodeURIComponent(query)}`);
    const rows = document.createDocumentFragment();
    result.students.forEach((student) => rows.append(createStudentRow(student)));
    studentList.replaceChildren(rows);
    studentListEmpty.hidden = result.students.length > 0;
    studentSearchSummary.classList.remove("error-text");
    studentSearchSummary.textContent = query
      ? `${result.total} aluno(s) encontrado(s) para “${query}”.`
      : `${result.total} aluno(s) cadastrado(s).`;
    if (!query) {
      document.querySelector("#stat-students").textContent = result.total;
    }
  } catch (error) {
    studentList.replaceChildren();
    studentListEmpty.hidden = true;
    studentSearchSummary.textContent = error.message;
    studentSearchSummary.classList.add("error-text");
    if (!query) {
      document.querySelector("#stat-students").textContent = "—";
    }
  }
}

async function editStudent(student) {
  try {
    const result = await requestJson(`/api/students/${encodeURIComponent(student.id)}`);
    [
      "id",
      "name",
      "code",
      "classroom",
      "shift",
      "guardian",
      "contact",
      "street",
      "house_number",
      "postal_code",
      "neighborhood",
    ].forEach((name) => {
      studentForm.elements.namedItem(name).value = result.student[name] || "";
    });
    document.querySelector("#student-form-title").textContent = "Editar cadastro de aluno";
    document.querySelector("#save-student-button").textContent = "Salvar alterações";
    document.querySelector("#cancel-student-edit-button").hidden = false;
    setStudentFormMessage(`Editando cadastro de ${student.name}.`);
    document.querySelector("#student-name").focus();
  } catch (error) {
    studentSearchSummary.textContent = error.message;
    studentSearchSummary.classList.add("error-text");
  }
}

async function removeStudent(student) {
  if (!window.confirm(`Remover o cadastro de ${student.name}? Esta ação não pode ser desfeita.`)) {
    return;
  }
  try {
    await requestJson(`/api/students/${encodeURIComponent(student.id)}`, { method: "DELETE" });
    await loadStudents(studentSearchInput.value.trim());
    setStudentFormMessage("Cadastro removido.");
  } catch (error) {
    studentSearchSummary.textContent = error.message;
    studentSearchSummary.classList.add("error-text");
  }
}

studentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStudentFormMessage("");
  const formData = new FormData(studentForm);
  const student = Object.fromEntries(formData.entries());
  const studentId = student.id;
  delete student.id;
  const editing = Boolean(studentId);
  const url = editing ? `/api/students/${encodeURIComponent(studentId)}` : "/api/students";

  try {
    const result = await requestJson(url, {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(student),
    });
    const savedName = result.student.name;
    studentForm.reset();
    studentSearchInput.value = "";
    await loadStudents("");
    setStudentFormMessage(`Cadastro de ${savedName} salvo.`);
  } catch (error) {
    setStudentFormMessage(error.message, true);
  }
});

document.querySelector("#student-search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  loadStudents(studentSearchInput.value.trim());
});

document.querySelector("#clear-student-search-button").addEventListener("click", () => {
  studentSearchInput.value = "";
  loadStudents("");
  studentSearchInput.focus();
});

function setStaffFormMessage(message, isError = false) {
  staffFormMessage.textContent = message;
  staffFormMessage.classList.toggle("error-text", isError);
}

function createStaffRow(staff) {
  const row = document.createElement("tr");
  row.append(createCell(staff.name));
  row.append(createCell(staff.registration));
  row.append(createCell(staff.cpf));
  row.append(createCell(staff.position));
  row.append(createCell(staff.phone));
  row.append(createCell(staff.address));

  const actions = document.createElement("td");
  actions.className = "row-actions";
  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "button small secondary";
  editButton.textContent = "Editar";
  editButton.addEventListener("click", () => editStaff(staff));

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "button small danger";
  deleteButton.textContent = "Remover";
  deleteButton.addEventListener("click", () => removeStaff(staff));
  actions.append(editButton, deleteButton);
  row.append(actions);
  return row;
}

async function loadStaff(query = "") {
  staffSearchSummary.textContent = "Carregando servidores…";
  try {
    const result = await requestJson(`/api/staff?q=${encodeURIComponent(query)}`);
    const rows = document.createDocumentFragment();
    result.staff.forEach((staff) => rows.append(createStaffRow(staff)));
    staffList.replaceChildren(rows);
    staffListEmpty.hidden = result.staff.length > 0;
    staffSearchSummary.classList.remove("error-text");
    staffSearchSummary.textContent = query
      ? `${result.total} servidor(es) encontrado(s).`
      : `${result.total} servidor(es) cadastrado(s).`;
  } catch (error) {
    staffList.replaceChildren();
    staffListEmpty.hidden = true;
    staffSearchSummary.textContent = error.message;
    staffSearchSummary.classList.add("error-text");
  }
}

function createHandoffMessage(message) {
  const item = document.createElement("li");
  const sender = document.createElement("strong");
  sender.textContent = message.sender_role === "staff"
    ? `${message.sender_name} (bibliotecário)`
    : `${message.sender_name} (aluno)`;
  const body = document.createElement("p");
  body.textContent = message.message;
  item.append(sender, body);
  return item;
}

function createHandoffCard(handoff) {
  const card = document.createElement("article");
  card.className = "handoff-card";

  const heading = document.createElement("h4");
  heading.textContent = `${handoff.student_name} — matrícula ${handoff.student_code || "não informada"}`;
  const details = document.createElement("p");
  const phone = handoff.staff_phone || "telefone não informado";
  details.textContent = `Responsável: ${handoff.staff_name} (${phone}) · Livro: ${handoff.book_title || "não informado"}`;
  const thread = document.createElement("ol");
  thread.className = "handoff-thread";
  handoff.messages.forEach((message) => thread.append(createHandoffMessage(message)));

  const replyForm = document.createElement("form");
  replyForm.className = "handoff-reply-form";
  const replyInput = document.createElement("textarea");
  replyInput.name = "message";
  replyInput.maxLength = 2000;
  replyInput.required = true;
  replyInput.rows = 3;
  replyInput.placeholder = "Escreva sua resposta ao aluno...";
  const replyActions = document.createElement("div");
  replyActions.className = "actions";
  const replyButton = document.createElement("button");
  replyButton.className = "button primary";
  replyButton.type = "submit";
  replyButton.textContent = "Enviar resposta";
  const closeButton = document.createElement("button");
  closeButton.className = "button outline";
  closeButton.type = "button";
  closeButton.textContent = "Encerrar atendimento";
  replyActions.append(replyButton, closeButton);
  replyForm.append(replyInput, replyActions);

  replyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    replyButton.disabled = true;
    try {
      await requestJson(`/api/chat/atendimentos/${encodeURIComponent(handoff.id)}/responder`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staff_id: handoff.staff_id,
          message: replyInput.value,
        }),
      });
      await loadStaffHandoffs(true);
    } catch (error) {
      staffHandoffsSummary.textContent = error.message;
      staffHandoffsSummary.classList.add("error-text");
    } finally {
      replyButton.disabled = false;
    }
  });
  closeButton.addEventListener("click", async () => {
    closeButton.disabled = true;
    try {
      await requestJson(`/api/chat/atendimentos/${encodeURIComponent(handoff.id)}/encerrar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staff_id: handoff.staff_id }),
      });
      await loadStaffHandoffs(true);
    } catch (error) {
      staffHandoffsSummary.textContent = error.message;
      staffHandoffsSummary.classList.add("error-text");
      closeButton.disabled = false;
    }
  });

  card.append(heading, details, thread, replyForm);
  return card;
}

async function loadStaffHandoffs(force = false) {
  if (!force && staffHandoffsList.contains(document.activeElement)) return;
  try {
    const result = await requestJson("/api/chat/atendimentos");
    const cards = document.createDocumentFragment();
    result.handoffs.forEach((handoff) => cards.append(createHandoffCard(handoff)));
    staffHandoffsList.replaceChildren(cards);
    staffHandoffsEmpty.hidden = result.handoffs.length > 0;
    staffHandoffsSummary.classList.remove("error-text");
    staffHandoffsSummary.textContent = result.total
      ? `${result.total} atendimento(s) aguardando ou em andamento.`
      : "Nenhum atendimento em andamento.";
  } catch (error) {
    staffHandoffsList.replaceChildren();
    staffHandoffsEmpty.hidden = true;
    staffHandoffsSummary.textContent = error.message;
    staffHandoffsSummary.classList.add("error-text");
  }
}

function resetStaffForm() {
  staffForm.elements.namedItem("id").value = "";
  staffForm.elements.namedItem("cpf").value = "";
  staffForm.elements.namedItem("password").value = "";
  staffForm.elements.namedItem("password").placeholder = "Ex.: Bib@123";
  document.querySelector("#staff-password-help").textContent =
    "Obrigatória no cadastro. 1 a 6 letras, 1 símbolo e 2 ou 6 números.";
  document.querySelector("#staff-form-title").textContent = "Novo servidor";
  document.querySelector("#save-staff-button").textContent = "Salvar servidor";
  document.querySelector("#cancel-staff-edit-button").hidden = true;
  setStaffFormMessage("");
}

function editStaff(staff) {
  staffForm.elements.namedItem("id").value = staff.id;
  staffForm.elements.namedItem("name").value = staff.name || "";
  staffForm.elements.namedItem("registration").value = staff.registration || "";
  staffForm.elements.namedItem("cpf").value = staff.cpf || "";
  staffForm.elements.namedItem("password").value = "";
  staffForm.elements.namedItem("password").placeholder = "Deixe em branco para manter";
  document.querySelector("#staff-password-help").textContent =
    "Deixe em branco para manter a senha atual ou informe uma nova senha válida.";
  staffForm.elements.namedItem("position").value = staff.position || "";
  staffForm.elements.namedItem("phone").value = staff.phone || "";
  const hasAddressParts = [
    staff.street,
    staff.house_number,
    staff.postal_code,
    staff.neighborhood,
  ].some(Boolean);
  staffForm.elements.namedItem("street").value = staff.street || (!hasAddressParts ? staff.address : "");
  staffForm.elements.namedItem("house_number").value = staff.house_number || "";
  staffForm.elements.namedItem("postal_code").value = staff.postal_code || "";
  staffForm.elements.namedItem("neighborhood").value = staff.neighborhood || "";
  document.querySelector("#staff-form-title").textContent = "Editar servidor";
  document.querySelector("#save-staff-button").textContent = "Salvar alterações";
  document.querySelector("#cancel-staff-edit-button").hidden = false;
  setStaffFormMessage(`Editando cadastro de ${staff.name}.`);
}

async function removeStaff(staff) {
  if (!window.confirm(`Remover o servidor ${staff.name}? Esta ação não pode ser desfeita.`)) return;
  try {
    await requestJson(`/api/staff/${staff.id}`, { method: "DELETE" });
    await loadStaff(staffSearchInput.value.trim());
    setStaffFormMessage("Servidor removido.");
  } catch (error) {
    setStaffFormMessage(error.message, true);
  }
}

staffForm.addEventListener("reset", () => window.setTimeout(resetStaffForm, 0));
document.querySelector("#cancel-staff-edit-button").addEventListener("click", () => staffForm.reset());

staffForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStaffFormMessage("");
  const formData = new FormData(staffForm);
  const staff = Object.fromEntries(formData.entries());
  const staffId = staff.id;
  delete staff.id;
  const editing = Boolean(staffId);
  try {
    await requestJson(editing ? `/api/staff/${staffId}` : "/api/staff", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(staff),
    });
    staffForm.reset();
    await loadStaff("");
    setStaffFormMessage("Cadastro do servidor salvo.");
  } catch (error) {
    setStaffFormMessage(error.message, true);
  }
});

document.querySelector("#staff-search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  loadStaff(staffSearchInput.value.trim());
});

document.querySelector("#clear-staff-search-button").addEventListener("click", () => {
  staffSearchInput.value = "";
  loadStaff("");
});

function studentHelpReply(question) {
  const normalized = question
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/\b(nome|completo)\b/.test(normalized)) {
    return "Nome completo é o único campo obrigatório. Confira a grafia antes de salvar.";
  }
  if (/\b(matricula|codigo|id)\b/.test(normalized)) {
    return "Matrícula ou código é opcional. Quando preenchido, precisa ser único para cada aluno.";
  }
  if (/\b(turma|ano|serie|classe)\b/.test(normalized)) {
    return "Informe a turma ou o ano letivo no formato usado pela escola, por exemplo: 6º ano A.";
  }
  if (/\b(turno|periodo)\b/.test(normalized)) {
    return "O turno é opcional. Selecione Matutino, Vespertino, Noturno ou Integral.";
  }
  if (/\b(responsavel|guardiao)\b/.test(normalized)) {
    return "O nome do responsável é opcional. Preencha apenas quando for necessário para a rotina da biblioteca.";
  }
  if (/\b(contato|telefone|email)\b/.test(normalized)) {
    return "O contato do responsável é opcional. Registre somente o necessário e mantenha o acesso ao cadastro restrito.";
  }
  if (/\b(privacidade|seguranca|ollama|assistente|dados pessoais)\b/.test(normalized)) {
    return "Esta ajuda é processada somente no navegador; ela não envia a pergunta ao Ollama. Evite incluir dados pessoais na pergunta. Os campos preenchidos são enviados ao servidor local para serem salvos no SQLite.";
  }
  return "Posso explicar nome, matrícula, turma/ano, turno, responsável ou contato. Não inclua dados pessoais do aluno na pergunta.";
}

function appendStudentHelpMessage(role, text) {
  const article = document.createElement("article");
  article.className = `message ${role === "user" ? "user-message" : "assistant-message"}`;
  if (role !== "user") {
    const avatar = document.createElement("span");
    avatar.className = "message-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "✦";
    article.append(avatar);
  }
  const content = document.createElement("div");
  content.className = "message-content";
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  content.append(paragraph);
  article.append(content);
  studentHelpMessages.append(article);
  studentHelpMessages.scrollTop = studentHelpMessages.scrollHeight;
}

function askStudentHelper(question) {
  const message = question.trim();
  if (!message) return;
  appendStudentHelpMessage("user", message);
  appendStudentHelpMessage("assistant", studentHelpReply(message));
  studentHelpInput.value = "";
  studentHelpInput.focus();
}

studentHelpForm.addEventListener("submit", (event) => {
  event.preventDefault();
  askStudentHelper(studentHelpInput.value);
});

studentHelpSuggestions.forEach((button) => {
  button.addEventListener("click", () => askStudentHelper(button.dataset.studentHelp || ""));
});

bookForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setFormMessage("");
  const formData = new FormData(bookForm);
  const book = Object.fromEntries(formData.entries());
  const bookId = book.id;
  delete book.id;
  const editing = Boolean(bookId);
  const url = editing ? `/api/books/${encodeURIComponent(bookId)}` : "/api/books";

  try {
    const result = await requestJson(url, {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(book),
    });
    const savedTitle = result.book.title;
    bookForm.reset();
    searchInput.value = "";
    showSection("collection");
    searchSummary.textContent = `Registro de “${savedTitle}” salvo.`;
  } catch (error) {
    setFormMessage(error.message, true);
  }
});

document.querySelector("#book-search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  loadCatalog(searchInput.value.trim());
});

document.querySelector("#clear-search-button").addEventListener("click", () => {
  searchInput.value = "";
  loadCatalog("");
  searchInput.focus();
});

function setLoanFormMessage(message, isError = false) {
  loanFormMessage.textContent = message;
  loanFormMessage.classList.toggle("error-text", isError);
}

function formatLoanDate(value) {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
}

async function loadLoanOptions() {
  loanBookSelect.innerHTML = '<option value="">Carregando livros...</option>';
  loanStudentSelect.innerHTML = '<option value="">Carregando alunos...</option>';
  try {
    const [available, students] = await Promise.all([
      requestJson("/api/acervo/disponiveis"),
      requestJson("/api/students"),
    ]);

    loanBookSelect.replaceChildren(new Option("Selecione um livro", ""));
    available.books.forEach((book) => {
      loanBookSelect.add(new Option(`${book.tombo ? `${book.tombo} — ` : ""}${book.title}`, book.id));
    });

    loanStudentSelect.replaceChildren(new Option("Selecione um aluno", ""));
    students.students.forEach((student) => {
      const identifier = student.code ? `${student.code} — ${student.name}` : student.name;
      loanStudentSelect.add(new Option(identifier, student.id));
    });

    if (available.books.length === 0) {
      loanBookSelect.replaceChildren(new Option("Nenhum livro disponível", ""));
      loanBookSelect.disabled = true;
    } else {
      loanBookSelect.disabled = false;
    }
    if (students.students.length === 0) {
      loanStudentSelect.replaceChildren(new Option("Nenhum aluno cadastrado", ""));
      loanStudentSelect.disabled = true;
    } else {
      loanStudentSelect.disabled = false;
    }
  } catch (error) {
    setLoanFormMessage(error.message, true);
  }
}

async function loadLoans() {
  loanListSummary.textContent = "Carregando empréstimos…";
  try {
    const result = await requestJson("/api/emprestimos");
    const rows = document.createDocumentFragment();
    result.loans.forEach((loan) => {
      const row = document.createElement("tr");
      row.append(createCell(loan.book_title));
      row.append(createCell(loan.student_name));
      row.append(createCell(formatLoanDate(loan.loan_date)));
      row.append(createCell(formatLoanDate(loan.due_date)));
      row.append(createCell(formatLoanDate(loan.return_date)));

      const statusCell = document.createElement("td");
      const statusBadge = document.createElement("span");
      statusBadge.className = `badge ${loan.status === "active" ? "badge-gold" : "badge-green"}`;
      statusBadge.textContent = loan.status === "active" ? "Em andamento" : "Devolvido";
      statusCell.append(statusBadge);
      row.append(statusCell);

      const actions = document.createElement("td");
      actions.className = "row-actions";
      if (loan.status === "active") {
        const returnButton = document.createElement("button");
        returnButton.type = "button";
        returnButton.className = "button small primary";
        returnButton.textContent = "Registrar devolução";
        returnButton.addEventListener("click", () => returnLoan(loan));
        actions.append(returnButton);
      }
      row.append(actions);
      rows.append(row);
    });
    loanList.replaceChildren(rows);
    loanListEmpty.hidden = result.loans.length > 0;
    loanListSummary.textContent = `${result.total} empréstimo(s) registrado(s).`;
  } catch (error) {
    loanList.replaceChildren();
    loanListEmpty.hidden = true;
    loanListSummary.textContent = error.message;
    loanListSummary.classList.add("error-text");
  }
}

async function returnLoan(loan) {
  if (!window.confirm(`Registrar a devolução de “${loan.book_title}”?`)) return;
  try {
    await requestJson(`/api/emprestimos/${encodeURIComponent(loan.id)}/devolver`, {
      method: "POST",
    });
    setLoanFormMessage("Devolução registrada.");
    await loadLoanOptions();
    await loadLoans();
    await loadCatalog(searchInput.value.trim());
  } catch (error) {
    setLoanFormMessage(error.message, true);
  }
}

loanForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setLoanFormMessage("");
  const formData = new FormData(loanForm);
  const loan = Object.fromEntries(formData.entries());
  try {
    const result = await requestJson("/api/emprestimos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(loan),
    });
    loanForm.reset();
    document.querySelector("#loan-date").value = new Date().toISOString().slice(0, 10);
    setLoanFormMessage(`Empréstimo de “${result.loan.book_title}” registrado.`);
    await loadLoanOptions();
    await loadLoans();
    await loadCatalog(searchInput.value.trim());
  } catch (error) {
    setLoanFormMessage(error.message, true);
  }
});

loanForm.addEventListener("reset", () => {
  window.setTimeout(() => {
    document.querySelector("#loan-date").value = new Date().toISOString().slice(0, 10);
    setLoanFormMessage("");
  }, 0);
});

function appendChatMessage(role, text, isError = false) {
  const article = document.createElement("article");
  article.className = `message ${role === "user" ? "user-message" : "assistant-message"}`;
  if (isError) article.classList.add("error-message");

  if (role !== "user") {
    const avatar = document.createElement("span");
    avatar.className = "message-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "📚";
    article.append(avatar);
  }
  const content = document.createElement("div");
  content.className = "message-content";
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  content.append(paragraph);
  article.append(content);
  chatMessages.append(article);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function setChatBusy(busy) {
  isChatBusy = busy;
  chatInput.disabled = busy;
  chatSendButton.disabled = busy;
  chatSuggestions.forEach((button) => {
    button.disabled = busy;
  });
  chatWorkflowStarters.forEach((button) => {
    button.disabled = busy;
  });
  chatWorkflowActions.querySelectorAll("button").forEach((button) => {
    button.disabled = busy;
  });
}

function normalizeChatText(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getLocalDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function setChatWorkflowActions(actions = []) {
  chatWorkflowActions.replaceChildren();
  chatWorkflowActions.hidden = actions.length === 0;
  actions.forEach(({ label, value }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.textContent = label;
    button.addEventListener("click", () => handleChatWorkflowButton(value, label));
    chatWorkflowActions.append(button);
  });
}

function askForWorkflowConfirmation() {
  if (chatWorkflow.type === "student") {
    const {
      name,
      code,
      contact,
      guardian,
      street,
      house_number: houseNumber,
      postal_code: postalCode,
      neighborhood,
    } = chatWorkflow.data;
    appendChatMessage(
      "assistant",
      `Confira a ficha cadastral:\nNome completo: ${name}\nMatrícula: ${code}\nTelefone de contato: ${contact || "não informado"}\nResponsável: ${guardian || "não informado"}\nRua: ${street || "não informada"}\nNº da casa: ${houseNumber || "não informado"}\nCEP: ${postalCode || "não informado"}\nBairro: ${neighborhood || "não informado"}\n\nOs dados estão corretos?`,
    );
  } else if (chatWorkflow.type === "return") {
    const { student, loan } = chatWorkflow.data;
    appendChatMessage(
      "assistant",
      `Confirme a devolução:\nAluno: ${student.name} — matrícula ${student.code}\nLivro: ${loan.book_title}\n\nRegistrar a devolução deste livro?`,
    );
  } else {
    const { student, book, dueDate } = chatWorkflow.data;
    appendChatMessage(
      "assistant",
      `Confira o empréstimo:\nAluno: ${student.name} — matrícula ${student.code}\nLivro: ${book.title} — ${book.author || "autoria não informada"}\nData: ${getLocalDate()}\nDevolução prevista: ${dueDate || "não informada"}\n\nOs dados estão corretos?`,
    );
  }
  chatWorkflow.step = "confirm";
  const actions = [
    { label: "Sim, confirmar e salvar", value: "confirm" },
    { label: "Não, corrigir", value: "correct" },
    { label: "Cancelar", value: "cancel" },
  ];
  if (chatWorkflow.type === "loan") {
    actions.push({ label: "Falar com bibliotecário", value: "handoff" });
  }
  setChatWorkflowActions(actions);
}

const studentAddressSteps = ["street", "house_number", "postal_code", "neighborhood"];
const studentProfileSteps = ["contact", "guardian", ...studentAddressSteps];
const studentProfilePrompts = {
  contact: "Qual é o telefone de contato do aluno ou do responsável? Se preferir não informar, escreva PULAR.",
  guardian: "Qual é o nome do responsável? Se preferir não informar, escreva PULAR.",
  street: "Qual é o nome da rua? Se preferir não informar, escreva PULAR.",
  house_number: "Qual é o número da casa? Se preferir não informar, escreva PULAR.",
  postal_code: "Qual é o CEP da rua? Informe 8 dígitos, com ou sem hífen, ou escreva PULAR.",
  neighborhood: "Qual é o bairro? Se preferir não informar, escreva PULAR.",
};
const studentProfileLimits = {
  contact: 150,
  guardian: 200,
  street: 200,
  house_number: 30,
  postal_code: 9,
  neighborhood: 120,
};

function askStudentProfileField(field, editing = false) {
  chatWorkflow.step = editing ? `edit:${field}` : field;
  appendChatMessage("assistant", studentProfilePrompts[field]);
  setChatWorkflowActions([{ label: "Pular", value: "skip" }]);
}

function askForReturnLoanSelection(editing = false) {
  const loans = chatWorkflow.data.activeLoans;
  chatWorkflow.step = editing ? "edit:returnLoan" : "return-loan";
  appendChatMessage(
    "assistant",
    `Empréstimos ativos de ${chatWorkflow.data.student.name}:\n${loans.map((loan, index) => `${index + 1}. ${loan.book_title} — emprestado em ${formatLoanDate(loan.loan_date)}`).join("\n")}\n\nDigite o número do livro que deseja devolver.`,
  );
  setChatWorkflowActions([
    { label: "Consultar com o bibliotecário", value: "consult:librarian" },
    { label: "Cancelar", value: "cancel" },
  ]);
}

function stopChatHandoffPolling() {
  window.clearInterval(chatHandoffPollTimer);
  chatHandoffPollTimer = null;
}

async function pollChatHandoff() {
  const session = chatHandoffSession;
  if (!session || session.polling || isChatBusy) return;
  session.polling = true;
  try {
    const result = await requestJson(
      `/api/chat/atendimentos/${encodeURIComponent(session.id)}`,
    );
    if (chatHandoffSession !== session) return;
    result.handoff.messages.forEach((message) => {
      if (session.seenMessageIds.has(message.id)) return;
      session.seenMessageIds.add(message.id);
      if (message.message === "Atendimento encerrado.") return;
      appendChatMessage(
        message.sender_role === "staff" ? "assistant" : "user",
        message.message,
      );
    });
    if (result.handoff.status === "closed") {
      chatHandoffSession = null;
      stopChatHandoffPolling();
      setChatWorkflowActions();
      appendChatMessage("assistant", "O atendimento com o bibliotecário foi encerrado.");
    }
  } catch (error) {
    appendChatMessage("assistant", error.message, true);
    stopChatHandoffPolling();
  } finally {
    session.polling = false;
  }
}

function startChatHandoffPolling() {
  stopChatHandoffPolling();
  chatHandoffPollTimer = window.setInterval(pollChatHandoff, 3000);
}

async function createChatHandoff(staffId) {
  const workflow = chatWorkflow;
  const result = await requestJson("/api/chat/atendimentos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      student_id: workflow.data.student.id,
      staff_id: staffId,
      book_title: workflow.data.book.title,
      message: workflow.data.handoffMessage,
    }),
  });
  const handoff = result.handoff;
  chatWorkflow = null;
  chatHandoffSession = {
    id: handoff.id,
    seenMessageIds: new Set(handoff.messages.map((message) => message.id)),
    polling: false,
  };
  setChatWorkflowActions([
    { label: "Encerrar atendimento", value: "close:handoff" },
  ]);
  appendChatMessage(
    "assistant",
    `Solicitação enviada para ${handoff.staff_name}. Telefone de contato: ${handoff.staff_phone || "não cadastrado"}. Você pode continuar conversando por aqui; a resposta aparecerá neste chat.`,
  );
  startChatHandoffPolling();
}

async function sendChatHandoffMessage(message) {
  const session = chatHandoffSession;
  if (!session) return;
  const result = await requestJson(
    `/api/chat/atendimentos/${encodeURIComponent(session.id)}/mensagens`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    },
  );
  if (chatHandoffSession === session) {
    session.seenMessageIds.add(result.message.id);
    if (!chatHandoffPollTimer) startChatHandoffPolling();
  }
}

async function loadWorkflowBooks() {
  const result = await requestJson("/api/acervo/disponiveis");
  chatWorkflow.books = result.books;
  return result.books;
}

async function startChatWorkflow(type) {
  chatWorkflow = {
    type,
    step: type === "student" ? "name" : "student-code",
    data: {},
  };
  setChatWorkflowActions();

  if (type === "student") {
    appendChatMessage("assistant", "Vamos fazer seu cadastro. Qual é seu nome completo?");
    return;
  }
  if (type === "return") {
    appendChatMessage(
      "assistant",
      "Vamos localizar o empréstimo. Informe o número de matrícula do aluno.",
    );
    return;
  }

  try {
    const books = await loadWorkflowBooks();
    if (books.length === 0) {
      chatWorkflow = null;
      appendChatMessage("assistant", "Não há livros disponíveis para empréstimo no momento.");
      setChatWorkflowActions([
        { label: "Consultar com o bibliotecário", value: "consult:librarian" },
      ]);
      return;
    }
    appendChatMessage(
      "assistant",
      "Vamos registrar um empréstimo. Primeiro, informe sua matrícula de aluno.",
    );
  } catch (error) {
    chatWorkflow = null;
    appendChatMessage("assistant", error.message, true);
  }
}

function detectChatWorkflow(message) {
  const normalized = normalizeChatText(message);
  if (/\b(devolver|devolucao|retornar|entregar livro)\b/.test(normalized)) {
    return "return";
  }
  if (/\b(emprest\w*|pegar emprestado|retirar (?:um )?livro)\b/.test(normalized)) {
    return "loan";
  }
  if (
    /\b(aluno|estudante|me cadastrar|me matricular)\b/.test(normalized)
    && /\b(cadastrar|cadastro|registrar|matricular|quero|preciso|sou)\b/.test(normalized)
  ) {
    return "student";
  }
  return null;
}

async function saveChatWorkflow() {
  const workflow = chatWorkflow;
  if (workflow.type === "student") {
    try {
      const result = await requestJson("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: workflow.data.name,
          code: workflow.data.code,
          classroom: "",
          contact: workflow.data.contact,
          guardian: workflow.data.guardian,
          street: workflow.data.street,
          house_number: workflow.data.house_number,
          postal_code: workflow.data.postal_code,
          neighborhood: workflow.data.neighborhood,
          shift: "",
        }),
      });
      chatWorkflow = null;
      setChatWorkflowActions([
        { label: "Solicitar empréstimo", value: "start:loan" },
        { label: "Devolver livro", value: "start:return" },
      ]);
      appendChatMessage(
        "assistant",
        `Cadastro salvo com sucesso para ${result.student.name}. Matrícula: ${result.student.code}.`,
      );
      await loadStudents("");
    } catch (error) {
      if (normalizeChatText(error.message).includes("matricula")) {
        workflow.step = "code";
        appendChatMessage(
          "assistant",
          "Essa matrícula já está cadastrada. Digite outra matrícula para continuar.",
          true,
        );
        setChatWorkflowActions();
        return;
      }
      throw error;
    }
    return;
  }

  if (workflow.type === "return") {
    const { student, loan } = workflow.data;
    const result = await requestJson(
      `/api/emprestimos/${encodeURIComponent(loan.id)}/devolver`,
      { method: "POST" },
    );
    chatWorkflow = null;
    setChatWorkflowActions([
      { label: "Devolver outro livro", value: "start:return" },
      { label: "Solicitar empréstimo", value: "start:loan" },
    ]);
    appendChatMessage(
      "assistant",
      `Devolução registrada. “${result.loan.book_title}” foi devolvido por ${student.name}.`,
    );
    await loadLoanOptions();
    await loadLoans();
    await loadCatalog("");
    return;
  }

  const { student, book, dueDate } = workflow.data;
  const result = await requestJson("/api/emprestimos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      livro_id: book.id,
      aluno_id: student.id,
      data_emprestimo: getLocalDate(),
      data_entrega: dueDate,
    }),
  });
  chatWorkflow = null;
  setChatWorkflowActions([
    { label: "Fazer outro empréstimo", value: "start:loan" },
  ]);
  appendChatMessage(
    "assistant",
    `Empréstimo salvo com sucesso. “${result.loan.book_title}” foi emprestado para ${student.name}.`,
  );
  await loadLoanOptions();
  await loadLoans();
  await loadCatalog("");
}

async function processChatWorkflowInput(message) {
  if (message.startsWith("start:")) {
    chatWorkflow = null;
    await startChatWorkflow(message.split(":")[1]);
    return;
  }
  if (message === "consult:librarian") {
    chatWorkflow = null;
    setChatWorkflowActions();
    appendChatMessage(
      "assistant",
      "Para consultar outro título ou confirmar a disponibilidade, procure o bibliotecário da escola. Nenhuma operação foi registrada.",
    );
    return;
  }
  if (message === "close:handoff" && chatHandoffSession) {
    const session = chatHandoffSession;
    await requestJson(
      `/api/chat/atendimentos/${encodeURIComponent(session.id)}/encerrar`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
    );
    chatHandoffSession = null;
    stopChatHandoffPolling();
    setChatWorkflowActions();
    appendChatMessage("assistant", "Atendimento encerrado. Obrigado por conversar com o bibliotecário.");
    return;
  }
  if (!chatWorkflow) {
    return;
  }

  const workflow = chatWorkflow;
  const normalized = normalizeChatText(message);
  if (message === "cancel" || /^(cancelar|cancela|desistir|sair)$/.test(normalized)) {
    chatWorkflow = null;
    setChatWorkflowActions();
    appendChatMessage("assistant", "Tudo bem. Não salvei nada; atendimento cancelado.");
    return;
  }

  if (workflow.step === "confirm") {
    if (
      message === "confirm"
      || /^(sim|s|confirmo|conforme|correto|certo|pode salvar|salvar|confirmar)\b/.test(normalized)
    ) {
      setChatWorkflowActions();
      await saveChatWorkflow();
      return;
    }
    if (message === "handoff" && workflow.type === "loan") {
      workflow.step = "handoff-message";
      appendChatMessage(
        "assistant",
        "Escreva sua dúvida sobre este empréstimo. Vou encaminhá-la ao bibliotecário cadastrado.",
      );
      setChatWorkflowActions([{ label: "Cancelar", value: "cancel" }]);
      return;
    }
    if (
      message === "correct"
      || /^(nao|n|incorreto|corrigir|quero corrigir)\b/.test(normalized)
    ) {
      workflow.step = "choose-correction";
      appendChatMessage("assistant", "Qual dado deseja corrigir? Escolha um campo ou escreva o nome dele.");
      const correctionActions = workflow.type === "student"
        ? [
            { label: "Nome", value: "edit:name" },
            { label: "Matrícula", value: "edit:code" },
            { label: "Telefone de contato", value: "edit:contact" },
            { label: "Responsável", value: "edit:guardian" },
            ...studentAddressSteps.map((field) => ({
              label: {
                street: "Rua",
                house_number: "Nº da casa",
                postal_code: "CEP",
                neighborhood: "Bairro",
              }[field],
              value: `edit:${field}`,
            })),
          ]
        : workflow.type === "return"
          ? [
              { label: "Matrícula", value: "edit:student" },
              { label: "Livro", value: "edit:returnLoan" },
            ]
        : [
            { label: "Matrícula", value: "edit:student" },
            { label: "Livro", value: "edit:book" },
            { label: "Data de devolução", value: "edit:dueDate" },
          ];
      setChatWorkflowActions(correctionActions);
      return;
    }
    appendChatMessage("assistant", "Responda SIM para confirmar, NÃO para corrigir os dados, ou CANCELAR.");
    return;
  }

  if (workflow.step === "handoff-message") {
    if (!message.trim() || message.length > 2000) {
      appendChatMessage("assistant", "Escreva uma dúvida com até 2000 caracteres.");
      return;
    }
    workflow.data.handoffMessage = message.trim();
    const result = await requestJson("/api/staff");
    const librarians = result.staff.filter((staff) =>
      normalizeChatText(staff.position || "").includes("bibliotec"),
    );
    const staffOptions = librarians.length ? librarians : result.staff;
    if (staffOptions.length === 0) {
      appendChatMessage(
        "assistant",
        "Ainda não há servidores cadastrados para receber a solicitação. Procure a equipe da biblioteca pessoalmente.",
        true,
      );
      setChatWorkflowActions([{ label: "Cancelar", value: "cancel" }]);
      return;
    }
    if (staffOptions.length === 1) {
      await createChatHandoff(staffOptions[0].id);
      return;
    }
    workflow.data.handoffStaffOptions = staffOptions;
    workflow.step = "choose-handoff-staff";
    appendChatMessage("assistant", "Escolha o bibliotecário responsável por este atendimento.");
    setChatWorkflowActions(
      staffOptions.map((staff) => ({
        label: `${staff.name}${staff.position ? ` — ${staff.position}` : ""}`,
        value: `handoff-staff:${staff.id}`,
      })),
    );
    return;
  }

  if (workflow.step === "choose-handoff-staff") {
    const staffId = message.startsWith("handoff-staff:")
      ? message.slice("handoff-staff:".length)
      : "";
    const staff = workflow.data.handoffStaffOptions.find(
      (candidate) => candidate.id === staffId,
    );
    if (!staff) {
      appendChatMessage("assistant", "Escolha um dos bibliotecários apresentados na lista.");
      return;
    }
    await createChatHandoff(staff.id);
    return;
  }

  if (workflow.step === "choose-correction") {
    const editKey = message.startsWith("edit:")
      ? message.slice(5)
      : workflow.type === "student"
        ? ({
            nome: "name",
            matricula: "code",
            telefone: "contact",
            contato: "contact",
            responsavel: "guardian",
            "nome do responsavel": "guardian",
            rua: "street",
            "numero da casa": "house_number",
            numero: "house_number",
            cep: "postal_code",
            bairro: "neighborhood",
          })[normalized]
        : workflow.type === "return"
          ? ({ matricula: "student", livro: "returnLoan" })[normalized]
          : ({ matricula: "student", livro: "book", "data de devolucao": "dueDate" })[normalized];
    const validKeys = workflow.type === "student"
      ? ["name", "code", ...studentProfileSteps]
      : workflow.type === "return"
        ? ["student", "returnLoan"]
        : ["student", "book", "dueDate"];
    if (!validKeys.includes(editKey)) {
      appendChatMessage("assistant", "Escolha um dos campos indicados ou escreva o nome dele.");
      return;
    }
    workflow.step = `edit:${editKey}`;
    setChatWorkflowActions();
    const prompts = {
      name: "Digite o nome completo corrigido.",
      code: "Digite a matrícula corrigida.",
      contact: studentProfilePrompts.contact,
      guardian: studentProfilePrompts.guardian,
      student: "Digite a matrícula correta do aluno.",
      book: "Digite o número do livro na lista ou parte do título.",
      dueDate: "Digite a nova data de devolução (AAAA-MM-DD) ou escreva PULAR.",
    };
    if (studentProfileSteps.includes(editKey)) {
      askStudentProfileField(editKey, true);
      return;
    }
    if (editKey === "returnLoan") {
      askForReturnLoanSelection(true);
      return;
    }
    if (editKey === "book") {
      const books = await loadWorkflowBooks();
      if (books.length === 0) {
        workflow.step = "choose-correction";
        appendChatMessage(
          "assistant",
          "Não há outros livros disponíveis agora. Escolha outro dado para corrigir ou escreva CANCELAR.",
          true,
        );
        setChatWorkflowActions([
          { label: "Matrícula", value: "edit:student" },
          { label: "Data de devolução", value: "edit:dueDate" },
          { label: "Cancelar", value: "cancel" },
        ]);
        return;
      }
      appendChatMessage(
        "assistant",
        `Livros disponíveis:\n${books.map((book, index) => `${index + 1}. ${book.title} — ${book.author || "autoria não informada"}`).join("\n")}\n\n${prompts[editKey]}`,
      );
      return;
    }
    appendChatMessage("assistant", prompts[editKey]);
    return;
  }

  if (workflow.step === "name" || workflow.step === "edit:name") {
    if (!message.trim() || message.length > 200) {
      appendChatMessage("assistant", "Informe um nome com até 200 caracteres.");
      return;
    }
    workflow.data.name = message.trim();
    if (workflow.step === "edit:name") {
      askForWorkflowConfirmation();
      return;
    }
    workflow.step = "code";
    setChatWorkflowActions();
    appendChatMessage("assistant", "Qual é sua matrícula escolar?");
    return;
  }
  if (workflow.step === "code" || workflow.step === "edit:code") {
    if (!message.trim() || message.length > 60) {
      appendChatMessage("assistant", "Informe uma matrícula com até 60 caracteres.");
      return;
    }
    workflow.data.code = message.trim();
    if (workflow.step === "edit:code") {
      askForWorkflowConfirmation();
      return;
    }
    askStudentProfileField("contact");
    return;
  }
  const profileStep = workflow.step.startsWith("edit:")
    ? workflow.step.slice(5)
    : workflow.step;
  if (workflow.type === "student" && studentProfileSteps.includes(profileStep)) {
    const skipped = message === "skip" || /^(pular|nao informar|nao sei)$/.test(normalized);
    let value = skipped ? "" : message.trim();
    if (!skipped && profileStep === "postal_code") {
      if (!/^[0-9\s.-]+$/.test(value)) {
        appendChatMessage("assistant", "Informe o CEP com 8 dígitos, com ou sem hífen, ou escreva PULAR.");
        return;
      }
      const digits = value.replace(/\D/g, "");
      if (digits.length !== 8) {
        appendChatMessage("assistant", "O CEP deve conter 8 dígitos. Tente novamente ou escreva PULAR.");
        return;
      }
      value = `${digits.slice(0, 5)}-${digits.slice(5)}`;
    } else if (value.length > studentProfileLimits[profileStep]) {
      appendChatMessage("assistant", `Esse campo deve ter até ${studentProfileLimits[profileStep]} caracteres. Tente novamente ou escreva PULAR.`);
      return;
    }
    workflow.data[profileStep] = value;
    if (workflow.step.startsWith("edit:")) {
      askForWorkflowConfirmation();
      return;
    }
    const nextProfileIndex = studentProfileSteps.indexOf(profileStep) + 1;
    if (nextProfileIndex < studentProfileSteps.length) {
      askStudentProfileField(studentProfileSteps[nextProfileIndex]);
    } else {
      askForWorkflowConfirmation();
    }
    return;
  }

  if (workflow.step === "student-code" || workflow.step === "edit:student") {
    if (!message.trim() || message.length > 60) {
      appendChatMessage("assistant", "Informe a matrícula cadastrada, com até 60 caracteres.");
      return;
    }
    const result = await requestJson(`/api/students?q=${encodeURIComponent(message.trim())}`);
    const student = result.students.find(
      (candidate) => candidate.code && candidate.code === message.trim(),
    );
    if (!student) {
      appendChatMessage(
        "assistant",
        "Não encontrei essa matrícula no cadastro. Confira e tente novamente ou faça seu cadastro pelo chat.",
        true,
      );
      setChatWorkflowActions([
        { label: "Cadastrar aluno", value: "start:student" },
      ]);
      return;
    }
    workflow.data.student = student;
    if (workflow.type === "return") {
      const loansResult = await requestJson("/api/emprestimos");
      workflow.data.activeLoans = loansResult.loans.filter(
        (loan) => loan.status === "active" && loan.student_id === student.id,
      );
      if (workflow.data.activeLoans.length === 0) {
        chatWorkflow = null;
        appendChatMessage(
          "assistant",
          `Não encontrei empréstimos ativos para ${student.name}. Se precisar de ajuda, consulte o bibliotecário.`,
        );
        setChatWorkflowActions([
          { label: "Tentar outra matrícula", value: "start:return" },
          { label: "Consultar com o bibliotecário", value: "consult:librarian" },
        ]);
        return;
      }
      askForReturnLoanSelection();
      return;
    }
    const availableBooks = await loadWorkflowBooks();
    if (availableBooks.length === 0) {
      chatWorkflow = null;
      appendChatMessage(
        "assistant",
        "Não há livros disponíveis para empréstimo no momento. Consulte o bibliotecário para verificar outras opções.",
      );
      setChatWorkflowActions([
        { label: "Consultar com o bibliotecário", value: "consult:librarian" },
      ]);
      return;
    }
    workflow.step = "book";
    setChatWorkflowActions([
      { label: "Consultar com o bibliotecário", value: "consult:librarian" },
    ]);
    appendChatMessage(
      "assistant",
      `Aluno localizado: ${student.name}. Estes são os livros disponíveis para empréstimo. Digite o número ou parte do título:\n${availableBooks.map((book, index) => `${index + 1}. ${book.title} — ${book.author || "autoria não informada"}`).join("\n")}`,
    );
    return;
  }

  if (workflow.step === "return-loan" || workflow.step === "edit:returnLoan") {
    const loans = workflow.data.activeLoans;
    const index = /^\d+$/.test(message.trim()) ? Number(message.trim()) - 1 : -1;
    const normalizedQuery = normalizeChatText(message);
    const matches = index >= 0
      ? (loans[index] ? [loans[index]] : [])
      : loans.filter((loan) => normalizeChatText(loan.book_title).includes(normalizedQuery));
    if (matches.length !== 1) {
      appendChatMessage(
        "assistant",
        matches.length > 1
          ? "Há mais de um empréstimo com esse título. Digite o número exato da lista."
          : "Não encontrei esse empréstimo. Digite um número da lista ou parte do título.",
        matches.length === 0,
      );
      return;
    }
    workflow.data.loan = matches[0];
    askForWorkflowConfirmation();
    return;
  }

  if (workflow.step === "book" || workflow.step === "edit:book") {
    const books = workflow.books || await loadWorkflowBooks();
    const index = /^\d+$/.test(message.trim()) ? Number(message.trim()) - 1 : -1;
    const normalizedQuery = normalizeChatText(message);
    const matches = index >= 0
      ? (books[index] ? [books[index]] : [])
      : books.filter((book) => normalizeChatText(book.title).includes(normalizedQuery));
    if (matches.length !== 1) {
      appendChatMessage(
        "assistant",
        matches.length > 1
          ? "Encontrei mais de um livro com esse nome. Digite o número exato da lista."
          : "Não encontrei esse livro disponível. Digite um número ou parte do título da lista.",
        matches.length === 0,
      );
      return;
    }
    workflow.data.book = matches[0];
    workflow.step = "dueDate";
    setChatWorkflowActions([
      { label: "Sem data prevista", value: "skip" },
    ]);
    appendChatMessage("assistant", "Qual é a data prevista para devolução? Use AAAA-MM-DD ou escolha sem data prevista.");
    return;
  }

  if (workflow.step === "dueDate" || workflow.step === "edit:dueDate") {
    const dueDate = message === "skip" || /^(pular|sem data|nao informar)$/.test(normalized)
      ? ""
      : message.trim();
    if (dueDate) {
      const parts = dueDate.split("-").map(Number);
      const parsed = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
      const valid = /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
        && parsed.getUTCFullYear() === parts[0]
        && parsed.getUTCMonth() === parts[1] - 1
        && parsed.getUTCDate() === parts[2];
      if (!valid || dueDate < getLocalDate()) {
        appendChatMessage("assistant", "Informe uma data válida igual ou posterior a hoje (AAAA-MM-DD), ou escolha sem data prevista.");
        return;
      }
    }
    workflow.data.dueDate = dueDate;
    workflow.step = "confirm";
    setChatWorkflowActions();
    askForWorkflowConfirmation();
  }
}

async function handleChatWorkflowButton(value, label) {
  if (isChatBusy) return;
  appendChatMessage("user", label);
  setChatBusy(true);
  try {
    await processChatWorkflowInput(value);
  } catch (error) {
    appendChatMessage("assistant", error.message, true);
  } finally {
    setChatBusy(false);
    chatInput.focus();
  }
}

async function submitChat(rawMessage) {
  const message = rawMessage.trim();
  if (!message || isChatBusy) return;
  appendChatMessage("user", message);
  chatInput.value = "";
  setChatBusy(true);

  try {
    if (chatWorkflow) {
      await processChatWorkflowInput(message);
      return;
    }
    if (chatHandoffSession) {
      await sendChatHandoffMessage(message);
      return;
    }
    const workflowType = detectChatWorkflow(message);
    if (workflowType) {
      await startChatWorkflow(workflowType);
      return;
    }
    const result = await requestJson("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    appendChatMessage("assistant", result.reply);
  } catch (error) {
    appendChatMessage("assistant", error.message, true);
  } finally {
    setChatBusy(false);
    chatInput.focus();
  }
}

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  submitChat(chatInput.value);
});

chatSuggestions.forEach((button) => {
  button.addEventListener("click", () => submitChat(button.dataset.chatPrompt || ""));
});

chatWorkflowStarters.forEach((button) => {
  button.addEventListener("click", () => handleChatWorkflowButton(
    `start:${button.dataset.chatWorkflow}`,
    button.textContent,
  ));
});

document.querySelector("#chat-catalog-search-toggle").addEventListener("click", () => {
  chatCatalogSearchForm.hidden = !chatCatalogSearchForm.hidden;
  if (!chatCatalogSearchForm.hidden) chatCatalogAuthorInput.focus();
});

function formatChatBookResult(book) {
  const dueDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(book.due_date || "");
  const dueDate = dueDateMatch
    ? `${dueDateMatch[3]}/${dueDateMatch[2]}/${dueDateMatch[1]}`
    : "";
  const status = book.status === "available"
    ? "Disponível"
    : dueDate
      ? `Emprestado até ${dueDate}`
      : "Emprestado; previsão de devolução não informada";
  const classification = [book.cdd && `CDD ${book.cdd}`, book.cdu && `CDU ${book.cdu}`]
    .filter(Boolean)
    .join(" / ");
  const details = [
    book.secondary_responsibility && `Responsabilidade secundária: ${book.secondary_responsibility}`,
    book.edition && `Edição: ${book.edition}`,
    book.publication_place && `Local de publicação: ${book.publication_place}`,
    book.publisher && `Editora: ${book.publisher}`,
    book.publication_year && `Ano: ${book.publication_year}`,
    book.physical_description && `Descrição física: ${book.physical_description}`,
    book.tombo && `Tombo: ${book.tombo}`,
    book.isbn && `ISBN: ${book.isbn}`,
    classification,
    book.subject && `Assunto: ${book.subject}`,
    book.location && `Localização: ${book.location}`,
    `Situação: ${status}`,
  ].filter(Boolean);
  return `• ${book.title} — ${book.author || "Autoria não informada"}\n  ${details.join(" | ")}`;
}

chatCatalogSearchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const author = chatCatalogAuthorInput.value.trim();
  if (!author) return;

  appendChatMessage("user", `Buscar autor: ${author}`);
  chatCatalogSearchButton.disabled = true;
  chatCatalogSearchButton.textContent = "Buscando...";
  try {
    const result = await requestJson(
      `/api/chat/acervo?autor=${encodeURIComponent(author)}`,
    );
    if (!result.total) {
      appendChatMessage("assistant", `Não encontrei livros de “${author}” no acervo cadastrado.`);
      return;
    }

    const books = result.books.map(formatChatBookResult).join("\n");
    const cappedNotice = result.total > result.books.length
      ? `\n\nExibindo ${result.books.length} de ${result.total} resultados.`
      : "";
    appendChatMessage(
      "assistant",
      `Encontrei ${result.total} livro(s) de “${author}” nos dados do acervo:\n\n${books}${cappedNotice}`,
    );
    chatCatalogAuthorInput.value = "";
  } catch (error) {
    appendChatMessage("assistant", error.message, true);
  } finally {
    chatCatalogSearchButton.disabled = false;
    chatCatalogSearchButton.textContent = "Buscar";
    chatCatalogAuthorInput.focus();
  }
});

async function checkHealth() {
  const catalogStatus = document.querySelector("#catalog-status");
  const classifierStatus = document.querySelector("#classifier-status");
  try {
    const result = await requestJson("/api/health");
    catalogStatus.textContent = "Catálogo local conectado";
    catalogStatus.dataset.state = result.catalog === "ready" ? "ready" : "error";
    const labels = {
      ready: "Ollama conectado",
      model_missing: "Modelo Ollama ausente",
      unavailable: "Ollama indisponível",
    };
    classifierStatus.textContent = labels[result.classifier] || "Ollama indisponível";
    classifierStatus.dataset.state = result.classifier === "ready" ? "ready" : "error";
  } catch (error) {
    catalogStatus.textContent = "Catálogo indisponível";
    catalogStatus.dataset.state = "error";
    classifierStatus.textContent = error.message;
    classifierStatus.dataset.state = "error";
  }
}

async function initializeStaffSession() {
  try {
    const result = await requestJson("/api/auth/me");
    const nameElement = document.querySelector("#staff-session-name");
    if (nameElement) nameElement.textContent = result.staff.name;
  } catch (error) {
    window.location.replace("/login");
  }
}

document.querySelector("#logout-button")?.addEventListener("click", async () => {
  try {
    await requestJson("/api/auth/logout", { method: "POST" });
  } finally {
    window.location.replace("/login");
  }
});

initializeStaffSession();
loadCatalog("");
loadStudents("");
loadStaff("");
loadLoanOptions();
loadLoans();
document.querySelector("#loan-date").value = new Date().toISOString().slice(0, 10);
checkHealth();
