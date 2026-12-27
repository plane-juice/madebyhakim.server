// ─────────────────────────────────────────────────────────────
//  endpoints.js  — full client-side API layer
//  Changes from original:
//    + Return() now accepts optional review param
//    + DeleteLibrary()   — NEW
//    + EditLibraryInfo() — NEW
//    + ChangeBookCover() — NEW
//    + RateBook()        — NEW (stub, calls /Rate)
// ─────────────────────────────────────────────────────────────

async function RequestCookie(LibName, libPassword) {
  try {
    const res = await fetch(ServerAdress + "/RequestCookie", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ LibName, libPassword }),
    });
    const data = await res.json();
    return data.error ? { error: data.error } : data;
  } catch (e) { return { error: e }; }
}

async function updateCookie() {
  const res = await fetch(ServerAdress + "/SwitchCookie", {
    method: "POST", credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  const data = await res.json();
  return data.error ? undefined : data;
}

async function getLibrary(libName) {
  try { return await (await fetch(`${ServerAdress}/GetLibrary/${libName}`)).json(); }
  catch (e) { return { error: e }; }
}

async function getBook(libName, bookID) {
  if (bookID == "") return { error: "input book id" };
  try { return await (await fetch(`${ServerAdress}/GetBook/${libName}/${bookID}`)).json(); }
  catch (e) { return { error: e }; }
}

async function newLibrary(name, password) {
  return await fetch(ServerAdress + "/CreateLibrary", {
    method: "POST", credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, password }),
  });
}

async function AddBook(title, id, genres, description, cover, authors, password) {
  const form = new FormData();
  if (typeof cover === "string") {
    form.append("data", JSON.stringify({ title, id, genres, description, authors, cover, password }));
  } else {
    form.append("cover", cover);
    form.append("data", JSON.stringify({ title, id, genres, description, authors, password }));
  }
  const res = await fetch(ServerAdress + "/AddBook", { method: "POST", credentials: "include", body: form });
  const data = await res.json();
  window.ReloadMain();
  return data;
}

async function RemoveBook(id, password) {
  const res = await fetch(ServerAdress + "/RemoveBook", {
    method: "POST", credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, password }),
  });
  const data = await res.json();
  if (!data.error) window.ReloadMain();
  return data;
}

async function EditBook(id, edits, password) {
  try {
    const form = new FormData();
    if (edits.cover instanceof File || edits.cover instanceof Blob) form.append("cover", edits.cover);
    if (edits.Ebook instanceof File || edits.Ebook instanceof Blob) form.append("Ebook", edits.Ebook);
    form.append("data", JSON.stringify({ id, ...edits, password }));
    const res = await fetch(ServerAdress + "/EditBook", { method: "POST", credentials: "include", body: form });
    const data = await res.json();
    if (data.success) window.ReloadMain();
    return data;
  } catch (e) { return { error: e }; }
}

async function EditSettings(newSettings, password) {
  const body = { ...newSettings, password };
  const res = await fetch(ServerAdress + "/UpdateLibrarySettings", {
    method: "POST", credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  window.ReloadMain();
  return data;
}

async function Borrow(photos, video, bookID, password) {
  const form = new FormData();
  for (const photo of photos) form.append("photos", photo);
  form.append("video", video);
  form.append("data", JSON.stringify({ id: bookID, password }));
  const res = await fetch(ServerAdress + "/Borrow", { method: "POST", credentials: "include", body: form });
  const data = await res.json();
  window.ReloadMain();
  return data;
}

// ── Return — now accepts optional review { rating, text } ──
// SERVER: add optional `review` field to /Return body.
// If present, store it on history[last].review = { rating, text, timestamp }
async function Return(bookID, password, review = null) {
  const body = { id: bookID, password };
  if (review && (review.rating || review.text)) body.review = review;
  const res = await fetch(ServerAdress + "/Return", {
    method: "POST", credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  window.ReloadMain();
  return data;
}

async function GetISBNBook(isbn) {
  try {
    const gRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`);
    if (gRes.ok) {
      const gData = await gRes.json();
      if (gData.items?.length) {
        const v = gData.items[0].volumeInfo;
        return { title: v.title ?? "", id: isbn, genres: v.categories ?? [], desc: v.description ?? "", cover: v.imageLinks?.thumbnail ?? coverFallback, authors: v.authors ?? [] };
      }
    }
    const oRes = await fetch(`https://openlibrary.org/isbn/${isbn}.json`);
    if (oRes.ok) {
      const o = await oRes.json();
      return { title: o.title ?? "", id: isbn, genres: o.subjects ?? [], desc: o.description?.value ?? o.description ?? "", cover: `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`, authors: await fetchOpenLibraryAuthors(o.authors) };
    }
    const sRes = await fetch(`https://openlibrary.org/search.json?isbn=${isbn}`);
    if (sRes.ok) {
      const s = await sRes.json();
      if (s.docs?.length) {
        const d = s.docs[0];
        return { title: d.title ?? "", id: isbn, genres: d.subject ?? [], desc: "", cover: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`, authors: d.author_name ?? [] };
      }
    }
    throw new Error("Book not found");
  } catch (err) { return { error: err.message }; }
}

let coverFallback;
(async () => {
  const imgData = await imageToImageData("images/NoThumbnail.jpeg");
  coverFallback = await imageDataToblob(imgData);
})();

async function imageDataToblob(imageData) {
  const canvas = document.createElement("canvas");
  canvas.width = imageData.width; canvas.height = imageData.height;
  canvas.getContext("2d").putImageData(imageData, 0, 0);
  return new Promise(resolve => canvas.toBlob(resolve));
}

async function fetchOpenLibraryAuthors(authors = []) {
  try {
    const names = [];
    for (const a of authors) {
      if (!a.key) continue;
      const res = await fetch(`https://openlibrary.org${a.key}.json`);
      if (res.ok) { const d = await res.json(); if (d.name) names.push(d.name); }
    }
    return names;
  } catch { return []; }
}

// ── ChangeBookCover ──────────────────────────────────────────
// SERVER: POST /EditCover  body: FormData { cover: Blob, data: JSON{id, password} }
async function ChangeBookCover(bookID, coverBlob, password) {
  try {
    const form = new FormData();
    form.append("cover", coverBlob, "cover.jpg");
    form.append("data", JSON.stringify({ id: bookID, password }));
    const res = await fetch(ServerAdress + "/EditCover", { method: "POST", credentials: "include", body: form });
    const data = await res.json();
    if (data.success) window.ReloadMain();
    return data;
  } catch (e) { return { error: String(e) }; }
}

// ── DeleteLibrary ────────────────────────────────────────────
// SERVER: POST /RemoveLibrary  body: JSON { name, password }
async function DeleteLibrary(name, password) {
  try {
    const res = await fetch(ServerAdress + "/RemoveLibrary", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, password }),
    });
    return await res.json();
  } catch (e) { return { error: String(e) }; }
}

// ── EditLibraryInfo ──────────────────────────────────────────
// SERVER: POST /EditLibraryInfo  body: JSON { description?, password }
async function EditLibraryInfo(edits, password) {
  try {
    const res = await fetch(ServerAdress + "/EditLibraryInfo", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...edits, password }),
    });
    return await res.json();
  } catch (e) { return { error: String(e) }; }
}

// ── RateBook ─────────────────────────────────────────────────
// SERVER: POST /Rate  body: JSON { id, rating (1-5), lib }
async function RateBook(bookID, rating) {
  try {
    const res = await fetch(ServerAdress + "/Rate", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: bookID, rating, lib: libname }),
    });
    return await res.json();
  } catch (e) { return { error: String(e) }; }
}