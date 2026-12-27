import { CM } from "./data/committee.js";

export { CM };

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
];
export const MIN_ALBUM_PHOTOS = 3;
export const API_BASE = ["127.0.0.1", "localhost"].includes(location.hostname)
  ? `${location.protocol}//${location.hostname}:3000`
  : "";

export const state = {
  GL: [],
  activeAlbum: [],
  activeAlbumEvent: null,
  adminSession: false,
  currentUser: null,
  memberProfile: null,
  profileError: "",
  committeeMembers: null,
  committeeError: "",
  adminCommitteeError: "",
  journalEvents: null,
  journalError: "",
  trainEvents: null,
  trainError: "",
  adminTrainEvents: [],
  adminTrainError: "",
  adminJournalError: "",
  footerSettings: null,
  footerError: "",
  adminFooterError: "",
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

export const apiFetch = async (url, options = {}) => {
  const response = await fetch(`${API_BASE}${url}`, { ...options, credentials: "include" });
  if (response.status === 401 && state.currentUser && !["/api/login", "/api/signup"].includes(url)) {
    state.currentUser = null;
    state.adminSession = false;
    state.memberProfile = null;
    window.dispatchEvent(new CustomEvent("asi:session-expired"));
  }
  return response;
};

export async function apiJson(response) {
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("The site API returned an invalid response.");
  }
  if (!response.ok) throw new Error(data.error || "The request could not be completed.");
  return data;
}

export function authError(error) {
  return error instanceof TypeError
    ? "The site API is unavailable. Start the backend server and try again."
    : error.message;
}

export async function loadJournalEvents() {
  try {
    const result = await apiJson(await apiFetch("/api/journal-events"));
    state.journalEvents = result.events;
    state.journalError = "";
  } catch (error) {
    state.journalEvents = null;
    state.journalError = authError(error);
  }
}

export async function loadTrainEvents() {
  try {
    const result = await apiJson(await apiFetch("/api/train-events"));
    state.trainEvents = result.events;
    state.trainError = "";
  } catch (error) {
    state.trainEvents = null;
    state.trainError = authError(error);
  }
}

export const publicPhotoUrl = (value) =>
  String(value || "").startsWith("/uploads/") ? `${API_BASE}${value}` : value;

export async function loadCommittee() {
  try {
    const result = await apiJson(await apiFetch("/api/committee"));
    state.committeeMembers = result.members.map((member) => ({
      ...member,
      photo: publicPhotoUrl(member.photo),
    }));
    state.committeeError = "";
  } catch (error) {
    state.committeeMembers = null;
    state.committeeError = authError(error);
  }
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
