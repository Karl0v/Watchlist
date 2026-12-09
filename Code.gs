// Google Apps Script: script.google.com -> Новий проєкт -> вставити -> Deploy -> Web app
// Execute as: Me; Who has access: Anyone
const SECRET = "ЗМІНИ_НА_СВІЙ_СЕКРЕТ";
const FILE = "watchlist.json";

function file_() {
  const f = DriveApp.getFilesByName(FILE);
  return f.hasNext() ? f.next() : DriveApp.createFile(FILE, '{"movies":[],"names":{}}');
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function merge_(a, b) {
  a = a || {}; b = b || {};
  const mv = new Map();
  for (const x of [].concat(a.movies || [], b.movies || [])) {
    const p = mv.get(x.id);
    if (!p) { mv.set(x.id, x); continue; }
    const n = (x.u || 0) > (p.u || 0) ? x : p, o = n === x ? p : x, r = {};
    for (const k of ["me", "friend"]) {
      const A = x.r && x.r[k], B = p.r && p.r[k];
      r[k] = ((A && A.t) || 0) >= ((B && B.t) || 0) ? A : B;
    }
    mv.set(x.id, Object.assign({}, o, n, { r: r }));
  }
  const names = {};
  for (const k of ["me", "friend"]) {
    const A = a.names && a.names[k], B = b.names && b.names[k];
    names[k] = ((A && A.t) || 0) >= ((B && B.t) || 0) ? A : B;
  }
  return { movies: Array.from(mv.values()), names: names };
}
function doGet() { return out_({ ok: true }); }
function doPost(e) {
  const b = JSON.parse(e.postData.contents);
  if (b.k !== SECRET) return out_({ error: "auth" });
  const l = LockService.getScriptLock();
  l.waitLock(15000);
  try {
    const f = file_();
    const m = merge_(JSON.parse(f.getBlob().getDataAsString()), b.doc);
    f.setContent(JSON.stringify(m));
    return out_(m);
  } finally { l.releaseLock(); }
}
