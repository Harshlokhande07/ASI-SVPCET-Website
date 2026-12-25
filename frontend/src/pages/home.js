import { EV, state, escapeHtml } from "../state.js";

export function homeRibbon() {
  const hanging = state.GL.slice(0, 6)
    .map((event) => ({ event, photo: event.photos[0] }))
    .filter((item) => item.photo);
  const rotations = [-3, 2, -1, 4, 0, -2];
  if (!hanging.length) {
    return `<div class="cl" role="region" aria-label="Preview of event photos hanging from a ribbon"><div class="hr">${rotations
      .map(
        (rot, index) =>
          `<div class="hi"><div class="sg" aria-hidden="true"></div><span class="pg" aria-hidden="true"></span><div class="pl ribbon-placeholder" style="--r:${rot}deg;--d:-${index * 0.3}s"><div class="im"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="m21 16-4.5-4.5a2 2 0 0 0-2.8 0L7 18"/></svg><span>Photo Preview</span></div><b>Event Album ${String(index + 1).padStart(2, "0")}</b><small>Moments · ASI SVPCET</small></div></div>`
      )
      .join("")}</div></div>`;
  }
  return `<div class="cl" role="region" aria-label="Event photos hanging from a ribbon"><div class="hr">${hanging
    .map(
      ({ event, photo }, index) =>
        `<div class="hi"><div class="sg" aria-hidden="true"></div><span class="pg" aria-hidden="true"></span><button class="pl" type="button" style="--r:${rotations[index]}deg;--d:-${index * 0.3}s" onclick="openAlbum('${escapeHtml(event.id)}',0)" aria-label="Open ${escapeHtml(event.name)} album"><img class="im" src="${escapeHtml(photo.url)}" alt=""><b>${escapeHtml(event.name)}</b><small>${escapeHtml(event.date)} · ${escapeHtml(event.place)}</small></button></div>`
    )
    .join("")}</div></div>`;
}

export function homeEventTrain() {
  const events = EV.filter((event) => event.up).slice(0, 4);
  const coachWindows = `<span class="event-car-windows" aria-hidden="true"><i></i><i></i><i></i></span>`;
  const carriages = [
    ...events.map(
      (event) =>
        `<article class="event-car">${coachWindows}<span class="event-car-kicker">${escapeHtml(event.c || "Upcoming event")}</span><h3>${escapeHtml(event.t)}</h3><p class="event-car-meta">${escapeHtml(event.d)} · ${escapeHtml(event.tm)}</p><p class="event-car-place">${escapeHtml(event.v)}</p><a href="#events">View event details</a></article>`
    ),
    ...Array.from(
      { length: Math.max(0, 4 - events.length) },
      (_, index) =>
        `<article class="event-car event-car-placeholder" aria-label="Upcoming event details to be announced">${coachWindows}<span class="event-car-kicker">Upcoming event</span><h3>Event ${String(events.length + index + 1).padStart(2, "0")}</h3><p class="event-car-meta">Date and time: TBA</p><p class="event-car-place">Venue: TBA</p></article>`
    ),
  ];
  const engine = `<svg viewBox="0 0 360 180" focusable="false"><defs><linearGradient id="locoBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e3a6d"/><stop offset="55%" stop-color="#14284b"/><stop offset="100%" stop-color="#0d1b34"/></linearGradient><linearGradient id="locoGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#b58d3d"/><stop offset="50%" stop-color="#ebd187"/><stop offset="100%" stop-color="#b58d3d"/></linearGradient><linearGradient id="locoGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#edf4fc"/><stop offset="100%" stop-color="#b4cae4"/></linearGradient><linearGradient id="headBeam" x1="1" y1="0.5" x2="0" y2="0.5"><stop offset="0%" stop-color="#fef3c7" stop-opacity=".65"/><stop offset="100%" stop-color="#fef3c7" stop-opacity="0"/></linearGradient></defs><polygon points="2,72 34,85 34,101 2,114" fill="url(#headBeam)"/><path d="M44 120V82q0-19 21-22h179q20 0 26 20l8 24v30H42z" fill="url(#locoBody)" stroke="#c9a24d" stroke-width="2.5"/><path d="M28 124 60 122l-21 42H7z" fill="url(#locoBody)" stroke="#c9a24d" stroke-width="2.5"/><path d="M36 127 57 125 39 158 17 160z" fill="none" stroke="#dfc77f" stroke-width="2.2"/><path d="M43 127 51 126 36 154 27 155zM51 126 58 126 46 149 39 151z" fill="#dfc77f"/><circle cx="47" cy="91" r="33" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle cx="47" cy="91" r="24" fill="#0f203a" stroke="#e5d199" stroke-width="2.5"/><circle cx="47" cy="91" r="13" fill="#14284b" stroke="#c9a24d" stroke-width="2"/><circle cx="47" cy="91" r="5" fill="#fef3c7"/><path d="M36 58 40 22h24l4 36M34 22h36v-8H34z" fill="url(#locoBody)" stroke="#c9a24d" stroke-width="2.5"/><path d="M92 59q0-20 17-23 18 3 18 23zM159 59q0-25 19-28 20 3 20 28z" fill="url(#locoBody)" stroke="#c9a24d" stroke-width="2.5"/><path d="M74 71h174M71 78h182M71 116h184M78 122h172" fill="none" stroke="#d9c58f" stroke-width="1.8"/><path d="M84 64v57M137 61v60M209 61v60M246 68v55" fill="none" stroke="#b48b43" stroke-width="2.5"/><path d="M239 66q10-14 27-16h52q13 2 19 13l5 9v61h-102z" fill="url(#locoBody)" stroke="#c9a24d" stroke-width="2.5"/><path d="M248 69q13-12 25-12h43q11 1 17 10" fill="none" stroke="#e5d199" stroke-width="2.5"/><rect x="256" y="73" width="26" height="30" rx="4" fill="url(#locoGlass)" stroke="#c9a24d" stroke-width="2.5"/><rect x="291" y="72" width="35" height="57" rx="4" fill="none" stroke="#dfc77f" stroke-width="3"/><rect x="297" y="78" width="23" height="45" rx="2.5" fill="url(#locoGlass)" stroke="#c9a24d" stroke-width="1.8"/><path d="M266 108v12M334 76v52" stroke="#e5d199" stroke-width="2.5" stroke-linecap="round"/><rect x="42" y="132" width="299" height="7" rx="2" fill="url(#locoGold)"/><path d="M73 136v12h35v-12M135 136v12h35v-12M197 136v12h35v-12" fill="#1e355b"/><g transform="translate(90 151)" fill="#14284b" stroke="#d9c58f" stroke-width="1.8"><circle r="19" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle r="13.5" fill="none"/><path d="M0-13.5V13.5M-13.5 0H13.5M-9.5-9.5 9.5 9.5M9.5-9.5-9.5 9.5"/><circle r="4.2" fill="#dfc77f" stroke="#14284b"/></g><g transform="translate(155 151)" fill="#14284b" stroke="#d9c58f" stroke-width="1.8"><circle r="19" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle r="13.5" fill="none"/><path d="M0-13.5V13.5M-13.5 0H13.5M-9.5-9.5 9.5 9.5M9.5-9.5-9.5 9.5"/><circle r="4.2" fill="#dfc77f" stroke="#14284b"/></g><g transform="translate(220 151)" fill="#14284b" stroke="#d9c58f" stroke-width="1.8"><circle r="19" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle r="13.5" fill="none"/><path d="M0-13.5V13.5M-13.5 0H13.5M-9.5-9.5 9.5 9.5M9.5-9.5-9.5 9.5"/><circle r="4.2" fill="#dfc77f" stroke="#14284b"/></g><path d="M90 151H220" stroke="url(#locoGold)" stroke-width="4" stroke-linecap="round"/><circle cx="284" cy="151" r="13" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle cx="284" cy="151" r="4" fill="#dfc77f"/><circle cx="323" cy="151" r="13" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle cx="323" cy="151" r="4" fill="#dfc77f"/><rect x="145" y="83" width="56" height="26" rx="4" fill="#0d1b34" stroke="#c9a24d" stroke-width="1.5"/><text x="173" y="101.5" text-anchor="middle" fill="#f2d98f" font-size="14" font-weight="700" letter-spacing="2.2">ASI</text></svg>`;
  const train = (duplicate) =>
    `<div class="event-train"${duplicate ? ' aria-hidden="true" inert' : ""}><div class="train-engine" aria-hidden="true">${engine}</div>${carriages
      .map((carriage) => `<span class="train-coupler" aria-hidden="true"></span>${carriage}`)
      .join("")}</div>`;
  return `<div class="event-marquee-shell"><div class="event-marquee" id="eventMarquee" role="region" aria-label="Upcoming events train marquee" aria-live="off"><div class="event-marquee-track">${train(false)}${train(true)}</div></div></div>`;
}

export function renderHome() {
  return `<div class="hero"><div class="w fade"><span class="tag">SVPCET × IIM Bangalore</span><h1>Analytics Society of India<br><span class="gt">SVPCET Student Chapter</span></h1><p>Building a community of data-driven thinkers through workshops, competitions and mentoring.</p><p style="margin:20px 0"><a class="btn" href="#join">Join Now</a> <a class="btn o" href="#events">View Events</a></p></div></div>
<section><div class="w"><h2>About ASI</h2><p class="sub">Analytics Society of India</p><div class="g"><div class="c"><h3>Introduction</h3><p>ASI promotes analytics, data science and decision science education across India through student chapters and academic partnerships.</p></div><div class="c"><h3>Vision</h3><p>To nurture analytically skilled students ready for industry and research.</p></div><div class="c"><h3>Mission</h3><p>Learning by doing: workshops, case studies, mentoring and industry exposure.</p></div></div></div></section>
<section style="background:var(--pri2)"><div class="w"><h2>Chapter Information</h2><p class="sub">Managed by the Department of Computer Science and Engineering (Data Science), SVPCET, in collaboration with IIM Bangalore.</p><div class="g"><div class="c st"><b>150+</b>Members</div><div class="c st"><b>25+</b>Events</div><div class="c st"><b>12</b>Workshops</div><div class="c st"><b>8</b>Industry Talks</div></div></div></section>
<section><div class="w"><h2>Membership Details</h2><p class="sub">Open to all SVPCET students.</p><div class="g"><div class="c"><h3>Student Member</h3><p>Workshops, certificates, resources, competitions. Fee: ₹XXX / year (dummy).</p></div><div class="c"><h3>Core Member</h3><p>Lead events, mentor juniors, get IIMB interaction opportunities.</p></div><div class="c"><h3>Eligibility</h3><p>Any SVPCET student with an interest in analytics, data and AI.</p></div></div></div></section>
<section><div class="w"><h2>Upcoming Events</h2><p class="sub">Don't miss what's next.</p>${homeEventTrain()}</div></section>
<section><div class="w"><h2>Gallery</h2><p class="sub">Moments from our events and meetings.</p>${homeRibbon()}<p style="text-align:center;margin-top:20px"><a class="btn o" href="#gallery">View Full Gallery</a></p></div></section>
<section><div class="w"><div class="ban"><h2>Become part of ASI SVPCET</h2><p>Learn, build and grow with a community of analytics enthusiasts.</p><a class="btn" href="#join">Become a Member</a></div></div></section>`;
}
