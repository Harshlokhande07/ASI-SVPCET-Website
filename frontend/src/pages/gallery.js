import {
  state,
  MIN_ALBUM_PHOTOS,
  API_BASE,
  STATIC_DEMO,
  $,
  escapeHtml,
  apiFetch,
  apiJson,
  formatAlbumDate,
} from "../state.js";

function galleryCollage() {
  const albums = state.GL.filter((album) => state.gf === "All" || album.category === state.gf);
  const previewCard = `<div class="collage-piece collage-piece-preview" aria-hidden="true"><div class="collage-photo collage-placeholder"><span>PHOTO PREVIEW</span><span class="collage-image-count">PREVIEW</span></div><div class="collage-info"><span class="collage-category">EVENT ALBUM</span><strong>Album title</strong><time>Event date</time><div class="collage-location"><span>Venue: Venue name</span><span>Place: Location</span></div></div></div>`;
  if (!state.GL.length) {
    return `<div class="gallery-collage" role="region" aria-label="Preview of the event photo collage"><div class="collage-grid">${Array.from({ length: 6 }, () => previewCard).join("")}</div></div>`;
  }
  if (!albums.length) {
    return `<div class="gallery-collage" role="region" aria-label="Event photo collage"><p class="collage-empty">No albums in this category yet.</p></div>`;
  }
  return `<div class="gallery-collage" role="region" aria-label="Event photo collage"><div class="collage-grid">${albums
    .map((album) => {
      const date = formatAlbumDate(album.date);
      const venue = album.venue || "";
      const place = album.place || "";
      const count = album.photos.length;
      const tag = count ? "button" : "article";
      const attributes = count
        ? `type="button" data-album-id="${escapeHtml(album.id)}" onclick="openAlbum(this.dataset.albumId,0)" aria-label="Open ${escapeHtml(album.name)} album, ${escapeHtml(date)}, venue ${escapeHtml(venue)}, place ${escapeHtml(place)}, ${count} photos"`
        : `aria-label="${escapeHtml(album.name)} album, ${escapeHtml(date)}, venue ${escapeHtml(venue)}, place ${escapeHtml(place)}, no photos added yet"`;
      const photo = count
        ? `<span class="collage-photo"><img src="${escapeHtml(album.photos[0].url)}" alt="" loading="lazy" decoding="async"><span class="collage-image-count">${count} PHOTOS</span></span>`
        : `<span class="collage-photo collage-photo-empty" aria-hidden="true"></span>`;
      return `<${tag} class="collage-piece" ${attributes}>${photo}<span class="collage-info"><span class="collage-category">${escapeHtml(album.category || "Events")}</span><strong>${escapeHtml(album.name)}</strong><time datetime="${escapeHtml(album.date)}">${escapeHtml(date)}</time><span class="collage-location"><span>Venue: <b>${escapeHtml(venue)}</b></span><span>Place: <b>${escapeHtml(place)}</b></span></span></span></${tag}>`;
    })
    .join("")}</div></div>`;
}

export async function loadGallery() {
  try {
    if (STATIC_DEMO) {
      const response = await fetch("./data/events.json", { cache: "no-cache" });
      if (!response.ok) throw new Error("Could not load the public gallery data.");
      const events = await response.json();
      if (!Array.isArray(events)) throw new Error("The public gallery data is invalid.");
      state.GL = events.map((event) => ({
        ...event,
        photos: event.photos.map((photo) => ({
          ...photo,
          url: new URL(photo.url.replace(/^\/+/, ""), location.href).href,
        })),
      }));
    } else {
      const result = await apiJson(await apiFetch("/api/events"));
      state.GL = result.events.map((event) => ({
        ...event,
        photos: event.photos.map((photo) => ({ ...photo, url: `${API_BASE}${photo.url}` })),
      }));
    }
    state.galleryError = "";
  } catch (error) {
    state.GL = [];
    state.galleryError = error instanceof TypeError ? "" : error.message;
  }
  state.galleryLoaded = true;
}

export function showG() {
  const photo = state.activeAlbum[state.gi];
  if (!photo || !state.activeAlbumEvent) return;
  $("#gp").src = photo.url;
  $("#gp").alt = `${state.activeAlbumEvent.name}, photo ${state.gi + 1}`;
  $("#galleryPhotoTitle").textContent = state.activeAlbumEvent.name;
  $("#gc").textContent = [
    formatAlbumDate(state.activeAlbumEvent.date),
    state.activeAlbumEvent.venue && `Venue: ${state.activeAlbumEvent.venue}`,
    state.activeAlbumEvent.place && `Place: ${state.activeAlbumEvent.place}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const description = $("#galleryDescription");
  description.textContent = state.activeAlbumEvent.description || "";
  description.hidden = !state.activeAlbumEvent.description;
  $("#gcounter").textContent = `${state.gi + 1} of ${state.activeAlbum.length}`;
  $("#prevPhoto").hidden = state.activeAlbum.length < 2;
  $("#nextPhoto").hidden = state.activeAlbum.length < 2;
  const thumbnails = $("#galleryThumbnails");
  if (thumbnails.children.length !== state.activeAlbum.length) {
    thumbnails.innerHTML = state.activeAlbum
      .map(
        (item, index) =>
          `<button class="lb-thumb" type="button" aria-label="Show photo ${index + 1}" aria-pressed="${index === state.gi}" onclick="selectGalleryPhoto(${index})"><img src="${escapeHtml(item.url)}" alt="" loading="lazy"></button>`
      )
      .join("");
  }
  Array.from(thumbnails.children).forEach((thumb, index) =>
    thumb.setAttribute("aria-pressed", String(index === state.gi))
  );
  thumbnails.hidden = state.activeAlbum.length < 2;
}

export function openAlbum(id, index = 0) {
  state.activeAlbumEvent = state.GL.find((event) => event.id === id);
  if (!state.activeAlbumEvent || !state.activeAlbumEvent.photos.length) return;
  state.galleryReturnFocus = document.activeElement;
  state.activeAlbum = state.activeAlbumEvent.photos;
  state.gi = Math.max(0, Math.min(index, state.activeAlbum.length - 1));
  $("#galleryThumbnails").innerHTML = "";
  showG();
  const modal = $("#gm");
  modal.setAttribute("aria-hidden", "false");
  modal.classList.add("on");
  document.body.classList.add("gallery-modal-open");
  $("#galleryClose").focus();
}

export function closeG() {
  const modal = $("#gm");
  if (!modal.classList.contains("on")) return;
  modal.classList.remove("on");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("gallery-modal-open");
  if (state.galleryReturnFocus && state.galleryReturnFocus.isConnected) state.galleryReturnFocus.focus();
  state.galleryReturnFocus = null;
}

export function gs(d) {
  if (state.activeAlbum.length < 2) return;
  state.gi = (state.gi + d + state.activeAlbum.length) % state.activeAlbum.length;
  showG();
}

export function selectGalleryPhoto(index) {
  if (index < 0 || index >= state.activeAlbum.length) return;
  state.gi = index;
  showG();
}

export async function addAlbum(e, onDone) {
  e.preventDefault();
  const form = e.target;
  const button = form.querySelector("button");
  const errorMessage = form.querySelector("#albumError");
  errorMessage.textContent = "";
  if (form.elements.photos.files.length < MIN_ALBUM_PHOTOS) {
    errorMessage.textContent = "Each album needs at least 3 photos.";
    return false;
  }
  button.disabled = true;
  try {
    await apiJson(await apiFetch("/api/events", { method: "POST", body: new FormData(form) }));
    form.reset();
    state.galleryError = "";
    await loadGallery();
    onDone?.();
  } catch (error) {
    errorMessage.textContent =
      error instanceof TypeError
        ? "Gallery backend server is not running on http://127.0.0.1:3000."
        : error.message;
  } finally {
    button.disabled = false;
  }
  return false;
}

export async function deleteAlbum(id, onDone) {
  if (!confirm("Delete this event and all of its photos?")) return;
  try {
    await apiJson(await apiFetch(`/api/events/${encodeURIComponent(id)}`, { method: "DELETE" }));
    await loadGallery();
    onDone?.();
  } catch (error) {
    state.galleryError =
      error instanceof TypeError
        ? "Gallery backend server is not running on http://127.0.0.1:3000."
        : error.message;
    onDone?.();
  }
}

export function renderGallery() {
  return `<section><div class="w"><h2>Gallery</h2>${state.galleryError ? `<div class="c admin-note" style="color:#b91c1c">${escapeHtml(state.galleryError)}</div>` : ""}${state.adminSession ? `<div class="ab"><h3>Create Event Album</h3><form id="albumForm" onsubmit="return addAlbum(event)"><label>Event Name<input name="name" maxlength="120" required></label><label>Event Date<input name="date" type="date" required></label><label>Venue<input name="venue" maxlength="160" placeholder="Auditorium, classroom, etc." required></label><label>Place<input name="place" maxlength="160" placeholder="Campus or city" required></label><label>Category<select name="category"><option>Events</option><option>Workshops</option><option>Meetings</option><option>Activities</option></select></label><label>Description<textarea name="description" rows="3" maxlength="2000"></textarea></label><label>Photos<input name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple required></label><p id="albumError" class="error" aria-live="polite"></p><small class="upload-help">Choose 3–10 photos (8 MB max each). Event name, date, and place must be unique.</small><button class="btn">Create Album</button></form></div>` : ""}<div class="tabs">${["All", "Events", "Workshops", "Meetings", "Activities"]
    .map((t) => `<button class="${state.gf === t ? "on" : ""}" onclick="setGalleryFilter('${t}')">${t}</button>`)
    .join("")}</div>${galleryCollage()}${state.adminSession && state.GL.length ? `<div class="admin-album-list"><h3>Manage Event Albums</h3>${state.GL.map((g) => `<div class="admin-album-row"><p>${escapeHtml(g.name)} · ${g.photos.length} ${g.photos.length === 1 ? "photo" : "photos"}</p><button class="btn o" onclick="deleteAlbum('${escapeHtml(g.id)}')">Delete Album</button></div>`).join("")}</div>` : ""}</div></section>`;
}
