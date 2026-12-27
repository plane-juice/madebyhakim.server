// ─── state ────────────────────────────────────────────────────────────────────
let currentAlbum, currentGroup;
let loading = false;
let pastObserved;
let thumbnails = [];
let nextCursor = -1;
let currentPreviewIndex = -1;
let selectedIds = new Set();
let viewMode = "grid";
let isSelecting = false;
let sortMode = "date-desc";
const pendingWatcherGenerations = new Set();

// Cancellation token — incremented on every showThumbnails call
let viewGeneration = 0;

// ─── intersection observer ────────────────────────────────────────────────────
const observer = new IntersectionObserver(async ([entry]) => {
  if (!entry.isIntersecting || loading) return;
  loading = true;
  await addThumbnails();
  loading = false;
}, { rootMargin: "200px" });

// ─── url helpers ──────────────────────────────────────────────────────────────
function thumbURL(p) {
  if (p._thumbOverride) return p._thumbOverride;
  return `/group_photos/${currentGroup.id}/${currentAlbum.id}/${p.id}/thumbnail`;
}
function previewURL(p) {
  if (p._thumbOverride) return p._thumbOverride;
  return `/group_photos/${currentGroup.id}/${currentAlbum.id}/${p.id}/preview`;
}

function processingLabel(photo) {
  if (photo.processingStatus === "failed") return "Processing failed";
  if (photo.processingStatus === "queued") return "Queued for processing";
  return photo.mime?.startsWith("video/")
    ? "Processing video…"
    : "Processing image…";
}

async function watchPendingUploadCards(generation) {
  try {
    while (generation === viewGeneration) {
      const pending = thumbnails.filter(
        (photo) => photo.processingStatus && photo.processingStatus !== "failed",
      );
      if (!pending.length) return;

      const completed = await Promise.all(
        pending.map(async (photo) => {
          try {
            const result = await getVideoProcessingStatus(
              currentGroup.id,
              currentAlbum.id,
              photo.id,
            );
            photo.processingStatus = result.status === "ready" ? null : result.status;
            delete photo.statusCheckErrorLogged;
            const card = view.querySelector(`.card[data-id="${photo.id}"]`);
            const label = card?.querySelector(".processing-placeholder-status");
            if (label && photo.processingStatus) {
              label.textContent = processingLabel(photo);
            }
            return result.status === "ready";
          } catch (error) {
            const card = view.querySelector(`.card[data-id="${photo.id}"]`);
            const label = card?.querySelector(".processing-placeholder-status");
            if (label) label.textContent = "Status unavailable · still on server";
            if (!photo.statusCheckErrorLogged) {
              console.error(`Could not refresh processing status for photo ${photo.id}:`, error);
              photo.statusCheckErrorLogged = true;
            }
            return false;
          }
        }),
      );

      if (generation !== viewGeneration) return;
      if (completed.some(Boolean)) {
        await showThumbnails(currentAlbum, currentGroup);
        return;
      }
      await sleep(2500);
    }
  } finally {
    pendingWatcherGenerations.delete(generation);
  }
}

// ─── view mode ────────────────────────────────────────────────────────────────
function setViewMode(mode) {
  viewMode = mode;
  view.className = mode;
  const btn = document.getElementById("viewBtn");
  const map = { grid: "⊞", large: "⬜", list: "≡" };
  if (btn) btn.textContent = map[mode] || "⊞";
}

// ─── select mode ──────────────────────────────────────────────────────────────
function toggleSelectMode() {
  isSelecting = !isSelecting;
  selectedIds.clear();
  document.querySelectorAll(".card").forEach(el => el.classList.remove("selected"));
  document.body.classList.toggle("select-mode", isSelecting);
  updateSidebar("album", {
    name: currentAlbum.name,
    dateCreated: currentAlbum.date
  });
}

function toggleCardSelected(card, id) {
  if (selectedIds.has(id)) {
    selectedIds.delete(id);
    card.classList.remove("selected");
  } else {
    selectedIds.add(id);
    card.classList.add("selected");
  }
  const countEl = document.getElementById("selectedCount");
  if (countEl) countEl.textContent = selectedIds.size ? `${selectedIds.size} selected` : "";
}

// ─── delete ──────────────────────────────────────────────────────────────────
async function deleteSelected() {
  const ids = [...selectedIds];
  if (!ids.length) return;
  if (!await showConfirm(`Delete ${ids.length} photo${ids.length > 1 ? 's' : ''}`, `This cannot be undone.`, true)) return;
  await Promise.all(ids.map(id =>
    deletePhoto(currentGroup.id, currentAlbum.id, id).catch(e => console.error("Delete failed", id, e))
  ));
  thumbnails = thumbnails.filter(t => !ids.includes(t.id));
  ids.forEach(id => {
    const card = view.querySelector(`.card[data-id="${id}"]`);
    if (card) card.remove();
  });
  selectedIds.clear();
  isSelecting = false;
  document.body.classList.remove("select-mode");
  updateSidebar("album", { name: currentAlbum.name, dateCreated: currentAlbum.date });
}

// ─── move ─────────────────────────────────────────────────────────────────────
async function moveSelected() {
  const ids = [...selectedIds];
  if (!ids.length) return;

  // Fetch all albums in the group, excluding current
  const albums = (await getAlbums(currentGroup.id)).filter(a => a.id !== currentAlbum.id);
  if (!albums.length) { await showAlert("No other albums", "Create another album first."); return; }

  // Build a simple picker dialog
  const backdrop = document.createElement("div");
  backdrop.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:2000;display:flex;align-items:center;justify-content:center;";

  const box = document.createElement("div");
  box.style.cssText = "background:#0f172a;border:1px solid #1e293b;border-radius:0.75rem;padding:1.5rem;min-width:16rem;max-width:90vw;";

  const title = document.createElement("div");
  title.style.cssText = "color:#60a5fa;font-weight:600;margin-bottom:1rem;";
  title.textContent = `Move ${ids.length} photo${ids.length > 1 ? "s" : ""} to…`;
  box.appendChild(title);

  albums.forEach(album => {
    const btn = document.createElement("button");
    btn.textContent = album.name;
    btn.style.cssText = "display:block;width:100%;text-align:left;background:#1e293b;border:1px solid #334155;color:#e2e8f0;padding:0.625rem 0.875rem;border-radius:0.5rem;margin-bottom:0.5rem;cursor:pointer;font-family:inherit;font-size:0.875rem;";
    btn.onmouseenter = () => { btn.style.borderColor = "#3b82f6"; };
    btn.onmouseleave = () => { btn.style.borderColor = "#334155"; };
    btn.onclick = async () => {
      document.body.removeChild(backdrop);
      await Promise.all(ids.map(id =>
        movePhoto(currentGroup.id, currentAlbum.id, album.id, id).catch(e => console.error("Move failed", id, e))
      ));
      thumbnails = thumbnails.filter(t => !ids.includes(t.id));
      ids.forEach(id => {
        const card = view.querySelector(`.card[data-id="${id}"]`);
        if (card) card.remove();
      });
      selectedIds.clear();
      isSelecting = false;
      document.body.classList.remove("select-mode");
      updateSidebar("album", { name: currentAlbum.name, dateCreated: currentAlbum.date });
    };
    box.appendChild(btn);
  });

  const cancel = document.createElement("button");
  cancel.textContent = "Cancel";
  cancel.style.cssText = "display:block;width:100%;text-align:center;background:transparent;border:1px solid #334155;color:#94a3b8;padding:0.5rem;border-radius:0.5rem;cursor:pointer;font-family:inherit;font-size:0.875rem;margin-top:0.25rem;";
  cancel.onclick = () => document.body.removeChild(backdrop);
  box.appendChild(cancel);

  backdrop.appendChild(box);
  backdrop.onclick = e => { if (e.target === backdrop) document.body.removeChild(backdrop); };
  document.body.appendChild(backdrop);
}
/// ─── download previews ────────────────────────────────────────────────────────
async function downloadSelected() {
  const ids = [...selectedIds];

  if (!ids.length) return;

  try {
    const blob = await downloadPreviews(
      currentGroup.id,
      currentAlbum.id,
      ids
    );

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentAlbum.name || "album"} - previews.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();

    URL.revokeObjectURL(url);

  } catch (e) {
    console.error("Preview download failed:", e);
  }

  selectedIds.clear();

  document
    .querySelectorAll(".card.selected")
    .forEach(el => el.classList.remove("selected"));

  isSelecting = false;
  document.body.classList.remove("select-mode");

  updateSidebar("album", {
    name: currentAlbum.name,
    dateCreated: currentAlbum.date
  });
}


// ─── download fulls ───────────────────────────────────────────────────────────
async function downloadSelectedFull() {
  const ids = [...selectedIds];

  if (!ids.length) return;

  try {
    const blob = await downloadFulls(
      currentGroup.id,
      currentAlbum.id,
      ids
    );

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentAlbum.name || "album"} - fulls.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();

    URL.revokeObjectURL(url);

  } catch (e) {
    console.error("Full download failed:", e);
  }

  selectedIds.clear();

  document
    .querySelectorAll(".card.selected")
    .forEach(el => el.classList.remove("selected"));

  isSelecting = false;
  document.body.classList.remove("select-mode");

  updateSidebar("album", {
    name: currentAlbum.name,
    dateCreated: currentAlbum.date
  });
}

// ─── sort ─────────────────────────────────────────────────────────────────────
function applySortToCards() {
  const addCard = view.querySelector(".card.add");
  const cards = [...view.querySelectorAll(".card:not(.add)")];

  const sorted = [...thumbnails].sort((a, b) => {
    switch (sortMode) {
      case "date-asc":  return new Date(a.date) - new Date(b.date);
      case "date-desc": return new Date(b.date) - new Date(a.date);
      case "name-asc":  return (a.name || "").localeCompare(b.name || "");
      case "name-desc": return (b.name || "").localeCompare(a.name || "");
      case "type":      return (a.name || "").split(".").pop().localeCompare((b.name || "").split(".").pop());
      default: return 0;
    }
  });

  sorted.forEach(p => {
    const card = cards.find(c => c.dataset.id === String(p.id));
    if (card) view.appendChild(card);
  });
  if (addCard) view.insertBefore(addCard, view.firstChild);
}

// ─── preload cache ────────────────────────────────────────────────────────────
// Maps index → Promise<"image"|"video">
const preloadCache = new Map();

function preloadAdjacent(index) {
  for (const i of [index - 1, index + 1]) {
    if (i < 0 || i >= thumbnails.length || preloadCache.has(i)) continue;
    preloadCache.set(i, detectMediaType(previewURL(thumbnails[i])));
  }
}

function detectMediaType(url) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload  = () => resolve("image");
    img.onerror = () => resolve("video");
    img.crossOrigin = "use-credentials";
    img.src = url;
  });
}

// ─── add thumbnails ───────────────────────────────────────────────────────────
async function addThumbnails() {
    
  if (nextCursor === null) return;
  const gen = viewGeneration;

  const data = await getThumbnails(
    currentGroup.id,
    currentAlbum.id,
    nextCursor === -1 ? null : nextCursor
  );

  // If user navigated away while fetching, discard
  if (gen !== viewGeneration) return;

  const newPhotos = data.photos || [];
  const startIdx = thumbnails.length;
  thumbnails = [...thumbnails, ...newPhotos];
  nextCursor = data.nextCursor ?? null;
  let lastSelectedIndex = null;
  
  for (let i = startIdx; i < thumbnails.length; i++) {
    if (gen !== viewGeneration) return;
    const p = thumbnails[i];

    const el = document.createElement("div");
    el.className = "card";
    el.dataset.id = p.id;

    if (i === thumbnails.length - 1) {
      if (pastObserved) observer.unobserve(pastObserved);
      observer.observe(el);
      pastObserved = el;
    }

    if (p.processingStatus) {
      el.classList.add("processing-placeholder");
      el.setAttribute("aria-label", `${p.name}: ${processingLabel(p)}`);

      const icon = document.createElement("div");
      icon.className = "processing-placeholder-icon";
      icon.textContent = p.mime?.startsWith("video/") ? "▶" : "◷";

      const name = document.createElement("div");
      name.className = "card-name";
      name.textContent = p.name;

      const status = document.createElement("div");
      status.className = "processing-placeholder-status";
      status.textContent = processingLabel(p);

      el.append(icon, name, status);
      view.appendChild(el);
      continue;
    }

    const img = document.createElement("img");
    img.src = thumbURL(p);
    img.draggable = false;
    img.loading = "lazy";
    // Hide card until thumbnail loads to avoid broken-image icons
    img.onerror = () => { el.style.display = "none"; };

    const name = document.createElement("div");
    name.className = "card-name";
    name.textContent = p.name;

    const meta = document.createElement("div");
    meta.className = "card-meta";
    const datePart = p.date ? new Date(p.date).toLocaleDateString(undefined, {month:"short",day:"numeric"}) : "";
    const uploaderPart = p.uploader || "";
    meta.textContent = [datePart, uploaderPart].filter(Boolean).join(" · ");

    const checkbox = document.createElement("div");
    checkbox.className = "card-checkbox";

    // Long-press enters select mode
    let pressTimer;
let pressStartX = 0;
let pressStartY = 0;

el.addEventListener("pointerdown", (e) => {
    pressStartX = e.clientX;
    pressStartY = e.clientY;

    pressTimer = setTimeout(() => {
        if (!isSelecting) {
            isSelecting = true;
            document.body.classList.add("select-mode");

            updateSidebar("album", {
                name: currentAlbum.name,
                dateCreated: currentAlbum.date
            });
        }

   
        lastSelectedIndex = i;

        pressTimer = null;
    }, 500);
});

el.addEventListener("pointermove", (e) => {
    if (!pressTimer) return;

    const dx = e.clientX - pressStartX;
    const dy = e.clientY - pressStartY;

    // Only cancel if the pointer actually moved
    if (Math.hypot(dx, dy) > 10) {
        clearTimeout(pressTimer);
        pressTimer = null;
    }
});

el.addEventListener("pointerup", () => {
    if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
    }
});

el.addEventListener("pointercancel", () => {
    if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
    }
});

el.addEventListener("contextmenu", e => e.preventDefault());
   el.onclick = (e) => {
  // If we're already selecting, normal click just toggles this card
  if (isSelecting && !e.shiftKey) {
    toggleCardSelected(el, p.id);
    lastSelectedIndex = i;
    return;
  }

  // Shift-click = range selection
  if (e.shiftKey) {
    // Enter selection mode if we aren't already in it
    if (!isSelecting) {
      isSelecting = true;
      document.body.classList.add("select-mode");

      updateSidebar("album", {
        name: currentAlbum.name,
        dateCreated: currentAlbum.date
      });
    }

    // No anchor yet → just select this one
    if (lastSelectedIndex === null) {
      toggleCardSelected(el, p.id);
      lastSelectedIndex = i;
      return;
    }

    const parent = el.parentElement;
const elIndex = [...parent.children].indexOf(el); // Find anchor ONCE

const start = Math.min(lastSelectedIndex, i);
const end = Math.max(lastSelectedIndex, i);
lastSelectedIndex = i;
// Check whether the entire thumbnail range is already selected
let allSelected = true;

for (let j = start; j <= end; j++) {
  if (!selectedIds.has(thumbnails[j].id)) {
    allSelected = false;
    break;
  }
}

// Apply selection
for (let j = start; j <= end; j++) {
  const photo = thumbnails[j];

  // Difference between this thumbnail and the clicked thumbnail
  const offset = j - i;

  // Use the clicked element as the anchor
  const card = parent.children[elIndex + offset];

  if (!card) continue;

  if (allSelected) {
    selectedIds.delete(photo.id);
    card.classList.remove("selected");
  } else {
    selectedIds.add(photo.id);
    card.classList.add("selected");
  }
}

// Update count once
const countEl = document.getElementById("selectedCount");
if (countEl) {
  countEl.textContent =
    selectedIds.size ? `${selectedIds.size} selected` : "";
}

    return;
  }

  // Normal click when not selecting → open preview
  openPreview(i);

  // Establish this as the next range anchor
  lastSelectedIndex = i;
};

    el.appendChild(checkbox);
    el.appendChild(img);
    el.appendChild(name);
    el.appendChild(meta);
    view.appendChild(el);
  }

  if (
    thumbnails.some((photo) => photo.processingStatus && photo.processingStatus !== "failed") &&
    !pendingWatcherGenerations.has(gen)
  ) {
    pendingWatcherGenerations.add(gen);
    void watchPendingUploadCards(gen);
  }
}

// ─── preview ──────────────────────────────────────────────────────────────────
let navigating = false;

// Fully load a url into a hidden staging element, resolve with "image"|"video"
function stageMedia(url) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload  = () => resolve({ type: "image", el: img });
    img.onerror = () => {
      const vid = document.createElement("video");
      vid.onloadeddata = () => resolve({ type: "video", el: vid });
      vid.onerror = () => resolve({ type: "video", el: vid }); // show anyway
      vid.src = url;
      vid.load();
    };
    img.src = url;
  });
}

function showMedia(type, url) {
  // Clear handlers first
  previewImg.onload = null;
  previewImg.onerror = null;
  previewVideo.onloadeddata = null;
  previewVideo.onerror = null;

  previewVideo.pause();
  previewVideo.removeAttribute("src");

  if (type === "image") {
    previewImg.src = url;
    previewImg.style.display = "block";
    previewVideo.style.display = "none";
  } else {
    previewImg.style.display = "none";
    previewVideo.style.display = "block";
    previewVideo.src = url;
    previewVideo.load();
    previewVideo.play().catch(() => {});
  }
}

async function openPreview(index) {
  currentPreviewIndex = index;
  const url = previewURL(thumbnails[index]);

  // Stage before showing so we know the type
  if (!preloadCache.has(index)) {
    preloadCache.set(index, detectMediaType(url));
  }
  const type = await preloadCache.get(index);

  preview.classList.remove("hidden");
  previewImg.style.transform = "";
  previewVideo.style.transform = "";
  showMedia(type, url);
  preloadAdjacent(index);
  updateNavArrows();
}

function updateNavArrows() {
  const left  = document.getElementById("previewLeft");
  const right = document.getElementById("previewRight");
  left.classList.toggle("disabled",  currentPreviewIndex <= 0);
  right.classList.toggle("disabled", currentPreviewIndex >= thumbnails.length - 1 && nextCursor === null);

  // Refresh panel info if it's open
  const panel = document.getElementById("photoSettingsPanel");
  if (panel && panel._fname) {
    const p = thumbnails[currentPreviewIndex];
    if (p) {
      panel._fname.textContent = p.name || "Photo";
      const dp = p.date ? new Date(p.date).toLocaleString(undefined, {dateStyle:"medium",timeStyle:"short"}) : "";
      const up = p.uploader ? `· ${p.uploader}` : "";
      panel._fmeta.textContent = [dp, up].filter(Boolean).join(" ");
    }
  }
}

// fromSwipe=true means the swipe animation already moved things visually,
// so we skip the slide and just commit the new state.
async function navigatePreview(dir, fromSwipe = false) {
  if (navigating && !fromSwipe) return;
  const nextIndex = currentPreviewIndex + dir;
  if (nextIndex < 0) return;

  if (nextIndex >= thumbnails.length) {
    if (nextCursor === null || loading) return;
    loading = true;
    await addThumbnails();
    loading = false;
  }

  navigating = true;

  const url = previewURL(thumbnails[nextIndex]);
  if (!preloadCache.has(nextIndex)) {
    preloadCache.set(nextIndex, detectMediaType(url));
  }
  const type = await preloadCache.get(nextIndex);

  if (fromSwipe) {
    navigating = false;
    return;
  }

  // Button / keyboard navigation — do the slide animation
  const DURATION = 220;
  const EASE = "cubic-bezier(0.25, 0.46, 0.45, 0.94)";
  const outEl = previewVideo.style.display !== "none" ? previewVideo : previewImg;
  const inEl  = type === "video" ? previewVideo : previewImg;
  const offEl = type === "video" ? previewImg   : previewVideo;

  if (inEl === outEl) {
    showMedia(type, url);
    currentPreviewIndex = nextIndex;
    preloadAdjacent(nextIndex);
    updateNavArrows();
    navigating = false;
    return;
  }

  const slideOut = dir > 0 ? "-100vw" : "100vw";
  const slideIn  = dir > 0 ?  "100vw" : "-100vw";

  inEl.style.transition = "none";
  inEl.style.transform = slideIn;
  inEl.style.display = "block";
  offEl.style.display = "none";
  offEl.style.transform = "";

  if (type === "image") { previewImg.src = url; }
  else { previewVideo.src = url; previewVideo.load(); }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      outEl.style.transition = `transform ${DURATION}ms ${EASE}`;
      outEl.style.transform = slideOut;
      inEl.style.transition = `transform ${DURATION}ms ${EASE}`;
      inEl.style.transform = "";
    });
  });

  await sleep(DURATION);

  outEl.style.transition = "";
  outEl.style.transform = "";
  outEl.style.display = "none";
  inEl.style.transition = "";

  if (type === "video") previewVideo.play().catch(() => {});

  currentPreviewIndex = nextIndex;
  preloadAdjacent(nextIndex);
  updateNavArrows();
  navigating = false;
}

function closePreview() {
  navigating = false;
  suppressNextClick = false;
  document.getElementById("photoSettingsPanel")?.remove();
  preview.classList.add("hidden");
  previewImg.onload = null;
  previewImg.onerror = null;
  previewImg.src = "";
  previewImg.style.display = "none";
  previewImg.style.transform = "";
  previewImg.style.transition = "";
  previewVideo.pause();
  previewVideo.onloadeddata = null;
  previewVideo.onerror = null;
  previewVideo.removeAttribute("src");
  previewVideo.style.display = "none";
  previewVideo.style.transform = "";
  previewVideo.style.transition = "";
  currentPreviewIndex = -1;
}

document.getElementById("previewLeft").addEventListener("click",  e => { e.stopPropagation();console.log("e"); navigatePreview(-1); });
document.getElementById("previewRight").addEventListener("click", e => { e.stopPropagation(); navigatePreview(+1); });
document.getElementById("previewClose").addEventListener("click", e => { e.stopPropagation(); closePreview(); });
document.getElementById("photoSettingsBtn").addEventListener("click", e => { e.stopPropagation(); openPhotoSettings(); });

function openPhotoSettings() {
  const p = thumbnails[currentPreviewIndex];
  if (!p) return;

  const existing = document.getElementById("photoSettingsPanel");
  if (existing) { existing.remove(); return; }

  const panel = document.createElement("div");
  panel.id = "photoSettingsPanel";
  panel.style.cssText = `
    position:fixed;bottom:0;left:0;right:0;
    background:#0f172a;border-top:1px solid #1e293b;
    border-radius:1rem 1rem 0 0;
    z-index:1100;padding:1rem;
    display:flex;flex-direction:column;gap:0.25rem;
    animation:slideUp 200ms cubic-bezier(0.25,0.46,0.45,0.94);
  `;

  const actions = [
    { icon: "⬇️", label: "Download",       action: async () => {
        const res = await fetch(previewURL(p), { credentials: "include" });
        const blob = await res.blob();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = p.name || p.id;
        a.click();
        URL.revokeObjectURL(a.href);
    }},
    { icon: "✏️", label: "Rename",         action: async () => {
        const name = await showPrompt("Rename", "File name", p.name);
        if (!name) return;
        await renamePhoto(currentGroup.id, currentAlbum.id, p.id, name);
        p.name = name;
        const card = view.querySelector(`.card[data-id="${p.id}"] .card-name`);
        if (card) card.textContent = name;
    }},
    { icon: "➡️", label: "Move to album",  action: async () => { panel.remove(); selectedIds.add(p.id); await moveSelected(); selectedIds.clear(); }},
    { icon: "🗑️", label: "Delete",         action: async () => {
        if (!await showConfirm("Delete photo", "This cannot be undone.", true)) return;
        await deletePhoto(currentGroup.id, currentAlbum.id, p.id);
        thumbnails.splice(currentPreviewIndex, 1);
        view.querySelector(`.card[data-id="${p.id}"]`)?.remove();
        if (thumbnails.length === 0) { closePreview(); return; }
        const newIndex = Math.min(currentPreviewIndex, thumbnails.length - 1);
        currentPreviewIndex = newIndex - 1; // openPreview will increment
        await openPreview(newIndex);
    }, danger: true},
  ];

  // Drag handle
  const handle = document.createElement("div");
  handle.style.cssText = "width:2.5rem;height:0.25rem;background:#334155;border-radius:99px;margin:0 auto 0.75rem;";
  panel.appendChild(handle);

  // File name
  const fname = document.createElement("div");
  fname.style.cssText = "font-size:0.9rem;font-weight:500;color:#e2e8f0;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:0.125rem;";
  fname.textContent = p.name || "Photo";
  panel.appendChild(fname);

  // Meta — date + uploader
  const fmeta = document.createElement("div");
  fmeta.style.cssText = "font-size:0.75rem;color:#64748b;text-align:center;margin-bottom:0.75rem;";
  const datePart = p.date ? new Date(p.date).toLocaleString(undefined, {dateStyle:"medium",timeStyle:"short"}) : "";
  const uploaderPart = p.uploader ? `· ${p.uploader}` : "";
  fmeta.textContent = [datePart, uploaderPart].filter(Boolean).join(" ");
  panel.appendChild(fmeta);

  // Store refs so updateNavArrows can refresh them
  panel._fname = fname;
  panel._fmeta = fmeta;

  actions.forEach(item => {
    const row = document.createElement("button");
    row.style.cssText = `
      display:flex;align-items:center;gap:0.875rem;
      background:transparent;border:none;
      color:${item.danger ? "#f87171" : "#e2e8f0"};
      font-family:inherit;font-size:0.9375rem;
      padding:0.75rem 0.5rem;border-radius:0.5rem;
      cursor:pointer;width:100%;text-align:left;
      transition:background 0.1s;
    `;
    row.onmouseenter = () => { row.style.background = "#1e293b"; };
    row.onmouseleave = () => { row.style.background = "transparent"; };
    row.onclick = async (e) => {
      e.stopPropagation();
      panel.remove();
      await item.action();
    };
    const icon = document.createElement("span");
    icon.style.cssText = "font-size:1.25rem;width:1.75rem;text-align:center;flex-shrink:0;";
    icon.textContent = item.icon;
    const label = document.createElement("span");
    label.textContent = item.label;
    row.appendChild(icon);
    row.appendChild(label);
    panel.appendChild(row);
  });

  document.body.appendChild(panel);
}

// ─── swipe / drag with peek ───────────────────────────────────────────────────
let swipeStartX = 0, swipeCurrentX = 0, isSwiping = false, suppressNextClick = false;

// Offscreen peek elements — img/video that slide in as you drag
const peekImg   = new Image();
const peekVideo = document.createElement("video");
peekVideo.preload = "auto";
peekVideo.setAttribute("playsinline", "");
peekVideo.setAttribute("crossorigin", "use-credentials");
[peekImg, peekVideo].forEach(el => {
  el.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;object-fit:contain;pointer-events:none;display:none;";
  preview.appendChild(el);
});

let peekDir = 0; // -1 = left neighbour visible, +1 = right
let peekType = null; // "image"|"video"|null

function loadPeek(index) {
  peekType = null;
  if (index < 0 || index >= thumbnails.length) { peekImg.style.display = "none"; peekVideo.style.display = "none"; return; }
  const url = previewURL(thumbnails[index]);
  if (!preloadCache.has(index)) preloadCache.set(index, detectMediaType(url));
  preloadCache.get(index).then(type => {
    peekType = type;
    if (type === "video") {
      peekImg.style.display = "none";
      peekVideo.src = url;
      peekVideo.load();
      peekVideo.style.display = "block";
    } else {
      peekVideo.style.display = "none";
      peekImg.src = url;
      peekImg.style.display = "block";
    }
  });
}

function hidePeek() {
  peekImg.style.display = "none";
  peekVideo.style.display = "none";
  peekImg.style.transform = "";
  peekVideo.style.transform = "";
  peekImg.src = "";
  peekVideo.removeAttribute("src");
  peekDir = 0;
  peekType = null;
}

preview.addEventListener("pointerdown", e => {
  if (navigating) return;
  if (e.target!==preview) return;
  swipeStartX = swipeCurrentX = e.clientX;
  isSwiping = true;
  preview.setPointerCapture(e.pointerId);
});

preview.addEventListener("pointermove", e => {
  if (!isSwiping || navigating) return;
  swipeCurrentX = e.clientX;
  const diff = swipeCurrentX - swipeStartX;
  const W = window.innerWidth;

  // Move active media with no transition (direct follow)
  const active = previewVideo.style.display !== "none" ? previewVideo : previewImg;
  active.style.transition = "none";
  active.style.transform = `translateX(${diff}px)`;

  // Which neighbour to show
  const newDir = diff > 0 ? -1 : 1;
  const peekIndex = currentPreviewIndex + newDir;

  // Reload peek if direction changed
  if (newDir !== peekDir) {
    hidePeek();
    peekDir = newDir;
    loadPeek(peekIndex);
  }

  // Peek element sits flush against the edge of the active element.
  // Active is centered, so its right edge is at W/2 + W/2 + diff = W + diff (for right peek)
  // Peek el is also width:100% centered, so to have its LEFT edge at (W + diff):
  //   translateX = W + diff  (its natural left edge is 0, we push it right by W+diff)
  // For left peek, its RIGHT edge should be at diff (active left edge):
  //   peek right edge = W + translateX  =>  translateX = diff - W
  const peekEl = peekVideo.style.display !== "none" ? peekVideo : peekImg;
  if (peekImg.style.display !== "none" || peekVideo.style.display !== "none") {
    const peekOffset = newDir > 0 ? W + diff : diff - W;
    peekEl.style.transition = "none";
    peekEl.style.transform = `translateX(${peekOffset}px)`;
  }
});

preview.addEventListener("pointerup", e => {
  if (!isSwiping) return;
  isSwiping = false;
  const diff = swipeCurrentX - swipeStartX;
  const W = window.innerWidth;
  const active = previewVideo.style.display !== "none" ? previewVideo : previewImg;
  const EASE = "cubic-bezier(0.25, 0.46, 0.45, 0.94)";
  const DUR = 280;

  // Snapshot everything we need before any async/timeout
  const dir = diff > 0 ? -1 : 1;
  const nextIndex = currentPreviewIndex + dir;
  const committedType = peekType; // known sync — set by loadPeek's .then()
  const peekEl = committedType === "video" ? peekVideo : peekImg;
  const peekHasContent = committedType !== null;

  if (Math.abs(diff) >= 60 && nextIndex >= 0 && nextIndex < thumbnails.length) {
    suppressNextClick = true;
    navigating = true;
    const snapTo = diff > 0 ? `${W}px` : `${-W}px`;

    active.style.transition = `transform ${DUR}ms ${EASE}`;
    active.style.transform = `translateX(${snapTo})`;

    if (peekHasContent) {
      peekEl.style.transition = `transform ${DUR}ms ${EASE}`;
      peekEl.style.transform = "translateX(0)";
    }

    setTimeout(() => {
      // Commit synchronously — no awaits, no detectMediaType
      const url = previewURL(thumbnails[nextIndex]);
      // Reset active element (it was the old media)
      active.style.transition = "";
      active.style.transform = "";
      active.style.display = "none";
      // Show the peek element as the new active by swapping content into previewImg/Video
      hidePeek();
      showMedia(committedType || "image", url);
      previewImg.style.transition = "";
      previewImg.style.transform = "";
      previewVideo.style.transition = "";
      previewVideo.style.transform = "";
      currentPreviewIndex = nextIndex;
      preloadAdjacent(nextIndex);
      updateNavArrows();
      navigating = false;
    }, DUR);
  } else {
    // Spring back
    const peekHome = peekDir > 0 ? `${W}px` : `${-W}px`;

    active.style.transition = `transform ${DUR}ms ${EASE}`;
    active.style.transform = "";

    if (peekHasContent) {
      peekEl.style.transition = `transform ${DUR}ms ${EASE}`;
      peekEl.style.transform = `translateX(${peekHome})`;
    }

    setTimeout(() => {
      active.style.transition = "";
      hidePeek();
    }, DUR);
  }
});

preview.addEventListener("click", e => {
  if (suppressNextClick) { suppressNextClick = false; return; }
  if (e.target === preview) closePreview();
});

// ─── keyboard ─────────────────────────────────────────────────────────────────
document.addEventListener("keydown", e => {
  if (preview.classList.contains("hidden")) return;
  if (e.key === "ArrowRight") navigatePreview(+1);
  if (e.key === "ArrowLeft")  navigatePreview(-1);
  if (e.key === "Escape")     closePreview();
});

// ─── entry point ──────────────────────────────────────────────────────────────
async function showThumbnails(album, group) {
  viewGeneration++;
  resetSearch();
  currentAlbum = album;
  currentGroup = group;
  thumbnails = [];
  nextCursor = -1;
  currentPreviewIndex = -1;
  selectedIds.clear();
  preloadCache.clear();
  loading = false;
  isSelecting = false;
  document.body.classList.remove("select-mode");

  if (pastObserved) { observer.unobserve(pastObserved); pastObserved = null; }

  setURL(`groups/${group.id}/${album.id}`);
  setInviteVisible(false);
  view.innerHTML = "";

  // Remove view toolbar if present
  const tb = document.getElementById("viewToolbar");
  if (tb) tb.remove();

  const add = document.createElement("div");
  add.className = "card add";
  add.textContent = "+";
  add.onclick = () => uploadInput.click();
  view.appendChild(add);

  setViewMode(viewMode);
  await addThumbnails();

  setPath([
    { label: "Groups", onClick: () => showGroups() },
    { label: group.name, onClick: () => showAlbums(group) },
    { label: album.name }
  ]);

  updateSidebar("album", {
    name: album.name,
    dateCreated: album.date
  });
}