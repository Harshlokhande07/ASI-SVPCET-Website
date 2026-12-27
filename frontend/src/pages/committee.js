import { CM, escapeHtml, initials, state } from "../state.js";

const SOCIAL_ICONS = {
  instagram:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
  whatsapp:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.7a8.3 8.3 0 0 1-12.2 7.2L4 20l1.2-4.2a8.3 8.3 0 1 1 15.3-4.1Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.2 7.4c-.4 0-.8.2-1 .5-.4.5-.7 1.1-.7 1.8 0 1.1.6 2.4 1.5 3.8 1.4 2.1 3.4 3.6 5.2 4.2 1 .3 2 .2 2.7-.3.5-.4.8-.9.8-1.3 0-.2-.1-.3-.3-.4l-2-.9c-.2-.1-.4 0-.5.2l-.8.9c-.2.2-.3.2-.6.1-.7-.3-1.5-.8-2.2-1.5-.6-.6-1.1-1.3-1.3-1.8-.1-.2 0-.4.1-.5l.5-.6c.2-.2.2-.4.1-.6l-.9-2.1c-.1-.3-.3-.4-.6-.4Z" fill="currentColor"/></svg>',
  linkedin:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="2.5" fill="currentColor"/><circle cx="7.5" cy="8" r="1.2" fill="var(--card)"/><path d="M6.4 10h2.2v7H6.4zm4 0h2.1v1c.4-.7 1.2-1.2 2.2-1.2 2 0 2.9 1.2 2.9 3.4V17h-2.2v-3.4c0-1.1-.4-1.7-1.3-1.7-.9 0-1.5.7-1.5 1.8V17h-2.2z" fill="var(--card)"/></svg>',
  email:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 6.5 12 13l8.5-6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  facebook:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3h2.8v8h3.4Z" fill="currentColor"/></svg>',
  twitter:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.6 22H2.5l7.3-8.4L1.8 2h6.5l4.4 6.8L18.9 2Zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20Z" fill="currentColor"/></svg>',
};

function socialLinks(member) {
  const profiles = [
    ["instagram", "Instagram"],
    ["whatsapp", "WhatsApp"],
    ["email", "Email"],
    ["linkedin", "LinkedIn"],
    ["facebook", "Facebook"],
    ["twitter", "Twitter/X"],
  ];
  return profiles.filter(([key]) => member.socials?.[key]).length
    ? `<div class="social-links" aria-label="${escapeHtml(member.name)} social profiles">${profiles
        .filter(([key]) => member.socials?.[key])
        .map(
          ([key, label]) =>
            `<a href="${escapeHtml(member.socials[key])}" target="_blank" rel="noopener noreferrer" data-network="${key}" aria-label="${label} profile for ${escapeHtml(member.name)}" title="${label}">${SOCIAL_ICONS[key]}</a>`
        )
        .join("")}</div>`
    : "";
}

export function renderCommittee() {
  const members = state.committeeMembers ?? CM;
  return `<section><div class="w"><div class="team-heading"><h2>Meet Our Committee</h2><p class="sub">Faculty coordinators and student team.</p></div>${state.adminSession && state.committeeError ? `<p class="admin-note error" role="status">${escapeHtml(state.committeeError)}</p>` : ""}<div class="team-grid">${members.map(
    (m) =>
      `<article class="team-card" role="button" tabindex="0" aria-expanded="false" aria-label="Flip card to read bio for ${escapeHtml(m.name)}" onclick="this.classList.toggle('flipped');this.setAttribute('aria-expanded',this.classList.contains('flipped'))" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.classList.toggle('flipped');this.setAttribute('aria-expanded',this.classList.contains('flipped'))}"><div class="team-card-inner"><div class="team-card-face team-card-front"><div class="team-photo-ring">${
        m.photo
          ? `<img class="team-photo" src="${escapeHtml(m.photo)}" alt="${escapeHtml(m.name)}" data-init="${initials(m.name)}" onclick="event.stopPropagation()" onerror="this.outerHTML='<div class=\\'team-photo\\' role=\\'img\\' aria-label=\\''+this.alt+' photo placeholder\\'>'+this.dataset.init+'</div>'">`
          : `<div class="team-photo" role="img" aria-label="${escapeHtml(m.name)} photo placeholder">${initials(m.name)}</div>`
      }</div><h3>${escapeHtml(m.name)}</h3><p class="team-role">${escapeHtml(m.role)}</p><p class="team-note">Analytics Society of India<br>SVPCET Student Chapter</p><div onclick="event.stopPropagation()">${socialLinks(m)}</div></div><div class="team-card-face team-card-back"><h3>${escapeHtml(m.name)}</h3><p class="team-role">${escapeHtml(m.role)}</p><p class="team-bio">${escapeHtml(m.bio || `${m.name} is a member of the Analytics Society of India, SVPCET Student Chapter, contributing to the chapter’s activities and initiatives.`)}</p></div></div></article>`
  ).join("")}</div></div></section>`;
}
