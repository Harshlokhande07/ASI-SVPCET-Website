import { STATIC_DEMO, $ } from "../state.js";

export function reg(e) {
  e.preventDefault();
  if (STATIC_DEMO) {
    $("#rm").innerHTML = '<p class="admin-note">Registration is unavailable on this view-only demo.</p>';
    return false;
  }
  const f = e.target;
  const d = Object.fromEntries(new FormData(f));
  d.at = new Date().toISOString();
  const m = $("#rm");
  try {
    const key = "asiRegistrations";
    const registrations = JSON.parse(localStorage.getItem(key) || "[]");
    registrations.push(d);
    localStorage.setItem(key, JSON.stringify(registrations));
    m.innerHTML = '<p class="ok">Registration submitted successfully.</p>';
    f.reset();
    return false;
  } catch {
    m.innerHTML = '<p style="color:#b91c1c">Could not save in this browser. Please enable local storage and try again.</p>';
    return false;
  }
}

export function renderJoin() {
  return `<section><div class="w"><h2>Join Now</h2><p class="sub">Become a member of ASI SVPCET chapter.</p><div class="g" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));align-items:start"><div style="display:grid;gap:16px">${[
    "Fill the registration form",
    "Verification by the committee",
    "Pay membership fee (if applicable)",
    "Receive your ID and welcome kit",
  ]
    .map((s, i) => `<div class="stp"><b>${i + 1}</b><div>${s}</div></div>`)
    .join("")}</div>
<form onsubmit="return reg(event)"><label>Full Name<input name="name" required></label><label>Email<input name="email" type="email" required></label><label>Phone<input name="phone" pattern="[0-9]{10}" title="10 digits" required></label><label>Enrollment Number<input name="enr" required></label><label>Department<select name="dept"><option>CSE (Data Science)</option><option>CSE</option><option>IT</option><option>Other</option></select></label><label>Year<select name="year"><option>1st</option><option>2nd</option><option>3rd</option><option>4th</option></select></label><label>Why do you want to join?<textarea name="why" rows="3" required></textarea></label><button class="btn">Submit Registration</button><div id="rm"></div></form></div></div></section>`;
}
