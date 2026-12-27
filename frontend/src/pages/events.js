import { EV, state, $, escapeHtml } from "../state.js";

const EJ_CATEGORIES = ["All", "Workshops", "Seminars", "Competitions", "Guest Lectures", "Meetings", "Activities", "Other"];
let activeCategory = "All";
let evReturnFocus = null;

const norm = (v) => String(v ?? "").trim();
const eventList = () => state.journalEvents ?? EV;
const evTitle = (e) => norm(e.t || e.title || e.name || "Untitled Event");
const evCategory = (e) => norm(e.c || e.category || "Events");
const evDateStr = (e) => norm(e.d || e.date);
const evTimeStr = (e) => norm(e.tm || e.time);
const evVenue = (e) => norm(e.v || e.venue || e.place);
const evDesc = (e) => norm(e.x || e.description);
const evPoster = (e) => norm(e.poster || e.image || e.img || e.photo);
const evRegUrl = (e) =>
  norm(e.reg || e.registrationUrl || e.registerUrl || e.url) ||
  (!state.currentUser && evIsUpcoming(e) ? "#join" : "");
const evRegStatus = (e) => norm(e.regStatus || e.status) || (e.up ? "Registration Open" : "Archived");

function evDateObj(e) {
  const s = evDateStr(e);
  if (!s) return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T00:00:00` : s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function evDateKey(e) {
  const d = evDateObj(e);
  if (!d) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function evIsUpcoming(e) {
  if (typeof e.up === "boolean") return e.up;
  const d = evDateObj(e);
  if (!d) return true;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d >= today;
}

function evPosterHtml(e, num = 1) {
  const src = evPoster(e);
  if (src) return `<img src="${escapeHtml(src)}" alt="${escapeHtml(evTitle(e))} poster" loading="lazy">`;
  const d = evDateObj(e);
  const dateBadge = d
    ? d.toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase()
    : evDateStr(e) || "SVPCET × IIMB";
  const issueNo = String(num).padStart(2, "0");
  return `<div class="ej-poster-art"><div class="ej-pm-top"><span>THE ASI JOURNAL</span><em>EDITION ${issueNo}</em></div><div class="ej-pm-mid"><span class="ej-pm-cat">${escapeHtml(evCategory(e))}</span><strong>${escapeHtml(evTitle(e))}</strong></div><span class="ej-pm-num" aria-hidden="true">${issueNo}</span><div class="ej-pm-foot"><span>${escapeHtml(dateBadge)}</span><span>SVPCET × IIMB</span></div></div>`;
}

function evMatchingAlbum(e) {
  if (!state.GL.length) return null;
  const t = evTitle(e).toLowerCase();
  const dk = evDateKey(e);
  return state.GL.find((a) => norm(a.name).toLowerCase() === t || (dk && a.date === dk)) || null;
}

function evFilteredByCategory() {
  return eventList().map((e, idx) => ({ e, idx })).filter(
    ({ e }) => activeCategory === "All" || evCategory(e).toLowerCase() === activeCategory.toLowerCase()
  );
}

function ejEmptyAnnouncementHtml(showReset = false) {
  const joinAction = state.currentUser ? "" : '<a class="btn" href="#join">Join Our Community</a>';
  return `<div class="ej-empty-editorial"><div><span class="ej-kicker">THE NEXT CHAPTER</span><h3>Our Next Story Is Being Written.</h3><p>We're preparing new workshops, conversations and experiences for the ASI community. Stay connected — something exciting is coming.</p><div class="ej-actions">${joinAction}<a class="btn o" href="#gallery">Explore the Gallery</a>${showReset ? `<button type="button" class="btn o" onclick="ejSetCategory('All')">Show All Interests</button>` : ""}</div></div><div class="ej-empty-mono" aria-hidden="true">ASI</div></div>`;
}

function ejCoverStoryHtml() {
  const events = eventList();
  const indexed = events.map((e, idx) => ({ e, idx }));
  const featured =
    indexed.find(({ e }) => e.featured || e.pinned) ||
    indexed
      .filter(({ e }) => evIsUpcoming(e))
      .sort((a, b) => (evDateObj(a.e)?.getTime() ?? 9e15) - (evDateObj(b.e)?.getTime() ?? 9e15))[0] ||
    indexed[0];

  if (!featured) return ejEmptyAnnouncementHtml(false);

  const { e, idx } = featured;
  const regUrl = evRegUrl(e);
  const external = /^https?:\/\//i.test(regUrl);
  const desc = evDesc(e) || "Explore this chapter experience hosted by ASI SVPCET.";
  return `<article class="ej-cover">
  <div class="ej-cover-frame"><span class="ej-cover-tag">FEATURED STORY</span>${evPosterHtml(e, idx + 1)}</div>
  <div class="ej-cover-body">
    <span class="ej-kicker">${escapeHtml(evCategory(e))}</span>
    <h3 class="ej-cover-title">${escapeHtml(evTitle(e))}</h3>
    <div class="ej-meta-line">${evDateStr(e) ? `<span>${escapeHtml(evDateStr(e))}${evTimeStr(e) ? ` · ${escapeHtml(evTimeStr(e))}` : ""}</span>` : ""}${evVenue(e) ? `<span>${escapeHtml(evVenue(e))}</span>` : ""}</div>
    <span class="ej-status-pill">${escapeHtml(evRegStatus(e))}</span>
    <p style="margin:0;color:var(--mut);font-size:15.5px">${escapeHtml(desc)}</p>
    <div class="ej-actions"><button type="button" class="btn" onclick="openEventModal(${idx})">Explore Story</button>${regUrl ? `<a class="btn o" href="${escapeHtml(regUrl)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>Register Now</a>` : ""}</div>
  </div>
</article>`;
}

function ejCategoryIndexHtml() {
  return `<div class="ej-cat-bar" id="ejCategories" role="group" aria-label="Explore By Interest"><span class="ej-cat-label">Explore By Interest</span>${EJ_CATEGORIES.map(
    (c) => `<button type="button" data-cat="${escapeHtml(c)}" class="ej-cat-link${activeCategory === c ? " on" : ""}" onclick="ejSetCategory('${escapeHtml(c)}')">${escapeHtml(c)}</button>`
  ).join("")}${activeCategory !== "All" ? `<button type="button" class="ej-cat-link" onclick="ejSetCategory('All')">Clear filter ×</button>` : ""}</div>`;
}

function ejLatestStoriesHtml() {
  const list = evFilteredByCategory();
  if (!list.length) {
    return eventList().length
      ? ejEmptyAnnouncementHtml(true)
      : `<p style="margin:0;color:var(--mut);font-size:15px">No published stories yet. New chapter experiences will appear here once announced.</p>`;
  }
  return `<div class="ej-stories">${list
    .slice(0, 6)
    .map(({ e, idx }, i) => {
      const slot = i === 0 ? "lead" : i === 1 ? "portrait" : "sub";
      const desc = evDesc(e) || "Details and highlights from this ASI SVPCET chapter event.";
      return `<article class="ej-story ${slot}" onclick="openEventModal(${idx})"><div class="ej-story-media">${evPosterHtml(e, idx + 1)}</div><span class="ej-kicker">${escapeHtml(evCategory(e))}</span><h3 class="ej-story-title">${escapeHtml(evTitle(e))}</h3>${evDateStr(e) ? `<div class="ej-meta-line"><span>${escapeHtml(evDateStr(e))}</span>${evVenue(e) ? `<span>${escapeHtml(evVenue(e))}</span>` : ""}</div>` : ""}<p class="ej-story-desc">${escapeHtml(desc)}</p><button type="button" class="ej-read-link" onclick="event.stopPropagation();openEventModal(${idx})">Read Story <span aria-hidden="true">→</span></button></article>`;
    })
    .join("")}</div>`;
}

function ejUpcomingJournalHtml() {
  const list = evFilteredByCategory()
    .filter(({ e }) => evIsUpcoming(e))
    .sort((a, b) => (evDateObj(a.e)?.getTime() ?? 9e15) - (evDateObj(b.e)?.getTime() ?? 9e15));

  if (!list.length) {
    return `<p style="margin:0;color:var(--mut);font-size:15px;padding:18px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)">No upcoming dates are currently scheduled${activeCategory !== "All" ? ` in ${escapeHtml(activeCategory)}` : ""}. Check back soon for the next issue.</p>`;
  }

  return `<div class="ej-journal-list">${list
    .map(({ e, idx }) => {
      const d = evDateObj(e);
      const day = d ? String(d.getDate()).padStart(2, "0") : "TBA";
      const mon = d ? d.toLocaleDateString("en-US", { month: "short" }).toUpperCase() : "SOON";
      const regUrl = evRegUrl(e);
      const external = /^https?:\/\//i.test(regUrl);
      return `<article class="ej-journal-row"><div class="ej-j-date"><span class="ej-j-day">${escapeHtml(day)}</span><span class="ej-j-mon">${escapeHtml(mon)}</span></div><div><span class="ej-kicker">${escapeHtml(evCategory(e))}</span><h3 class="ej-j-title">${escapeHtml(evTitle(e))}</h3></div><div class="ej-j-meta">${evVenue(e) || evTimeStr(e) ? `<span>${[evVenue(e), evTimeStr(e)].filter(Boolean).map(escapeHtml).join(" · ")}</span>` : ""}<span>${escapeHtml(evRegStatus(e))}</span></div><div class="ej-j-actions"><button type="button" class="ej-read-link" onclick="openEventModal(${idx})">VIEW EVENT <span aria-hidden="true">→</span></button>${regUrl ? `<a class="btn o" href="${escapeHtml(regUrl)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>Register</a>` : ""}</div></article>`;
    })
    .join("")}</div>`;
}

export function ejSetCategory(cat) {
  activeCategory = cat;
  const stories = $("#ejStoriesWrap");
  const journal = $("#ejJournalWrap");
  const cats = $("#ejCatWrap");
  if (cats) cats.innerHTML = ejCategoryIndexHtml();
  if (stories) stories.innerHTML = ejLatestStoriesHtml();
  if (journal) journal.innerHTML = ejUpcomingJournalHtml();
}

export function openEventModal(idx) {
  const e = eventList()[idx];
  if (!e) return;
  evReturnFocus = document.activeElement;
  const regUrl = evRegUrl(e);
  const external = /^https?:\/\//i.test(regUrl);
  const album = evMatchingAlbum(e);
  const desc = evDesc(e) || "Full details for this ASI SVPCET chapter event.";
  $("#emContent").innerHTML = `<div class="ej-modal-media">${evPosterHtml(e, idx + 1)}<button type="button" class="ej-modal-close" id="emClose" aria-label="Close event details" onclick="closeEventModal()">×</button></div><div class="ej-modal-body"><span class="ej-kicker">${escapeHtml(evCategory(e))} · ${escapeHtml(evRegStatus(e))}</span><h2 id="emTitle">${escapeHtml(evTitle(e))}</h2><div class="ej-meta-line">${evDateStr(e) ? `<span>${escapeHtml(evDateStr(e))}${evTimeStr(e) ? ` · ${escapeHtml(evTimeStr(e))}` : ""}</span>` : ""}${evVenue(e) ? `<span>${escapeHtml(evVenue(e))}</span>` : ""}</div><p style="margin:0;color:var(--mut);line-height:1.6">${escapeHtml(desc)}</p><div class="ej-actions">${regUrl ? `<a class="btn" href="${escapeHtml(regUrl)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""} onclick="closeEventModal()">Register Now</a>` : ""}${album ? `<button type="button" class="btn o" onclick="closeEventModal();location.hash='#gallery';openAlbum('${escapeHtml(album.id)}',0)">View Gallery</button>` : ""}<button type="button" class="btn o" onclick="closeEventModal()">Close</button></div></div>`;
  const modal = $("#em");
  modal.setAttribute("aria-hidden", "false");
  modal.classList.add("on");
  document.body.classList.add("gallery-modal-open");
  $("#emClose").focus();
}

export function closeEventModal() {
  const modal = $("#em");
  if (!modal || !modal.classList.contains("on")) return;
  modal.classList.remove("on");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("gallery-modal-open");
  if (evReturnFocus && evReturnFocus.isConnected) evReturnFocus.focus();
  evReturnFocus = null;
}

export function initEventsObserver() {
  const els = document.querySelectorAll(".ej-reveal");
  if (!els.length) return;
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    els.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );
  els.forEach((el) => io.observe(el));
}

export function renderEvents() {
  return `<div class="ej">
${state.adminSession && state.journalError ? `<p class="w admin-note error" role="status">${escapeHtml(state.journalError)}</p>` : ""}
<section class="ej-masthead"><div class="w">
  <div class="ej-toprow"><span>ASI · SVPCET</span><strong>THE EVENTS JOURNAL</strong><span>EVENTS &amp; EXPERIENCES</span></div>
  <div class="ej-mast-meta"><span>ANALYTICS SOCIETY OF INDIA</span><span class="ej-issue-pill"><i class="ej-orb-dot" aria-hidden="true"></i>SVPCET × IIM BANGALORE</span></div>
  <div class="ej-mast-split">
    <div class="ej-mast-left">
      <h1 class="ej-display">Ideas.<br><em>People.</em><br>Experiences.</h1>
    </div>
    <div class="ej-mast-right">
      <div><span class="ej-kicker" style="margin-bottom:4px">COVER STORY · FEATURED EDITION</span></div>
      ${ejCoverStoryHtml()}
    </div>
  </div>
</div></section>

<section class="ej-sec" id="ejStories"><div class="w ej-reveal"><div class="ej-sec-head"><div><span class="ej-kicker">LATEST STORIES</span><h2 class="ej-sec-title">Stories Worth Exploring</h2><p class="ej-sec-sub">Discover the latest experiences and activities from the ASI community.</p></div></div><div id="ejCatWrap">${ejCategoryIndexHtml()}</div><div id="ejStoriesWrap">${ejLatestStoriesHtml()}</div></div></section>

<section class="ej-sec" id="ejSchedule"><div class="w ej-reveal"><div class="ej-sec-head"><div><span class="ej-kicker">UPCOMING JOURNAL</span><h2 class="ej-sec-title">Coming Up Next</h2><p class="ej-sec-sub">Mark your calendar for the next chapter of ASI.</p></div></div><div id="ejJournalWrap">${ejUpcomingJournalHtml()}</div></div></section>
</div>`;
}
