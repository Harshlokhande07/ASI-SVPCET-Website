import { apiFetch, apiJson, escapeHtml, state } from "../state.js";
import { applyFooterSettings } from "../footer.js";

const fields = [
  ["organizationName", "Organization name", "text", 120, true],
  ["organizationDescription", "Organization description", "textarea", 500],
  ["contactEmail", "Contact email", "email", 254],
  ["contactPhone", "Contact phone", "tel", 60],
  ["contactAddress", "Contact address", "textarea", 240],
  ["linkedinUrl", "LinkedIn URL", "url", 2048],
  ["instagramUrl", "Instagram URL", "url", 2048],
  ["facebookUrl", "Facebook URL", "url", 2048],
  ["twitterUrl", "Twitter/X URL", "url", 2048],
  ["copyrightText", "Copyright text", "text", 200, true],
];

export function renderAdminFooter() {
  if (!state.adminSession) return "";
  const fieldMarkup = fields
    .map(([name, label, type, maxLength, required]) => {
      const wide = ["organizationDescription", "contactAddress", "copyrightText"].includes(name);
      const control =
        type === "textarea"
          ? `<textarea name="${name}" rows="3" maxlength="${maxLength}" ${required ? "required" : ""}></textarea>`
          : `<input name="${name}" type="${type}" maxlength="${maxLength}" ${required ? "required" : ""}>`;
      return `<label class="${wide ? "admin-content-wide" : ""}">${label}${control}</label>`;
    })
    .join("");

  return `<section class="admin-content-manager"><div class="w">
    <div class="admin-content-heading"><div><span class="about-eyebrow">Public site information</span><h2>Manage Footer</h2></div></div>
    <details class="admin-footer-details">
      <summary class="btn o">Edit Footer</summary>
      <article class="ab"><p class="sub">Update the organization, contact, social profile, and copyright details shown in the public footer. Quick Links remain fixed.</p>
        <form id="footerSettingsForm" class="admin-footer-form" onsubmit="return saveFooterSettings(event)">${fieldMarkup}
          <p id="adminFooterMessage" class="admin-note admin-content-wide" aria-live="polite">${escapeHtml(state.adminFooterError)}</p>
          <div class="admin-content-actions admin-content-wide"><button class="btn" type="submit">Save Footer</button><button class="btn o" type="button" onclick="loadAdminFooter()">Reload</button></div>
        </form>
      </article>
    </details>
  </div></section>`;
}

export async function loadAdminFooter() {
  const form = document.querySelector("#footerSettingsForm");
  const message = document.querySelector("#adminFooterMessage");
  if (!form || !message || !state.adminSession) return;
  message.classList.remove("error");
  message.textContent = "Loading footer settings…";
  try {
    const result = await apiJson(await apiFetch("/api/footer-settings"));
    state.footerSettings = result.settings;
    for (const [name] of fields) form.elements.namedItem(name).value = result.settings[name] ?? "";
    applyFooterSettings();
    state.adminFooterError = "";
    message.textContent = "Footer settings loaded.";
  } catch (error) {
    state.adminFooterError = error.message;
    message.textContent = state.adminFooterError;
    message.classList.add("error");
  }
}

export async function saveFooterSettings(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.querySelector("#adminFooterMessage");
  message.classList.remove("error");
  message.textContent = "Saving footer settings…";
  try {
    const settings = Object.fromEntries(new FormData(form));
    const result = await apiJson(
      await apiFetch("/api/footer-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      })
    );
    state.footerSettings = result.settings;
    state.adminFooterError = "";
    applyFooterSettings();
    message.textContent = "Footer settings saved.";
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("error");
  }
  return false;
}
