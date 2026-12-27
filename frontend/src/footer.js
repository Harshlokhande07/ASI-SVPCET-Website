import { $, apiFetch, apiJson, authError, state } from "./state.js";

export const DEFAULT_FOOTER_SETTINGS = {
  organizationName: "Analytics Society of India",
  organizationDescription:
    "SVPCET Student Chapter, in collaboration with IIM Bangalore. Managed by the Department of Computer Science and Engineering (Data Science).",
  contactEmail: "asi@stvincentngp.edu.in",
  contactPhone: "+91 00000 00000",
  contactAddress: "St. Vincent Pallotti College of Engineering & Technology, Nagpur",
  linkedinUrl: "https://www.linkedin.com/company/asi-svpcet/",
  instagramUrl: "https://www.instagram.com/asi_svpcet?utm_source=qr&dmpr=MThoZWV2Zm1iMm52NA%3D%3D",
  facebookUrl: "https://www.facebook.com/asi.svpcet",
  twitterUrl: "https://x.com/asi_svpcet",
  copyrightText: "Analytics Society of India · SVPCET Student Chapter × IIM Bangalore",
};

const socialLinks = [
  ["linkedin", "linkedinUrl", "LinkedIn"],
  ["instagram", "instagramUrl", "Instagram"],
  ["facebook", "facebookUrl", "Facebook"],
  ["twitter", "twitterUrl", "Twitter/X"],
];

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

export function applyFooterSettings(settings = state.footerSettings || DEFAULT_FOOTER_SETTINGS) {
  const organizationName = $("#footerOrganizationName");
  if (!organizationName) return;
  const errorNote = $("#footerSettingsError");
  if (errorNote) {
    errorNote.textContent = state.footerError
      ? "Footer settings could not be loaded; showing default information."
      : "";
    errorNote.hidden = !state.footerError;
  }
  organizationName.textContent = settings.organizationName;
  $("#footerOrganizationDescription").textContent = settings.organizationDescription;

  const email = $("#footerContactEmail");
  email.textContent = settings.contactEmail;
  email.href = settings.contactEmail ? `mailto:${settings.contactEmail}` : "";
  email.hidden = !settings.contactEmail;

  const phone = $("#footerContactPhone");
  phone.textContent = settings.contactPhone;
  phone.href = settings.contactPhone ? `tel:${settings.contactPhone.replace(/[^\d+]/g, "")}` : "";
  phone.hidden = !settings.contactPhone;

  const address = $("#footerContactAddress");
  address.textContent = settings.contactAddress;
  address.hidden = !settings.contactAddress;

  for (const [network, key, label] of socialLinks) {
    const link = document.querySelector(`.footer-social-links [data-network="${network}"]`);
    if (!link) continue;
    const url = safeHttpUrl(settings[key]);
    link.href = url;
    link.hidden = !url;
    link.closest(".footer-social-links").hidden = !url;
    link.setAttribute("aria-label", `${settings.organizationName} ${label} profile`);
    const path = url ? new URL(url).pathname.replace(/\/+$/, "") : "";
    const display = url ? path || new URL(url).hostname : "";
    link.parentElement.querySelector("span").textContent = display ? `${label}: ${display}` : label;
  }

  $("#footerCopyright").textContent = `© ${new Date().getFullYear()} ${settings.copyrightText}`;
}

export async function loadFooterSettings() {
  try {
    const result = await apiJson(await apiFetch("/api/footer-settings"));
    state.footerSettings = result.settings;
    state.footerError = "";
  } catch (error) {
    state.footerSettings = DEFAULT_FOOTER_SETTINGS;
    state.footerError = authError(error);
  }
  applyFooterSettings();
}
