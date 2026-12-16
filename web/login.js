const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const loginButton = document.querySelector("#login-button");
const registerForm = document.querySelector("#register-form");
const registerMessage = document.querySelector("#register-message");
const registerButton = document.querySelector("#register-button");
const resetForm = document.querySelector("#reset-form");
const resetMessage = document.querySelector("#reset-message");
const resetButton = document.querySelector("#reset-button");
const roleChoice = document.querySelector("#role-choice");
const studentLoginForm = document.querySelector("#student-login-form");
const studentRegisterForm = document.querySelector("#student-register-form");

function showOnly(element) {
  for (const form of [
    loginForm,
    registerForm,
    resetForm,
    studentLoginForm,
    studentRegisterForm,
  ]) {
    form.hidden = form !== element;
  }
  roleChoice.hidden = true;
  document.querySelector("#show-register-button").hidden = true;
  document.querySelector("#show-reset-button").hidden = true;
}

document.querySelector("#choose-server-button").addEventListener("click", () => {
  showOnly(loginForm);
  document.querySelector("#show-register-button").hidden = false;
  document.querySelector("#show-reset-button").hidden = false;
  document.querySelector("#login-cpf").focus();
});

document.querySelector("#choose-student-button").addEventListener("click", () => {
  showOnly(studentLoginForm);
  document.querySelector("#student-login-code").focus();
});

document.querySelector("#show-student-register-button").addEventListener("click", () => {
  showOnly(studentRegisterForm);
  document.querySelector("#student-register-name").focus();
});

document.querySelector("#student-login-back-button").addEventListener("click", () => {
  roleChoice.hidden = false;
  studentLoginForm.hidden = true;
});

document.querySelector("#student-register-back-button").addEventListener("click", () => {
  showOnly(studentLoginForm);
});

document.querySelector("#show-register-button").addEventListener("click", () => {
  loginForm.hidden = true;
  document.querySelector("#show-register-button").hidden = true;
  document.querySelector("#show-reset-button").hidden = true;
  registerForm.hidden = false;
  document.querySelector("#register-name").focus();
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  registerMessage.textContent = "";
  registerButton.disabled = true;
  try {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: document.querySelector("#register-name").value,
        registration: document.querySelector("#register-registration").value,
        cpf: document.querySelector("#register-cpf").value,
        password: document.querySelector("#register-password").value,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Não foi possível cadastrar o usuário.");
    window.location.replace("/");
  } catch (error) {
    registerMessage.textContent = error.message;
    registerMessage.classList.add("error-text");
  } finally {
    registerButton.disabled = false;
  }
});

document.querySelector("#show-login-button").addEventListener("click", () => {
  registerForm.hidden = true;
  loginForm.hidden = false;
  document.querySelector("#show-register-button").hidden = false;
  document.querySelector("#show-reset-button").hidden = false;
  document.querySelector("#login-cpf").focus();
});

document.querySelector("#show-reset-button").addEventListener("click", () => {
  loginForm.hidden = true;
  document.querySelector("#show-register-button").hidden = true;
  document.querySelector("#show-reset-button").hidden = true;
  resetForm.hidden = false;
  document.querySelector("#reset-cpf").focus();
});

document.querySelector("#reset-back-button").addEventListener("click", () => {
  resetForm.hidden = true;
  loginForm.hidden = false;
  document.querySelector("#show-register-button").hidden = false;
  document.querySelector("#show-reset-button").hidden = false;
  document.querySelector("#login-cpf").focus();
});

resetForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  resetMessage.textContent = "";
  resetButton.disabled = true;
  try {
    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cpf: document.querySelector("#reset-cpf").value,
        registration: document.querySelector("#reset-registration").value,
        password: document.querySelector("#reset-password").value,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Não foi possível cadastrar a nova senha.");
    resetMessage.textContent = "Nova senha cadastrada. Agora você pode entrar.";
    resetMessage.classList.remove("error-text");
    resetForm.reset();
  } catch (error) {
    resetMessage.textContent = error.message;
    resetMessage.classList.add("error-text");
  } finally {
    resetButton.disabled = false;
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.textContent = "";
  loginButton.disabled = true;
  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cpf: document.querySelector("#login-cpf").value,
        password: document.querySelector("#login-password").value,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Não foi possível fazer login.");
    window.location.replace("/");
  } catch (error) {
    loginMessage.textContent = error.message;
    loginMessage.classList.add("error-text");
  } finally {
    loginButton.disabled = false;
  }
});

studentLoginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = document.querySelector("#student-login-message");
  const button = document.querySelector("#student-login-button");
  message.textContent = "";
  button.disabled = true;
  try {
    const response = await fetch("/api/auth/student/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: document.querySelector("#student-login-code").value,
        password: document.querySelector("#student-login-password").value,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Não foi possível entrar.");
    window.location.replace("/aluno");
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("error-text");
  } finally {
    button.disabled = false;
  }
});

studentRegisterForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = document.querySelector("#student-register-message");
  const button = document.querySelector("#student-register-button");
  message.textContent = "";
  button.disabled = true;
  try {
    const response = await fetch("/api/auth/student/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: document.querySelector("#student-register-name").value,
        code: document.querySelector("#student-register-code").value,
        classroom: document.querySelector("#student-register-classroom").value,
        password: document.querySelector("#student-register-password").value,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Não foi possível cadastrar o aluno.");
    window.location.replace("/aluno");
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("error-text");
  } finally {
    button.disabled = false;
  }
});
