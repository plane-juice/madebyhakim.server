const BASE = "/group_photos";
const MAX_UPLOAD_FILE_SIZE = 15 * 1024 * 1024;

// ─── helpers ──────────────────────────────────────────────────────────────────
const api = {
  get:  (url)       => fetch(url, { credentials: "include", headers: { "Content-Type": "application/json" } }).then(r => r.json()),
  post: (url, body) => fetch(url, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json()),
  form: async (url, form) => {
    const response = await fetch(url, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!response.ok) {
      throw new Error(
        `File upload failed (HTTP ${response.status} ${response.statusText})`,
      );
    }
    return response.json();
  },
};

async function preparePicture(file) {
  if (file.size <= MAX_UPLOAD_FILE_SIZE) return file;

  const bitmap = await createImageBitmap(file);
  try {
    for (const dimension of [512, 384, 256]) {
      const scale = Math.min(
        dimension / bitmap.width,
        dimension / bitmap.height,
        1,
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.8, 0.65, 0.5]) {
        const blob = await new Promise((resolve) => {
          canvas.toBlob(resolve, "image/jpeg", quality);
        });
        if (blob && blob.size <= MAX_UPLOAD_FILE_SIZE) {
          return new File([blob], file.name, {
            type: "image/jpeg",
            lastModified: file.lastModified,
          });
        }
      }
    }
  } finally {
    bitmap.close();
  }

  throw new Error("The selected picture could not be compressed for upload.");
}

// ─── groups ───────────────────────────────────────────────────────────────────

// GET  → [{ id, name, picture, date }]
async function getGroups() {
  return api.get(`${BASE}/groups`);
}

// POST { name } → { id, name, picture, date }
async function createGroup(name) {
  return api.post(`${BASE}/create_group`, { name });
}

// POST { name }
async function renameGroup(groupId, name) {
  return api.post(`${BASE}/${groupId}/rename`, { name });
}

// POST multipart picture file → { picture }   (URL to new picture)
async function setGroupPicture(groupId, file) {
  const form = new FormData();
  form.append("pfp", await preparePicture(file));
  return api.form(`${BASE}/${groupId}/pfp`, form);
}

// POST → deletes group + all albums/photos
async function deleteGroup(groupId) {
  return api.post(`${BASE}/${groupId}/delete`);
}

// ─── albums ───────────────────────────────────────────────────────────────────

// GET  → [{ id, name, date, visibility, cover }]
async function getAlbums(groupId) {
  return api.get(`${BASE}/${groupId}`);
}

// POST { name, visibility: "public"|"private" } → { id, name, date, visibility }
async function createAlbum(groupId, name, visibility = "public") {
  return api.post(`${BASE}/${groupId}/create_album`, { name, visibility });
}

// POST { name }
async function renameAlbum(groupId, albumId, name) {
  return api.post(`${BASE}/${groupId}/${albumId}/rename`, { name });
}

// POST multipart picture file → { cover }   (URL to new cover image)
async function setAlbumCover(groupId, albumId, file) {
  const form = new FormData();
  form.append("pfp", await preparePicture(file));
  return api.form(`${BASE}/${groupId}/${albumId}/pfp`, form);
}

// POST { visibility: "public"|"private" }
async function setAlbumVisibility(groupId, albumId, visibility) {
  return api.post(`${BASE}/${groupId}/${albumId}/visibility`, { visibility });
}

// POST → deletes album + all its photos
async function deleteAlbum(groupId, albumId) {
  return api.post(`${BASE}/${groupId}/${albumId}/delete`);
}

// ─── photos ───────────────────────────────────────────────────────────────────

// GET  → { photos: [{ id, name, date, uploader }], nextCursor }
// startFrom: null for first page, cursor string for subsequent pages
async function getThumbnails(groupId, albumId, startFrom) {
  return api.get(`${BASE}/${groupId}/${albumId}/thumbnails/${startFrom}`);
}

async function downloadPreviews(groupId, albumId, fileIds) {
  const res = await fetch(
    `${BASE}/${groupId}/${albumId}/preview-download`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ fileIds })
    }
  );

  if (!res.ok) {
    throw new Error(`Preview download failed: HTTP ${res.status}`);
  }

  return await res.blob();
}

async function downloadFulls(groupId, albumId, fileIds) {
  const res = await fetch(
    `${BASE}/${groupId}/${albumId}/download`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ fileIds })
    }
  );

  if (!res.ok) {
    throw new Error(`Full download failed: HTTP ${res.status}`);
  }

  return await res.blob();
}

// POST { name }
async function renamePhoto(groupId, albumId, photoId, name) {
  return api.post(`${BASE}/${groupId}/${albumId}/${photoId}/rename`, { name });
}

// POST → deletes the photo file
async function deletePhoto(groupId, albumId, photoId) {
  return api.post(`${BASE}/${groupId}/${albumId}/${photoId}/delete`);
}

// POST { targetAlbum: albumId } → moves photo server-side, no re-upload
async function movePhoto(groupId, fromAlbumId, toAlbumId, photoId) {
  return api.post(`${BASE}/${groupId}/${fromAlbumId}/${photoId}/move`, { targetAlbum: toAlbumId });
}

// ─── upload (chunked) ─────────────────────────────────────────────────────────

// Leaves room for multipart overhead under a 20 MiB Nginx body limit.
// progressCallback(0–100) fires as chunks complete.
// Returns merge response (server assembles the final file).
async function getVideoProcessingStatus(groupId, albumId, photoId) {
  const response = await fetch(
    `${BASE}/${groupId}/${albumId}/${photoId}/processing`,
    { credentials: "include" },
  );
  if (!response.ok) {
    throw new Error(`Video status check failed (HTTP ${response.status})`);
  }
  return response.json();
}

async function waitForVideoProcessing(
  groupId,
  albumId,
  photoId,
  statusCallback = () => {},
) {
  while (true) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const processing = await getVideoProcessingStatus(
      groupId,
      albumId,
      photoId,
    );
    statusCallback(processing.status);

    if (processing.status === "ready") return;
    if (processing.status === "failed") {
      throw new Error(processing.error || "Video processing failed.");
    }
  }
}

async function uploadFile(
  groupId,
  albumId,
  file,
  progressCallback = () => {},
) {
  const CHUNK_SIZE = MAX_UPLOAD_FILE_SIZE;
  const MAX_PARALLEL = 8;
  const uploadId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
  let uploaded = 0;
  const queue = Array.from({ length: totalChunks }, (_, i) => i);

  async function worker() {
    while (queue.length) {
      const chunkIndex = queue.shift();
      const start = chunkIndex * CHUNK_SIZE;
      const form = new FormData();
      form.append("chunk",    file.slice(start, Math.min(start + CHUNK_SIZE, file.size)));
      form.append("index",    chunkIndex);
      form.append("total",    totalChunks);
      form.append("filename", file.name);
      form.append("size",     file.size);
      form.append("uploadId", uploadId);
      const response = await fetch(`${BASE}/${groupId}/${albumId}/chunk`, {
        method: "POST",
        body: form,
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error(
          `Photo chunk upload failed (HTTP ${response.status} ${response.statusText})`,
        );
      }
      progressCallback(Math.floor((++uploaded / totalChunks) * 100));
    }
  }

  await Promise.all(Array.from({ length: MAX_PARALLEL }, () => worker()));
  // After all chunks arrive, server assembles and returns the new photo object
  const response = await fetch(`${BASE}/${groupId}/${albumId}/merge`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, totalChunks, uploadId }),
  });
  if (!response.ok) {
    throw new Error(
      `Photo merge failed (HTTP ${response.status} ${response.statusText})`,
    );
  }
  return response.json();
}

// ─── members ──────────────────────────────────────────────────────────────────

// GET  → [{ id, name, avatar, role }]
async function getGroupMembers(groupId) {
  return api.get(`${BASE}/${groupId}/members`);
}

// POST → removes member from group (admin only)
async function removeGroupMember(groupId, memberId) {
  return api.post(`${BASE}/${groupId}/members/${memberId}/remove`);
}

// POST { email } → sends invite email; user joins via link
async function inviteToGroup(groupId, email) {
  return api.post(`${BASE}/${groupId}/invite`, { email });
}

// ─── roles ────────────────────────────────────────────────────────────────────

// GET  → [{ id, name, color, permissions: string[] }]
// permissions can include: "view", "upload", "delete", "manage_members", "manage_roles", "manage_album"
async function getGroupRoles(groupId) {
  return api.get(`${BASE}/${groupId}/roles`);
}

// POST { name, color, permissions } → { id, name, color, permissions }
async function createGroupRole(groupId, role) {
  return api.post(`${BASE}/${groupId}/roles/create`, role);
}

// POST { name, color, permissions }
async function updateGroupRole(groupId, roleId, role) {
  return api.post(`${BASE}/${groupId}/roles/${roleId}/update`, role);
}

// ─── album role permissions ───────────────────────────────────────────────────

// GET  → [{ id, name, color }]  — roles that can see this album when visibility=private
async function getAlbumAllowedRoles(groupId, albumId) {
  return api.get(`${BASE}/${groupId}/${albumId}/roles/allowed`);
}

// POST → grants this role access to the album
async function addAlbumRolePermission(groupId, albumId, roleId) {
  return api.post(`${BASE}/${groupId}/${albumId}/roles/${roleId}/add`);
}

// POST → revokes this role's access to the album
async function removeAlbumRolePermission(groupId, albumId, roleId) {
  return api.post(`${BASE}/${groupId}/${albumId}/roles/${roleId}/remove`);
}

// ─── auth (delegates to parent domain) ───────────────────────────────────────

async function signOut() {
  if (!await showConfirm("Sign out", "You'll be signed out of this device.")) return;
  await fetch(window.siteDomains.apiUrl("/LogOut"), { method: "POST", credentials: "include" });
  location.href = "/login";
}

async function deleteAccount() {
  if (!await showConfirm("Delete account", "This permanently deletes your account and all data.", true)) return;
  await fetch(window.siteDomains.rootUrl("/auth/delete_account"), { method: "POST", credentials: "include" });
  location.href = "/";
}

// ─── storage ──────────────────────────────────────────────────────────────────

// GET  → { used: "1.2 GB", limit: "10 GB", bytes: 1234567890 }
async function showStorageUsage() {
  const data = await api.get(`${BASE}/storage`).catch(() => null);
  if (data) await showAlert("Storage usage", `Used: ${data.used || "—"}\nLimit: ${data.limit || "—"}`);
  else await showAlert("Storage usage", "Could not load storage info.");
}

// ─── settings stubs (managed by parent domain) ────────────────────────────────
async function editProfile()       { location.href = window.siteDomains.rootUrl("/account/profile"); }
async function changePassword()    { location.href = window.siteDomains.rootUrl("/account/password"); }
async function changeEmail()       { location.href = window.siteDomains.rootUrl("/account/email"); }
async function freeUpSpace()       { await showAlert("Coming soon", "Cleanup tools are not yet available."); }
async function manageInviteLinks() { await showAlert("Coming soon", "Invite link management is not yet available."); }
async function editNotifications() { location.href = window.siteDomains.rootUrl("/account/notifications"); }
async function grantAlbumAccess()  { await showAlert("Role-based only", "Grant access via roles in Album Settings."); }