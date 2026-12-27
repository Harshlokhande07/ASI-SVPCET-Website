import { EV, state, escapeHtml } from "../state.js";

const MISSIONS = [
  {
    title: "Bridge Academia and Industry",
    description:
      "Connect students directly with industry experts, researchers, and corporate practitioners through masterclasses, technical talks, and mentorship programs.",
  },
  {
    title: "Foster Practical Skill Development",
    description:
      "Organize hands-on workshops, short-term training programs, datathons, and hackathons that sharpen problem-solving abilities in applied AI and data analytics.",
  },
  {
    title: "Promote Research and Innovation",
    description:
      "Encourage collaborative student-led projects, case study explorations, and emerging technology research to solve complex, real-world challenges.",
  },
  {
    title: "Build a Collaborative Community",
    description:
      "Nurture an inclusive peer network at SVPCET that promotes continuous learning, ethical data practices, and professional readiness.",
  },
];

const MISSION_ILLUSTRATIONS = [
  `<svg viewBox="0 0 140 120" aria-hidden="true"><rect x="17" y="24" width="48" height="66" rx="8" fill="var(--pri2)" stroke="currentColor" stroke-width="2"/><path d="M27 39h28M27 49h22M27 59h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="art-draw" d="M65 56h18l12-18m-12 18 12 19" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle class="art-pulse" cx="105" cy="33" r="11" fill="var(--pri2)" stroke="currentColor" stroke-width="2"/><circle class="art-pulse" cx="105" cy="80" r="11" fill="var(--pri2)" stroke="currentColor" stroke-width="2"/><circle cx="105" cy="33" r="3" fill="var(--acc)"/><circle cx="105" cy="80" r="3" fill="var(--acc)"/></svg>`,
  `<svg viewBox="0 0 140 120" aria-hidden="true"><path d="M18 94h104M27 94V67h17v27M57 94V49h17v45M87 94V34h17v60" fill="var(--pri2)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path class="art-draw" d="m27 57 29-19 20 8 31-23" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle class="art-pulse" cx="107" cy="23" r="5" fill="var(--acc)"/></svg>`,
  `<svg viewBox="0 0 140 120" aria-hidden="true"><path d="M70 20a26 26 0 0 0-17 46c5 4 7 9 7 15h20c0-6 2-11 7-15a26 26 0 0 0-17-46Z" fill="var(--pri2)" stroke="currentColor" stroke-width="2.5"/><path d="M61 87h18m-16 7h14m-11 7h8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path class="art-draw" d="M70 34v24m-12-9 12 9 12-9" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle class="art-pulse" cx="31" cy="37" r="4" fill="var(--acc)"/><circle class="art-pulse" cx="108" cy="53" r="5" fill="var(--acc)"/><path d="M42 70h-9m74 15h-9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  `<svg viewBox="0 0 140 120" aria-hidden="true"><circle cx="70" cy="38" r="13" fill="var(--pri2)" stroke="currentColor" stroke-width="2.5"/><circle class="art-pulse" cx="34" cy="50" r="10" fill="var(--pri2)" stroke="currentColor" stroke-width="2.5"/><circle class="art-pulse" cx="106" cy="50" r="10" fill="var(--pri2)" stroke="currentColor" stroke-width="2.5"/><path d="M47 91c1-18 9-27 23-27s22 9 23 27H47ZM14 91c1-14 7-22 20-22 6 0 11 2 15 7m77 15c-1-14-7-22-20-22-6 0-11 2-15 7" fill="var(--pri2)" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path class="art-draw" d="M47 105h46" stroke="var(--acc)" stroke-width="3" stroke-linecap="round"/></svg>`,
];

let activeMission = 0;

function missionSlideContent() {
  const mission = MISSIONS[activeMission];
  return `<span class="mission-slide-content"><span class="mission-slide-kicker">MISSION ${String(activeMission + 1).padStart(2, "0")} / ${String(MISSIONS.length).padStart(2, "0")}</span><strong>${escapeHtml(mission.title)}</strong><span>${escapeHtml(mission.description)}</span></span><span class="mission-illustration">${MISSION_ILLUSTRATIONS[activeMission]}</span>`;
}

export function stepMission(direction) {
  activeMission = (activeMission + direction + MISSIONS.length) % MISSIONS.length;
  const slide = document.querySelector("#missionSlide");
  if (!slide) return;

  slide.innerHTML = missionSlideContent();
  const mission = MISSIONS[activeMission];
  slide.setAttribute(
    "aria-label",
    `Mission ${activeMission + 1} of ${MISSIONS.length}: ${mission.title}. Select to see the next mission.`
  );
  slide.classList.remove("is-entering");
  void slide.offsetWidth;
  slide.classList.add("is-entering");
  document.querySelector("#missionPosition").textContent =
    `${String(activeMission + 1).padStart(2, "0")} / ${String(MISSIONS.length).padStart(2, "0")}`;
  document.querySelector("#missionProgress").style.width =
    `${((activeMission + 1) / MISSIONS.length) * 100}%`;
}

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
  const source = state.trainEvents ?? EV.filter((event) => event.up);
  const events = source.filter((event) => event.active !== false).slice(0, 4);
  const coachWindows = `<span class="event-car-windows" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>`;
  const carriages = [
    ...events.map(
      (event) =>
        `<article class="event-car">${coachWindows}<span class="event-car-kicker">${escapeHtml(event.category || event.c || "Upcoming event")}</span><h3>${escapeHtml(event.title || event.t)}</h3><p class="event-car-meta">${escapeHtml(event.date || event.d)} · ${escapeHtml(event.time || event.tm)}</p><p class="event-car-place">${escapeHtml(event.venue || event.v)}</p><a href="#events">View event details</a></article>`
    ),
    ...Array.from(
      { length: Math.max(0, 4 - events.length) },
      (_, index) =>
        `<article class="event-car event-car-placeholder" aria-label="Upcoming event details to be announced">${coachWindows}<span class="event-car-kicker">Upcoming event</span><h3>Event ${String(events.length + index + 1).padStart(2, "0")}</h3><p class="event-car-meta">Date and time: TBA</p><p class="event-car-place">Venue: TBA</p></article>`
    ),
  ];
  const engine = `<svg viewBox="0 0 360 180" focusable="false"><defs><linearGradient id="locoBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e3a6d"/><stop offset="55%" stop-color="#14284b"/><stop offset="100%" stop-color="#0d1b34"/></linearGradient><linearGradient id="locoGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#b58d3d"/><stop offset="50%" stop-color="#ebd187"/><stop offset="100%" stop-color="#b58d3d"/></linearGradient><linearGradient id="locoGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#edf4fc"/><stop offset="100%" stop-color="#b4cae4"/></linearGradient><linearGradient id="headBeam" x1="1" y1="0.5" x2="0" y2="0.5"><stop offset="0%" stop-color="#fef3c7" stop-opacity=".65"/><stop offset="100%" stop-color="#fef3c7" stop-opacity="0"/></linearGradient></defs><g class="loco-smoke-group"><circle class="loco-smoke" cx="52" cy="10" r="7" style="--sd:0s"/><circle class="loco-smoke" cx="54" cy="8" r="9" style="--sd:.55s"/><circle class="loco-smoke" cx="50" cy="9" r="8" style="--sd:1.1s"/><circle class="loco-smoke" cx="53" cy="10" r="10" style="--sd:1.65s"/></g><polygon points="2,72 34,85 34,101 2,114" fill="url(#headBeam)"/><path d="M44 120V82q0-19 21-22h179q20 0 26 20l8 24v30H42z" fill="url(#locoBody)" stroke="#c9a24d" stroke-width="2.5"/><path d="M28 124 60 122l-21 42H7z" fill="url(#locoBody)" stroke="#c9a24d" stroke-width="2.5"/><path d="M36 127 57 125 39 158 17 160z" fill="none" stroke="#dfc77f" stroke-width="2.2"/><path d="M43 127 51 126 36 154 27 155zM51 126 58 126 46 149 39 151z" fill="#dfc77f"/><circle cx="47" cy="91" r="33" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle cx="47" cy="91" r="24" fill="#0f203a" stroke="#e5d199" stroke-width="2.5"/><circle cx="47" cy="91" r="13" fill="#14284b" stroke="#c9a24d" stroke-width="2"/><circle cx="47" cy="91" r="5" fill="#fef3c7"/><path d="M36 58 40 22h24l4 36M34 22h36v-8H34z" fill="url(#locoBody)" stroke="#c9a24d" stroke-width="2.5"/><path d="M92 59q0-20 17-23 18 3 18 23zM159 59q0-25 19-28 20 3 20 28z" fill="url(#locoBody)" stroke="#c9a24d" stroke-width="2.5"/><path d="M74 71h174M71 78h182M71 116h184M78 122h172" fill="none" stroke="#d9c58f" stroke-width="1.8"/><path d="M84 64v57M137 61v60M209 61v60M246 68v55" fill="none" stroke="#b48b43" stroke-width="2.5"/><path d="M239 66q10-14 27-16h52q13 2 19 13l5 9v61h-102z" fill="url(#locoBody)" stroke="#c9a24d" stroke-width="2.5"/><path d="M248 69q13-12 25-12h43q11 1 17 10" fill="none" stroke="#e5d199" stroke-width="2.5"/><rect x="256" y="73" width="26" height="30" rx="4" fill="url(#locoGlass)" stroke="#c9a24d" stroke-width="2.5"/><rect x="291" y="72" width="35" height="57" rx="4" fill="none" stroke="#dfc77f" stroke-width="3"/><rect x="297" y="78" width="23" height="45" rx="2.5" fill="url(#locoGlass)" stroke="#c9a24d" stroke-width="1.8"/><path d="M266 108v12M334 76v52" stroke="#e5d199" stroke-width="2.5" stroke-linecap="round"/><rect x="42" y="132" width="299" height="7" rx="2" fill="url(#locoGold)"/><path d="M73 136v12h35v-12M135 136v12h35v-12M197 136v12h35v-12" fill="#1e355b"/><g transform="translate(90 151)" fill="#14284b" stroke="#d9c58f" stroke-width="1.8"><g class="loco-wheel"><circle r="19" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle r="13.5" fill="none"/><path d="M0-13.5V13.5M-13.5 0H13.5M-9.5-9.5 9.5 9.5M9.5-9.5-9.5 9.5"/><circle r="4.2" fill="#dfc77f" stroke="#14284b"/></g></g><g transform="translate(155 151)" fill="#14284b" stroke="#d9c58f" stroke-width="1.8"><g class="loco-wheel"><circle r="19" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle r="13.5" fill="none"/><path d="M0-13.5V13.5M-13.5 0H13.5M-9.5-9.5 9.5 9.5M9.5-9.5-9.5 9.5"/><circle r="4.2" fill="#dfc77f" stroke="#14284b"/></g></g><g transform="translate(220 151)" fill="#14284b" stroke="#d9c58f" stroke-width="1.8"><g class="loco-wheel"><circle r="19" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle r="13.5" fill="none"/><path d="M0-13.5V13.5M-13.5 0H13.5M-9.5-9.5 9.5 9.5M9.5-9.5-9.5 9.5"/><circle r="4.2" fill="#dfc77f" stroke="#14284b"/></g></g><path d="M90 151H220" stroke="url(#locoGold)" stroke-width="4" stroke-linecap="round"/><g transform="translate(284 153)" fill="#14284b" stroke="#d9c58f" stroke-width="1.8"><g class="loco-wheel"><circle r="17" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle r="12" fill="none"/><path d="M0-12V12M-12 0H12M-8.5-8.5 8.5 8.5M8.5-8.5-8.5 8.5"/><circle r="4" fill="#dfc77f" stroke="#14284b"/></g></g><g transform="translate(324 153)" fill="#14284b" stroke="#d9c58f" stroke-width="1.8"><g class="loco-wheel"><circle r="17" fill="#172f52" stroke="#c9a24d" stroke-width="3.5"/><circle r="12" fill="none"/><path d="M0-12V12M-12 0H12M-8.5-8.5 8.5 8.5M8.5-8.5-8.5 8.5"/><circle r="4" fill="#dfc77f" stroke="#14284b"/></g></g><rect x="145" y="83" width="56" height="26" rx="4" fill="#0d1b34" stroke="#c9a24d" stroke-width="1.5"/><text x="173" y="101.5" text-anchor="middle" fill="#f2d98f" font-size="14" font-weight="700" letter-spacing="2.2">ASI</text></svg>`;
  const train = (duplicate) =>
    `<div class="event-train"${duplicate ? ' aria-hidden="true" inert' : ""}><div class="train-engine" aria-hidden="true">${engine}</div>${carriages
      .map((carriage) => `<span class="train-coupler" aria-hidden="true"></span>${carriage}`)
      .join("")}</div>`;
  return `<div class="event-marquee-shell"><div class="event-marquee" id="eventMarquee" role="region" aria-label="Upcoming events train marquee" aria-live="off"><div class="event-marquee-track">${train(false)}${train(true)}</div></div></div>`;
}

function aboutSection() {
  return `<section><div class="w"><h2>About ASI</h2><p class="sub">A national community advancing analytics through education, research and collaboration.</p><div class="about-intro-grid">
<article class="c about-intro-card"><span class="about-eyebrow">The National Society</span><h3>About the Analytics Society of India</h3><p class="about-summary">A national community connecting academia and industry to advance analytics and decision sciences.</p><details class="about-read-more"><summary><span class="about-read-more-open">Read more</span><span class="about-read-more-close">Read less</span></summary><p>Founded in 2013 by eminent leaders from the Indian Institute of Science (IISc) Bangalore and the Indian Institute of Management (IIM) Bangalore, the <a href="https://analytics-india.com/about/" target="_blank" rel="noopener noreferrer">Analytics Society of India (ASI)</a> is India's first and largest national-level, not-for-profit professional body dedicated to advancing analytics and decision sciences.</p><p>Acting as a vital confluence of academia and industry, ASI equips students, researchers, and organizations with cutting-edge analytical capabilities through conferences, workshops, datathons, certifications, and research initiatives.</p></details></article>
<article class="c about-intro-card"><span class="about-eyebrow">Our Student Chapter</span><h3>About ASI SVPCET Student Chapter</h3><p class="about-summary">A student-led hub connecting classroom learning with real-world practice in AI, data science, and analytics.</p><details class="about-read-more"><summary><span class="about-read-more-open">Read more</span><span class="about-read-more-close">Read less</span></summary><p>Inaugurated on March 17, 2025, and managed by the Department of Computer Science and Engineering (Data Science) at St. Vincent Pallotti College of Engineering &amp; Technology (SVPCET), Nagpur, the ASI SVPCET Student Chapter serves as a collaborative hub for aspiring data professionals.</p><p>Guided by faculty leadership and driven by a dedicated student committee, the chapter connects classroom concepts with real-world industry practices in Artificial Intelligence, Data Science, and Analytics.</p><span class="about-membership">Institutional Membership <strong>IM1L0057</strong></span></details></article>
</div><div class="about-direction"><div class="about-vision"><article class="mission-slide vision-slide" aria-label="Our vision"><span class="mission-slide-index" aria-hidden="true">01</span><span class="mission-slide-content"><span class="mission-slide-kicker">OUR VISION</span><strong>To empower the next generation of data-driven innovators by cultivating a thriving academic and research ecosystem that bridges theoretical excellence with real-world industry impact in Artificial Intelligence, Data Science, and Analytics.</strong></span><span class="mission-illustration">${MISSION_ILLUSTRATIONS[2]}</span></article></div><div class="about-mission"><div class="about-mission-slider mission-card-box" role="region" aria-roledescription="carousel" aria-label="Our Mission"><button class="mission-slide is-entering" id="missionSlide" type="button" onclick="stepMission(1)" aria-label="Mission 1 of 4: Bridge Academia and Industry. Select to see the next mission.">${missionSlideContent()}</button><div class="mission-slider-controls"><button class="mission-control" type="button" onclick="stepMission(-1)" aria-label="Previous mission"><span aria-hidden="true">←</span></button><span class="mission-slider-status"><span id="missionPosition" aria-live="polite">01 / 04</span><span class="mission-progress"><span id="missionProgress"></span></span></span><button class="mission-control" type="button" onclick="stepMission(1)" aria-label="Next mission"><span aria-hidden="true">→</span></button></div></div></div></div></div></section>`;
}

export function renderHome() {
  const joinActions = state.currentUser ? "" : '<a class="btn" href="#join">Join Now</a> ';
  const joinBannerAction = state.currentUser ? "" : '<a class="btn" href="#join">Become a Member</a>';
  return `<div class="hero"><div class="w fade"><span class="tag">SVPCET × IIM Bangalore</span><h1>Analytics Society of India<br><span class="gt">SVPCET Student Chapter</span></h1><p>Building a community of data-driven thinkers through workshops, competitions and mentoring.</p><p style="margin:20px 0">${joinActions}<a class="btn o" href="#events">View Events</a></p></div></div>${aboutSection()}
<section style="background:var(--pri2)"><div class="w"><h2>Chapter Information</h2><p class="sub">Managed by the Department of Computer Science and Engineering (Data Science), SVPCET, in collaboration with IIM Bangalore.</p><div class="g"><div class="c st"><b>150+</b>Members</div><div class="c st"><b>25+</b>Events</div><div class="c st"><b>12</b>Workshops</div><div class="c st"><b>8</b>Industry Talks</div></div></div></section>
<section><div class="w"><h2>Membership Details</h2><p class="sub">Open to all SVPCET students.</p><div class="g"><div class="c"><h3>Student Member</h3><p>Workshops, certificates, resources, competitions. Fee: ₹XXX / year (dummy).</p></div><div class="c"><h3>Core Member</h3><p>Lead events, mentor juniors, get IIMB interaction opportunities.</p></div><div class="c"><h3>Eligibility</h3><p>Any SVPCET student with an interest in analytics, data and AI.</p></div></div></div></section>
<section><div class="w"><h2>Upcoming Events</h2><p class="sub">Don't miss what's next.</p>${homeEventTrain()}</div></section>
<section><div class="w"><h2>Gallery</h2><p class="sub">Moments from our events and meetings.</p>${homeRibbon()}<p style="text-align:center;margin-top:20px"><a class="btn o" href="#gallery">View Full Gallery</a></p></div></section>
<section><div class="w"><div class="ban"><h2>Become part of ASI SVPCET</h2><p>Learn, build and grow with a community of analytics enthusiasts.</p>${joinBannerAction}</div></div></section>`;
}
