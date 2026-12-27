import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const tempDir = mkdtempSync(path.join(tmpdir(), "asi-auth-test-"));
const TEST_ADMIN_USER = "test-asi-admin";
const TEST_ADMIN_PASS = "TestAdminPass!2027";
const TEST_USER_PASS = "MemberSecure!2027";

process.env.DATABASE_PATH = path.join(tempDir, "asi-test.sqlite");
process.env.ADMIN_USERNAME = TEST_ADMIN_USER;
process.env.ADMIN_PASSWORD = TEST_ADMIN_PASS;
process.env.DISABLE_AUTO_LISTEN = "true";
process.env.LOGIN_RATE_LIMIT = "5";
process.env.NODE_ENV = "test";

const { app, database } = await import("../index.js");

let server;
let baseUrl;

function extractCookie(response) {
  const setCookie = response.headers.get("set-cookie");
  if (!setCookie) return "";
  return setCookie.split(";")[0];
}

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  database.close();
  rmSync(tempDir, { recursive: true, force: true });
});

test("Public signup creates a member account (ignoring any supplied admin role) and hashes password", async () => {
  const res = await fetch(`${baseUrl}/api/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Aarav Sharma",
      dob: "2004-05-15",
      address: "Nagpur, Maharashtra",
      yearOfStudy: "3rd",
      college: "SVPCET",
      email: "aarav.sharma@example.com",
      phone: "9876543210",
      enrollmentNumber: "SVP2024DS001",
      department: "CSE (Data Science)",
      whyJoin: "Interested in analytics workshops and projects.",
      username: "aarav_ds",
      password: TEST_USER_PASS,
      confirmPassword: TEST_USER_PASS,
      role: "admin",
    }),
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.user.username, "aarav_ds");
  assert.equal(data.user.role, "member");
  assert.equal("passwordHash" in data.user, false);
  assert.equal("password_hash" in data.user, false);

  const row = database.prepare("SELECT password_hash, role FROM users WHERE username = ?").get("aarav_ds");
  assert.equal(row.role, "member");
  assert.notEqual(row.password_hash, TEST_USER_PASS);
  assert.match(row.password_hash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
});

test("Authentication: valid admin login, cookie attributes, and admin RBAC", async () => {
  const loginRes = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: TEST_ADMIN_USER, password: TEST_ADMIN_PASS }),
  });
  assert.equal(loginRes.status, 200);
  const setCookie = loginRes.headers.get("set-cookie") || "";
  assert.match(setCookie, /asi_session=/);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Lax/);

  const adminCookie = extractCookie(loginRes);
  const loginData = await loginRes.json();
  assert.equal(loginData.user.role, "admin");
  assert.equal("passwordHash" in loginData.user, false);

  const membersRes = await fetch(`${baseUrl}/api/admin/members`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(membersRes.status, 200);
  const membersData = await membersRes.json();
  assert.equal(membersData.members.length, 1);
  assert.equal(membersData.members[0].username, "aarav_ds");
  assert.equal("passwordHash" in membersData.members[0], false);
});

test("Authentication: normal user can log in with email or username and access own profile only", async () => {
  const emailLogin = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "aarav.sharma@example.com", password: TEST_USER_PASS }),
  });
  assert.equal(emailLogin.status, 200);
  const userCookie = extractCookie(emailLogin);

  const sessionRes = await fetch(`${baseUrl}/api/session`, { headers: { Cookie: userCookie } });
  assert.equal(sessionRes.status, 200);
  const sessionData = await sessionRes.json();
  assert.equal(sessionData.user.role, "member");
  assert.equal(sessionData.user.email, "aarav.sharma@example.com");

  const profileRes = await fetch(`${baseUrl}/api/profile`, { headers: { Cookie: userCookie } });
  assert.equal(profileRes.status, 200);
  const profileData = await profileRes.json();
  assert.equal(profileData.profile.username, "aarav_ds");
  assert.equal(profileData.profile.enrollmentNumber, "SVP2024DS001");
  assert.equal("passwordHash" in profileData.profile, false);

  const forbiddenAdmin = await fetch(`${baseUrl}/api/admin/members`, { headers: { Cookie: userCookie } });
  assert.equal(forbiddenAdmin.status, 403);
});

test("Sessions: expiration and logout invalidation block further access", async () => {
  const loginRes = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "aarav_ds", password: TEST_USER_PASS }),
  });
  const cookie = extractCookie(loginRes);

  const logoutRes = await fetch(`${baseUrl}/api/logout`, {
    method: "POST",
    headers: { Cookie: cookie },
  });
  assert.equal(logoutRes.status, 200);

  const afterLogoutProfile = await fetch(`${baseUrl}/api/profile`, { headers: { Cookie: cookie } });
  assert.equal(afterLogoutProfile.status, 401);

  const afterLogoutSession = await fetch(`${baseUrl}/api/session`, { headers: { Cookie: cookie } });
  assert.equal(afterLogoutSession.status, 200);
  assert.equal((await afterLogoutSession.json()).user, null);

  // Test expired session in DB
  const login2 = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "aarav_ds", password: TEST_USER_PASS }),
  });
  const cookie2 = extractCookie(login2);
  database.prepare("UPDATE sessions SET expires_at = ?").run(Date.now() - 1000);
  const expiredRes = await fetch(`${baseUrl}/api/profile`, { headers: { Cookie: cookie2 } });
  assert.equal(expiredRes.status, 401);
});

test("Sessions: rotation on re-login invalidates old session cookie", async () => {
  const loginA = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "aarav_ds", password: TEST_USER_PASS }),
  });
  assert.equal(loginA.status, 200);
  const oldCookie = extractCookie(loginA);

  const loginB = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: oldCookie },
    body: JSON.stringify({ username: "aarav_ds", password: TEST_USER_PASS }),
  });
  assert.equal(loginB.status, 200);
  const newCookie = extractCookie(loginB);
  assert.notEqual(newCookie, oldCookie);

  const oldRes = await fetch(`${baseUrl}/api/profile`, { headers: { Cookie: oldCookie } });
  assert.equal(oldRes.status, 401);

  const newRes = await fetch(`${baseUrl}/api/profile`, { headers: { Cookie: newCookie } });
  assert.equal(newRes.status, 200);
});

test("RBAC: admin manages permitted resources while member isolation & role boundaries hold", async () => {
  // Register second member
  const signup2 = await fetch(`${baseUrl}/api/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Priya Verma",
      dob: "2005-02-10",
      address: "Nagpur",
      yearOfStudy: "2nd",
      college: "SVPCET",
      email: "priya.verma@example.com",
      phone: "9876501234",
      enrollmentNumber: "SVP2025DS002",
      department: "CSE (Data Science)",
      whyJoin: "Datathons and workshops.",
      username: "priya_ds",
      password: TEST_USER_PASS,
      confirmPassword: TEST_USER_PASS,
    }),
  });
  assert.equal(signup2.status, 201);
  const priyaCookie = extractCookie(signup2);
  const priyaData = await signup2.json();

  // Member 2 sees only own profile, never Member 1
  const priyaProfile = await (await fetch(`${baseUrl}/api/profile`, { headers: { Cookie: priyaCookie } })).json();
  assert.equal(priyaProfile.profile.username, "priya_ds");
  assert.notEqual(priyaProfile.profile.username, "aarav_ds");

  // Member blocked from all admin endpoints and modifying another user
  for (const [method, endpoint, body] of [
    ["GET", "/api/admin/members"],
    ["PATCH", `/api/admin/members/${priyaData.user.id}/payment`, { paymentStatus: "paid" }],
    ["PATCH", "/api/footer-settings", { organizationName: "Hacked", copyrightText: "Hacked" }],
    ["POST", "/api/journal-events", { title: "X", category: "Workshops", date: "2027-03-01", venue: "Lab" }],
    ["POST", "/api/train-events", { title: "X", category: "Workshops", date: "2027-03-01", venue: "Lab" }],
    ["DELETE", "/api/committee/nonexistent"],
  ]) {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method,
      headers: {
        Cookie: priyaCookie,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal(res.status, 403, `Expected 403 for member ${method} ${endpoint}`);
  }

  // Unauthenticated blocked (401) from protected endpoints
  for (const [method, endpoint] of [
    ["GET", "/api/profile"],
    ["GET", "/api/admin/members"],
    ["PATCH", `/api/admin/members/${priyaData.user.id}/payment`],
    ["POST", "/api/logout"],
    ["PATCH", "/api/footer-settings"],
  ]) {
    const res = await fetch(`${baseUrl}${endpoint}`, { method });
    assert.equal(res.status, 401, `Expected 401 for unauthenticated ${method} ${endpoint}`);
  }

  // Admin can manage permitted resources
  const adminLogin = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: TEST_ADMIN_USER, password: TEST_ADMIN_PASS }),
  });
  const adminCookie = extractCookie(adminLogin);

  const payRes = await fetch(`${baseUrl}/api/admin/members/${priyaData.user.id}/payment`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({ paymentStatus: "paid" }),
  });
  assert.equal(payRes.status, 200);

  const createEv = await fetch(`${baseUrl}/api/journal-events`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({
      title: "Verification Workshop",
      category: "Workshops",
      date: "2027-04-10",
      venue: "SVPCET",
    }),
  });
  assert.equal(createEv.status, 201);
  const created = await createEv.json();
  const delEv = await fetch(`${baseUrl}/api/journal-events/${created.event.id}`, {
    method: "DELETE",
    headers: { Cookie: adminCookie },
  });
  assert.equal(delEv.status, 200);
});

test("Security: invalid credentials, empty/malformed input, CORS origin check, and login rate limit", async () => {
  const unauthAdmin = await fetch(`${baseUrl}/api/admin/members`);
  assert.equal(unauthAdmin.status, 401);

  const badOrigin = await fetch(`${baseUrl}/api/session`, {
    headers: { Origin: "https://evil.example.com" },
  });
  assert.equal(badOrigin.status, 403);

  const emptyCreds = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "", password: "" }),
  });
  assert.equal(emptyCreds.status, 400);

  const unknownUser = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "nobody_here", password: "WrongPassword123!" }),
  });
  assert.equal(unknownUser.status, 401);
  const unknownData = await unknownUser.json();

  // Trigger remaining 3 failed attempts to hit rate limit (limit = 5; emptyCreds + unknownUser used 2)
  for (let i = 0; i < 3; i++) {
    const res = await fetch(`${baseUrl}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: TEST_ADMIN_USER, password: "WrongPassword123!" }),
    });
    assert.equal(res.status, 401);
    assert.equal((await res.json()).error, unknownData.error);
  }

  const rateLimited = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: TEST_ADMIN_USER, password: TEST_ADMIN_PASS }),
  });
  assert.equal(rateLimited.status, 429);
});

test("Regression: public content and health endpoints remain operational", async () => {
  for (const endpoint of [
    "/api/health",
    "/api/journal-events",
    "/api/train-events",
    "/api/committee",
    "/api/footer-settings",
    "/api/events",
  ]) {
    const res = await fetch(`${baseUrl}${endpoint}`);
    assert.equal(res.status, 200, `Expected 200 for ${endpoint}`);
  }
});
