// Temporary preview events (replace or clear when live events are ready)
export const EV = [
  {
    t: "Applied Machine Learning & Data Science Bootcamp",
    c: "Workshops",
    d: "2027-01-18",
    tm: "10:00 AM – 4:00 PM",
    v: "SVPCET Auditorium, Nagpur",
    x: "Hands-on full-day workshop covering feature engineering, model evaluation, and real-world analytics pipelines guided by CSE (Data Science) faculty and IIM Bangalore mentors.",
    up: true,
    featured: true,
    regStatus: "Registration Open",
  },
  {
    t: "Nagpur Analytics & Insights Datathon",
    c: "Competitions",
    d: "2027-02-06",
    tm: "9:30 AM – 5:30 PM",
    v: "CSE (DS) Innovation Lab",
    x: "Team-based data storytelling and predictive modeling challenge where student squads solve industry-inspired problem statements.",
    up: true,
    regStatus: "Registration Open",
  },
  {
    t: "Decision Science in Modern Enterprises",
    c: "Guest Lectures",
    d: "2027-02-21",
    tm: "2:00 PM – 4:00 PM",
    v: "Seminar Hall B, SVPCET",
    x: "Interactive expert talk exploring how analytics teams translate raw operational data into executive strategy.",
    up: true,
    regStatus: "Registration Open",
  },
  {
    t: "Statistical Thinking & Python for Beginners",
    c: "Seminars",
    d: "2026-10-14",
    tm: "11:00 AM – 1:30 PM",
    v: "Main Seminar Hall, SVPCET",
    x: "Introductory seminar introducing exploratory data analysis, probability intuition, and clean visualization practices.",
    up: false,
    regStatus: "Archived",
  },
  {
    t: "ASI SVPCET Chapter Induction & Orientation",
    c: "Activities",
    d: "2025-09-10",
    tm: "3:00 PM – 5:00 PM",
    v: "Conference Room, Block A",
    x: "Welcoming new student members to the Analytics Society of India chapter with roadmap briefings and peer networking.",
    up: false,
    regStatus: "Archived",
  },
];
export const MIN_ALBUM_PHOTOS = 3;
export const API_BASE = "http://127.0.0.1:3000";
export const STATIC_DEMO = !["127.0.0.1", "localhost"].includes(location.hostname);

export const CM = [
  { name: "Member Name", role: "Faculty Coordinator" },
  { name: "Member Name", role: "Faculty Coordinator" },
  {
    name: "Kunjan Gurav",
    role: "Core Member · Technical Website",
    photo: "images/kunjan-gurav.png",
    socials: {
      instagram: "https://www.instagram.com/vedant_gurav__20/?utm_source=ig_web_button_share_sheet",
      email: "mailto:vedantgurav108@gmail.com",
      linkedin: "https://www.linkedin.com/in/kunjan-gurav-0374003b6?utm_source=share_via&utm_content=profile&utm_medium=member_android",
    },
  },
  {
    name: "Harsh Lokhande",
    role: "Core Member · Technical Website",
    socials: {
      instagram: "https://www.instagram.com/harsh_lokhande_07",
      email: "mailto:harshlokhandeshorts@gmail.com",
      linkedin: "https://www.linkedin.com/in/harshlokhande07",
    },
  },
  { name: "Member Name", role: "Core Member" },
  { name: "Member Name", role: "Core Member" },
  { name: "Member Name", role: "Core Member" },
  { name: "Member Name", role: "Core Member" },
];

export const state = {
  GL: [],
  activeAlbum: [],
  activeAlbumEvent: null,
  adminSession: false,
  currentUser: null,
  gf: "All",
  galleryError: "",
  galleryLoaded: false,
  galleryReturnFocus: null,
  galleryTouchStartX: null,
  gi: 0,
};

export const $ = (s) => document.querySelector(s);

export const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char])
  );

export const initials = (name) =>
  name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export const apiFetch = (url, options = {}) =>
  fetch(`${API_BASE}${url}`, { ...options, credentials: "include" });

export async function apiJson(response) {
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("Gallery backend server is not running on http://127.0.0.1:3000.");
  }
  if (!response.ok) throw new Error(data.error || "The request could not be completed.");
  return data;
}

export function authError(error) {
  return error instanceof TypeError
    ? "Gallery backend server is not running on http://127.0.0.1:3000."
    : error.message;
}

export function formatAlbumDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function syncEventTrainSpacing() {
  const marquee = $("#eventMarquee");
  if (!marquee) return;
  const gap = Math.max(0, marquee.clientWidth - 18);
  document.querySelectorAll(".event-train").forEach((train) => {
    train.style.paddingRight = `${gap}px`;
  });
}

export function setTheme(t) {
  document.documentElement.setAttribute("data-t", t);
  try {
    localStorage.setItem("asiTheme", t);
  } catch {}
}
