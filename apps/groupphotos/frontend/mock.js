// // ─── mock.js — remove this file when the real API is ready ───────────────────
// // Overrides fetch-based endpoints with hardcoded data so the UI is fully testable.

// const MOCK_GROUPS = [
//   { id: "g1", name: "Family", picture: "https://picsum.photos/seed/fam/400/300", date: "2024-01-15T10:00:00Z" },
//   { id: "g2", name: "Friends Trip",  picture: "https://picsum.photos/seed/trip/400/300", date: "2024-06-01T08:30:00Z" },
//   { id: "g3", name: "Work Events",   picture: null, date: "2023-11-20T14:00:00Z" },
// ];

// const MOCK_ALBUMS = {
//   g1: [
//     { id: "a1", name: "Christmas 2024", date: "2024-12-25T00:00:00Z", visibility: "public",  cover: "https://picsum.photos/seed/xmas/400/300" },
//     { id: "a2", name: "Summer",         date: "2024-07-10T00:00:00Z", visibility: "private", cover: "https://picsum.photos/seed/sum/400/300"  },
//   ],
//   g2: [
//     { id: "a3", name: "Day 1", date: "2024-06-01T00:00:00Z", visibility: "public", cover: "https://picsum.photos/seed/d1/400/300" },
//     { id: "a4", name: "Day 2", date: "2024-06-02T00:00:00Z", visibility: "public", cover: "https://picsum.photos/seed/d2/400/300" },
//   ],
//   g3: [],
// };

// function mockPhotos(albumId, count = 18) {
//   return Array.from({ length: count }, (_, i) => ({
//     id: `${albumId}-p${i}`,
//     name: `photo_${String(i + 1).padStart(3, "0")}.jpg`,
//     date: new Date(Date.now() - i * 86400000 * 3).toISOString(),
//     uploader: ["Hakim", "Sara", "Alex", "Jordan"][i % 4],
//   }));
// }

// const MOCK_PHOTOS = {};
// Object.values(MOCK_ALBUMS).flat().forEach(a => {
//   MOCK_PHOTOS[a.id] = mockPhotos(a.id);
// });

// const MOCK_ROLES = [
//   { id: "r1", name: "Admin",  color: "#f87171", permissions: ["view","upload","delete","manage_members","manage_roles","manage_album"] },
//   { id: "r2", name: "Editor", color: "#60a5fa", permissions: ["view","upload","delete"] },
//   { id: "r3", name: "Viewer", color: "#34d399", permissions: ["view"] },
// ];

// const MOCK_MEMBERS = [
//   { id: "u1", name: "Hakim",  avatar: "https://picsum.photos/seed/u1/64/64", role: "Admin"  },
//   { id: "u2", name: "Sara",   avatar: "https://picsum.photos/seed/u2/64/64", role: "Editor" },
//   { id: "u3", name: "Alex",   avatar: "https://picsum.photos/seed/u3/64/64", role: "Viewer" },
// ];

// // Override functions (defined in endpoints.js — these win because mock.js loads after)
// async function getGroups()                     { return structuredClone(MOCK_GROUPS); }
// async function getAlbums(gid)                  { return structuredClone(MOCK_ALBUMS[gid] || []); }
// async function getGroupMembers()               { return structuredClone(MOCK_MEMBERS); }
// async function getGroupRoles()                 { return structuredClone(MOCK_ROLES); }
// async function getAlbumAllowedRoles()          { return [MOCK_ROLES[1]]; }

// async function getThumbnails(gid, aid, cursor) {
//   const all = MOCK_PHOTOS[aid] || [];
//   const PAGE = 12;
//   const start = cursor === null || cursor === "null" ? 0 : parseInt(cursor) || 0;
//   const slice = all.slice(start, start + PAGE);
//   const nextCursor = start + PAGE < all.length ? String(start + PAGE) : null;
//   // Simulate the thumbnail URL pointing to a real image for testing
//   const photos = slice.map(p => ({
//     ...p,
//     _thumbOverride: `https://picsum.photos/seed/${p.id}/400/400`,
//   }));
//   return { photos, nextCursor };
// }

// // thumbURL/previewURL check p._thumbOverride automatically (see thumbnails.js)