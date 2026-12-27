setPath// ─── DOM refs ─────────────────────────────────────────────────────────────────
const pathEl        = document.getElementById("path");
const sidebarContent= document.getElementById("sidebarContent");
const view          = document.getElementById("view");
const uploadInput   = document.getElementById("uploadInput");
const preview       = document.getElementById("preview");
const previewImg    = document.getElementById("previewImg");
const previewVideo  = document.getElementById("previewVideo");
const sidebar       = document.querySelector(".sidebar");
const hamburger     = document.getElementById("hamburger");
const searchInput   = document.getElementById("searchInput");
// sortMode/viewMode/applySortToCards/setViewMode live in thumbnails.js (loaded after)

// ─── sidebar toggle ───────────────────────────────────────────────────────────
async function tryCloseSidebar() {
  if (sidebar._unsavedCheck && !sidebar._unsavedCheck()) {
    const ok = await showConfirm("Unsaved changes", "You have unsaved visibility settings. Close anyway?", false);
    if (!ok) return;
  }
  sidebar._unsavedCheck = null;
  sidebar.classList.remove("open");
  document.getElementById("main").classList.remove("open");
}

hamburger.addEventListener("click", async () => {
  if (sidebar.classList.contains("open")) {
    await tryCloseSidebar();
  } else {
    sidebar._unsavedCheck = null;
    sidebar.classList.add("open");
    document.getElementById("main").classList.add("open");
  }
});
document.getElementById("sidebarOverlay").addEventListener("click", () => tryCloseSidebar());

// ─── path ─────────────────────────────────────────────────────────────────────
function setInviteVisible(v) {
  document.getElementById("inviteBtn").style.display = v ? "" : "none";
}

function setPath(parts) {
  pathEl.innerHTML = "";
  parts.forEach((p, i) => {
    const span = document.createElement("span");
    span.textContent = p.label;
    if (p.onClick) span.onclick = p.onClick;
    pathEl.appendChild(span);
  });
}

function setURL(url) {
  history.pushState({}, "", "#" + url);
}

// ─── sidebar helpers ──────────────────────────────────────────────────────────
function sbBtn(text, onClick) {
  const btn = document.createElement("button");
  btn.textContent = text;
  btn.onclick = onClick;
  return btn;
}
function sbLabel(text) {
  const el = document.createElement("div");
  el.className = "sidebar-label";
  el.textContent = text;
  return el;
}
function sbValue(text) {
  const el = document.createElement("div");
  el.className = "sidebar-value";
  el.textContent = text || "—";
  return el;
}
function sbDivider() {
  const d = document.createElement("div");
  d.className = "sidebar-divider";
  return d;
}

function buildDropdown(labelText, options, getCurrent, onSelect, idSuffix) {
  const wrap = document.createElement("div");
  wrap.className = "sidebar-dropdown-wrap";

  const btn = document.createElement("button");
  btn.className = "dropdown";
  const labelSpan = document.createElement("span");
  labelSpan.textContent = labelText;
  const valueSpan = document.createElement("span");
  valueSpan.id = idSuffix;
  valueSpan.textContent = options[getCurrent()] || getCurrent();
  btn.appendChild(labelSpan);
  btn.appendChild(valueSpan);
  btn.onclick = () => menu.classList.toggle("open");

  const menu = document.createElement("div");
  menu.className = "sidebar-dropdown-menu";
  Object.entries(options).forEach(([key, label]) => {
    const item = document.createElement("div");
    item.className = "sidebar-dropdown-item";
    item.textContent = label;
    item.onclick = () => {
      onSelect(key);
      valueSpan.textContent = label;
      menu.classList.remove("open");
    };
    menu.appendChild(item);
  });

  wrap.appendChild(btn);
  wrap.appendChild(menu);
  return wrap;
}


// ─── modal utilities ──────────────────────────────────────────────────────────
function modalBase() {
  const backdrop = document.createElement("div");
  backdrop.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:3000;display:flex;align-items:center;justify-content:center;";
  const box = document.createElement("div");
  box.style.cssText = "background:#0f172a;border:1px solid #1e293b;border-radius:0.75rem;padding:1.5rem;width:min(22rem,90vw);display:flex;flex-direction:column;gap:0.875rem;box-shadow:0 24px 48px rgba(0,0,0,0.6);";
  backdrop.appendChild(box);
  const close = () => document.body.contains(backdrop) && document.body.removeChild(backdrop);
  backdrop.addEventListener("click", e => { if (e.target === backdrop) close(); });
  return { backdrop, box, close };
}

function modalTitle(text) {
  const el = document.createElement("div");
  el.style.cssText = "font-size:0.9375rem;font-weight:600;color:#e2e8f0;";
  el.textContent = text;
  return el;
}

function modalInput(placeholder, value = "", type = "text") {
  const inp = document.createElement("input");
  inp.type = type; inp.placeholder = placeholder; inp.value = value;
  inp.style.cssText = "background:#020617;border:1px solid #334155;border-radius:0.5rem;color:#e2e8f0;font-family:inherit;font-size:0.875rem;padding:0.625rem 0.75rem;outline:none;width:100%;box-sizing:border-box;";
  inp.onfocus = () => { inp.style.borderColor = "#3b82f6"; };
  inp.onblur  = () => { inp.style.borderColor = "#334155"; };
  return inp;
}

function modalBtnRow(...btns) {
  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:0.5rem;margin-top:0.25rem;";
  btns.forEach(b => row.appendChild(b));
  return row;
}

function modalBtn(label, primary = false, danger = false) {
  const btn = document.createElement("button");
  btn.textContent = label;
  let bg = "transparent", border = "#334155", color = "#94a3b8";
  if (primary) { bg = "#1e3a5f"; border = "#3b82f6"; color = "#60a5fa"; }
  if (danger)  { bg = "rgba(239,68,68,0.1)"; border = "#ef4444"; color = "#f87171"; }
  btn.style.cssText = `flex:1;background:${bg};border:1px solid ${border};color:${color};padding:0.5rem;border-radius:0.5rem;cursor:pointer;font-family:inherit;font-size:0.875rem;font-weight:${primary?'500':'400'};transition:opacity 0.1s;`;
  btn.onmouseenter = () => { btn.style.opacity = "0.8"; };
  btn.onmouseleave = () => { btn.style.opacity = "1"; };
  return btn;
}

// showPrompt(title, placeholder, defaultVal?) → Promise<string|null>
function showPrompt(title, placeholder, defaultVal = "") {
  return new Promise(resolve => {
    const { backdrop, box, close } = modalBase();
    box.appendChild(modalTitle(title));
    const inp = modalInput(placeholder, defaultVal);
    box.appendChild(inp);
    const cancel = modalBtn("Cancel");
    const ok = modalBtn("OK", true);
    box.appendChild(modalBtnRow(cancel, ok));
    document.body.appendChild(backdrop);
    inp.focus(); inp.select();
    const submit = () => { close(); resolve(inp.value.trim() || null); };
    cancel.onclick = () => { close(); resolve(null); };
    ok.onclick = submit;
    inp.addEventListener("keydown", e => { if (e.key === "Enter") submit(); if (e.key === "Escape") { close(); resolve(null); } });
  });
}

// showConfirm(title, message?, danger?) → Promise<boolean>
function showConfirm(title, message = "", danger = false) {
  return new Promise(resolve => {
    const { backdrop, box, close } = modalBase();
    box.appendChild(modalTitle(title));
    if (message) {
      const msg = document.createElement("div");
      msg.style.cssText = "font-size:0.8125rem;color:#94a3b8;line-height:1.5;";
      msg.textContent = message;
      box.appendChild(msg);
    }
    const cancel = modalBtn("Cancel");
    const ok = modalBtn(danger ? "Delete" : "OK", !danger, danger);
    box.appendChild(modalBtnRow(cancel, ok));
    document.body.appendChild(backdrop);
    cancel.onclick = () => { close(); resolve(false); };
    ok.onclick     = () => { close(); resolve(true); };
    ok.focus();
  });
}

// showAlert(title, message?) → Promise<void>
function showAlert(title, message = "") {
  return new Promise(resolve => {
    const { backdrop, box, close } = modalBase();
    box.appendChild(modalTitle(title));
    if (message) {
      const msg = document.createElement("div");
      msg.style.cssText = "font-size:0.8125rem;color:#94a3b8;line-height:1.5;white-space:pre-wrap;";
      msg.textContent = message;
      box.appendChild(msg);
    }
    const ok = modalBtn("OK", true);
    ok.style.flex = "0 0 auto"; ok.style.alignSelf = "flex-end"; ok.style.minWidth = "5rem";
    box.appendChild(ok);
    document.body.appendChild(backdrop);
    ok.onclick = () => { close(); resolve(); };
    ok.focus();
  });
}

// showSelect(title, options:[{value,label,desc?}], currentValue?) → Promise<string|null>
function showSelect(title, options, currentValue = null) {
  return new Promise(resolve => {
    const { backdrop, box, close } = modalBase();
    box.appendChild(modalTitle(title));
    options.forEach(opt => {
      const row = document.createElement("div");
      const active = opt.value === currentValue;
      row.style.cssText = `display:flex;align-items:center;gap:0.75rem;padding:0.625rem 0.75rem;border-radius:0.5rem;border:1px solid ${active?"#3b82f6":"#1e293b"};background:${active?"#1e3a5f":"#020617"};cursor:pointer;transition:border-color 0.1s,background 0.1s;`;
      row.onmouseenter = () => { if (!active) { row.style.borderColor="#334155"; row.style.background="#0c1829"; } };
      row.onmouseleave = () => { if (!active) { row.style.borderColor="#1e293b"; row.style.background="#020617"; } };
      const text = document.createElement("div");
      const lbl = document.createElement("div");
      lbl.style.cssText = "font-size:0.875rem;color:#e2e8f0;";
      lbl.textContent = opt.label;
      text.appendChild(lbl);
      if (opt.desc) {
        const d = document.createElement("div");
        d.style.cssText = "font-size:0.7rem;color:#475569;margin-top:0.125rem;";
        d.textContent = opt.desc;
        text.appendChild(d);
      }
      row.appendChild(text);
      if (active) { const chk = document.createElement("span"); chk.style.cssText="margin-left:auto;color:#60a5fa;"; chk.textContent="✓"; row.appendChild(chk); }
      row.onclick = () => { close(); resolve(opt.value); };
      box.appendChild(row);
    });
    const cancel = modalBtn("Cancel");
    cancel.style.flex = "0 0 auto"; cancel.style.alignSelf = "flex-end"; cancel.style.minWidth = "5rem";
    box.appendChild(cancel);
    cancel.onclick = () => { close(); resolve(null); };
    document.body.appendChild(backdrop);
  });
}

function pickImage(onFile) {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = "image/*";
  inp.onchange = () => { if (inp.files[0]) onFile(inp.files[0]); };
  inp.click();
}

// ─── sidebar helpers ──────────────────────────────────────────────────────────
function sbBack(onClick) {
  const btn = document.createElement("button");
  btn.style.cssText = "display:flex;align-items:center;gap:0.5rem;background:transparent;border:none;color:#60a5fa;font-family:inherit;font-size:0.875rem;cursor:pointer;padding:0 0 0.25rem;";
  btn.innerHTML = "‹ Back";
  btn.onclick = onClick;
  return btn;
}

function sbMemberRow(member, onRemove) {
  const row = document.createElement("div");
  row.style.cssText = "display:flex;align-items:center;gap:0.625rem;padding:0.375rem 0;";

  const avatar = document.createElement("div");
  avatar.style.cssText = "width:1.75rem;height:1.75rem;border-radius:50%;background:#1e3a5f;border:1px solid #334155;display:flex;align-items:center;justify-content:center;font-size:0.7rem;color:#60a5fa;flex-shrink:0;overflow:hidden;";
  if (member.avatar) {
    const img = document.createElement("img");
    img.src = member.avatar;
    img.style.cssText = "width:100%;height:100%;object-fit:cover;";
    avatar.appendChild(img);
  } else {
    avatar.textContent = (member.name || "?")[0].toUpperCase();
  }

  const info = document.createElement("div");
  info.style.cssText = "flex:1;min-width:0;";
  const name = document.createElement("div");
  name.style.cssText = "font-size:0.8125rem;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
  name.textContent = member.name || member.id;
  const role = document.createElement("div");
  role.style.cssText = "font-size:0.7rem;color:#475569;";
  role.textContent = member.role || "Member";
  info.appendChild(name);
  info.appendChild(role);

  row.appendChild(avatar);
  row.appendChild(info);

  if (onRemove) {
    const rm = document.createElement("button");
    rm.textContent = "✕";
    rm.style.cssText = "background:transparent;border:none;color:#475569;cursor:pointer;font-size:0.875rem;padding:0.25rem;flex-shrink:0;";
    rm.onmouseenter = () => { rm.style.color = "#f87171"; };
    rm.onmouseleave = () => { rm.style.color = "#475569"; };
    rm.onclick = onRemove;
    row.appendChild(rm);
  }
  return row;
}

function sbRoleRow(role, onEdit) {
  const row = document.createElement("div");
  row.style.cssText = "display:flex;align-items:center;gap:0.5rem;padding:0.375rem 0;";
  const dot = document.createElement("div");
  dot.style.cssText = `width:0.5rem;height:0.5rem;border-radius:50%;background:${role.color || "#475569"};flex-shrink:0;`;
  const name = document.createElement("div");
  name.style.cssText = "flex:1;font-size:0.8125rem;color:#e2e8f0;";
  name.textContent = role.name;
  const perms = document.createElement("div");
  perms.style.cssText = "font-size:0.7rem;color:#475569;";
  perms.textContent = (role.permissions || []).join(", ") || "No permissions";
  const wrap = document.createElement("div");
  wrap.style.cssText = "flex:1;min-width:0;";
  wrap.appendChild(name);
  wrap.appendChild(perms);
  row.appendChild(dot);
  row.appendChild(wrap);
  if (onEdit) {
    const btn = document.createElement("button");
    btn.textContent = "Edit";
    btn.style.cssText = "background:transparent;border:1px solid #334155;color:#94a3b8;font-family:inherit;font-size:0.7rem;border-radius:0.375rem;padding:0.2rem 0.5rem;cursor:pointer;";
    btn.onclick = onEdit;
    row.appendChild(btn);
  }
  return row;
}

// ─── updateSidebar ────────────────────────────────────────────────────────────
function updateSidebar(context, data = {}) {
  sidebarContent.innerHTML = "";

  if (context === "groups") {
    sidebarContent.appendChild(sbBtn("＋ Create Group", () => data.createGroup?.()));
  }

  // ── group default view ─────────────────────────────────────────────────────
  if (context === "group") {
    const img = document.createElement("img");
    img.src = data.picture || "placeholder.png";
    img.style.cssText = "width:100%;border-radius:0.75rem;border:1px solid #1e3a5f;";
    sidebarContent.appendChild(img);
    sidebarContent.appendChild(sbDivider());

    sidebarContent.appendChild(sbLabel("Group"));
    sidebarContent.appendChild(sbValue(data.name));
    sidebarContent.appendChild(sbLabel("Created"));
    sidebarContent.appendChild(sbValue(data.dateCreated ? new Date(data.dateCreated).toLocaleDateString() : null));
    sidebarContent.appendChild(sbLabel("Albums"));
    sidebarContent.appendChild(sbValue(data.albumCount != null ? String(data.albumCount) : null));
    sidebarContent.appendChild(sbDivider());

    sidebarContent.appendChild(sbBtn("＋ Create Album", () => data.createAlbum?.()));
    sidebarContent.appendChild(sbBtn("⚙️ Group Settings", () => updateSidebar("group-settings", data)));
    sidebarContent.appendChild(sbBtn("🚪 Leave Group", () => data.leaveGroup?.()));
  }

  // ── group settings ─────────────────────────────────────────────────────────
  if (context === "group-settings") {
    sidebarContent.appendChild(sbBack(() => updateSidebar("group", data)));
    sidebarContent.appendChild(sbLabel("Group Settings"));

    // Cover photo
    const img = document.createElement("img");
    img.src = data.picture || "placeholder.png";
    img.style.cssText = "width:100%;border-radius:0.75rem;border:1px solid #1e3a5f;cursor:pointer;margin:0.5rem 0 0.125rem;";
    img.title = "Tap to change photo";
    img.onclick = () => pickImage(async (file) => {
      await setGroupPicture(currentGroup.id, file);
      img.src = URL.createObjectURL(file);
      currentGroup.picture = img.src;
      data.picture = img.src;
    });
    sidebarContent.appendChild(img);
    sidebarContent.appendChild(sbLabel("Tap photo to change"));
    sidebarContent.appendChild(sbDivider());

    // Rename
    sidebarContent.appendChild(sbBtn("✏️ Rename Group", async () => {
      const name = await showPrompt("Rename Group", "Group name", data.name);
      if (!name) return;
      await renameGroup(currentGroup.id, name);
      currentGroup.name = name;
      data.name = name;
      showAlbums(currentGroup);
    }));

    sidebarContent.appendChild(sbDivider());

    // Members
    sidebarContent.appendChild(sbLabel("Members"));
    const membersWrap = document.createElement("div");
    membersWrap.style.cssText = "margin-bottom:0.5rem;";
    membersWrap.textContent = "Loading…";
    membersWrap.style.cssText = "font-size:0.75rem;color:#475569;";
    sidebarContent.appendChild(membersWrap);

    getGroupMembers(currentGroup.id).then(members => {
      membersWrap.innerHTML = "";
      if (!members.length) { membersWrap.textContent = "No members."; return; }
      members.forEach(m => {
        membersWrap.appendChild(sbMemberRow(m, async () => {
          if (!await showConfirm(`Remove member`, `Remove ${m.name || m.id} from the group?`, true)) return;
          await removeGroupMember(currentGroup.id, m.id);
          membersWrap.removeChild(membersWrap.querySelector(`[data-mid="${m.id}"]`)?.parentElement || membersWrap.lastChild);
          updateSidebar("group-settings", data);
        }));
      });
    }).catch(() => { membersWrap.textContent = "Could not load members."; });

    sidebarContent.appendChild(sbBtn("＋ Invite Member", () => inviteToGroup(currentGroup.id)));

    sidebarContent.appendChild(sbDivider());

    // Roles
    sidebarContent.appendChild(sbLabel("Roles"));
    const rolesWrap = document.createElement("div");
    rolesWrap.style.cssText = "margin-bottom:0.5rem;";
    rolesWrap.textContent = "Loading…";
    sidebarContent.appendChild(rolesWrap);

    getGroupRoles(currentGroup.id).then(roles => {
      rolesWrap.innerHTML = "";
      if (!roles.length) { rolesWrap.textContent = "No roles defined."; rolesWrap.style.cssText = "font-size:0.75rem;color:#475569;"; return; }
      roles.forEach(r => {
        rolesWrap.appendChild(sbRoleRow(r, () => openRoleEditor(currentGroup.id, r, () => updateSidebar("group-settings", data))));
      });
    }).catch(() => { rolesWrap.textContent = "Could not load roles."; });

    sidebarContent.appendChild(sbBtn("＋ Create Role", () => openRoleEditor(currentGroup.id, null, () => updateSidebar("group-settings", data))));

    sidebarContent.appendChild(sbDivider());
    sidebarContent.appendChild(sbBtn("🗑 Delete Group", async () => {
      if (!await showConfirm("Delete Group", "This will permanently delete the group and all its albums.", true)) return;
      await deleteGroup(currentGroup.id);
      showGroups();
    }));
  }

  // ── album default view ─────────────────────────────────────────────────────
  if (context === "album") {
    const img = document.createElement("img");
    img.src = data.cover || "placeholder.png";
    img.style.cssText = "width:100%;border-radius:0.75rem;border:1px solid #1e3a5f;";
    sidebarContent.appendChild(img);
    sidebarContent.appendChild(sbDivider());

    sidebarContent.appendChild(sbLabel("Album"));
    sidebarContent.appendChild(sbValue(data.name));
    sidebarContent.appendChild(sbLabel("Created"));
    sidebarContent.appendChild(sbValue(data.dateCreated ? new Date(data.dateCreated).toLocaleDateString() : null));

    const countEl = document.createElement("div");
    countEl.id = "selectedCount";
    countEl.className = "sidebar-label";
    countEl.style.color = "#60a5fa";
    sidebarContent.appendChild(countEl);

    sidebarContent.appendChild(sbDivider());

    sidebarContent.appendChild(sbBtn(
      isSelecting ? "✕ Cancel selection" : "☑ Select photos",
      toggleSelectMode
    ));
    if (isSelecting) {
      sidebarContent.appendChild(sbBtn("⬇ Download selected", downloadSelected));
      sidebarContent.appendChild(sbBtn("➡ Move selected", moveSelected));
      sidebarContent.appendChild(sbBtn("🗑 Delete selected", deleteSelected));
    }
    sidebarContent.appendChild(sbBtn("⬆ Upload photos", () => uploadInput.click()));
    sidebarContent.appendChild(sbBtn("⚙️ Album Settings", () => updateSidebar("album-settings", data)));
  }

  // ── album settings ─────────────────────────────────────────────────────────
  if (context === "album-settings") {
    sidebarContent.appendChild(sbBack(async () => { if (sidebar._unsavedCheck && !sidebar._unsavedCheck()) { const ok = await showConfirm("Unsaved changes", "You have unsaved visibility settings. Go back anyway?", false); if (!ok) return; } sidebar._unsavedCheck = null; updateSidebar("album", data); }));
    sidebarContent.appendChild(sbLabel("Album Settings"));

    // Cover photo
    const img = document.createElement("img");
    img.src = data.cover || "placeholder.png";
    img.style.cssText = "width:100%;border-radius:0.75rem;border:1px solid #1e3a5f;cursor:pointer;margin:0.5rem 0 0.125rem;";
    img.title = "Tap to change cover";
    img.onclick = () => pickImage(async (file) => {
      await setAlbumCover(currentGroup.id, currentAlbum.id, file);
      img.src = URL.createObjectURL(file);
      data.cover = img.src;
    });
    sidebarContent.appendChild(img);
    sidebarContent.appendChild(sbLabel("Tap to change cover"));
    sidebarContent.appendChild(sbDivider());

    // Rename
    sidebarContent.appendChild(sbBtn("✏️ Rename Album", async () => {
      const name = await showPrompt("Rename Album", "Album name", data.name);
      if (!name) return;
      await renameAlbum(currentGroup.id, currentAlbum.id, name);
      currentAlbum.name = name;
      data.name = name;
      updateSidebar("album-settings", data);
      setPath([
        { label: "Groups", onClick: () => showGroups() },
        { label: currentGroup.name, onClick: () => showAlbums(currentGroup) },
        { label: name }
      ]);
    }));

    sidebarContent.appendChild(sbDivider());

    // Visibility
    sidebarContent.appendChild(sbLabel("Visibility"));
    const vis = data.visibility || "public";

    function makeVisRow(value, label, desc, checked) {
      const row = document.createElement("label");
      row.style.cssText = "display:flex;align-items:center;gap:0.625rem;padding:0.375rem 0;cursor:pointer;";
      const radio = document.createElement("input");
      radio.type = "radio"; radio.name = "albumVis"; radio.value = value;
      radio.checked = checked;
      radio.style.accentColor = "#3b82f6";
      const txt = document.createElement("div");
      const lbl = document.createElement("div");
      lbl.style.cssText = "font-size:0.8125rem;color:#e2e8f0;";
      lbl.textContent = label;
      const dsc = document.createElement("div");
      dsc.style.cssText = "font-size:0.7rem;color:#475569;";
      dsc.textContent = desc;
      txt.appendChild(lbl); txt.appendChild(dsc);
      row.appendChild(radio); row.appendChild(txt);
      return { row, radio };
    }

    const { row: pubRow, radio: pubRadio } = makeVisRow("public",  "🌐 Public",  "Anyone in the group", vis === "public");
    const { row: priRow, radio: priRadio } = makeVisRow("private", "🔒 Private", "Restricted to selected roles", vis !== "public");
    sidebarContent.appendChild(pubRow);
    sidebarContent.appendChild(priRow);

    // Role selector — visible when private
    const roleSection = document.createElement("div");
    roleSection.style.cssText = `display:${vis !== "public" ? "block" : "none"};margin-left:1.5rem;margin-top:0.25rem;`;
    sidebarContent.appendChild(roleSection);

    // Cascading role dropdowns
    let allRoles = [];
    let allowedRoleIds = new Set((data.allowedRoles || []).map(r => r.id || r));

    function buildRoleDropdowns() {
      roleSection.innerHTML = "";
      const selected = [...allowedRoleIds];

      selected.forEach((rid, idx) => {
        roleSection.appendChild(makeRoleDropdown(rid, allRoles, async (newId, oldId) => {
          if (oldId) await removeAlbumRolePermission(currentGroup.id, currentAlbum.id, oldId);
          if (newId) await addAlbumRolePermission(currentGroup.id, currentAlbum.id, newId);
          allowedRoleIds.delete(oldId);
          if (newId) allowedRoleIds.add(newId);
          buildRoleDropdowns();
        }, async (idToRemove) => {
          await removeAlbumRolePermission(currentGroup.id, currentAlbum.id, idToRemove);
          allowedRoleIds.delete(idToRemove);
          buildRoleDropdowns();
        }));
      });

      // + button to add another role (if there are unselected roles left)
      const remaining = allRoles.filter(r => !allowedRoleIds.has(r.id));
      if (remaining.length) {
        const addBtn = document.createElement("button");
        addBtn.textContent = "＋ Add role";
        addBtn.style.cssText = "display:block;background:transparent;border:1px dashed #334155;color:#60a5fa;font-family:inherit;font-size:0.75rem;padding:0.25rem 0.625rem;border-radius:0.375rem;cursor:pointer;margin-top:0.25rem;";
        addBtn.onclick = () => {
          // open a dropdown to pick from remaining
          roleSection.appendChild(makeRoleDropdown(null, allRoles, async (newId) => {
            if (newId) await addAlbumRolePermission(currentGroup.id, currentAlbum.id, newId);
            if (newId) allowedRoleIds.add(newId);
            buildRoleDropdowns();
          }, null));
          addBtn.remove();
        };
        roleSection.appendChild(addBtn);
      }

      if (!allRoles.length) {
        const msg = document.createElement("div");
        msg.style.cssText = "font-size:0.75rem;color:#475569;";
        msg.textContent = "No roles defined in this group.";
        roleSection.appendChild(msg);
      }
    }

    function makeRoleDropdown(selectedId, roles, onChange, onRemove) {
      const wrap = document.createElement("div");
      wrap.style.cssText = "display:flex;align-items:center;gap:0.375rem;margin-bottom:0.375rem;position:relative;";

      const sel = document.createElement("div");
      const selectedRole = roles.find(r => r.id === selectedId);
      sel.style.cssText = "flex:1;background:#020617;border:1px solid #334155;border-radius:0.375rem;padding:0.3rem 0.625rem;font-size:0.8rem;color:#e2e8f0;cursor:pointer;display:flex;align-items:center;gap:0.375rem;user-select:none;";
      
      function renderSelected(role) {
        sel.innerHTML = "";
        if (role) {
          const dot = document.createElement("span");
          dot.style.cssText = `display:inline-block;width:0.45rem;height:0.45rem;border-radius:50%;background:${role.color||"#475569"};flex-shrink:0;`;
          sel.appendChild(dot);
          sel.appendChild(document.createTextNode(role.name));
        } else {
          sel.style.color = "#475569";
          sel.textContent = "Select a role…";
        }
      }
      renderSelected(selectedRole);

      // Dropdown panel
      let panel = null;
      sel.onclick = (e) => {
        e.stopPropagation();
        if (panel) { panel.remove(); panel = null; return; }
        panel = document.createElement("div");
        panel.style.cssText = "position:absolute;top:calc(100% + 4px);left:0;right:0;background:#0f172a;border:1px solid #1e293b;border-radius:0.5rem;z-index:400;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,0.5);";

        // Search input
        const search = document.createElement("input");
        search.placeholder = "Search roles…";
        search.style.cssText = "width:100%;box-sizing:border-box;background:#020617;border:none;border-bottom:1px solid #1e293b;color:#e2e8f0;font-family:inherit;font-size:0.8rem;padding:0.5rem 0.625rem;outline:none;";
        panel.appendChild(search);

        const list = document.createElement("div");
        list.style.cssText = "max-height:8rem;overflow-y:auto;";
        panel.appendChild(list);

        function renderList(filter = "") {
          list.innerHTML = "";
          const f = filter.toLowerCase();
          roles.filter(r => !f || r.name.toLowerCase().includes(f)).forEach(r => {
            const item = document.createElement("div");
            item.style.cssText = `display:flex;align-items:center;gap:0.375rem;padding:0.4rem 0.625rem;cursor:pointer;font-size:0.8rem;color:${r.id === selectedId ? "#60a5fa" : "#e2e8f0"};background:${r.id === selectedId ? "#1e3a5f" : "transparent"};`;
            item.onmouseenter = () => { if (r.id !== selectedId) item.style.background = "#1e293b"; };
            item.onmouseleave = () => { if (r.id !== selectedId) item.style.background = "transparent"; };
            const dot = document.createElement("span");
            dot.style.cssText = `display:inline-block;width:0.45rem;height:0.45rem;border-radius:50%;background:${r.color||"#475569"};flex-shrink:0;`;
            item.appendChild(dot);
            item.appendChild(document.createTextNode(r.name));
            item.onclick = (e) => {
              e.stopPropagation();
              panel.remove(); panel = null;
              renderSelected(r);
              onChange(r.id, selectedId);
              selectedId = r.id;
            };
            list.appendChild(item);
          });
        }
        renderList();
        search.oninput = () => renderList(search.value);
        search.onclick = e => e.stopPropagation();

        wrap.appendChild(panel);
        search.focus();
        const dismiss = (e) => { if (!wrap.contains(e.target)) { panel?.remove(); panel = null; document.removeEventListener("click", dismiss); } };
        setTimeout(() => document.addEventListener("click", dismiss), 0);
      };

      wrap.appendChild(sel);

      if (onRemove && selectedId) {
        const rm = document.createElement("button");
        rm.textContent = "✕";
        rm.style.cssText = "background:transparent;border:none;color:#475569;cursor:pointer;font-size:0.875rem;padding:0.25rem;flex-shrink:0;";
        rm.onmouseenter = () => { rm.style.color = "#f87171"; };
        rm.onmouseleave = () => { rm.style.color = "#475569"; };
        rm.onclick = () => onRemove(selectedId);
        wrap.appendChild(rm);
      }

      return wrap;
    }

    // Load roles then build UI
    Promise.all([
      getGroupRoles(currentGroup.id),
      getAlbumAllowedRoles(currentGroup.id, currentAlbum.id)
    ]).then(([roles, allowed]) => {
      allRoles = roles;
      allowedRoleIds = new Set((allowed || []).map(r => r.id || r));
      buildRoleDropdowns();
    }).catch(() => {
      roleSection.textContent = "Could not load roles.";
    });

    // Toggle roleSection visibility on radio change — no API call yet
    pubRadio.onchange = () => { roleSection.style.display = "none"; };
    priRadio.onchange = () => { roleSection.style.display = "block"; };

    sidebarContent.appendChild(sbDivider());
    sidebarContent.appendChild(sbBtn("🗑 Delete Album", async () => {
      if (!await showConfirm("Delete Album", "This will permanently delete the album and all its photos.", true)) return;
      await deleteAlbum(currentGroup.id, currentAlbum.id);
      showAlbums(currentGroup);
    }));

    // Sticky save bar
    let visibilitySaved = true;
    pubRadio.addEventListener("change", () => { visibilitySaved = false; });
    priRadio.addEventListener("change", () => { visibilitySaved = false; });

    const saveBar = document.createElement("div");
    saveBar.style.cssText = "position:sticky;bottom:0;background:#020617;border-top:1px solid #1e293b;padding:0.75rem 0 0.25rem;margin-top:auto;";
    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Save";
    saveBtn.style.cssText = "width:100%;background:#1e3a5f;border:1px solid #3b82f6;color:#60a5fa;font-family:inherit;font-size:0.875rem;font-weight:500;padding:0.625rem;border-radius:0.5rem;cursor:pointer;transition:all 0.15s;";
    saveBtn.onmouseenter = () => { saveBtn.style.background = "#1d4ed8"; };
    saveBtn.onmouseleave = () => { saveBtn.style.background = "#1e3a5f"; };
    saveBtn.onclick = async () => {
      const newVis = pubRadio.checked ? "public" : "private";
      data.visibility = newVis;
      await setAlbumVisibility(currentGroup.id, currentAlbum.id, newVis);
      visibilitySaved = true;
      saveBtn.textContent = "✓ Saved";
      saveBtn.style.background = "#14532d";
      saveBtn.style.borderColor = "#22c55e";
      saveBtn.style.color = "#86efac";
      setTimeout(() => {
        saveBtn.textContent = "Save";
        saveBtn.style.background = "#1e3a5f";
        saveBtn.style.borderColor = "#3b82f6";
        saveBtn.style.color = "#60a5fa";
      }, 1500);
    };
    saveBar.appendChild(saveBtn);
    sidebarContent.appendChild(saveBar);

    // Warn on sidebar close if unsaved
    sidebar._unsavedCheck = () => visibilitySaved;
  }
}

// ─── role editor ──────────────────────────────────────────────────────────────
function openRoleEditor(groupId, role, onSave) {
  const isNew = !role;
  const backdrop = document.createElement("div");
  backdrop.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:2000;display:flex;align-items:center;justify-content:center;";

  const box = document.createElement("div");
  box.style.cssText = "background:#0f172a;border:1px solid #1e293b;border-radius:0.75rem;padding:1.5rem;width:min(22rem,90vw);display:flex;flex-direction:column;gap:0.75rem;";

  const title = document.createElement("div");
  title.style.cssText = "color:#60a5fa;font-weight:600;font-size:0.9375rem;";
  title.textContent = isNew ? "Create Role" : "Edit Role";
  box.appendChild(title);

  const nameInput = document.createElement("input");
  nameInput.placeholder = "Role name";
  nameInput.value = role?.name || "";
  nameInput.style.cssText = "background:#0f172a;border:1px solid #334155;border-radius:0.5rem;color:#e2e8f0;font-family:inherit;font-size:0.875rem;padding:0.5rem 0.75rem;outline:none;";
  nameInput.onfocus = () => { nameInput.style.borderColor = "#3b82f6"; };
  nameInput.onblur  = () => { nameInput.style.borderColor = "#334155"; };
  box.appendChild(nameInput);

  // Color picker
  const colorRow = document.createElement("div");
  colorRow.style.cssText = "display:flex;align-items:center;gap:0.5rem;font-size:0.8125rem;color:#94a3b8;";
  colorRow.textContent = "Color ";
  const colorPick = document.createElement("input");
  colorPick.type = "color";
  colorPick.value = role?.color || "#3b82f6";
  colorPick.style.cssText = "width:2rem;height:1.5rem;border:none;background:transparent;cursor:pointer;";
  colorRow.appendChild(colorPick);
  box.appendChild(colorRow);

  // Permissions checkboxes
  const PERMS = ["view", "upload", "delete", "manage_members", "manage_roles", "manage_album"];
  const existing = new Set(role?.permissions || []);
  const permWrap = document.createElement("div");
  permWrap.style.cssText = "display:flex;flex-direction:column;gap:0.25rem;";
  const permLabel = document.createElement("div");
  permLabel.style.cssText = "font-size:0.7rem;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.25rem;";
  permLabel.textContent = "Permissions";
  permWrap.appendChild(permLabel);
  const permChecks = {};
  PERMS.forEach(p => {
    const row = document.createElement("label");
    row.style.cssText = "display:flex;align-items:center;gap:0.5rem;font-size:0.8125rem;color:#e2e8f0;cursor:pointer;padding:0.125rem 0;";
    const cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = existing.has(p);
    cb.style.accentColor = "#3b82f6";
    permChecks[p] = cb;
    row.appendChild(cb);
    row.appendChild(document.createTextNode(p.replace(/_/g, " ")));
    permWrap.appendChild(row);
  });
  box.appendChild(permWrap);

  // Buttons
  const btnRow = document.createElement("div");
  btnRow.style.cssText = "display:flex;gap:0.5rem;margin-top:0.25rem;";

  const cancelBtn = document.createElement("button");
  cancelBtn.textContent = "Cancel";
  cancelBtn.style.cssText = "flex:1;background:transparent;border:1px solid #334155;color:#94a3b8;padding:0.5rem;border-radius:0.5rem;cursor:pointer;font-family:inherit;";
  cancelBtn.onclick = () => document.body.removeChild(backdrop);

  const saveBtn = document.createElement("button");
  saveBtn.textContent = isNew ? "Create" : "Save";
  saveBtn.style.cssText = "flex:1;background:#1e3a5f;border:1px solid #3b82f6;color:#60a5fa;padding:0.5rem;border-radius:0.5rem;cursor:pointer;font-family:inherit;font-weight:500;";
  saveBtn.onclick = async () => {
    const permissions = PERMS.filter(p => permChecks[p].checked);
    if (isNew) {
      await createGroupRole(groupId, { name: nameInput.value, color: colorPick.value, permissions });
    } else {
      await updateGroupRole(groupId, role.id, { name: nameInput.value, color: colorPick.value, permissions });
    }
    document.body.removeChild(backdrop);
    onSave?.();
  };

  btnRow.appendChild(cancelBtn);
  btnRow.appendChild(saveBtn);
  box.appendChild(btnRow);
  backdrop.appendChild(box);
  backdrop.onclick = e => { if (e.target === backdrop) document.body.removeChild(backdrop); };
  document.body.appendChild(backdrop);
}

function resetSearch() {
  searchInput.value = "";
  searchInput.classList.remove("open");
  filterCards("");
}

// ─── header tool buttons ──────────────────────────────────────────────────────
document.getElementById("searchToggle").addEventListener("click", () => {
  searchInput.classList.toggle("open");
  if (searchInput.classList.contains("open")) searchInput.focus();
  else { searchInput.value = ""; filterCards(""); }
});
searchInput.addEventListener("input", () => filterCards(searchInput.value.trim().toLowerCase()));

function filterCards(q) {
  document.querySelectorAll("#view .card:not(.add)").forEach(card => {
    const name = card.querySelector(".card-name")?.textContent?.toLowerCase() || "";
    card.style.display = !q || name.includes(q) ? "" : "none";
  });
}

const sortBtn  = document.getElementById("sortBtn");
const sortMenu = document.getElementById("sortMenu");
sortBtn.addEventListener("click", e => { e.stopPropagation(); closeAllDropdowns(sortMenu); sortMenu.classList.toggle("open"); sortBtn.classList.toggle("active"); });
sortMenu.querySelectorAll(".tool-dropdown-item").forEach(item => {
  item.addEventListener("click", () => {
    sortMode = item.dataset.sort;
    applySortToCards();
    sortMenu.querySelectorAll(".tool-dropdown-item").forEach(i => i.classList.remove("active"));
    item.classList.add("active");
    sortMenu.classList.remove("open");
    sortBtn.classList.remove("active");
  });
});

const viewBtn  = document.getElementById("viewBtn");
const viewMenu = document.getElementById("viewMenu");
viewBtn.addEventListener("click", e => { e.stopPropagation(); closeAllDropdowns(viewMenu); viewMenu.classList.toggle("open"); viewBtn.classList.toggle("active"); });
viewMenu.querySelectorAll(".tool-dropdown-item").forEach(item => {
  item.addEventListener("click", () => {
    setViewMode(item.dataset.view);
    viewMenu.querySelectorAll(".tool-dropdown-item").forEach(i => i.classList.remove("active"));
    item.classList.add("active");
    viewMenu.classList.remove("open");
    viewBtn.classList.remove("active");
  });
});

function closeAllDropdowns(except) {
  const overflowMenu = document.getElementById("overflowMenu");
  const overflowBtn  = document.getElementById("overflowBtn");
  [sortMenu, viewMenu, overflowMenu].forEach(m => { if (m && m !== except) m.classList.remove("open"); });
  if (except !== sortMenu) sortBtn.classList.remove("active");
  if (except !== viewMenu) viewBtn.classList.remove("active");
  if (overflowBtn && except !== overflowMenu) overflowBtn.classList.remove("active");
}
document.addEventListener("click", () => closeAllDropdowns(null));

// ─── settings ─────────────────────────────────────────────────────────────────
document.getElementById("settingsBtn").addEventListener("click", () => showSettings());

const inviteBtn = document.getElementById("inviteBtn");
inviteBtn.addEventListener("click", async () => {
  if (!currentGroup) return;
  const email = await showPrompt("Invite to group", "Email address");
  if (!email) return;
  await fetch(`/group_photos/${currentGroup.id}/invite`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email })
  });
  await showAlert("Invite sent", `An invite was sent to ${email}.`);
});

function showSettings() {
  viewGeneration++;
  resetSearch();
  setURL("settings");
  view.innerHTML = "";
  const tb = document.getElementById("viewToolbar");
  if (tb) tb.remove();

  setPath([{ label: "Settings" }]);
  sidebarContent.innerHTML = "";

  const sections = [
    {
      heading: "Account",
      items: [
        { icon: "👤", label: "Profile", desc: "Change your name and avatar", action: () => editProfile() },
        { icon: "🔑", label: "Change password", desc: "Update your login credentials", action: () => changePassword() },
        { icon: "📧", label: "Email address", desc: "Change the email linked to your account", action: () => changeEmail() },
        { icon: "🚪", label: "Sign out", desc: "Log out of this device", action: () => signOut() },
        { icon: "🗑", label: "Delete account", desc: "Permanently delete your account and all data", danger: true, action: () => deleteAccount() },
      ]
    },
    {
      heading: "Storage",
      items: [
        { icon: "📦", label: "Storage usage", desc: "See how much space you're using", action: () => showStorageUsage() },
        { icon: "🧹", label: "Free up space", desc: "Remove duplicates and trash", action: () => freeUpSpace() },
      ]
    },
    {
      heading: "Sharing & Groups",
      items: [
        { icon: "👥", label: "Manage groups", desc: "Leave or delete groups you're in", action: () => showGroups() },
        { icon: "🔗", label: "Invite links", desc: "Manage active invite links", action: () => manageInviteLinks() },
      ]
    },
    {
      heading: "Notifications",
      items: [
        { icon: "🔔", label: "Notification preferences", desc: "Choose what you get notified about", action: () => editNotifications() },
      ]
    },
    {
      heading: "About",
      items: [
        { icon: "ℹ️", label: "App version", desc: "Gallery v1.0.0", action: null },
        { icon: "📄", label: "Privacy policy", desc: "How we handle your data", action: () => window.open(window.siteDomains.rootUrl("/privacy"), "_blank") },
        { icon: "📋", label: "Terms of service", desc: "Usage terms", action: () => window.open(window.siteDomains.rootUrl("/terms"), "_blank") },
      ]
    },
  ];

  sections.forEach(section => {
    const heading = document.createElement("div");
    heading.style.cssText = "font-size:0.7rem;text-transform:uppercase;letter-spacing:0.08em;color:#475569;margin:1.5rem 0 0.5rem;font-weight:600;";
    heading.textContent = section.heading;
    view.appendChild(heading);

    section.items.forEach(item => {
      const row = document.createElement("div");
      row.style.cssText = `
        display:flex;align-items:center;gap:1rem;
        padding:0.875rem 1rem;
        background:#020617;border:1px solid #1e293b;border-radius:0.625rem;
        margin-bottom:0.375rem;
        ${item.action ? "cursor:pointer;" : ""}
        transition:background 0.12s,border-color 0.12s;
      `;

      if (item.action) {
        row.addEventListener("mouseenter", () => { row.style.background = "#0c1829"; row.style.borderColor = "#334155"; });
        row.addEventListener("mouseleave", () => { row.style.background = "#020617"; row.style.borderColor = "#1e293b"; });
        row.onclick = item.action;
      }

      const icon = document.createElement("span");
      icon.style.cssText = "font-size:1.25rem;flex-shrink:0;width:1.75rem;text-align:center;";
      icon.textContent = item.icon;

      const text = document.createElement("div");
      text.style.cssText = "flex:1;min-width:0;";

      const label = document.createElement("div");
      label.style.cssText = `font-size:0.9rem;font-weight:500;color:${item.danger ? "#f87171" : "#e2e8f0"};`;
      label.textContent = item.label;

      const desc = document.createElement("div");
      desc.style.cssText = "font-size:0.75rem;color:#64748b;margin-top:0.125rem;";
      desc.textContent = item.desc;

      text.appendChild(label);
      text.appendChild(desc);
      row.appendChild(icon);
      row.appendChild(text);

      if (item.action) {
        const chevron = document.createElement("span");
        chevron.style.cssText = "color:#475569;font-size:0.875rem;flex-shrink:0;";
        chevron.textContent = "›";
        row.appendChild(chevron);
      }

      view.appendChild(row);
    });
  });
}

// ─── overflow menu (mobile) ───────────────────────────────────────────────────
const overflowBtn  = document.getElementById("overflowBtn");
const overflowMenu = document.getElementById("overflowMenu");

overflowBtn.addEventListener("click", e => {
  e.stopPropagation();
  closeAllDropdowns(overflowMenu);
  overflowMenu.classList.toggle("open");
  overflowBtn.classList.toggle("active");
});

document.getElementById("om-search").addEventListener("click", () => {
  overflowMenu.classList.remove("open");
  searchInput.classList.toggle("open");
  if (searchInput.classList.contains("open")) searchInput.focus();
  else { searchInput.value = ""; filterCards(""); }
});

document.querySelectorAll("[data-om-sort]").forEach(item => {
  item.addEventListener("click", () => {
    sortMode = item.dataset.omSort;
    applySortToCards();
    overflowMenu.classList.remove("open");
    overflowBtn.classList.remove("active");
  });
});

document.querySelectorAll("[data-om-view]").forEach(item => {
  item.addEventListener("click", () => {
    setViewMode(item.dataset.omView);
    overflowMenu.classList.remove("open");
    overflowBtn.classList.remove("active");
  });
});

document.getElementById("om-settings").addEventListener("click", () => {
  overflowMenu.classList.remove("open");
  overflowBtn.classList.remove("active");
  showSettings();
});