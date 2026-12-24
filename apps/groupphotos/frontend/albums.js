async function showAlbums(group) {
  viewGeneration++; // cancel in-flight loads
  resetSearch();
  currentGroup = group;
  setURL("groups/" + group.id);
  setInviteVisible(false);
  view.innerHTML = "";

  const tb = document.getElementById("viewToolbar");
  if (tb) tb.remove();

  const gen = viewGeneration;
  const albums = await getAlbums(group.id);
  if (gen !== viewGeneration) return;

  albums.forEach(a => {
    const el = document.createElement("div");
    el.className = "card album-card";
    el.dataset.albumId = a.id;

    const thumb = document.createElement("img");
    thumb.className = "album-thumb";
    thumb.style.cssText = "display:none;width:100%;height:100%;object-fit:cover;border-radius:0.5rem;position:absolute;inset:0;";

    const name = document.createElement("div");
    name.className = "card-name-large"; // updated to card-name if cover loads
    name.textContent = a.name;

    el.appendChild(thumb);
    el.appendChild(name);
    el.onclick = () => showThumbnails(a, currentGroup);
    view.appendChild(el);
  });

  const newEl = document.createElement("div");
  newEl.className = "card add";
  newEl.textContent = "＋";
  newEl.title = "New Album";
  newEl.onclick = async () => {
    const name = await showPrompt("New Album", "Album name");
    if (!name) return;
    const vis = await showSelect("Visibility", [
      { value: "public",  label: "🌐 Public",  desc: "Anyone in the group" },
      { value: "private", label: "🔒 Private", desc: "Restricted to specific roles" },
    ], "public") || "public";
    await createAlbum(currentGroup.id, name, vis);
    showAlbums(currentGroup);
  };
  view.appendChild(newEl);

  setPath([
    { label: "Groups", onClick: () => showGroups() },
    { label: group.name }
  ]);

  updateSidebar("group", {
    name: group.name,
    picture: group.picture,
    dateCreated: group.date,
    albumCount: albums.length,
    createAlbum: () => newEl.click(),
    leaveGroup: () => console.log("Leave group")
  });

  loadAlbumThumbnails(group, gen);
}

async function loadAlbumThumbnails(group, gen) {
  const cards = document.querySelectorAll(".album-card[data-album-id]");
  for (const card of cards) {
    if (gen !== viewGeneration) return;
    const albumId = card.dataset.albumId;
    const imgEl = card.querySelector(".album-thumb");
    if (!imgEl) continue;
    try {
      const data = await getThumbnails(group.id, albumId, null);
      if (gen !== viewGeneration) return;
      if (data.photos && data.photos.length > 0) {
        imgEl.src = `/group_photos/${group.id}/${albumId}/${data.photos[0].id}/thumbnail`;
        imgEl.style.display = "block";
        const nameEl = card.querySelector(".card-name, .card-name-large");
        if (nameEl) nameEl.className = "card-name";
        imgEl.onerror = () => {
          imgEl.style.display = "none";
          if (nameEl) nameEl.className = "card-name-large";
        };
      } else {
        const nameEl = card.querySelector(".card-name, .card-name-large");
        if (nameEl) nameEl.className = "card-name-large";
      }
    } catch (e) {
      // no cover
    }
  }
}