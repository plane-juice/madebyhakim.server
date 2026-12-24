async function showGroups() {
  viewGeneration++;
  resetSearch();
  setURL("groups");
  setPath([{ label: "Groups" }]);
  setInviteVisible(true);
  view.innerHTML = "";

  const tb = document.getElementById("viewToolbar");
  if (tb) tb.remove();

  const gen = viewGeneration;
  const groups = await getGroups();
  if (gen !== viewGeneration) return;

  groups.forEach(g => {
    const el = document.createElement("div");
    el.className = "card album-card";

    const thumb = document.createElement("img");
    thumb.className = "album-thumb";
    thumb.style.cssText = "display:none;width:100%;height:100%;object-fit:cover;border-radius:0.5rem;position:absolute;inset:0;";
    if (g.picture) { thumb.src = g.picture; thumb.style.display = "block"; }

    const name = document.createElement("div");
    name.className = g.picture ? "card-name" : "card-name-large";
    name.textContent = g.name;

    el.appendChild(thumb);
    el.appendChild(name);
    el.onclick = () => showAlbums(g);
    view.appendChild(el);
  });

  updateSidebar("groups", {
    createGroup: async () => {
      const name = await showPrompt("New Group", "Group name");
      if (!name) return;
      await createGroup(name);
      showGroups();
    }
  });
}