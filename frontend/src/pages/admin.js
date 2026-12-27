import { $, apiFetch, apiJson, escapeHtml, state } from "../state.js";
import { renderAdminContent } from "./admin-content.js";
import { renderAdminCommittee } from "./admin-committee.js";
import { renderAdminFooter } from "./admin-footer.js";

function calculateAge(dob) {
  if (!dob) return "—";
  const birth = new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) return "—";
  const today = new Date();
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < birth.getUTCMonth() ||
    (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return String(age);
}

function memberRows(members) {
  if (!members.length) return '<tr><td colspan="14">No member registrations yet.</td></tr>';
  return members
    .map(
      (member) => `<tr>
        <td>${escapeHtml(member.fullName)}</td>
        <td>${escapeHtml(member.username)}</td>
        <td>${escapeHtml(member.dob)}</td>
        <td>${calculateAge(member.dob)}</td>
        <td>${escapeHtml(member.address)}</td>
        <td>${escapeHtml(member.yearOfStudy)}</td>
        <td>${escapeHtml(member.college)}</td>
        <td><a href="mailto:${escapeHtml(member.email)}">${escapeHtml(member.email)}</a></td>
        <td><a href="tel:${escapeHtml(member.phone)}">${escapeHtml(member.phone)}</a></td>
        <td>${escapeHtml(member.enrollmentNumber)}</td>
        <td>${escapeHtml(member.department)}</td>
        <td>${escapeHtml(member.whyJoin)}</td>
        <td>${escapeHtml(member.createdAt.slice(0, 10))}</td>
        <td><select aria-label="Payment status for ${escapeHtml(member.fullName)}" onchange="updateMemberPayment(${member.id}, this.value)">
          ${["pending", "paid", "waived"]
            .map(
              (status) =>
                `<option value="${status}" ${member.paymentStatus === status ? "selected" : ""}>${status[0].toUpperCase()}${status.slice(1)}</option>`
            )
            .join("")}
        </select></td>
      </tr>`
    )
    .join("");
}

export function renderAdmin() {
  if (!state.adminSession) {
    return `<section><div class="w"><h2>Admin access required</h2><p class="sub">Sign in with an administrator account to view member registrations.</p><button class="btn" type="button" onclick="openLogin()">Sign In</button></div></section>`;
  }
  return `<section class="admin-members"><div class="w">
    <div class="admin-members-heading"><div><span class="about-eyebrow">Private administration</span><h2>Member Registrations</h2><p class="sub">Personal information is visible to administrators only.</p></div><button class="btn o" type="button" onclick="loadAdminMembers()">Refresh</button></div>
    <p id="adminMembersMessage" class="admin-note" aria-live="polite">Loading registrations…</p>
    <div class="admin-table-wrap"><table class="admin-members-table"><thead><tr><th>Name</th><th>Username</th><th>DOB</th><th>Age</th><th>Address</th><th>Year</th><th>College</th><th>Email</th><th>Phone</th><th>Enrollment No.</th><th>Department</th><th>Why Join</th><th>Registered</th><th>Payment</th></tr></thead><tbody id="adminMembersBody"></tbody></table></div>
  </div></section>${renderAdminContent()}${renderAdminCommittee()}${renderAdminFooter()}`;
}

export async function loadAdminMembers() {
  const body = $("#adminMembersBody");
  const message = $("#adminMembersMessage");
  if (!body || !message || !state.adminSession) return;
  body.innerHTML = "";
  message.textContent = "Loading registrations…";
  try {
    const result = await apiJson(await apiFetch("/api/admin/members"));
    body.innerHTML = memberRows(result.members);
    message.textContent = `${result.members.length} member registration${result.members.length === 1 ? "" : "s"}`;
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("error");
  }
}

export async function updateMemberPayment(id, paymentStatus) {
  const message = $("#adminMembersMessage");
  if (!message) return;
  message.classList.remove("error");
  try {
    await apiJson(
      await apiFetch(`/api/admin/members/${encodeURIComponent(id)}/payment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus }),
      })
    );
    await loadAdminMembers();
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("error");
  }
}
