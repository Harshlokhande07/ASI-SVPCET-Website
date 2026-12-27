import {
  state,
  $,
  apiFetch,
  apiJson,
  authError,
  loadCommittee,
  loadJournalEvents,
  loadTrainEvents,
  syncEventTrainSpacing,
} from "./state.js";
import { loadFooterSettings } from "./footer.js";
import { renderHome, stepMission } from "./pages/home.js";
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
  deleteGalleryPhoto,
  editAlbum,
  resetAlbumForm,
} from "./pages/gallery.js";
import { renderCommittee } from "./pages/committee.js";
import { renderJoin } from "./pages/join.js";
import { renderProfile, loadMemberProfile } from "./pages/profile.js";
import { renderAdmin, loadAdminMembers, updateMemberPayment } from "./pages/admin.js";
import { loadAdminFooter, saveFooterSettings } from "./pages/admin-footer.js";
import {
  deleteCommitteeMember,
  editCommitteeMember,
  loadAdminCommittee,
  resetCommitteeMemberForm,
  saveCommitteeMember,
} from "./pages/admin-committee.js";
import {
  deleteJournalEvent,
  deleteTrainEvent,
  editJournalEvent,
  editTrainEvent,
  loadAdminContent,
  resetJournalEvent,
  resetTrainEvent,
  saveJournalEvent,
  saveTrainEvent,
} from "./pages/admin-content.js";

const P = {
  home: renderHome,
  events: renderEvents,
  gallery: renderGallery,
  committee: renderCommittee,
  join: renderJoin,
  profile: renderProfile,
  admin: renderAdmin,
};

const signupForm = $("#signupForm");
const signupPassword = signupForm.elements.password;
const signupConfirmation = signupForm.elements.confirmPassword;
const passwordMatchMessage = $("#passwordMatchMessage");

signupForm.addEventListener("input", (event) => {
  if (!["password", "confirmPassword"].includes(event.target.name)) return;
  const mismatch = signupConfirmation.value && signupPassword.value !== signupConfirmation.value;
  signupConfirmation.setCustomValidity(mismatch ? "Passwords must match exactly." : "");
  passwordMatchMessage.textContent = mismatch
    ? "Passwords do not match."
    : signupConfirmation.value
      ? "Passwords match."
      : "";
  passwordMatchMessage.classList.toggle("is-valid", Boolean(signupConfirmation.value) && !mismatch);
});

export function render() {
  if (state.currentUser && location.hash === "#join") {
    history.replaceState(null, "", "#home");
  }
  const p = location.hash.slice(1) || "home";
  const k = P[p] ? p : "home";
  $("#app").innerHTML = P[k]();
  if (k === "admin" && state.adminSession) {
    loadAdminMembers();
    loadAdminContent();
    loadAdminCommittee();
    loadAdminFooter();
  } else if (k === "profile" && state.currentUser) {
    loadMemberProfile();
  }
  syncEventTrainSpacing();
  if (k === "events") initEventsObserver();
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.dataset.p === k));
  $("#joinNav").hidden = Boolean(state.currentUser);
  $("#joinFooter").hidden = Boolean(state.currentUser);
  $("#nav").classList.remove("open");
  $("#menu").setAttribute("aria-expanded", "false");
  scrollTo(0, 0);
}

async function checkSession() {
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
  button.hidden = false;
  button.style.display = "";
  button.textContent = state.currentUser
    ? state.currentUser.role === "admin"
      ? "Admin Logout"
      : "Member Logout"
    : "Login";
  $("#adminNav").hidden = !state.adminSession;
  $("#profileNav").hidden = !state.currentUser || state.adminSession;
  $("#joinNav").hidden = Boolean(state.currentUser);
  $("#joinFooter").hidden = Boolean(state.currentUser);
}

function togglePasswordVisibility(inputId, button) {
  const input = document.getElementById(inputId);
  if (!input || !button) return;
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  button.textContent = show ? "Hide" : "Show";
  button.setAttribute("aria-label", show ? "Hide password" : "Show password");
  button.setAttribute("aria-pressed", String(show));
}

function showLogin() {
  $("#lt").textContent = "Login";
  $("#loginForm").style.display = "grid";
  $("#signupForm").style.display = "none";
  $("#loginError").textContent = "";
  $("#signupError").textContent = "";
}

function showSignup() {
  $("#lt").textContent = "Create Member Account";
  $("#loginForm").style.display = "none";
  $("#signupForm").style.display = "grid";
  $("#loginError").textContent = "";
  $("#signupError").textContent = "";
}

function openSignup() {
  showSignup();
  $("#lm").classList.add("on");
}

function closeM() {
  $("#lm").classList.remove("on");
  showLogin();
}

function openLogin() {
  showLogin();
  $("#lm").classList.add("on");
}

async function doLogin(e) {
  e.preventDefault();
  const error = $("#loginError");
  const submitBtn = $("#loginSubmitBtn");
  error.textContent = "";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Signing in...";
  }
  try {
    const result = await apiJson(
      await apiFetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: $("#lu").value, password: $("#lp").value }),
      })
    );
    state.currentUser = result.user;
    state.adminSession = state.currentUser.role === "admin";
    state.memberProfile = null;
    updateLoginButton();
    e.target.reset();
    closeM();
    if (state.adminSession) location.hash = "#admin";
    else location.hash = "#profile";
    await loadGallery();
    render();
  } catch (x) {
    error.textContent = authError(x);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In";
    }
  }
  return false;
}

async function doSignup(e) {
  e.preventDefault();
  const error = $("#signupError");
  error.textContent = "";
  if (signupPassword.value !== signupConfirmation.value) {
    error.textContent = "Password and Confirm Password must match exactly.";
    return false;
  }
  try {
    const result = await apiJson(
      await apiFetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
      })
    );
    state.currentUser = result.user;
    state.adminSession = false;
    updateLoginButton();
    e.target.reset();
    closeM();
    location.hash = "#home";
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
    state.memberProfile = null;
    updateLoginButton();
    if (["#gallery", "#admin", "#profile"].includes(location.hash)) {
      location.hash = "#home";
    }
    render();
  } catch (error) {
    state.galleryError = authError(error);
    if (location.hash === "#gallery") render();
  }
}

window.addEventListener("asi:session-expired", () => {
  state.currentUser = null;
  state.adminSession = false;
  state.memberProfile = null;
  updateLoginButton();
  if (["#admin", "#profile"].includes(location.hash)) {
    location.hash = "#home";
  }
  render();
  openLogin();
});

Object.assign(window, {
  showLogin,
  showSignup,
  openSignup,
  openLogin,
  closeM,
  doLogin,
  doSignup,
  logoutUser,
  togglePasswordVisibility,
  loadMemberProfile,
  openAlbum,
  closeG,
  gs,
  selectGalleryPhoto,
  addAlbum: (e) => addAlbum(e, render),
  deleteAlbum: (id) => deleteAlbum(id, render),
  deleteGalleryPhoto: (albumId, photoId) => deleteGalleryPhoto(albumId, photoId, render),
  editAlbum,
  resetAlbumForm,
  setGalleryFilter: (t) => {
    state.gf = t;
    render();
  },
  ejSetCategory,
  openEventModal,
  closeEventModal,
  stepMission,
  loadAdminMembers,
  loadAdminFooter,
  saveFooterSettings,
  updateMemberPayment,
  editJournalEvent,
  resetJournalEvent,
  saveJournalEvent: (event) => saveJournalEvent(event, render),
  deleteJournalEvent: (id) => deleteJournalEvent(id, render),
  editTrainEvent,
  resetTrainEvent,
  saveTrainEvent: (event) => saveTrainEvent(event, render),
  deleteTrainEvent: (id) => deleteTrainEvent(id, render),
  editCommitteeMember,
  resetCommitteeMemberForm,
  saveCommitteeMember: (event) => saveCommitteeMember(event, render),
  deleteCommitteeMember: (id) => deleteCommitteeMember(id, render),
});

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
  openLogin();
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
  await Promise.all([
    loadGallery(),
    loadCommittee(),
    loadFooterSettings(),
    loadJournalEvents(),
    loadTrainEvents(),
    checkSession(),
  ]);
  updateLoginButton();
  render();
}

render();
initialize();
