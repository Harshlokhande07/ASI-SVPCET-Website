import {
  state,
  MIN_ALBUM_PHOTOS,
  API_BASE,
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
    const result = await apiJson(await apiFetch("/api/events"));
    state.GL = result.events.map((event) => ({
      ...event,
      photos: event.photos.map((photo) => ({ ...photo, url: `${API_BASE}${photo.url}` })),
    }));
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
  const errorMessage = form.querySelector("#albumError");
  errorMessage.textContent = "";
  const id = form.elements.id.value;
  const files = form.elements.photos.files;
  if (!id && files.length < MIN_ALBUM_PHOTOS) {
    errorMessage.textContent = "Each album needs at least 3 photos.";
    return false;
  }
  try {
    if (id) {
      const payload = Object.fromEntries(new FormData(form));
      delete payload.id;
      delete payload.photos;
      await apiJson(
        await apiFetch(`/api/events/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      );
      if (files.length) {
        const photos = new FormData();
        Array.from(files).forEach((photo) => photos.append("photos", photo));
        await apiJson(
          await apiFetch(`/api/events/${encodeURIComponent(id)}/photos`, {
            method: "POST",
            body: photos,
          })
        );
      }
    } else {
      await apiJson(await apiFetch("/api/events", { method: "POST", body: new FormData(form) }));
    }
    resetAlbumForm();
    state.galleryError = "";
    await loadGallery();
    onDone?.();
  } catch (error) {
    state.galleryError =
      error instanceof TypeError
        ? "The site API is unavailable. Start the backend server and try again."
        : error.message;
    errorMessage.textContent = state.galleryError;
    await loadGallery();
    onDone?.();
  }
  return false;
}

export function editAlbum(id) {
  const album = state.GL.find((item) => item.id === id);
  const form = $("#albumForm");
  if (!album || !form) return;
  for (const [name, value] of Object.entries(album)) {
    const field = form.elements.namedItem(name);
    if (field && field.type !== "file") field.value = value ?? "";
  }
  form.elements.id.value = album.id;
  form.elements.photos.required = false;
  form.querySelector("button[type=submit]").textContent = "Save Album";
  $("#albumError").textContent = "";
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

export function resetAlbumForm() {
  const form = $("#albumForm");
  if (!form) return;
  form.reset();
  form.elements.id.value = "";
  form.elements.photos.required = true;
  form.querySelector("button[type=submit]").textContent = "Create Album";
  $("#albumError").textContent = "";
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
        ? "The site API is unavailable. Start the backend server and try again."
        : error.message;
    onDone?.();
  }
}

export async function deleteGalleryPhoto(albumId, photoId, onDone) {
  if (!confirm("Remove this photo from the album?")) return;
  try {
    await apiJson(
      await apiFetch(`/api/events/${encodeURIComponent(albumId)}/photos/${encodeURIComponent(photoId)}`, {
        method: "DELETE",
      })
    );
    await loadGallery();
    onDone?.();
  } catch (error) {
    state.galleryError =
      error instanceof TypeError
        ? "The site API is unavailable. Start the backend server and try again."
        : error.message;
    onDone?.();
  }
}

export function renderGallery() {
  const albumForm = state.adminSession
    ? `<div class="ab"><h3>Create Event Album</h3><form id="albumForm" onsubmit="return addAlbum(event)"><input type="hidden" name="id"><label>Event Name<input name="name" maxlength="120" required></label><label>Event Date<input name="date" type="date" required></label><label>Venue<input name="venue" maxlength="160" placeholder="Auditorium, classroom, etc." required></label><label>Place<input name="place" maxlength="160" required></label><label>Category<select name="category"><option>Events</option><option>Workshops</option><option>Meetings</option><option>Activities</option></select></label><label>Description<textarea name="description" rows="3" maxlength="2000"></textarea></label><label>Photos<input name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple required></label><p id="albumError" class="error" aria-live="polite"></p><small class="upload-help">New albums need 3–10 photos; add up to 10 total (8 MB max each). Event name, date, and place must be unique.</small><div class="admin-content-actions"><button class="btn" type="submit">Create Album</button><button class="btn o" type="button" onclick="resetAlbumForm()">Cancel edit</button></div></form></div>`
    : "";
  const albumManager = state.adminSession && state.GL.length
    ? `<div class="admin-album-list"><h3>Manage Event Albums and Hanging Photos</h3>${state.GL
        .map(
          (album) => `<article class="admin-album-entry"><div class="admin-album-row"><div><strong>${escapeHtml(album.name)}</strong><p>${album.photos.length} ${album.photos.length === 1 ? "photo" : "photos"} · ${escapeHtml(album.date)}</p></div><div class="admin-content-actions"><button class="btn o" type="button" data-id="${escapeHtml(album.id)}" onclick="editAlbum(this.dataset.id)">Edit Album</button><button class="btn o" type="button" data-id="${escapeHtml(album.id)}" onclick="deleteAlbum(this.dataset.id)">Delete Album</button></div></div><div class="admin-photo-list">${album.photos
            .map(
              (photo) => `<div class="admin-photo-item"><img src="${escapeHtml(photo.url)}" alt="${escapeHtml(album.name)} photo" loading="lazy"><button class="btn o" type="button" data-album-id="${escapeHtml(album.id)}" data-photo-id="${escapeHtml(photo.id)}" onclick="deleteGalleryPhoto(this.dataset.albumId,this.dataset.photoId)">Remove photo</button></div>`
            )
            .join("")}</div></article>`
        )
        .join("")}</div>`
    : "";
  const albumEditor = state.adminSession
    ? `<details class="admin-editor-details gallery-editor"><summary class="btn o">Edit Gallery</summary><div class="admin-editor-panel">${albumForm}${albumManager}</div></details>`
    : "";
  return `<section><div class="w"><h2>Gallery</h2>${state.galleryError ? `<div class="c admin-note" style="color:#b91c1c">${escapeHtml(state.galleryError)}</div>` : ""}${albumEditor}<div class="tabs">${["All", "Events", "Workshops", "Meetings", "Activities"]
    .map((t) => `<button class="${state.gf === t ? "on" : ""}" onclick="setGalleryFilter('${t}')">${t}</button>`)
    .join("")}</div>${galleryCollage()}</div></section>`;
}
