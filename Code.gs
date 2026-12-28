// Red Eyes — бекенд (Google Apps Script), версія з парами. Вставте замість старого коду.
// SECRET залиште той самий. TMDB_KEY — ваш ключ TMDB (запрошені отримують його автоматично).
const SECRET = "Gendelf_1";
const TMDB_KEY = "b7bfcce6f814b34b52a2c2c772e1c921";
const P = PropertiesService.getScriptProperties();

function fileFor_(l) {
  const n = l === "main" ? "watchlist.json" : "wl_" + l + ".json", f = DriveApp.getFilesByName(n);
  return f.hasNext() ? f.next() : DriveApp.createFile(n, '{"movies":[],"names":{}}');
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function seat_(t) { const s = t && P.getProperty("seat_" + t); return s ? JSON.parse(s) : null; }
function put_(t, o) { P.setProperty("seat_" + t, JSON.stringify(o)); }
function all_() { return P.getKeys().filter(function (k) { return k.indexOf("seat_") === 0; }).map(function (k) { const o = JSON.parse(P.getProperty(k)); o.t = k.slice(5); return o; }); }
function id_() { return Utilities.getUuid().replace(/-/g, ""); }
function mail_(s, m) { try { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), s, m); } catch (e) {} }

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

// Доступ: власник (SECRET) або місце в списку (токен + пристрій).
// На кожне місце дозволено 1 браузер і 1 встановлений застосунок.
function auth_(b) {
  if (b.k === SECRET) return { admin: true };
  const s = seat_(b.t);
  if (!s || s.revoked) return { err: "invite" };
  s.devices = s.devices || [];
  let d = s.devices.find(function (x) { return x.id === b.d; });
  if (!d) {
    if (!b.d || b.act !== "join") return { err: "device" };
    if (s.devices.some(function (x) { return !!x.app === !!b.app; })) {
      s.flag = Date.now(); put_(b.t, s);
      mail_("Red Eyes: посилання для «" + (s.label || "?") + "» могли передати далі",
        "Хтось спробував увійти за посиланням з нового пристрою (" + (b.app ? "застосунок" : "браузер") + "). Доступ заблоковано.\nВідкрийте Red Eyes → Налаштування → Усі користувачі.");
      return { err: "limit" };
    }
    d = { id: b.d, app: !!b.app, first: Date.now() };
    s.devices.push(d);
  }
  d.last = Date.now(); put_(b.t, s);
  return { seat: s };
}

function doGet() { return out_({ ok: true }); }

function doPost(e) {
  const b = JSON.parse(e.postData.contents), lk = LockService.getScriptLock();
  lk.waitLock(15000);
  try {
    const a = auth_(b);
    if (a.err) return out_({ error: a.err });
    const act = b.act || "sync", s = a.seat, now = Date.now();
    if (act === "join") return out_({ tmdb: TMDB_KEY, role: s.role, l: s.l, name: s.label || "", peer: s.cn || "" });
    if (act === "sync") {
      const f = fileFor_(s ? s.l : (b.l || "main")), m = merge_(JSON.parse(f.getBlob().getDataAsString()), b.doc);
      f.setContent(JSON.stringify(m));
      return out_(m);
    }
    const label = String(b.label || "Друг").slice(0, 30), cn = String(b.cn || (s && s.label) || "").slice(0, 30) || "Я";
    // Власник запрошує людину: вона одразу отримує власний список.
    if (act === "invite" && a.admin) {
      const l = id_().slice(0, 12), t = id_();
      put_(t, { l: l, role: "me", label: label, cn: "", by: "owner", bn: "власник", created: now, devices: [] });
      return out_({ invite: t });
    }
    // Власник списку додає собі пару (лише одну). Пара далі нікого запросити не може.
    if (act === "addseat") {
      const l = a.admin ? b.l : s.l;
      if (!a.admin && s.role !== "me") return out_({ error: "auth" });
      if (all_().some(function (x) { return x.l === l && x.role === "friend"; })) return out_({ error: "exists" });
      const inv = id_();
      put_(inv, { l: l, role: "friend", label: label, cn: cn, by: a.admin ? "owner" : b.t, bn: a.admin ? "власник" : cn, created: now, devices: [] });
      if (!a.admin) mail_("Red Eyes: нова пара", cn + " додав(ла) пару «" + label + "».");
      return out_({ invite: inv });
    }
    // Скинути пару: прибирає місце партнера, щоб можна було запросити іншу людину.
    if (act === "unpair") {
      const l = a.admin ? b.l : s.l;
      if (!a.admin && s.role !== "me") return out_({ error: "auth" });
      all_().forEach(function (x) { if (x.l === l && x.role === "friend") P.deleteProperty("seat_" + x.t); });
      return out_({ ok: true });
    }
    if (!a.admin) return out_({ error: "auth" });
    if (act === "all") {
      const g = {};
      all_().forEach(function (x) {
        const dv = x.devices || [];
        (g[x.l] = g[x.l] || []).push({ t: x.t, role: x.role, label: x.label, by: x.bn || x.by, n: dv.length,
          last: Math.max.apply(null, [0].concat(dv.map(function (d) { return d.last || 0; }))), flag: x.flag || 0, revoked: !!x.revoked });
      });
      return out_({ lists: Object.keys(g).map(function (l) { return { l: l, seats: g[l] }; }) });
    }
    if (act === "peek") return out_(JSON.parse(fileFor_(b.l).getBlob().getDataAsString()));
    const x = seat_(b.x);
    if (!x) return out_({ error: "invite" });
    if (act === "del") { P.deleteProperty("seat_" + b.x); return out_({ ok: true }); }
    if (act === "revoke") x.revoked = true;
    else if (act === "reset") { x.devices = []; x.flag = 0; }
    put_(b.x, x);
    return out_({ ok: true });
  } finally { lk.releaseLock(); }
}
