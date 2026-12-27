import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readSync,
  renameSync,
  unlinkSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import Database from "better-sqlite3";
import multer from "multer";
import { CM } from "../frontend/src/data/committee.js";

const scrypt = promisify(scryptCallback);
const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(serverDirectory, "..");
const frontendDirectory = path.join(projectDirectory, "frontend");
const databasePath = path.resolve(process.env.DATABASE_PATH || path.join(projectDirectory, "data", "asi.sqlite"));
const uploadDirectory = path.resolve(
  process.env.UPLOAD_DIR || path.join(path.dirname(databasePath), "gallery")
);
const uploadStagingDirectory = path.join(uploadDirectory, ".staging");
const port = Number(process.env.PORT || 3000);
const sessionLifetimeMs = 8 * 60 * 60 * 1000;
const isProduction = process.env.NODE_ENV === "production";
const cookieSecure = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : isProduction;
const rawSameSite = (process.env.COOKIE_SAME_SITE || "Lax").trim();
const cookieSameSite = ["Lax", "Strict", "None"].includes(rawSameSite) ? rawSameSite : "Lax";
if (cookieSameSite === "None" && !cookieSecure) {
  throw new Error("COOKIE_SAME_SITE=None requires COOKIE_SECURE=true.");
}
const configuredOrigins = (process.env.APP_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
const developmentOrigins = [
  "http://127.0.0.1:5174",
  "http://localhost:5174",
  "http://127.0.0.1:5500",
  "http://localhost:5500",
];
const allowedOrigins = new Set([...(isProduction ? [] : developmentOrigins), ...configuredOrigins]);

if (isProduction && !configuredOrigins.length) {
  throw new Error("Set APP_ORIGINS to the deployed website origin in production.");
}
if (isProduction && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) {
  throw new Error("Set a SESSION_SECRET of at least 32 characters in production.");
}

if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) {
  throw new Error("Set ADMIN_USERNAME and an ADMIN_PASSWORD of at least 12 characters in backend/.env.");
}
if (!/^[A-Za-z0-9._-]{3,32}$/.test(process.env.ADMIN_USERNAME)) {
  throw new Error("ADMIN_USERNAME must be 3–32 letters, numbers, dots, underscores, or hyphens.");
}

if (process.env.REQUIRE_EXISTING_DATABASE === "true" && !existsSync(databasePath)) {
  throw new Error(`Expected existing SQLite database at ${databasePath}, but none was found.`);
}
mkdirSync(path.dirname(databasePath), { recursive: true });
mkdirSync(uploadDirectory, { recursive: true });
mkdirSync(uploadStagingDirectory, { recursive: true });
const database = new Database(databasePath);
database.pragma("journal_mode = WAL");
database.pragma("foreign_keys = ON");
database.pragma("busy_timeout = 5000");
database.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    email TEXT COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
    full_name TEXT,
    dob TEXT,
    address TEXT,
    year_of_study TEXT,
    college TEXT,
    phone TEXT,
    enrollment_number TEXT COLLATE NOCASE UNIQUE,
    department TEXT,
    why_join TEXT,
    payment_status TEXT NOT NULL DEFAULT 'pending'
      CHECK (payment_status IN ('pending', 'paid', 'waived')),
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
  CREATE TABLE IF NOT EXISTS train_events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    event_date TEXT NOT NULL,
    event_time TEXT NOT NULL DEFAULT '',
    venue TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS journal_events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    event_date TEXT NOT NULL,
    event_time TEXT NOT NULL DEFAULT '',
    venue TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    poster_url TEXT NOT NULL DEFAULT '',
    registration_url TEXT NOT NULL DEFAULT '',
    registration_status TEXT NOT NULL DEFAULT '',
    featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS gallery_albums (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    event_date TEXT NOT NULL,
    venue TEXT NOT NULL,
    place TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS gallery_album_identity
    ON gallery_albums(name COLLATE NOCASE, event_date, place COLLATE NOCASE);
  CREATE TABLE IF NOT EXISTS gallery_photos (
    id TEXT PRIMARY KEY,
    album_id TEXT NOT NULL REFERENCES gallery_albums(id) ON DELETE CASCADE,
    filename TEXT NOT NULL UNIQUE,
    position INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS committee_members (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    photo_url TEXT NOT NULL DEFAULT '',
    photo_filename TEXT,
    email TEXT NOT NULL DEFAULT '',
    instagram_url TEXT NOT NULL DEFAULT '',
    whatsapp_url TEXT NOT NULL DEFAULT '',
    linkedin_url TEXT NOT NULL DEFAULT '',
    facebook_url TEXT NOT NULL DEFAULT '',
    twitter_url TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS footer_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    organization_name TEXT NOT NULL,
    organization_description TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    contact_address TEXT NOT NULL,
    linkedin_url TEXT NOT NULL,
    instagram_url TEXT NOT NULL,
    facebook_url TEXT NOT NULL,
    twitter_url TEXT NOT NULL,
    copyright_text TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS site_content_seeds (
    seed_key TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );
`);
const userColumns = new Set(database.pragma("table_info(users)").map((column) => column.name));
if (!userColumns.has("why_join")) database.exec("ALTER TABLE users ADD COLUMN why_join TEXT");
database
  .prepare(
    `INSERT OR IGNORE INTO footer_settings
      (id, organization_name, organization_description, contact_email, contact_phone,
       contact_address, linkedin_url, instagram_url, facebook_url, twitter_url,
       copyright_text, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
  .run(
    "Analytics Society of India",
    "SVPCET Student Chapter, in collaboration with IIM Bangalore. Managed by the Department of Computer Science and Engineering (Data Science).",
    "asi@stvincentngp.edu.in",
    "+91 00000 00000",
    "St. Vincent Pallotti College of Engineering & Technology, Nagpur",
    "https://www.linkedin.com/company/asi-svpcet/",
    "https://www.instagram.com/asi_svpcet?utm_source=qr&dmpr=MThoZWV2Zm1iMm52NA%3D%3D",
    "https://www.facebook.com/asi.svpcet",
    "https://x.com/asi_svpcet",
    "Analytics Society of India · SVPCET Student Chapter × IIM Bangalore",
    new Date().toISOString()
  );

const defaultTrainEvents = [
  {
    title: "Applied Machine Learning & Data Science Bootcamp",
    category: "Workshops",
    date: "2027-01-18",
    time: "10:00 AM – 4:00 PM",
    venue: "SVPCET Auditorium, Nagpur",
  },
  {
    title: "Nagpur Analytics & Insights Datathon",
    category: "Competitions",
    date: "2027-02-06",
    time: "9:30 AM – 5:30 PM",
    venue: "CSE (DS) Innovation Lab",
  },
  {
    title: "Decision Science in Modern Enterprises",
    category: "Guest Lectures",
    date: "2027-02-21",
    time: "2:00 PM – 4:00 PM",
    venue: "Seminar Hall B, SVPCET",
  },
];
const defaultJournalEvents = [
  {
    ...defaultTrainEvents[0],
    description:
      "Hands-on full-day workshop covering feature engineering, model evaluation, and real-world analytics pipelines guided by CSE (Data Science) faculty and IIM Bangalore mentors.",
    registrationStatus: "Registration Open",
    featured: true,
  },
  {
    ...defaultTrainEvents[1],
    description:
      "Team-based data storytelling and predictive modeling challenge where student squads solve industry-inspired problem statements.",
    registrationStatus: "Registration Open",
    featured: false,
  },
  {
    ...defaultTrainEvents[2],
    description:
      "Interactive expert talk exploring how analytics teams translate raw operational data into executive strategy.",
    registrationStatus: "Registration Open",
    featured: false,
  },
  {
    title: "Statistical Thinking & Python for Beginners",
    category: "Seminars",
    date: "2026-10-14",
    time: "11:00 AM – 1:30 PM",
    venue: "Main Seminar Hall, SVPCET",
    description:
      "Introductory seminar introducing exploratory data analysis, probability intuition, and clean visualization practices.",
    registrationStatus: "Archived",
    featured: false,
  },
];
const hasSeed = database.prepare("SELECT 1 FROM site_content_seeds WHERE seed_key = ?");
const recordSeed = database.prepare("INSERT INTO site_content_seeds (seed_key, applied_at) VALUES (?, ?)");
const seedTimestamp = new Date().toISOString();
if (!hasSeed.get("homepage-train-v1")) {
  const insertTrainEvent = database.prepare(
    `INSERT INTO train_events
      (id, title, category, event_date, event_time, venue, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );
  database.transaction(() => {
    defaultTrainEvents.forEach((event) =>
      insertTrainEvent.run(
        randomUUID(),
        event.title,
        event.category,
        event.date,
        event.time,
        event.venue,
        seedTimestamp,
        seedTimestamp
      )
    );
    recordSeed.run("homepage-train-v1", seedTimestamp);
  })();
}
if (!hasSeed.get("journal-events-v1")) {
  const insertJournalEvent = database.prepare(
    `INSERT INTO journal_events
      (id, title, category, event_date, event_time, venue, description, poster_url,
       registration_url, registration_status, featured, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, ?, ?)`
  );
  database.transaction(() => {
    defaultJournalEvents.forEach((event) =>
      insertJournalEvent.run(
        randomUUID(),
        event.title,
        event.category,
        event.date,
        event.time,
        event.venue,
        event.description,
        event.registrationStatus,
        event.featured ? 1 : 0,
        seedTimestamp,
        seedTimestamp
      )
    );
    recordSeed.run("journal-events-v1", seedTimestamp);
  })();
}
if (!hasSeed.get("committee-profiles-v1")) {
  const insertCommitteeMember = database.prepare(
    `INSERT INTO committee_members
      (id, name, role, bio, photo_url, photo_filename, email, instagram_url,
       whatsapp_url, linkedin_url, facebook_url, twitter_url, position, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  database.transaction(() => {
    CM.forEach((member, position) => {
      const socials = member.socials || {};
      insertCommitteeMember.run(
        randomUUID(),
        member.name,
        member.role,
        member.bio || "",
        member.photo || "",
        String(socials.email || "").replace(/^mailto:/i, ""),
        socials.instagram || "",
        socials.whatsapp || "",
        socials.linkedin || "",
        socials.facebook || "",
        socials.twitter || "",
        position,
        seedTimestamp,
        seedTimestamp
      );
    });
    recordSeed.run("committee-profiles-v1", seedTimestamp);
  })();
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = await scrypt(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return `${salt}:${derivedKey.toString("hex")}`;
}

async function verifyPassword(password, storedHash) {
  const [salt, storedKey] = String(storedHash).split(":");
  if (!salt || !storedKey || !/^[a-f0-9]{128}$/i.test(storedKey)) return false;
  const actual = await scrypt(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  const expected = Buffer.from(storedKey, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const admin = database
  .prepare("SELECT id, role, password_hash AS passwordHash FROM users WHERE username = ? COLLATE NOCASE")
  .get(process.env.ADMIN_USERNAME);
const adminPasswordHash = await hashPassword(process.env.ADMIN_PASSWORD);
if (admin && admin.role !== "admin") {
  throw new Error("The configured ADMIN_USERNAME is already registered as a member. Choose another username.");
}
if (admin) {
  if (!(await verifyPassword(process.env.ADMIN_PASSWORD, admin.passwordHash))) {
    database.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(adminPasswordHash, admin.id);
    database.prepare("DELETE FROM sessions WHERE user_id = ?").run(admin.id);
  }
} else {
  database
    .prepare("INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, 'admin', ?)")
    .run(process.env.ADMIN_USERNAME, adminPasswordHash, new Date().toISOString());
}
database.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());

const dummyPasswordHash = await hashPassword(randomBytes(32).toString("hex"));
const app = express();
const loginAttempts = new Map();
const signupAttempts = new Map();

if (isProduction) app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((request, response, next) => {
  response.set("X-Content-Type-Options", "nosniff");
  response.set("X-Frame-Options", "DENY");
  response.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (request.path.startsWith("/api/")) response.set("Cache-Control", "no-store");
  next();
});
app.use("/api", (request, response, next) => {
  const origin = request.get("origin");
  if (origin) {
    if (!allowedOrigins.has(origin)) {
      return response.status(403).json({ error: "This request origin is not allowed." });
    }
    response.set("Access-Control-Allow-Origin", origin);
    response.set("Access-Control-Allow-Credentials", "true");
    response.vary("Origin");
  }
  if (request.method === "OPTIONS") {
    response.set("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
    response.set("Access-Control-Allow-Headers", "Content-Type");
    return response.sendStatus(204);
  }
  next();
});
app.use(express.json({ limit: "16kb" }));

function rateLimit(store, limit, windowMs, label) {
  return (request, response, next) => {
    const key = request.ip || request.socket.remoteAddress || "unknown";
    const now = Date.now();
    if (store.size > 100) {
      for (const [entryKey, entry] of store.entries()) {
        if (entry.resetAt <= now) store.delete(entryKey);
      }
    }
    const current = store.get(key);
    if (!current || current.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (current.count >= limit) {
      response.set("Retry-After", String(Math.ceil((current.resetAt - now) / 1000)));
      return response.status(429).json({ error: `Too many ${label} attempts. Try again later.` });
    }
    current.count += 1;
    next();
  };
}

function setSessionCookie(response, token) {
  const secure = cookieSecure ? "; Secure" : "";
  response.set(
    "Set-Cookie",
    `asi_session=${token}; HttpOnly; SameSite=${cookieSameSite}; Path=/; Max-Age=${sessionLifetimeMs / 1000}${secure}`
  );
}

function clearSessionCookie(response) {
  const secure = cookieSecure ? "; Secure" : "";
  response.set("Set-Cookie", `asi_session=; HttpOnly; SameSite=${cookieSameSite}; Path=/; Max-Age=0${secure}`);
}

function getCookie(request, name) {
  const cookie = request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return cookie ? cookie.slice(name.length + 1) : "";
}

function createSession(userId, response) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + sessionLifetimeMs;
  database
    .prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .run(createHash("sha256").update(token).digest("hex"), userId, expiresAt);
  setSessionCookie(response, token);
}

function requireAuth(request, response, next) {
  const token = getCookie(request, "asi_session");
  if (!token) return response.status(401).json({ error: "Sign in to continue." });
  const session = database
    .prepare(
      `SELECT users.id, users.username, users.role
       FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`
    )
    .get(createHash("sha256").update(token).digest("hex"), Date.now());
  if (!session) {
    clearSessionCookie(response);
    return response.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
  request.user = session;
  next();
}

function requireAdmin(request, response, next) {
  if (request.user?.role !== "admin") {
    return response.status(403).json({ error: "Administrator access is required." });
  }
  next();
}

class RequestValidationError extends Error {}

function contentText(body, key, label, maxLength, optional = false) {
  const value = body?.[key];
  if (optional && (value === undefined || value === null)) return "";
  if (typeof value !== "string") throw new RequestValidationError(`${label} is required.`);
  const trimmed = value.trim();
  if ((!optional && !trimmed) || trimmed.length > maxLength) {
    throw new RequestValidationError(`${label} is required and must be under ${maxLength} characters.`);
  }
  return trimmed;
}

function contentDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RequestValidationError("Enter a valid event date.");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new RequestValidationError("Enter a valid event date.");
  }
  return value;
}

function contentBoolean(value, label, defaultValue = false) {
  if (value === undefined) return defaultValue;
  if ([true, 1, "true", "1", "on"].includes(value)) return true;
  if ([false, 0, "false", "0", ""].includes(value)) return false;
  throw new RequestValidationError(`${label} must be enabled or disabled.`);
}

function trainEventPayload(body) {
  return {
    title: contentText(body, "title", "Event title", 120),
    category: contentText(body, "category", "Category", 80),
    date: contentDate(contentText(body, "date", "Event date", 10)),
    time: contentText(body, "time", "Event time", 60, true),
    venue: contentText(body, "venue", "Venue", 160),
    active: contentBoolean(body?.active, "Homepage visibility", true),
  };
}

function journalEventPayload(body) {
  const posterUrl = contentText(body, "posterUrl", "Poster URL", 2048, true);
  const registrationUrl = contentText(body, "registrationUrl", "Registration URL", 2048, true);
  for (const [label, value] of [
    ["Poster URL", posterUrl],
    ["Registration URL", registrationUrl],
  ]) {
    if (value) {
      let parsed;
      try {
        parsed = new URL(value);
      } catch {
        throw new RequestValidationError(`${label} must be a valid HTTP or HTTPS link.`);
      }
      if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new RequestValidationError(`${label} must be a valid HTTP or HTTPS link.`);
      }
    }
  }
  return {
    title: contentText(body, "title", "Event title", 120),
    category: contentText(body, "category", "Category", 80),
    date: contentDate(contentText(body, "date", "Event date", 10)),
    time: contentText(body, "time", "Event time", 60, true),
    venue: contentText(body, "venue", "Venue", 160),
    description: contentText(body, "description", "Description", 2000, true),
    posterUrl,
    registrationUrl,
    registrationStatus:
      contentText(body, "registrationStatus", "Registration status", 80, true) || "Registration Open",
    featured: contentBoolean(body?.featured, "Featured status"),
  };
}

function albumPayload(body) {
  const category = contentText(body, "category", "Category", 40);
  if (!["Events", "Workshops", "Meetings", "Activities"].includes(category)) {
    throw new RequestValidationError("Select a valid album category.");
  }
  return {
    name: contentText(body, "name", "Event name", 120),
    date: contentDate(contentText(body, "date", "Event date", 10)),
    venue: contentText(body, "venue", "Venue", 160),
    place: contentText(body, "place", "Place", 160),
    category,
    description: contentText(body, "description", "Description", 2000, true),
  };
}

function committeePayload(body) {
  const socials = {};
  for (const [field, label] of [
    ["instagram", "Instagram URL"],
    ["whatsapp", "WhatsApp URL"],
    ["linkedin", "LinkedIn URL"],
    ["facebook", "Facebook URL"],
    ["twitter", "Twitter/X URL"],
  ]) {
    const value = contentText(body, field, label, 2048, true);
    if (value) {
      let parsed;
      try {
        parsed = new URL(value);
      } catch {
        throw new RequestValidationError(`${label} must be a valid HTTP or HTTPS link.`);
      }
      if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new RequestValidationError(`${label} must be a valid HTTP or HTTPS link.`);
      }
    }
    socials[field] = value;
  }
  const email = contentText(body, "email", "Email", 254, true).replace(/^mailto:/i, "");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RequestValidationError("Enter a valid email address.");
  }
  const rawPosition = body?.position;
  const position = rawPosition === undefined || rawPosition === "" ? 0 : Number(rawPosition);
  if (!Number.isInteger(position) || position < 0 || position > 9999) {
    throw new RequestValidationError("Display order must be a whole number between 0 and 9999.");
  }
  return {
    name: contentText(body, "name", "Name", 120),
    role: contentText(body, "role", "Role or title", 120),
    bio: contentText(body, "bio", "Bio", 2000, true),
    email,
    socials,
    position,
    removePhoto: contentBoolean(body?.removePhoto, "Photo removal"),
  };
}

function footerPayload(body) {
  const links = {};
  for (const [field, label] of [
    ["linkedinUrl", "LinkedIn URL"],
    ["instagramUrl", "Instagram URL"],
    ["facebookUrl", "Facebook URL"],
    ["twitterUrl", "Twitter/X URL"],
  ]) {
    const value = contentText(body, field, label, 2048, true);
    if (value) {
      let parsed;
      try {
        parsed = new URL(value);
      } catch {
        throw new RequestValidationError(`${label} must be a valid HTTP or HTTPS link.`);
      }
      if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new RequestValidationError(`${label} must be a valid HTTP or HTTPS link.`);
      }
    }
    links[field] = value;
  }
  const contactEmail = contentText(body, "contactEmail", "Contact email", 254, true);
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new RequestValidationError("Enter a valid contact email address.");
  }
  return {
    organizationName: contentText(body, "organizationName", "Organization name", 120),
    organizationDescription: contentText(body, "organizationDescription", "Organization description", 500, true),
    contactEmail,
    contactPhone: contentText(body, "contactPhone", "Contact phone", 60, true),
    contactAddress: contentText(body, "contactAddress", "Contact address", 240, true),
    ...links,
    copyrightText: contentText(body, "copyrightText", "Copyright text", 200),
  };
}

function publicCommitteeMember(member) {
  return {
    id: member.id,
    name: member.name,
    role: member.role,
    bio: member.bio,
    photo: member.photoFilename ? `/uploads/${member.photoFilename}` : member.photoUrl,
    position: member.position,
    socials: {
      instagram: member.instagramUrl,
      whatsapp: member.whatsappUrl,
      email: member.email ? `mailto:${member.email}` : "",
      linkedin: member.linkedinUrl,
      facebook: member.facebookUrl,
      twitter: member.twitterUrl,
    },
  };
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_request, _file, callback) => callback(null, uploadStagingDirectory),
    filename: (_request, _file, callback) => callback(null, randomUUID()),
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 10 },
  fileFilter: (_request, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
      return callback(new RequestValidationError("Photos must be JPEG, PNG, WebP, or GIF images."));
    }
    callback(null, true);
  },
});
const uploadGalleryPhotos = upload.array("photos", 10);

function cleanupFiles(files) {
  for (const file of files || []) {
    if (file.path && existsSync(file.path)) unlinkSync(file.path);
  }
}

function cleanupStoredPhotos(photos) {
  for (const photo of photos) {
    const storedPath = path.join(uploadDirectory, photo.filename);
    if (existsSync(storedPath)) unlinkSync(storedPath);
  }
}

function supportedImage(file) {
  const descriptor = openSync(file.path, "r");
  const header = Buffer.alloc(12);
  try {
    readSync(descriptor, header, 0, header.length, 0);
  } finally {
    closeSync(descriptor);
  }
  if (file.mimetype === "image/jpeg") return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  if (file.mimetype === "image/png") return header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (file.mimetype === "image/gif") return ["GIF87a", "GIF89a"].includes(header.subarray(0, 6).toString("ascii"));
  if (file.mimetype === "image/webp") {
    return header.subarray(0, 4).toString("ascii") === "RIFF" && header.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return false;
}

function stagePhotos(files, movedPhotos) {
  if (files.some((file) => !supportedImage(file))) {
    throw new RequestValidationError("One or more uploaded files are not valid images.");
  }
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  return files.map((file) => {
    const filename = `${randomUUID()}.${extensions[file.mimetype]}`;
    const destination = path.join(uploadDirectory, filename);
    renameSync(file.path, destination);
    const photo = { id: randomUUID(), filename, destination };
    movedPhotos.push(photo);
    return photo;
  });
}

function albumWithPhotos(album) {
  return {
    ...album,
    photos: database
      .prepare("SELECT id, filename, position FROM gallery_photos WHERE album_id = ? ORDER BY position")
      .all(album.id)
      .map((photo) => ({ id: photo.id, url: `/uploads/${photo.filename}`, position: photo.position })),
  };
}

function memberPayload(body) {
  const fields = {
    fullName: String(body?.fullName || "").trim(),
    dob: String(body?.dob || "").trim(),
    address: String(body?.address || "").trim(),
    yearOfStudy: String(body?.yearOfStudy || "").trim(),
    college: String(body?.college || "").trim(),
    email: String(body?.email || "").trim().toLowerCase(),
    phone: String(body?.phone || "").trim(),
    enrollmentNumber: String(body?.enrollmentNumber || "").trim(),
    department: String(body?.department || "").trim(),
    whyJoin: String(body?.whyJoin || "").trim(),
    username: String(body?.username || "").trim(),
    password: typeof body?.password === "string" ? body.password : "",
    confirmPassword: typeof body?.confirmPassword === "string" ? body.confirmPassword : "",
  };
  const required = [
    ["Full name", fields.fullName, 120],
    ["Address", fields.address, 500],
    ["College", fields.college, 180],
    ["Enrollment number", fields.enrollmentNumber, 64],
    ["Department", fields.department, 120],
    ["Why you want to join", fields.whyJoin, 2000],
  ];
  for (const [label, value, maxLength] of required) {
    if (!value || value.length > maxLength) throw new Error(`${label} is required and must be under ${maxLength} characters.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.dob)) throw new Error("Enter a valid date of birth.");
  const birthDate = new Date(`${fields.dob}T00:00:00.000Z`);
  if (Number.isNaN(birthDate.getTime()) || birthDate.toISOString().slice(0, 10) !== fields.dob) {
    throw new Error("Enter a valid date of birth.");
  }
  if (birthDate > new Date()) throw new Error("Date of birth cannot be in the future.");
  if (!["1st", "2nd", "3rd", "4th"].includes(fields.yearOfStudy)) {
    throw new Error("Select a valid year of study.");
  }
  if (fields.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    throw new Error("Enter a valid email address.");
  }
  if (!/^\d{10}$/.test(fields.phone)) throw new Error("Enter a 10-digit phone number.");
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(fields.username)) {
    throw new Error("Username must be 3–32 letters, numbers, dots, underscores, or hyphens.");
  }
  if (fields.password.length < 12 || fields.password.length > 128) {
    throw new Error("Password must be between 12 and 128 characters.");
  }
  if (fields.password !== fields.confirmPassword) throw new Error("Passwords do not match.");
  return fields;
}

app.get("/api/health", (request, response) => {
  try {
    database.prepare("SELECT 1").get();
    response.json({ ok: true, database: "ok" });
  } catch {
    response.status(503).json({ ok: false, database: "error" });
  }
});
app.get("/api/footer-settings", (request, response) => {
  const settings = database
    .prepare(
      `SELECT organization_name AS organizationName,
              organization_description AS organizationDescription,
              contact_email AS contactEmail, contact_phone AS contactPhone,
              contact_address AS contactAddress, linkedin_url AS linkedinUrl,
              instagram_url AS instagramUrl, facebook_url AS facebookUrl,
              twitter_url AS twitterUrl, copyright_text AS copyrightText
       FROM footer_settings WHERE id = 1`
    )
    .get();
  response.json({ settings });
});
app.patch("/api/footer-settings", requireAuth, requireAdmin, (request, response) => {
  let settings;
  try {
    settings = footerPayload(request.body);
  } catch (error) {
    return response.status(400).json({ error: error.message });
  }
  database
    .prepare(
      `UPDATE footer_settings
       SET organization_name = ?, organization_description = ?, contact_email = ?,
           contact_phone = ?, contact_address = ?, linkedin_url = ?, instagram_url = ?,
           facebook_url = ?, twitter_url = ?, copyright_text = ?, updated_at = ?
       WHERE id = 1`
    )
    .run(
      settings.organizationName,
      settings.organizationDescription,
      settings.contactEmail,
      settings.contactPhone,
      settings.contactAddress,
      settings.linkedinUrl,
      settings.instagramUrl,
      settings.facebookUrl,
      settings.twitterUrl,
      settings.copyrightText,
      new Date().toISOString()
    );
  response.json({ settings });
});
app.get("/api/session", (request, response) => {
  const token = getCookie(request, "asi_session");
  if (!token) return response.json({ user: null });
  const user = database
    .prepare(
      `SELECT users.id, users.username, users.email, users.full_name AS fullName,
              users.role, users.payment_status AS paymentStatus
       FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`
    )
    .get(createHash("sha256").update(token).digest("hex"), Date.now());
  if (!user) {
    clearSessionCookie(response);
    return response.json({ user: null });
  }
  response.json({ user });
});
app.get("/api/profile", requireAuth, (request, response) => {
  const profile = database
    .prepare(
      `SELECT id, username, email, full_name AS fullName, dob, address,
              year_of_study AS yearOfStudy, college, phone,
              enrollment_number AS enrollmentNumber, department, why_join AS whyJoin,
              role, payment_status AS paymentStatus, created_at AS createdAt
       FROM users WHERE id = ?`
    )
    .get(request.user.id);
  if (!profile) return response.status(404).json({ error: "Account not found." });
  response.json({ profile });
});
const loginLimit = Math.max(1, Number(process.env.LOGIN_RATE_LIMIT || 5));
const loginWindowMs = Math.max(1000, Number(process.env.LOGIN_RATE_WINDOW_MS || 15 * 60 * 1000));
app.post("/api/login", rateLimit(loginAttempts, loginLimit, loginWindowMs, "sign-in"), async (request, response) => {
  const rawIdentifier =
    typeof request.body?.username === "string"
      ? request.body.username
      : typeof request.body?.email === "string"
        ? request.body.email
        : "";
  const identifier = rawIdentifier.trim();
  const password = typeof request.body?.password === "string" ? request.body.password : "";
  if (!identifier || !password || password.length > 128) {
    return response.status(400).json({ error: "Enter your username or email and password." });
  }
  const user = database
    .prepare(
      `SELECT id, username, email, full_name AS fullName, role,
              payment_status AS paymentStatus, password_hash AS passwordHash
       FROM users
       WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE`
    )
    .get(identifier, identifier);
  const valid = await verifyPassword(password, user?.passwordHash || dummyPasswordHash);
  if (!user || !valid) return response.status(401).json({ error: "Incorrect username/email or password." });
  loginAttempts.delete(request.ip || request.socket.remoteAddress || "unknown");
  const previousToken = getCookie(request, "asi_session");
  if (previousToken) {
    database
      .prepare("DELETE FROM sessions WHERE token_hash = ?")
      .run(createHash("sha256").update(previousToken).digest("hex"));
  }
  createSession(user.id, response);
  response.json({
    user: {
      id: user.id,
      username: user.username,
      email: user.email || null,
      fullName: user.fullName || null,
      role: user.role,
      paymentStatus: user.paymentStatus,
    },
  });
});
app.post("/api/logout", requireAuth, (request, response) => {
  const token = getCookie(request, "asi_session");
  database
    .prepare("DELETE FROM sessions WHERE token_hash = ?")
    .run(createHash("sha256").update(token).digest("hex"));
  clearSessionCookie(response);
  response.json({ ok: true });
});
app.post(
  "/api/signup",
  rateLimit(signupAttempts, 10, 60 * 60 * 1000, "registration"),
  async (request, response) => {
    let fields;
    try {
      fields = memberPayload(request.body);
    } catch (error) {
      return response.status(400).json({ error: error.message });
    }
    const duplicateFields = [
      [
        database.prepare("SELECT 1 FROM users WHERE username = ? COLLATE NOCASE").get(fields.username),
        "That username is already in use. Choose a different username; administrator usernames are reserved too.",
      ],
      [
        database.prepare("SELECT 1 FROM users WHERE email = ? COLLATE NOCASE").get(fields.email),
        "An account with that email already exists. Sign in with its username or use another email.",
      ],
      [
        database.prepare("SELECT 1 FROM users WHERE enrollment_number = ? COLLATE NOCASE").get(fields.enrollmentNumber),
        "That enrollment number is already registered. Check it or contact the committee.",
      ],
    ];
    const duplicate = duplicateFields.find(([row]) => row);
    if (duplicate) return response.status(409).json({ error: duplicate[1] });

    const passwordHash = await hashPassword(fields.password);
    try {
      const result = database
        .prepare(
          `INSERT INTO users
            (username, email, password_hash, role, full_name, dob, address, year_of_study,
             college, phone, enrollment_number, department, why_join, payment_status, created_at)
           VALUES (?, ?, ?, 'member', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
        )
        .run(
          fields.username,
          fields.email,
          passwordHash,
          fields.fullName,
          fields.dob,
          fields.address,
          fields.yearOfStudy,
          fields.college,
          fields.phone,
          fields.enrollmentNumber,
          fields.department,
          fields.whyJoin,
          new Date().toISOString()
        );
      createSession(Number(result.lastInsertRowid), response);
      response.status(201).json({
        user: {
          id: Number(result.lastInsertRowid),
          username: fields.username,
          email: fields.email,
          fullName: fields.fullName,
          role: "member",
          paymentStatus: "pending",
        },
      });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return response.status(409).json({ error: "Registration details were just used. Check the username, email, and enrollment number." });
      }
      throw error;
    }
  }
);
app.get("/api/admin/members", requireAuth, requireAdmin, (request, response) => {
  const members = database
    .prepare(
      `SELECT id, username, full_name AS fullName, dob, address, year_of_study AS yearOfStudy,
              college, email, phone, enrollment_number AS enrollmentNumber,
              department, why_join AS whyJoin, created_at AS createdAt,
              payment_status AS paymentStatus
       FROM users WHERE role = 'member' ORDER BY created_at DESC`
    )
    .all();
  response.json({ members });
});
app.patch("/api/admin/members/:id/payment", requireAuth, requireAdmin, (request, response) => {
  const paymentStatus = request.body?.paymentStatus;
  if (!["pending", "paid", "waived"].includes(paymentStatus)) {
    return response.status(400).json({ error: "Payment status must be pending, paid, or waived." });
  }
  const result = database
    .prepare("UPDATE users SET payment_status = ? WHERE id = ? AND role = 'member'")
    .run(paymentStatus, Number(request.params.id));
  if (!result.changes) return response.status(404).json({ error: "Member registration not found." });
  response.json({ ok: true });
});

app.get("/api/committee", (request, response) => {
  const members = database
    .prepare(
      `SELECT id, name, role, bio, photo_url AS photoUrl, photo_filename AS photoFilename,
              email, instagram_url AS instagramUrl, whatsapp_url AS whatsappUrl,
              linkedin_url AS linkedinUrl, facebook_url AS facebookUrl, twitter_url AS twitterUrl,
              position
       FROM committee_members ORDER BY position, created_at, id`
    )
    .all()
    .map(publicCommitteeMember);
  response.json({ members });
});
app.post("/api/committee", requireAuth, requireAdmin, upload.single("photo"), (request, response) => {
  const file = request.file;
  const movedPhotos = [];
  let committed = false;
  try {
    const member = committeePayload(request.body);
    if (file && !supportedImage(file)) throw new RequestValidationError("The uploaded profile photo is not a valid image.");
    const photo = file ? stagePhotos([file], movedPhotos)[0] : null;
    const id = randomUUID();
    const now = new Date().toISOString();
    database
      .prepare(
        `INSERT INTO committee_members
          (id, name, role, bio, photo_url, photo_filename, email, instagram_url, whatsapp_url,
           linkedin_url, facebook_url, twitter_url, position, created_at, updated_at)
         VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        member.name,
        member.role,
        member.bio,
        photo?.filename || null,
        member.email,
        member.socials.instagram,
        member.socials.whatsapp,
        member.socials.linkedin,
        member.socials.facebook,
        member.socials.twitter,
        member.position,
        now,
        now
      );
    committed = true;
    const saved = database
      .prepare(
        `SELECT id, name, role, bio, photo_url AS photoUrl, photo_filename AS photoFilename,
                email, instagram_url AS instagramUrl, whatsapp_url AS whatsappUrl,
                linkedin_url AS linkedinUrl, facebook_url AS facebookUrl, twitter_url AS twitterUrl,
                position
         FROM committee_members WHERE id = ?`
      )
      .get(id);
    response.status(201).json({ member: publicCommitteeMember(saved) });
  } catch (error) {
    cleanupFiles(file ? [file] : []);
    if (!committed) cleanupStoredPhotos(movedPhotos);
    if (error instanceof RequestValidationError) return response.status(400).json({ error: error.message });
    throw error;
  }
});
app.patch("/api/committee/:id", requireAuth, requireAdmin, upload.single("photo"), (request, response) => {
  const file = request.file;
  const movedPhotos = [];
  let committed = false;
  try {
    const member = committeePayload(request.body);
    const existing = database
      .prepare("SELECT photo_url AS photoUrl, photo_filename AS photoFilename FROM committee_members WHERE id = ?")
      .get(request.params.id);
    if (!existing) {
      cleanupFiles(file ? [file] : []);
      return response.status(404).json({ error: "Committee member not found." });
    }
    if (file && !supportedImage(file)) throw new RequestValidationError("The uploaded profile photo is not a valid image.");
    const photo = file ? stagePhotos([file], movedPhotos)[0] : null;
    const removePhoto = !photo && member.removePhoto;
    const photoFilename = photo?.filename || (removePhoto ? null : existing.photoFilename);
    const photoUrl = photo ? "" : removePhoto ? "" : existing.photoUrl;
    const result = database
      .prepare(
        `UPDATE committee_members
         SET name = ?, role = ?, bio = ?, photo_url = ?, photo_filename = ?, email = ?,
             instagram_url = ?, whatsapp_url = ?, linkedin_url = ?, facebook_url = ?,
             twitter_url = ?, position = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        member.name,
        member.role,
        member.bio,
        photoUrl,
        photoFilename,
        member.email,
        member.socials.instagram,
        member.socials.whatsapp,
        member.socials.linkedin,
        member.socials.facebook,
        member.socials.twitter,
        member.position,
        new Date().toISOString(),
        request.params.id
      );
    if (!result.changes) {
      cleanupStoredPhotos(movedPhotos);
      return response.status(404).json({ error: "Committee member not found." });
    }
    committed = true;
    if (existing.photoFilename && (photo || removePhoto)) {
      cleanupStoredPhotos([{ filename: existing.photoFilename }]);
    }
    const saved = database
      .prepare(
        `SELECT id, name, role, bio, photo_url AS photoUrl, photo_filename AS photoFilename,
                email, instagram_url AS instagramUrl, whatsapp_url AS whatsappUrl,
                linkedin_url AS linkedinUrl, facebook_url AS facebookUrl, twitter_url AS twitterUrl,
                position
         FROM committee_members WHERE id = ?`
      )
      .get(request.params.id);
    response.json({ member: publicCommitteeMember(saved) });
  } catch (error) {
    cleanupFiles(file ? [file] : []);
    if (!committed) cleanupStoredPhotos(movedPhotos);
    if (error instanceof RequestValidationError) return response.status(400).json({ error: error.message });
    throw error;
  }
});
app.delete("/api/committee/:id", requireAuth, requireAdmin, (request, response) => {
  const existing = database
    .prepare("SELECT photo_filename AS photoFilename FROM committee_members WHERE id = ?")
    .get(request.params.id);
  if (!existing) return response.status(404).json({ error: "Committee member not found." });
  database.prepare("DELETE FROM committee_members WHERE id = ?").run(request.params.id);
  if (existing.photoFilename) cleanupStoredPhotos([{ filename: existing.photoFilename }]);
  response.json({ ok: true });
});

app.get("/api/train-events", (request, response) => {
  const events = database
    .prepare(
      `SELECT id, title, category, event_date AS date, event_time AS time, venue,
              active, created_at AS createdAt, updated_at AS updatedAt
       FROM train_events ORDER BY event_date, created_at`
    )
    .all()
    .map((event) => ({ ...event, active: Boolean(event.active) }));
  response.json({ events });
});
app.post("/api/train-events", requireAuth, requireAdmin, (request, response) => {
  let event;
  try {
    event = trainEventPayload(request.body);
  } catch (error) {
    return response.status(400).json({ error: error.message });
  }
  const id = randomUUID();
  const now = new Date().toISOString();
  database
    .prepare(
      `INSERT INTO train_events
        (id, title, category, event_date, event_time, venue, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, event.title, event.category, event.date, event.time, event.venue, Number(event.active), now, now);
  response.status(201).json({ event: { id, ...event, createdAt: now, updatedAt: now } });
});
app.patch("/api/train-events/:id", requireAuth, requireAdmin, (request, response) => {
  let event;
  try {
    event = trainEventPayload(request.body);
  } catch (error) {
    return response.status(400).json({ error: error.message });
  }
  const result = database
    .prepare(
      `UPDATE train_events
       SET title = ?, category = ?, event_date = ?, event_time = ?, venue = ?, active = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(
      event.title,
      event.category,
      event.date,
      event.time,
      event.venue,
      Number(event.active),
      new Date().toISOString(),
      request.params.id
    );
  if (!result.changes) return response.status(404).json({ error: "Homepage event not found." });
  response.json({ ok: true });
});
app.delete("/api/train-events/:id", requireAuth, requireAdmin, (request, response) => {
  const result = database.prepare("DELETE FROM train_events WHERE id = ?").run(request.params.id);
  if (!result.changes) return response.status(404).json({ error: "Homepage event not found." });
  response.json({ ok: true });
});

app.get("/api/journal-events", (request, response) => {
  const events = database
    .prepare(
      `SELECT id, title, category, event_date AS date, event_time AS time, venue, description,
              poster_url AS posterUrl, registration_url AS registrationUrl,
              registration_status AS registrationStatus, featured, created_at AS createdAt,
              updated_at AS updatedAt
       FROM journal_events ORDER BY event_date DESC, created_at DESC`
    )
    .all()
    .map((event) => ({ ...event, featured: Boolean(event.featured) }));
  response.json({ events });
});
app.post("/api/journal-events", requireAuth, requireAdmin, (request, response) => {
  let event;
  try {
    event = journalEventPayload(request.body);
  } catch (error) {
    return response.status(400).json({ error: error.message });
  }
  const id = randomUUID();
  const now = new Date().toISOString();
  database
    .prepare(
      `INSERT INTO journal_events
        (id, title, category, event_date, event_time, venue, description, poster_url,
         registration_url, registration_status, featured, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      event.title,
      event.category,
      event.date,
      event.time,
      event.venue,
      event.description,
      event.posterUrl,
      event.registrationUrl,
      event.registrationStatus,
      Number(event.featured),
      now,
      now
    );
  response.status(201).json({ event: { id, ...event, createdAt: now, updatedAt: now } });
});
app.patch("/api/journal-events/:id", requireAuth, requireAdmin, (request, response) => {
  let event;
  try {
    event = journalEventPayload(request.body);
  } catch (error) {
    return response.status(400).json({ error: error.message });
  }
  const result = database
    .prepare(
      `UPDATE journal_events
       SET title = ?, category = ?, event_date = ?, event_time = ?, venue = ?, description = ?,
           poster_url = ?, registration_url = ?, registration_status = ?, featured = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(
      event.title,
      event.category,
      event.date,
      event.time,
      event.venue,
      event.description,
      event.posterUrl,
      event.registrationUrl,
      event.registrationStatus,
      Number(event.featured),
      new Date().toISOString(),
      request.params.id
    );
  if (!result.changes) return response.status(404).json({ error: "Events Journal entry not found." });
  response.json({ ok: true });
});
app.delete("/api/journal-events/:id", requireAuth, requireAdmin, (request, response) => {
  const result = database.prepare("DELETE FROM journal_events WHERE id = ?").run(request.params.id);
  if (!result.changes) return response.status(404).json({ error: "Events Journal entry not found." });
  response.json({ ok: true });
});

app.get("/api/events", (request, response) => {
  const albums = database
    .prepare(
      `SELECT id, name, event_date AS date, venue, place, category, description,
              created_at AS createdAt, updated_at AS updatedAt
       FROM gallery_albums ORDER BY event_date DESC, created_at DESC`
    )
    .all()
    .map(albumWithPhotos);
  response.json({ events: albums });
});
app.post("/api/events", requireAuth, requireAdmin, uploadGalleryPhotos, (request, response) => {
  const files = request.files || [];
  let album;
  try {
    album = albumPayload(request.body);
    if (files.length < 3 || files.length > 10) {
      cleanupFiles(files);
      return response.status(400).json({ error: "Each new album needs 3–10 photos." });
    }
    const duplicate = database
      .prepare(
        `SELECT 1 FROM gallery_albums
         WHERE name = ? COLLATE NOCASE AND event_date = ? AND place = ? COLLATE NOCASE`
      )
      .get(album.name, album.date, album.place);
    if (duplicate) {
      cleanupFiles(files);
      return response.status(409).json({ error: "An album with this event name, date, and place already exists." });
    }
    const movedPhotos = [];
    try {
      const photos = stagePhotos(files, movedPhotos);
      const id = randomUUID();
      const now = new Date().toISOString();
      const insertAlbum = database.prepare(
        `INSERT INTO gallery_albums
          (id, name, event_date, venue, place, category, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const insertPhoto = database.prepare(
        "INSERT INTO gallery_photos (id, album_id, filename, position) VALUES (?, ?, ?, ?)"
      );
      database.transaction(() => {
        insertAlbum.run(
          id,
          album.name,
          album.date,
          album.venue,
          album.place,
          album.category,
          album.description,
          now,
          now
        );
        photos.forEach((photo, index) => insertPhoto.run(photo.id, id, photo.filename, index));
      })();
      response.status(201).json({ event: albumWithPhotos({ id, ...album, createdAt: now, updatedAt: now }) });
    } catch (error) {
      cleanupStoredPhotos(movedPhotos);
      throw error;
    }
  } catch (error) {
    cleanupFiles(files);
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return response.status(409).json({ error: "An album with these event details already exists." });
    }
    if (error instanceof RequestValidationError) return response.status(400).json({ error: error.message });
    throw error;
  }
});
app.patch("/api/events/:id", requireAuth, requireAdmin, (request, response) => {
  let album;
  try {
    album = albumPayload(request.body);
  } catch (error) {
    return response.status(400).json({ error: error.message });
  }
  const duplicate = database
    .prepare(
      `SELECT 1 FROM gallery_albums
       WHERE name = ? COLLATE NOCASE AND event_date = ? AND place = ? COLLATE NOCASE AND id != ?`
    )
    .get(album.name, album.date, album.place, request.params.id);
  if (duplicate) return response.status(409).json({ error: "An album with this event name, date, and place already exists." });
  const result = database
    .prepare(
      `UPDATE gallery_albums
       SET name = ?, event_date = ?, venue = ?, place = ?, category = ?, description = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(
      album.name,
      album.date,
      album.venue,
      album.place,
      album.category,
      album.description,
      new Date().toISOString(),
      request.params.id
    );
  if (!result.changes) return response.status(404).json({ error: "Gallery album not found." });
  response.json({ ok: true });
});
app.post("/api/events/:id/photos", requireAuth, requireAdmin, uploadGalleryPhotos, (request, response) => {
  const files = request.files || [];
  const album = database.prepare("SELECT id FROM gallery_albums WHERE id = ?").get(request.params.id);
  if (!album) {
    cleanupFiles(files);
    return response.status(404).json({ error: "Gallery album not found." });
  }
  if (!files.length) return response.status(400).json({ error: "Choose at least one photo to upload." });
  const existingCount = database
    .prepare("SELECT COUNT(*) AS count FROM gallery_photos WHERE album_id = ?")
    .get(album.id).count;
  if (existingCount + files.length > 10) {
    cleanupFiles(files);
    return response.status(400).json({ error: "Albums can contain no more than 10 photos." });
  }
  const movedPhotos = [];
  try {
    const photos = stagePhotos(files, movedPhotos);
    const nextPosition = database
      .prepare("SELECT COALESCE(MAX(position), -1) + 1 AS position FROM gallery_photos WHERE album_id = ?")
      .get(album.id).position;
    const insertPhoto = database.prepare(
      "INSERT INTO gallery_photos (id, album_id, filename, position) VALUES (?, ?, ?, ?)"
    );
    database.transaction(() =>
      photos.forEach((photo, index) =>
        insertPhoto.run(photo.id, album.id, photo.filename, nextPosition + index)
      )
    )();
    response.status(201).json({ event: albumWithPhotos(database.prepare(
      `SELECT id, name, event_date AS date, venue, place, category, description,
              created_at AS createdAt, updated_at AS updatedAt
       FROM gallery_albums WHERE id = ?`
    ).get(album.id)) });
  } catch (error) {
    cleanupFiles(files);
    cleanupStoredPhotos(movedPhotos);
    if (error instanceof RequestValidationError) return response.status(400).json({ error: error.message });
    throw error;
  }
});
app.delete("/api/events/:albumId/photos/:photoId", requireAuth, requireAdmin, (request, response) => {
  const photo = database
    .prepare("SELECT id, filename FROM gallery_photos WHERE id = ? AND album_id = ?")
    .get(request.params.photoId, request.params.albumId);
  if (!photo) return response.status(404).json({ error: "Gallery photo not found." });
  database.prepare("DELETE FROM gallery_photos WHERE id = ?").run(photo.id);
  cleanupStoredPhotos([photo]);
  response.json({ ok: true });
});
app.delete("/api/events/:id", requireAuth, requireAdmin, (request, response) => {
  const photos = database
    .prepare("SELECT filename FROM gallery_photos WHERE album_id = ?")
    .all(request.params.id);
  const result = database.prepare("DELETE FROM gallery_albums WHERE id = ?").run(request.params.id);
  if (!result.changes) return response.status(404).json({ error: "Gallery album not found." });
  cleanupStoredPhotos(photos);
  response.json({ ok: true });
});
app.use("/api", (request, response) => response.status(404).json({ error: "API endpoint not found." }));

const distributionDirectory = path.join(frontendDirectory, "dist");
app.use("/uploads", express.static(uploadDirectory, { fallthrough: true, index: false, immutable: true, maxAge: "1y" }));
app.use("/uploads", (request, response) => response.sendStatus(404));
app.use(express.static(distributionDirectory));
app.use((request, response, next) => {
  if (request.method === "GET" && !request.path.startsWith("/api/")) {
    return response.sendFile(path.join(distributionDirectory, "index.html"), (error) => {
      if (error) next(new Error("Build the frontend with npm run build before serving the production site."));
    });
  }
  next();
});
app.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  if (error instanceof RequestValidationError) {
    return response.status(400).json({ error: error.message });
  }
  if (error instanceof multer.MulterError) {
    const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return response.status(status).json({
      error: status === 413 ? "Each photo must be 8 MB or smaller." : "The uploaded photos could not be accepted.",
    });
  }
  console.error(error);
  response.status(500).json({ error: "The server could not complete the request." });
});

const host = process.env.HOST || (isProduction ? "0.0.0.0" : "127.0.0.1");
const PORT = Number(process.env.PORT || 3000);
if (process.env.DISABLE_AUTO_LISTEN !== "true") {
  const server = app.listen(PORT, host, () => console.log(`Server running on http://${host}:${PORT}`));
  const shutdown = (signal) => {
    console.log(`Received ${signal}, closing server...`);
    server.close(() => {
      try {
        database.close();
      } catch {}
      process.exit(0);
    });
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}
export { app, database };
