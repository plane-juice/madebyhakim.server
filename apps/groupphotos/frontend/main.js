// const originalCreateElement = document.createElement;

// document.createElement = function (tagName, options) {
//     const element = originalCreateElement.call(this, tagName, options);

//     if (tagName.toLowerCase() === "img") {
//         element.crossOrigin = "use-credentials";
//     }

//     return element;
// };

async function router() {
  preview.classList.add("hidden");
  const hash = location.hash.replace("#", "");
  const parts = hash.split("/").filter(Boolean);

  if (parts[0] === "settings") { showSettings(); return; }
  if (parts.length === 1) { showGroups(); return; }

  const groups = await getGroups();

  if (parts.length === 2) {
    const group = groups.find(g => g.id == parts[1]);
    if (!group) return showGroups();
    showAlbums(group);
    return;
  }

  if (parts.length === 3) {
    const group = groups.find(g => g.id == parts[1]);
    if (!group) return showGroups();
    const albums = await getAlbums(group.id);
    const album = albums.find(a => a.id == parts[2]);
    if (!album) return showAlbums(group);
    showThumbnails(album, group);
    return;
  }

  showGroups();
}

window.addEventListener("load", async () => { await router(); initUploads(); });
window.addEventListener("hashchange", () => { router(); });

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
