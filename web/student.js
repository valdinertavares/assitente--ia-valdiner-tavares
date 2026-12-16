const messages = document.querySelector("#student-chat-messages");
const chatForm = document.querySelector("#student-chat-form");
const chatInput = document.querySelector("#student-chat-input");
const chatSendButton = document.querySelector("#student-chat-send");
const catalogSearchForm = document.querySelector("#student-catalog-search-form");
const catalogSearchField = document.querySelector("#student-search-field");
const catalogSearchInput = document.querySelector("#student-search-query");
const resultsSection = document.querySelector("#student-book-results");
const requestForm = document.querySelector("#student-request-form");
const requestMessage = document.querySelector("#student-request-message");
const requestSubmit = document.querySelector("#student-request-submit");
const loanDateField = document.querySelector("#student-loan-date-field");
const dueDateField = document.querySelector("#student-due-date-field");
let requestType = "loan";
let handoffId = null;
let seenMessageIds = new Set();
let handoffTimer = null;

document.querySelector("#student-logout-button")?.addEventListener("click", async () => {
  await fetch("/api/auth/student/logout", { method: "POST" }).catch(() => {});
  window.location.replace("/login");
});

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("O servidor retornou uma resposta inválida.");
  }
  if (!response.ok) throw new Error(result.error || "A solicitação não foi concluída.");
  return result;
}

function appendMessage(role, text, isError = false) {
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
  messages.append(article);
  messages.scrollTop = messages.scrollHeight;
}

function localDate(value = new Date()) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDueDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

function openRequest(type, title = "") {
  requestType = type;
  requestForm.hidden = false;
  document.querySelector("#student-request-title").textContent =
    type === "loan" ? "Solicitar empréstimo" : "Solicitar devolução";
  loanDateField.hidden = type !== "loan";
  dueDateField.hidden = type !== "loan";
  document.querySelector("#student-loan-date").required = type === "loan";
  document.querySelector("#student-due-date").required = false;
  document.querySelector("#student-book-title").value = title;
  if (!document.querySelector("#student-loan-date").value) {
    document.querySelector("#student-loan-date").value = localDate();
  }
  if (!document.querySelector("#student-due-date").value) {
    const due = new Date();
    due.setDate(due.getDate() + 7);
    document.querySelector("#student-due-date").value = localDate(due);
  }
  requestMessage.textContent = "";
  requestMessage.classList.remove("error-text");
  requestForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    chatInput.value = button.dataset.prompt;
    chatForm.requestSubmit();
  });
});

document.querySelectorAll("[data-request]").forEach((button) => {
  button.addEventListener("click", () => openRequest(button.dataset.request));
});

document.querySelector("#student-catalog-search-toggle").addEventListener("click", () => {
  catalogSearchForm.hidden = !catalogSearchForm.hidden;
  if (!catalogSearchForm.hidden) catalogSearchInput.focus();
});

function renderBooks(books, searchField) {
  resultsSection.replaceChildren();
  resultsSection.hidden = books.length === 0;
  if (books.length === 0) {
    const searchLabel = searchField === "autor" ? "autor" : "título";
    appendMessage("assistant", `Não encontrei livros com esse ${searchLabel} no acervo.`);
    return;
  }
  const heading = document.createElement("h3");
  heading.textContent = `${books.length} livro(s) encontrado(s) no acervo`;
  resultsSection.append(heading);
  books.forEach((book) => {
    const card = document.createElement("article");
    card.className = "student-book-card";
    const title = document.createElement("h4");
    title.textContent = book.title;
    const detail = document.createElement("p");
    detail.textContent = [
      book.author,
      book.publisher,
      book.publication_year,
      book.subject,
    ].filter(Boolean).join(" • ");
    const status = document.createElement("p");
    status.className = "student-book-status";
    const dueDate = formatDueDate(book.due_date);
    if (book.status === "loaned") {
      status.textContent = dueDate
        ? `Emprestado até ${dueDate}.`
        : "Emprestado; data prevista de devolução não informada.";
    } else {
      status.textContent = "Disponível para empréstimo.";
      const select = document.createElement("button");
      select.type = "button";
      select.className = "button small primary";
      select.textContent = "Solicitar este livro";
      select.addEventListener("click", () => openRequest("loan", book.title));
      card.append(title, detail, status, select);
      resultsSection.append(card);
      return;
    }
    card.append(title, detail, status);
    resultsSection.append(card);
  });
}

catalogSearchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = catalogSearchInput.value.trim();
  try {
    const result = await requestJson(
      `/api/acervo/publico?q=${encodeURIComponent(query)}&campo=${encodeURIComponent(catalogSearchField.value)}`,
    );
    renderBooks(result.books, catalogSearchField.value);
  } catch (error) {
    appendMessage("assistant", error.message, true);
  }
});

requestForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  requestMessage.textContent = "";
  requestMessage.classList.remove("error-text");
  requestSubmit.disabled = true;
  const data = Object.fromEntries(new FormData(requestForm).entries());
  data.request_type = requestType;
  try {
    const result = await requestJson("/api/chat/solicitacoes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    handoffId = result.handoff.id;
    seenMessageIds = new Set((result.handoff.messages || []).map((message) => message.id));
    appendMessage(
      "assistant",
      `Sua solicitação foi encaminhada à biblioteca. Ela só será efetivada após a confirmação de um servidor. O acompanhamento ficará neste chat.`,
    );
    requestForm.hidden = true;
    startHandoffPolling();
  } catch (error) {
    requestMessage.textContent = error.message;
    requestMessage.classList.add("error-text");
  } finally {
    requestSubmit.disabled = false;
  }
});

document.querySelector("#student-request-cancel").addEventListener("click", () => {
  requestForm.reset();
  requestForm.hidden = true;
});

async function sendMessage(message) {
  if (handoffId) {
    const result = await requestJson(
      `/api/chat/atendimentos/${encodeURIComponent(handoffId)}/mensagens`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      },
    );
    seenMessageIds.add(result.message.id);
    return;
  }
  const result = await requestJson("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  appendMessage("assistant", result.reply);
}

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;
  appendMessage("user", message);
  chatInput.value = "";
  chatSendButton.disabled = true;
  try {
    await sendMessage(message);
  } catch (error) {
    appendMessage("assistant", error.message, true);
  } finally {
    chatSendButton.disabled = false;
    chatInput.focus();
  }
});

async function pollHandoff() {
  if (!handoffId) return;
  try {
    const result = await requestJson(
      `/api/chat/atendimentos/${encodeURIComponent(handoffId)}`,
    );
    result.handoff.messages.forEach((message) => {
      if (seenMessageIds.has(message.id)) return;
      seenMessageIds.add(message.id);
      if (message.message !== "Atendimento encerrado.") {
        appendMessage(message.sender_role === "staff" ? "assistant" : "user", message.message);
      }
    });
    if (result.handoff.status === "closed") {
      window.clearInterval(handoffTimer);
      handoffTimer = null;
      handoffId = null;
      appendMessage("assistant", "O atendimento da biblioteca foi encerrado.");
    }
  } catch (error) {
    window.clearInterval(handoffTimer);
    handoffTimer = null;
    appendMessage("assistant", error.message, true);
  }
}

function startHandoffPolling() {
  window.clearInterval(handoffTimer);
  handoffTimer = window.setInterval(pollHandoff, 3000);
  pollHandoff();
}
