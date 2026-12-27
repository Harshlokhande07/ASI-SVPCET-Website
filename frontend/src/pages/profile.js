import { $, apiFetch, apiJson, authError, escapeHtml, state } from "../state.js";

function statusBadge(status) {
  const normalized = String(status || "pending").toLowerCase();
  const label = normalized[0].toUpperCase() + normalized.slice(1);
  return `<span class="profile-badge profile-badge-${escapeHtml(normalized)}">${escapeHtml(label)}</span>`;
}

function profileMarkup(profile) {
  const rows = [
    ["Full Name", profile.fullName || "—"],
    ["Username", profile.username || "—"],
    ["Email", profile.email || "—"],
    ["Role", profile.role === "admin" ? "Administrator" : "Member"],
    ["Membership Payment", statusBadge(profile.paymentStatus)],
    ["Enrollment Number", profile.enrollmentNumber || "—"],
    ["Department", profile.department || "—"],
    ["Year of Study", profile.yearOfStudy || "—"],
    ["College", profile.college || "—"],
    ["Phone", profile.phone || "—"],
    ["Date of Birth", profile.dob || "—"],
    ["Joined", profile.createdAt ? profile.createdAt.slice(0, 10) : "—"],
  ];

  return `<div class="profile-grid">${rows
    .map(
      ([label, value], index) =>
        `<div class="profile-item"><span class="profile-label">${escapeHtml(label)}</span><div class="profile-value">${index === 4 ? value : escapeHtml(value)}</div></div>`
    )
    .join("")}</div>
    ${profile.address ? `<div class="profile-block"><span class="profile-label">Address</span><p>${escapeHtml(profile.address)}</p></div>` : ""}
    ${profile.whyJoin ? `<div class="profile-block"><span class="profile-label">Why You Joined ASI</span><p>${escapeHtml(profile.whyJoin)}</p></div>` : ""}`;
}

export function renderProfile() {
  if (!state.currentUser) {
    return `<section><div class="w"><div class="c profile-empty"><h2>Member Sign In Required</h2><p class="sub">Sign in with your username or email to view your ASI SVPCET profile and membership status.</p><button class="btn" type="button" onclick="openLogin()">Sign In</button></div></div></section>`;
  }
  return `<section class="profile-section"><div class="w">
    <div class="profile-header">
      <div>
        <span class="about-eyebrow">ASI Member Account</span>
        <h2>My Profile</h2>
        <p class="sub">Your personal details and chapter membership status.</p>
      </div>
      <div class="profile-actions">
        <button class="btn o" type="button" onclick="loadMemberProfile()">Refresh</button>
        <button class="btn o" type="button" onclick="logoutUser()">Logout</button>
      </div>
    </div>
    <p id="profileMessage" class="admin-note" aria-live="polite">${state.memberProfile ? "" : "Loading your profile…"}</p>
    <div id="profileCard" class="c profile-card">${state.memberProfile ? profileMarkup(state.memberProfile) : ""}</div>
  </div></section>`;
}

export async function loadMemberProfile() {
  const card = $("#profileCard");
  const message = $("#profileMessage");
  if (!card || !message || !state.currentUser) return;
  message.classList.remove("error");
  if (!state.memberProfile) message.textContent = "Loading your profile…";
  try {
    const response = await apiFetch("/api/profile");
    if (response.status === 401) {
      state.currentUser = null;
      state.adminSession = false;
      state.memberProfile = null;
      window.dispatchEvent(new CustomEvent("asi:session-expired"));
      return;
    }
    const result = await apiJson(response);
    state.memberProfile = result.profile;
    card.innerHTML = profileMarkup(result.profile);
    message.textContent = "";
  } catch (error) {
    message.textContent = authError(error);
    message.classList.add("error");
  }
}
