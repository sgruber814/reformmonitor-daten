/* Reformmonitor v7 (Stand 07.12.2026)
   Eine Datei für die Vibe-Section: baut #stand und #monitor in #rfm-app, lädt daten.json genau einmal und
   füllt alle Platzhalter der Seite ([data-rfm], [data-rfm-datetime], [data-rfm-ax]).
   Quellen und Zählung wie v6: erst GitHub (daten.json), dann der n8n-Webhook, 8 s Zeitlimit je Quelle,
   mindestens 150 Hauptmaßnahmen, sonst bleibt der eingebaute Schnappschuss stehen.
   Die Datei läuft ohne das Seiten-Skript und übersteht einen zweiten Start auf demselben Markup. */
(function () {
  "use strict";
  var APP = document.getElementById("rfm-app");
  if (!APP || APP.hasAttribute("data-rfm-gestartet")) return;
  var root = APP.querySelector("#rfm");
  if (!root) return;
  APP.setAttribute("data-rfm-gestartet", "");
  if (window.__rfmV7 && typeof window.__rfmV7.stop === "function") { try { window.__rfmV7.stop(); } catch (e) { /* alter Lauf ohne Bedeutung */ } }

  /* ---------- Eingebaute Daten (Rückfallebene) ---------- */
  var SCHNAPPSCHUSS = /*@SCHNAPPSCHUSS@*/null;
  var A = /*@ACHSEN@*/null;
  var BASIS = /*@BASIS_CHRONIK@*/null;

  var QUELLEN = [
    "https://raw.githubusercontent.com/sgruber814/reformmonitor-daten/main/daten.json",
    "https://grumc.app.n8n.cloud/webhook/reformmonitor"
  ];
  var LIVE_TIMEOUT = 8000;
  var MINDEST_ZAHL = 150;

  var MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  var STATUS = {
    done: { text: "vollständig umgesetzt", cls: "st--ok" },
    partial: { text: "teilweise umgesetzt", cls: "st--check" },
    pending: { text: "ausstehend", cls: "st--open" },
    unknown: { text: "ohne Angabe", cls: "st--check" }
  };

  /* ---------- Hilfen ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function flach(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function datumKurz(iso) { var p = String(iso || "").split("-"); return p.length === 3 ? p[2] + "." + p[1] + "." + p[0] : ""; }
  function ohneUnd(s) { return String(s == null ? "" : s).replace(/\s&\s/g, " und "); }
  /* elTOQUE markiert geänderte Maßnahmen mit einem violetten Punkt im Text; angezeigt wird dafür „nachträglich geändert“ */
  function sauber(t) { return String(t == null ? "" : t).replace(/🟣\s*/g, "").trim(); }
  function statusAus(e) {
    e = String(e || "").toLowerCase();
    if (e.indexOf("parcial") >= 0) return "partial";
    if (e.indexOf("implementad") >= 0) return "done";
    if (e.indexOf("pendiente") >= 0) return "pending";
    return "unknown";
  }
  function istHaupt(no) { return /^\s*\d+\s*$/.test(String(no)); }
  function hauptNr(no) { return (String(no).match(/^(\d+)/) || [, String(no)])[1]; }

  /* ---------- Normen: Adresse zu lesbarem Beleg ---------- */
  var ORGAN = { "ministerio-de-finanzas-y-precios": "MFP", "banco-central-de-cuba": "BCC", "ministerio-del-comercio-exterior-y-la-inversion-extranjera": "MINCEX",
    "ministerio-de-economia-y-planificacion": "MEP", "ministerio-de-la-agricultura": "MINAG", "ministerio-del-comercio-interior": "MINCIN",
    "ministerio-de-trabajo-y-seguridad-social": "MTSS", "aduana-general-de-la-republica": "AGR", "ministerio-de-turismo": "MINTUR",
    "ministerio-de-educacion": "MINED", "instituto-nacional-de-activos-empresariales-estatales": "INAEE",
    "instituto-nacional-de-ordenamiento-territorial-y-urbanismo": "INOTU", "ministerio-de-justicia": "MINJUS", "ministerio-de-energia-y-minas": "MINEM" };
  var ART = { "decreto-ley": "Decreto-Ley", "decreto": "Decreto", "resolucion": "Res.", "ley": "Ley", "acuerdo": "Acuerdo", "instruccion": "Instrucción" };
  var AUSGABE = { o: "O", ordinaria: "O", ex: "EX", extraordinaria: "EX", es: "ES", exe: "ES", "extraordinaria-especial": "ES", "edicion-especial": "ES" };
  var PRESSE = { "agendaeconomica.cubadebate.cu": "Cubadebate", "cubadebate.cu": "Cubadebate", "granma.cu": "Granma", "directoriocubano.com": "Directorio Cubano",
    "directoriocubano.info": "Directorio Cubano", "cibercuba.com": "CiberCuba", "eltoque.com": "elTOQUE", "parlamentocubano.gob.cu": "Asamblea Nacional" };
  function beschriften(u) {
    var m = u.match(/goc-(\d{4})-(?:\d+-)?(exe|ex|es|o)(\d+)/i);
    if (m) return { label: "Gaceta " + AUSGABE[m[2].toLowerCase()] + m[3] + "/" + m[1], rang: 2 };
    m = u.match(/gaceta-oficial-no-(\d+)-(ordinaria|extraordinaria-especial|extraordinaria|edicion-especial)-de-(\d{4})/i);
    if (m) return { label: "Gaceta " + AUSGABE[m[2].toLowerCase()] + m[1] + "/" + m[3], rang: 2 };
    m = u.match(/\/(decreto-ley|decreto|resolucion|ley|acuerdo|instruccion)-(\d+)-de-(\d{4})(?:-de-([a-z-]+?))?(?:-\d+)?\/?$/i);
    if (m) { var org = m[4] && m[1].toLowerCase() === "resolucion" ? ORGAN[m[4].toLowerCase()] : ""; return { label: ART[m[1].toLowerCase()] + " " + m[2] + "/" + m[3] + (org ? " " + org : ""), rang: 1 }; }
    var host = (u.split("/")[2] || u).replace(/^www\./, "");
    return { label: PRESSE[host] || host, rang: 3 };
  }
  function belege(roh) {
    var s = String(roh == null ? "" : roh), urls = s.match(/https?:\/\/[^\s"<>]+/g) || [];
    var rest = s.replace(/https?:\/\/[^\s"<>]+/g, "").replace(/\s+/g, " ").trim();
    var gesehen = {}, links = [];
    urls.forEach(function (u) {
      var b = beschriften(u), amtlich = /gacetaoficial\.gob\.cu/.test(u), alt = gesehen[b.label];
      if (alt) { if (amtlich && !alt.amtlich) { alt.url = u; alt.amtlich = true; } return; }
      gesehen[b.label] = { url: u, label: b.label, rang: b.rang, amtlich: amtlich };
      links.push(gesehen[b.label]);
    });
    links.sort(function (x, y) { return x.rang - y.rang; });
    return { links: links, text: rest };
  }
  function hatNorm(n) { return !!(n.links.length || n.text); }

  /* ---------- Aufbereitung (wie v6: Hauptmaßnahmen, Teilschritte, Achsen über die Zuordnung) ---------- */
  function aufbereiten(payload) {
    var liste = payload && payload.massnahmen;
    if (!Array.isArray(liste)) { throw new Error("keine Maßnahmenliste"); }
    var haupt = [], index = {};
    liste.forEach(function (m) {
      var no = String(m.nummer == null ? "" : m.nummer).trim();
      if (!no || !istHaupt(no)) return;
      var o = { no: no, text: sauber(m.text), st: statusAus(m.estado), norm: belege(m.normen), com: sauber(m.kommentar), chg: !!m.geaendert, subs: [], ax: A.zuordnung[no] || 0 };
      haupt.push(o); index[no] = o;
    });
    liste.forEach(function (m) {
      var no = String(m.nummer == null ? "" : m.nummer).trim();
      if (!no || istHaupt(no)) return;
      var p = index[hauptNr(no)];
      if (p) p.subs.push({ no: no, text: sauber(m.text), st: statusAus(m.estado), norm: belege(m.normen), com: sauber(m.kommentar), chg: !!m.geaendert });
    });
    haupt.sort(function (a, b) { return Number(a.no) - Number(b.no); });
    var zahl = { done: 0, partial: 0, pending: 0, unknown: 0, norm: 0, chg: 0 };
    haupt.forEach(function (m) {
      /* Zähldefinitionen von v6: Rechtsnorm und Änderung gelten auch, wenn nur ein Teilschritt sie trägt */
      m.hasNorm = hatNorm(m.norm) || m.subs.some(function (s) { return hatNorm(s.norm); });
      m.changed = m.chg || m.subs.some(function (s) { return s.chg; });
      var teile = [m.no, m.text, m.com, m.norm.text, m.norm.links.map(function (l) { return l.label; }).join(" ")];
      m.subs.forEach(function (s) { teile.push(s.no, s.text, s.com, s.norm.text, s.norm.links.map(function (l) { return l.label; }).join(" ")); });
      m.hay = flach(teile.join(" "));
      zahl[m.st]++; if (m.hasNorm) zahl.norm++; if (m.changed) zahl.chg++;
    });
    var achsen = A.achsen.slice().sort(function (a, b) { return a.rang - b.rang; }).map(function (a) {
      return { nr: a.nr, de: ohneUnd(a.de), es: a.es, gruppe: a.gruppe, rang: a.rang, mass: haupt.filter(function (m) { return m.ax === a.nr; }) };
    });
    return { haupt: haupt, achsen: achsen, zahl: zahl, chronik: chronikListe(payload), geprueft: payload.geprueft || "", stand: payload.stand || "" };
  }

  /* Chronik: redaktionelle Basis plus kuratierte Einträge aus daten.json, neueste zuerst, nach Adresse entdoppelt */
  var ART_LABEL = { gaceta: "Gaceta Oficial", beschluss: "Beschluss", veroeffentlichung: "Veröffentlichung", ankuendigung: "Ankündigung", meldung: "Meldung" };
  function chronikListe(payload) {
    var bekannt = {};
    BASIS.forEach(function (c) { (c.links || []).forEach(function (l) { bekannt[l.url] = 1; }); });
    var dazu = (payload.chronik || []).filter(function (c) { return c && c.kuratiert && c.datum && !(c.url && bekannt[c.url]); }).map(function (c) {
      return { datum: c.datum, art: c.quelle === "gaceta" ? "gaceta" : "meldung", organ: "", titel: sauber(c.titel_de || c.titel), text: sauber(c.text), links: c.url ? [{ url: c.url }] : [], massnahmen: [] };
    });
    return BASIS.concat(dazu).sort(function (a, b) { return a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0; });
  }

  /* ---------- Zustand ---------- */
  var S = aufbereiten(SCHNAPPSCHUSS);
  var filter = "all", frage = "", offen = {}, signatur = "";
  var vAchsen = root.querySelector("#rfm-achsen"), vRegister = root.querySelector("#rfm-register"), vChronik = root.querySelector("#rfm-chronik");
  var zeile = root.querySelector("#rfm-treffer"), suche = root.querySelector("#rfm-suche"), steuerung = root.querySelector(".rfm__controls");
  var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));

  function passt(m) {
    if (filter === "done" || filter === "partial" || filter === "pending") { if (m.st !== filter) return false; }
    if (filter === "norm" && !m.hasNorm) return false;
    if (filter === "chg" && !m.changed) return false;
    if (frage && m.hay.indexOf(frage) < 0) return false;
    return true;
  }

  /* ---------- Bausteine ---------- */
  function zaehlText(liste) {
    var d = liste.filter(function (m) { return m.st === "done"; }).length, p = liste.filter(function (m) { return m.st === "partial"; }).length;
    var t = liste.length + (liste.length === 1 ? " Maßnahme" : " Maßnahmen"), teile = [];
    if (d) teile.push(d + " vollständig");
    if (p) teile.push(p + " teilweise");
    return t + (teile.length ? " (" + teile.join(", ") + ")" : "");
  }
  function zellen(liste) { return '<span class="cells" aria-hidden="true">' + liste.map(function (m) { return '<span class="cell cell--' + m.st + '"></span>'; }).join("") + "</span>"; }
  function stand(st) { return '<span class="st ' + STATUS[st].cls + '">' + STATUS[st].text + "</span>"; }
  function beleg(norm) {
    if (!hatNorm(norm)) return "";
    var h = '<p class="measure__norm"><span class="measure__label">Rechtsnorm</span> ';
    if (norm.text) h += esc(norm.text) + (norm.links.length ? " " : "");
    h += norm.links.map(function (l) { return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + "</a>"; }).join(", ");
    return h + "</p>";
  }
  function massnahme(m, mitId) {
    var h = '<li class="measure" data-no="' + esc(m.no) + '"' + (mitId ? ' id="m-' + esc(m.no) + '" tabindex="-1"' : "") + '><span class="measure__no">' + esc(m.no) + '</span><div class="measure__body">';
    h += '<p class="measure__text">' + esc(m.text) + "</p>";
    h += '<p class="measure__meta">' + stand(m.st) + (m.chg ? '<span class="measure__chg">nachträglich geändert</span>' : "") + "</p>";
    h += beleg(m.norm);
    if (m.com) h += '<p class="measure__com"><span class="measure__label">Anmerkung</span> ' + esc(m.com) + "</p>";
    if (m.subs.length) {
      h += '<details class="measure__subs"><summary>Teilschritte (' + m.subs.length + ")</summary><ol>";
      h += m.subs.map(function (s) {
        return '<li><span class="measure__no">' + esc(s.no) + "</span><div><p>" + esc(s.text) + '</p><p class="measure__meta">' + stand(s.st) + (s.chg ? '<span class="measure__chg">nachträglich geändert</span>' : "") + "</p>" + beleg(s.norm) + "</div></li>";
      }).join("");
      h += "</ol></details>";
    }
    return h + "</div></li>";
  }

  /* ---------- Ansichten ---------- */
  function achsenZeichnen() {
    var aktiv = filter !== "all" || !!frage, h = "";
    A.gruppen.forEach(function (g) {
      var inGruppe = S.achsen.filter(function (a) { return a.gruppe === g.id; });
      var zeigen = inGruppe.filter(function (a) { return !aktiv || a.mass.some(passt); });
      if (!zeigen.length) return;
      h += '<section class="axgroup" aria-labelledby="g-' + esc(g.id) + '"><div class="axgroup__head"><p class="kicker">' + esc(ohneUnd(g.etikett)) + '</p><h3 id="g-' + esc(g.id) + '">' + esc(ohneUnd(g.titel)) + "</h3><p>" + esc(g.text) + '</p></div><ul class="axes">';
      zeigen.forEach(function (a) {
        var liste = aktiv ? a.mass.filter(passt) : a.mass;
        h += '<li><details class="axis" id="ax-' + a.nr + '" data-nr="' + a.nr + '"' + (aktiv ? " open data-forced" : (offen[a.nr] ? " open" : "")) + "><summary>";
        h += '<span class="axis__nr">' + a.nr + '</span><span class="axis__name"><span class="axis__de">' + esc(a.de) + '</span><span class="axis__es" lang="es">' + esc(a.es) + "</span></span>";
        h += zellen(a.mass) + '<span class="axis__count">' + zaehlText(a.mass) + "</span></summary>";
        h += '<ol class="measures">' + liste.map(function (m) { return massnahme(m, false); }).join("") + "</ol></details></li>";
      });
      h += "</ul></section>";
    });
    vAchsen.innerHTML = h || '<p class="none">Keine Maßnahme passt zu Suche und Filter.</p>';
  }
  function registerZeichnen() {
    var liste = S.haupt.filter(passt);
    vRegister.innerHTML =
      '<div class="waffle__wrap"><h3>Jede Maßnahme ein Feld</h3>' + zellen(S.haupt).replace('class="cells"', 'class="cells waffle"') +
      '<ul class="legend"><li><span class="cell cell--done"></span>vollständig umgesetzt</li><li><span class="cell cell--partial"></span>teilweise umgesetzt</li><li><span class="cell cell--pending"></span>ausstehend</li></ul></div>' +
      (liste.length ? '<ol class="measures measures--register">' + liste.map(function (m) { return massnahme(m, true); }).join("") + "</ol>" : '<p class="none">Keine Maßnahme passt zu Suche und Filter.</p>');
  }
  function chronikZeichnen() {
    vChronik.innerHTML = '<p class="part__lead">Belegte Vorgänge seit dem Beschluss: Sitzungen, Beschlüsse und Veröffentlichungen in der Gaceta Oficial, redaktionell geprüft.</p><ol class="chron">' +
      S.chronik.map(function (c) {
        var b = [], gesehen = {};
        (c.links || []).forEach(function (l) { var x = beschriften(l.url); if (!gesehen[x.label]) { gesehen[x.label] = 1; b.push({ url: l.url, label: l.label || x.label }); } });
        var bez = (c.massnahmen || []).length ? '<p class="chron__bez">Zugeordnete Maßnahmen: ' + c.massnahmen.map(function (n) { return '<button type="button" data-massnahme="' + esc(n) + '">Nr. ' + esc(n) + "</button>"; }).join(" ") + "</p>" : "";
        return '<li><time datetime="' + esc(c.datum) + '">' + datumKurz(c.datum) + '</time><div><p class="chron__art">' + esc(ART_LABEL[c.art] || "Meldung") + (c.organ ? ", " + esc(c.organ) : "") + "</p><h3>" + esc(c.titel) + "</h3>" +
          (c.text ? "<p>" + esc(c.text) + "</p>" : "") + bez +
          (b.length ? '<p class="chron__src">Quelle: ' + b.map(function (l) { return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + "</a>"; }).join(", ") + "</p>" : "") + "</div></li>";
      }).join("") + "</ol>";
  }
  function trefferZeile() {
    var n = S.haupt.filter(passt).length;
    zeile.textContent = (filter === "all" && !frage) ? S.haupt.length + " Maßnahmen in " + S.achsen.length + " Themenachsen" : n + (n === 1 ? " Maßnahme passt" : " Maßnahmen passen");
  }
  function zeichnen() { achsenZeichnen(); registerZeichnen(); trefferZeile(); }

  /* ---------- Platzhalter der ganzen Seite ---------- */
  function werteSetzen() {
    var w = { done: S.zahl.done, partial: S.zahl.partial, pending: S.zahl.pending, norm: S.zahl.norm, total: S.haupt.length, geprueft: datumKurz(S.geprueft), stand: datumKurz(S.stand) };
    Array.prototype.forEach.call(document.querySelectorAll("[data-rfm]"), function (el) { var k = el.getAttribute("data-rfm"); if (k in w) el.textContent = w[k]; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-rfm-datetime]"), function (el) { var k = el.getAttribute("data-rfm-datetime"); if (k === "stand" || k === "geprueft") el.setAttribute("datetime", S[k]); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-rfm-ax]"), function (el) {
      var a = S.achsen.filter(function (x) { return String(x.nr) === el.getAttribute("data-rfm-ax"); })[0];
      if (a) el.textContent = zaehlText(a.mass);
    });
  }

  /* ---------- Bedienung ---------- */
  function ansichtWaehlen(t, fokus) {
    tabs.forEach(function (x) {
      var an = x === t;
      x.setAttribute("aria-selected", an ? "true" : "false"); x.tabIndex = an ? 0 : -1;
      document.getElementById(x.getAttribute("aria-controls")).hidden = !an;
    });
    steuerung.hidden = t.id === "tab-chronik";
    if (fokus) t.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { ansichtWaehlen(t, false); });
    t.addEventListener("keydown", function (e) {
      var n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
      if (n < 0) return;
      e.preventDefault(); ansichtWaehlen(tabs[(n + tabs.length) % tabs.length], true);
    });
  });
  function filterKnoepfe() { Array.prototype.forEach.call(root.querySelectorAll("[data-f]"), function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-f") === filter ? "true" : "false"); }); }
  Array.prototype.forEach.call(root.querySelectorAll("[data-f]"), function (b) {
    b.addEventListener("click", function () { filter = b.getAttribute("data-f"); filterKnoepfe(); zeichnen(); });
  });
  var uhr;
  suche.addEventListener("input", function () { clearTimeout(uhr); uhr = setTimeout(function () { frage = flach(suche.value.trim()); zeichnen(); }, 150); });

  /* Öffnen und Schließen der Achsen merken (Neuaufbau nach dem Nachladen soll nichts zuklappen) */
  root.addEventListener("toggle", function (e) {
    var d = e.target;
    if (!d || !d.classList || !d.classList.contains("axis") || d.hasAttribute("data-forced")) return;
    if (d.open) { offen[d.getAttribute("data-nr")] = 1; } else { delete offen[d.getAttribute("data-nr")]; }
  }, true);

  /* Sprung von der Chronik in das Register */
  vChronik.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-massnahme]") : null;
    if (!b) return;
    filter = "all"; frage = ""; suche.value = ""; filterKnoepfe(); zeichnen();
    ansichtWaehlen(document.getElementById("tab-register"), false);
    var li = document.getElementById("m-" + b.getAttribute("data-massnahme"));
    if (li) { li.scrollIntoView({ block: "center" }); li.focus({ preventScroll: true }); }
  });

  /* #ax-N: Achsenansicht zeigen, Achse öffnen, hinscrollen */
  function sprung() {
    var m = location.hash.match(/^#ax-(\d+)$/);
    if (!m || !S.achsen.some(function (a) { return String(a.nr) === m[1]; })) return;
    var t = document.getElementById("tab-achsen");
    if (t.getAttribute("aria-selected") !== "true") ansichtWaehlen(t, false);
    var d = document.getElementById("ax-" + m[1]);
    if (!d) { filter = "all"; frage = ""; suche.value = ""; filterKnoepfe(); zeichnen(); d = document.getElementById("ax-" + m[1]); }
    if (!d) return;
    d.open = true; offen[m[1]] = 1;
    d.scrollIntoView({ block: "start" });
    d.querySelector("summary").focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", sprung);

  /* ---------- Livedaten ---------- */
  function fingerabdruck(s) {
    var h = 5381;
    function rein(x) { x = String(x == null ? "" : x); for (var i = 0; i < x.length; i++) { h = ((h * 33) ^ x.charCodeAt(i)) >>> 0; } }
    s.haupt.forEach(function (m) {
      rein(m.no); rein(m.st); rein(m.chg ? 1 : 0); rein(m.ax); rein(m.text); rein(m.com); rein(m.norm.text); m.norm.links.forEach(function (l) { rein(l.url); });
      m.subs.forEach(function (x) { rein(x.no); rein(x.st); rein(x.text); rein(x.com); rein(x.norm.text); rein(x.chg ? 1 : 0); x.norm.links.forEach(function (l) { rein(l.url); }); });
    });
    s.chronik.forEach(function (c) { rein(c.datum); rein(c.titel); rein(c.text); (c.links || []).forEach(function (l) { rein(l.url); }); });
    return h;
  }
  function holen(url) {
    var ctrl = new AbortController(), t = setTimeout(function () { ctrl.abort(); }, LIVE_TIMEOUT);
    return fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (p) { clearTimeout(t); return p; }, function (e) { clearTimeout(t); throw e; });
  }
  function pruefen(payload) {
    var neu = aufbereiten(payload);
    if (neu.haupt.length < MINDEST_ZAHL) { throw new Error("nur " + neu.haupt.length + " Hauptmaßnahmen erhalten"); }
    return neu;
  }
  function nacheinander(i) {
    if (i >= QUELLEN.length) { return Promise.reject(new Error("keine Quelle erreichbar")); }
    return holen(QUELLEN[i]).then(pruefen).catch(function (e) {
      console.warn("[Reformmonitor] Quelle nicht übernommen (" + String(QUELLEN[i]).split("/")[2] + "): " + (e && e.message ? e.message : e));
      return nacheinander(i + 1);
    });
  }
  function uebernehmen(neu) {
    var geaendert = fingerabdruck(neu) !== signatur;
    S = neu; signatur = fingerabdruck(neu);
    if (geaendert) {
      var y = window.pageYOffset;
      zeichnen(); chronikZeichnen();
      window.scrollTo(0, y);
    }
    werteSetzen();
  }
  function livedatenLaden() {
    if (typeof fetch !== "function" || typeof AbortController !== "function") return;
    nacheinander(0).then(uebernehmen).catch(function (e) {
      console.warn("[Reformmonitor] Livedaten nicht übernommen, der Schnappschuss bleibt: " + (e && e.message ? e.message : e));
    });
  }

  /* ---------- Start ---------- */
  signatur = fingerabdruck(S);
  zeichnen(); chronikZeichnen(); werteSetzen(); sprung();
  root.setAttribute("data-bereit", "");
  window.__rfmV7 = { version: "v7", stop: function () { window.removeEventListener("hashchange", sprung); clearTimeout(uhr); } };
  livedatenLaden();
})();
