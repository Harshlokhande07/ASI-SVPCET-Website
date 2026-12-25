import {
  state,
  STATIC_DEMO,
  $,
  apiFetch,
  apiJson,
  authError,
  syncEventTrainSpacing,
  setTheme,
} from "./state.js";
import { renderHome } from "./pages/home.js";
import {
  renderEvents,
  ejSetCategory,
  openEventModal,
  closeEventModal,
  initEventsObserver,
} from "./pages/events.js";
import {
  renderGallery,
  loadGallery,
  openAlbum,
  closeG,
  gs,
  selectGalleryPhoto,
  addAlbum,
  deleteAlbum,
} from "./pages/gallery.js";
import { renderCommittee } from "./pages/committee.js";
import { renderJoin, reg } from "./pages/join.js";

const P = {
  home: renderHome,
  events: renderEvents,
  gallery: renderGallery,
  committee: renderCommittee,
  join: renderJoin,
};

export function render() {
  const p = location.hash.slice(1) || "home";
  const k = P[p] ? p : "home";
  $("#app").innerHTML = P[k]();
  syncEventTrainSpacing();
  if (k === "events") initEventsObserver();
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.dataset.p === k));
  $("#nav").classList.remove("open");
  $("#menu").setAttribute("aria-expanded", "false");
  scrollTo(0, 0);
}

async function checkSession() {
  if (STATIC_DEMO) {
    state.currentUser = null;
    state.adminSession = false;
    return;
  }
  try {
    const result = await apiJson(await apiFetch("/api/session"));
    state.currentUser = result.user || null;
    state.adminSession = state.currentUser?.role === "admin";
  } catch {
    state.currentUser = null;
    state.adminSession = false;
  }
}

function updateLoginButton() {
  const button = $("#loginBtn");
  button.hidden = STATIC_DEMO;
  button.style.display = STATIC_DEMO ? "none" : "";
  button.textContent = state.currentUser
    ? state.currentUser.role === "admin"
      ? "Admin Logout"
      : "Member Logout"
    : "Login";
}

function showLogin() {
  $("#lt").textContent = "Login";
  $("#loginForm").style.display = "grid";
  $("#signupForm").style.display = "none";
  $("#loginError").textContent = "";
  $("#signupError").textContent = "";
}

function showSignup() {
  $("#lt").textContent = "Create Account";
  $("#loginForm").style.display = "none";
  $("#signupForm").style.display = "grid";
  $("#loginError").textContent = "";
  $("#signupError").textContent = "";
}

function closeM() {
  $("#lm").classList.remove("on");
  showLogin();
}

async function doLogin(e) {
  e.preventDefault();
  const error = $("#loginError");
  error.textContent = "";
  try {
    const result = await apiJson(
      await apiFetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: $("#lu").value, password: $("#lp").value }),
      })
    );
    state.currentUser = result.user;
    state.adminSession = state.currentUser.role === "admin";
    updateLoginButton();
    e.target.reset();
    closeM();
    await loadGallery();
    render();
  } catch (x) {
    error.textContent = authError(x);
  }
  return false;
}

async function doSignup(e) {
  e.preventDefault();
  const error = $("#signupError");
  error.textContent = "";
  try {
    const result = await apiJson(
      await apiFetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: $("#suEmail").value,
          username: $("#suUsername").value,
          password: $("#suPassword").value,
          confirmPassword: $("#suConfirm").value,
        }),
      })
    );
    state.currentUser = result.user;
    state.adminSession = false;
    updateLoginButton();
    e.target.reset();
    closeM();
    await loadGallery();
    render();
  } catch (x) {
    error.textContent = authError(x);
  }
  return false;
}

async function logoutUser() {
  try {
    await apiJson(await apiFetch("/api/logout", { method: "POST" }));
    state.currentUser = null;
    state.adminSession = false;
    updateLoginButton();
    if (location.hash === "#gallery") render();
  } catch (error) {
    state.galleryError = authError(error);
    if (location.hash === "#gallery") render();
  }
}

Object.assign(window, {
  setTheme,
  showLogin,
  showSignup,
  closeM,
  doLogin,
  doSignup,
  openAlbum,
  closeG,
  gs,
  selectGalleryPhoto,
  addAlbum: (e) => addAlbum(e, render),
  deleteAlbum: (id) => deleteAlbum(id, render),
  setGalleryFilter: (t) => {
    state.gf = t;
    render();
  },
  ejSetCategory,
  openEventModal,
  closeEventModal,
  reg,
});

try {
  const savedTheme = localStorage.getItem("asiTheme");
  if (savedTheme) setTheme(savedTheme);
} catch {}

window.addEventListener("resize", syncEventTrainSpacing, { passive: true });
addEventListener("hashchange", render);

$("#menu").onclick = () => {
  const open = $("#nav").classList.toggle("open");
  $("#menu").setAttribute("aria-expanded", String(open));
};

$("#loginBtn").onclick = () => {
  if (state.currentUser) {
    logoutUser();
    return;
  }
  showLogin();
  $("#lm").classList.add("on");
};

document.addEventListener("keydown", (event) => {
  const lm = $("#lm");
  if (lm.classList.contains("on") && event.key === "Escape") {
    event.preventDefault();
    closeM();
    return;
  }
  const em = $("#em");
  if (em && em.classList.contains("on")) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeEventModal();
      return;
    }
    if (event.key === "Tab") {
      const focusable = Array.from(
        em.querySelectorAll("a[href],button:not([disabled]):not([hidden])")
      ).filter((el) => el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    return;
  }
  const modal = $("#gm");
  if (!modal.classList.contains("on")) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeG();
    return;
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    gs(-1);
    return;
  }
  if (event.key === "ArrowRight") {
    event.preventDefault();
    gs(1);
    return;
  }
  if (event.key === "Tab") {
    const focusable = Array.from(
      modal.querySelectorAll("button:not([disabled]):not([hidden])")
    ).filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

$("#gp").addEventListener(
  "touchstart",
  (event) => {
    state.galleryTouchStartX = event.changedTouches[0].clientX;
  },
  { passive: true }
);
$("#gp").addEventListener(
  "touchend",
  (event) => {
    if (state.galleryTouchStartX === null) return;
    const distance = event.changedTouches[0].clientX - state.galleryTouchStartX;
    state.galleryTouchStartX = null;
    if (Math.abs(distance) > 45) gs(distance < 0 ? 1 : -1);
  },
  { passive: true }
);
$("#gp").addEventListener(
  "touchcancel",
  () => {
    state.galleryTouchStartX = null;
  },
  { passive: true }
);

async function initialize() {
  await Promise.all([loadGallery(), checkSession()]);
  updateLoginButton();
  render();
}

render();
initialize();
