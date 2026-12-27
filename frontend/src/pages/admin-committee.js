import { apiFetch, apiJson, authError, escapeHtml, initials, publicPhotoUrl, state } from "../state.js";

function committeeRows() {
  const members = state.committeeMembers || [];
  if (!members.length) return '<p class="admin-note">No committee profiles yet.</p>';
  return `<div class="admin-committee-list">${members
    .map(
      (member) => `<article class="admin-committee-row"><div class="admin-committee-person">${member.photo
        ? `<img src="${escapeHtml(member.photo)}" alt="" loading="lazy">`
        : `<span class="admin-committee-placeholder">${escapeHtml(initials(member.name))}</span>`}<div><strong>${escapeHtml(member.name)}</strong><span>${escapeHtml(member.role)}</span></div></div><div class="admin-content-actions"><button class="btn o" type="button" data-id="${escapeHtml(member.id)}" onclick="editCommitteeMember(this.dataset.id)">Edit</button><button class="btn o" type="button" data-id="${escapeHtml(member.id)}" onclick="deleteCommitteeMember(this.dataset.id)">Delete</button></div></article>`
    )
    .join("")}</div>`;
}

export function renderAdminCommittee() {
  const nextPosition = state.committeeMembers?.length || 0;
  return `<section class="admin-committee-manager"><div class="w">
    <div class="admin-content-heading"><div><span class="about-eyebrow">Committee profiles</span><h2>Manage Committee</h2></div></div>
    <details class="admin-editor-details">
      <summary class="btn o">Edit Committee</summary>
      <div class="admin-editor-panel">
        <p class="sub">Edit member details, bios, profile photos, social links, and display order.</p>
        <p id="adminCommitteeError" class="admin-note error" role="status">${escapeHtml(state.adminCommitteeError || "")}</p>
        <div class="admin-committee-layout">
      <article class="ab"><h3>Add or Edit Committee Member</h3>
        <form id="committeeMemberForm" onsubmit="return saveCommitteeMember(event)">
          <input type="hidden" name="id">
          <label>Name<input name="name" maxlength="120" required></label>
          <label>Role or title<input name="role" maxlength="120" required></label>
          <label>Display order<input name="position" type="number" min="0" max="9999" value="${nextPosition}" required></label>
          <label class="admin-content-wide">Bio<textarea name="bio" rows="4" maxlength="2000"></textarea></label>
          <label>Profile photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label>
          <label class="admin-content-check"><input name="removePhoto" type="checkbox"> Remove current photo</label>
          <label>Email<input name="email" type="email" maxlength="254"></label>
          <label>Instagram URL<input name="instagram" type="url" maxlength="2048" placeholder="https://..."></label>
          <label>WhatsApp URL<input name="whatsapp" type="url" maxlength="2048" placeholder="https://wa.me/..."></label>
          <label>LinkedIn URL<input name="linkedin" type="url" maxlength="2048" placeholder="https://..."></label>
          <label>Facebook URL<input name="facebook" type="url" maxlength="2048" placeholder="https://..."></label>
          <label>Twitter/X URL<input name="twitter" type="url" maxlength="2048" placeholder="https://..."></label>
          <p id="committeeMemberFormError" class="error admin-content-wide" aria-live="polite"></p>
          <div class="admin-content-actions admin-content-wide"><button class="btn" type="submit">Save Committee Member</button><button class="btn o" type="button" onclick="resetCommitteeMemberForm()">Cancel edit</button></div>
        </form>
      </article>
      <article class="ab"><h3>Current Committee</h3><div id="adminCommitteeRows">${committeeRows()}</div></article>
        </div>
      </div>
    </details>
  </div></section>`;
}

export async function loadAdminCommittee() {
  try {
    const result = await apiJson(await apiFetch("/api/committee"));
    state.committeeMembers = result.members.map((member) => ({
      ...member,
      photo: publicPhotoUrl(member.photo),
    }));
    state.committeeError = "";
    state.adminCommitteeError = "";
    const rows = document.querySelector("#adminCommitteeRows");
    if (rows) rows.innerHTML = committeeRows();
  } catch (error) {
    state.committeeError = authError(error);
    state.adminCommitteeError = state.committeeError;
  }
  const message = document.querySelector("#adminCommitteeError");
  if (message) message.textContent = state.adminCommitteeError;
}

export function editCommitteeMember(id) {
  const member = state.committeeMembers?.find((item) => item.id === id);
  const form = document.querySelector("#committeeMemberForm");
  if (!member || !form) return;
  form.elements.id.value = member.id;
  form.elements.name.value = member.name;
  form.elements.role.value = member.role;
  form.elements.position.value = member.position;
  form.elements.bio.value = member.bio || "";
  form.elements.email.value = (member.socials?.email || "").replace(/^mailto:/i, "");
  for (const field of ["instagram", "whatsapp", "linkedin", "facebook", "twitter"]) {
    form.elements[field].value = member.socials?.[field] || "";
  }
  form.elements.photo.value = "";
  form.elements.removePhoto.checked = false;
  document.querySelector("#committeeMemberFormError").textContent = "";
}

export function resetCommitteeMemberForm() {
  const form = document.querySelector("#committeeMemberForm");
  if (!form) return;
  form.reset();
  form.elements.id.value = "";
  form.elements.position.value = state.committeeMembers?.length || 0;
  form.elements.removePhoto.checked = false;
  document.querySelector("#committeeMemberFormError").textContent = "";
}

export async function saveCommitteeMember(event, onDone) {
  event.preventDefault();
  const form = event.target;
  const id = form.elements.id.value;
  const message = document.querySelector("#committeeMemberFormError");
  message.textContent = "";
  try {
    await apiJson(
      await apiFetch(id ? `/api/committee/${encodeURIComponent(id)}` : "/api/committee", {
        method: id ? "PATCH" : "POST",
        body: new FormData(form),
      })
    );
    onDone?.();
  } catch (error) {
    message.textContent = authError(error);
  }
  return false;
}

export async function deleteCommitteeMember(id, onDone) {
  if (!confirm("Delete this committee profile?")) return;
  try {
    await apiJson(await apiFetch(`/api/committee/${encodeURIComponent(id)}`, { method: "DELETE" }));
    onDone?.();
  } catch (error) {
    state.adminCommitteeError = authError(error);
    onDone?.();
  }
}
