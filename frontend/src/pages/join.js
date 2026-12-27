export function renderJoin() {
  return `<section><div class="w"><h2>Join Now</h2><p class="sub">Become a member of ASI SVPCET chapter.</p><div class="g join-steps">${[
    "Fill the registration form",
    "Verification by the committee",
    "Pay membership fee (if applicable)",
    "Receive your ID and welcome kit",
  ]
    .map((s, i) => `<div class="stp"><b>${i + 1}</b><div>${s}</div></div>`)
    .join("")}</div><div class="c join-signup"><h3>Ready to join?</h3><p>Create your member account and submit your details. Your information is only available to ASI administrators.</p><button class="btn" type="button" onclick="openSignup()">Create Member Account</button></div></div></section>`;
}
