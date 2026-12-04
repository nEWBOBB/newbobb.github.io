// KI-Netz: Netzplan, Abfahrtstafel, Haltestellen-Dialog, Fahrgastpass und Helfer für die Werkzeuge
(() => {
	const KEY = "newbobb-ki-netz-v1";
	const N = window.NETZ;
	const STUFEN = ["offen", "kenne ich", "kann ich erklären", "kann ich anwenden"];
	const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const mobil = matchMedia("(max-width: 819px)");
	window.WERKE = window.WERKE || {};

	// ---------- Speicher ----------
	let stand = {};
	let offen = new Set();
	try {
		const d = JSON.parse(localStorage.getItem(KEY) || "{}");
		stand = d.stand || {};
		offen = new Set(d.offen || []);
	} catch {
		/* ohne Speicher geht es auch */
	}
	const save = () => {
		try {
			localStorage.setItem(KEY, JSON.stringify({ stand, offen: [...offen] }));
		} catch {
			/* egal */
		}
	};

	// ---------- Hilfen ----------
	const index = new Map();
	N.linien.forEach((l) => l.stationen.forEach((s, i) => index.set(s.id, { s, l, i })));
	const lvl = (id) => stand[id] || 0;
	const ziel = (l) => (l.kern ? 3 : 2);
	const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
	function vordergrund(hex) {
		const n = parseInt(hex.slice(1), 16);
		const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
			v /= 255;
			return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
		});
		const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
		return (1.05 / (L + 0.05) >= (L + 0.05) / 0.05 ? "#ffffff" : "#141414");
	}
	const farbStil = (l) => `--c:${l.farbe};--fg:${vordergrund(l.farbe)}`;
	const plakette = (l) => `<span class="plakette" style="${farbStil(l)}">A${l.nr}</span>`;
	const fmt = (x, d = 2) => {
		let s = (Math.round(x * 10 ** d) / 10 ** d).toFixed(d);
		if (s.includes(".")) s = s.replace(/\.?0+$/, "");
		return (s === "-0" ? "0" : s).replace(".", ",").replace("-", "−");
	};
	const tausend = (x) => Math.round(x).toLocaleString("de-DE");

	// ---------- Netzplan ----------
	const netz = document.getElementById("netz");
	function haltKnopf(s, l) {
		const v = lvl(s.id);
		const cls = ["halt-knopf", s.werk ? "mit-werk" : "", v >= ziel(l) ? "erreicht" : ""].join(" ");
		return `<li><button type="button" class="${cls}" data-halt="${s.id}" style="--lvl:${v}" aria-label="${esc(s.name)}: ${STUFEN[v]}${s.werk ? ", mit Werkzeug" : ""}"><i class="punkt" aria-hidden="true"></i><span class="beschriftung">${esc(s.name)}</span><span class="stufe-text" aria-hidden="true">${v ? STUFEN[v] : s.werk ? "Werkzeug" : ""}</span></button></li>`;
	}
	function linienFortschritt(l) {
		const z = ziel(l);
		const sum = l.stationen.reduce((a, s) => a + Math.min(lvl(s.id), z), 0);
		return sum / (z * l.stationen.length);
	}
	function zeichneNetz() {
		const farben = { A: "var(--zone-a)", B: "var(--zone-b)", C: "var(--zone-c)", D: "var(--zone-d)" };
		netz.innerHTML = N.zonen
			.map((z) => {
				const linien = N.linien.filter((l) => l.zone === z.id);
				return `<div class="zone" style="--zbg:${farben[z.id]}"><span class="zone-buchstabe" aria-hidden="true">${z.id}</span>
					<p class="zone-kopf"><b>Zone ${z.id} · ${esc(z.name)}</b><span>${esc(z.text)}</span></p>
					${linien
						.map((l) => {
							const p = Math.round(linienFortschritt(l) * 100);
							return `<div class="linie${l.kern ? " kern" : ""}${offen.has(l.id) ? " offen" : ""}" data-linie="${l.id}" style="${farbStil(l)}">
							<button type="button" class="linie-kopf" aria-expanded="${offen.has(l.id)}">${plakette(l)}<span class="linie-name">${esc(l.name)}<small>${l.stationen.length} Halte · ${p} % erreicht</small>${l.kern ? '<span class="express">EXPRESS</span>' : ""}</span></button>
							<ol class="strecke" aria-label="Linie A${l.nr}: ${esc(l.name)}">${l.stationen.map((s) => haltKnopf(s, l)).join("")}</ol>
						</div>`;
						})
						.join("")}
				</div>`;
			})
			.join("");
		wendeFilter();
	}

	netz.addEventListener("click", (e) => {
		const h = e.target.closest("[data-halt]");
		if (h) return oeffne(h.dataset.halt);
		const k = e.target.closest(".linie-kopf");
		if (!k) return;
		const box = k.closest(".linie");
		const l = N.linien.find((x) => x.id === box.dataset.linie);
		if (mobil.matches) {
			const an = !box.classList.contains("offen");
			box.classList.toggle("offen", an);
			k.setAttribute("aria-expanded", String(an));
			an ? offen.add(l.id) : offen.delete(l.id);
			save();
		} else {
			const naechste = l.stationen.find((s) => lvl(s.id) < ziel(l)) || l.stationen[0];
			oeffne(naechste.id);
		}
	});

	// ---------- Filter ----------
	let filter = "alle";
	function wendeFilter() {
		document.querySelectorAll(".linie").forEach((box) => {
			const l = N.linien.find((x) => x.id === box.dataset.linie);
			const dim = (filter === "kern" && !l.kern) || (filter === "werk" && !l.stationen.some((s) => s.werk)) || (filter === "offen" && linienFortschritt(l) >= 1);
			box.classList.toggle("gedimmt", dim);
			box.classList.toggle("filter-werk", filter === "werk");
			box.classList.toggle("filter-offen", filter === "offen");
			if (mobil.matches && filter !== "alle" && !dim) box.classList.add("offen");
		});
	}
	document.querySelectorAll("[data-filter]").forEach((b) =>
		b.addEventListener("click", () => {
			filter = b.dataset.filter;
			document.querySelectorAll("[data-filter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
			wendeFilter();
		})
	);

	// ---------- Abfahrtstafel ----------
	function empfehlungen(n = 4) {
		const reihen = [...N.linien.filter((l) => l.kern), ...N.linien.filter((l) => !l.kern)];
		const out = [];
		// erst je Linie die nächste offene Station, Werkzeug-Stationen bevorzugt
		for (const l of reihen) {
			const offenS = l.stationen.filter((s) => lvl(s.id) < ziel(l));
			if (!offenS.length) continue;
			out.push({ l, s: offenS.find((s) => s.werk && !lvl(s.id)) || offenS[0] });
			if (out.length >= n) break;
		}
		return out;
	}
	function zeichneTafel() {
		const liste = empfehlungen();
		const t = document.getElementById("tafel");
		t.innerHTML = liste.length
			? liste
				.map(({ l, s }, i) => `<li><button type="button" data-halt="${s.id}"><span class="t-linie" style="${farbStil(l)}">A${l.nr}</span><span class="t-ziel">${esc(s.name)}</span><span class="t-gleis">${i === 0 ? "sofort" : `Zone ${l.zone}`}${s.werk ? " · ⚙" : ""}</span></button></li>`)
				.join("")
			: '<li><button type="button" disabled><span></span><span class="t-ziel">Netz komplett befahren</span></button></li>';
	}
	document.getElementById("tafel").addEventListener("click", (e) => {
		const h = e.target.closest("[data-halt]");
		if (h) oeffne(h.dataset.halt);
	});
	const uhr = document.getElementById("uhr");
	const tick = () => (uhr.textContent = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }));
	tick();
	setInterval(tick, 20000);

	// ---------- Fahrgastpass ----------
	function zeichnePass() {
		let erreicht = 0;
		let gesamt = 0;
		const zaehl = [0, 0, 0, 0];
		N.linien.forEach((l) => {
			l.stationen.forEach((s) => {
				erreicht += Math.min(lvl(s.id), ziel(l));
				gesamt += ziel(l);
				zaehl[lvl(s.id)]++;
			});
		});
		document.getElementById("passZahl").textContent = `${Math.round((erreicht / gesamt) * 100)} %`;
		document.getElementById("passSub").textContent = `${zaehl[1]} kenne ich · ${zaehl[2]} erklären · ${zaehl[3]} anwenden · ${zaehl[0]} offen`;
		document.getElementById("passLinien").innerHTML = N.linien
			.map((l) => {
				const p = Math.round(linienFortschritt(l) * 100);
				return `<li>${plakette(l)}<div class="pass-balken" style="${farbStil(l)};--w:${p}%" role="img" aria-label="A${l.nr} ${esc(l.name)}: ${p} %"><i></i></div><span>${p} %</span></li>`;
			})
			.join("");
	}
	function alsText() {
		const zeilen = ["# KI-Netz: mein Stand", ""];
		N.linien.forEach((l) => {
			zeilen.push(`## A${l.nr} ${l.name}${l.kern ? " (Kernlinie)" : ""} · ${Math.round(linienFortschritt(l) * 100)} %`);
			l.stationen.forEach((s) => zeilen.push(`- [${lvl(s.id) >= ziel(l) ? "x" : " "}] ${s.name}: ${STUFEN[lvl(s.id)]}`));
			zeilen.push("");
		});
		return zeilen.join("\n");
	}
	const hinweis = document.getElementById("passHinweis");
	document.getElementById("passKopie").addEventListener("click", async () => {
		const t = alsText();
		try {
			await navigator.clipboard.writeText(t);
			hinweis.textContent = "Kopiert: dein Stand als Markdown-Liste, bereit zum Einfügen in ein Dokument.";
		} catch {
			const ta = document.createElement("textarea");
			ta.value = t;
			document.body.append(ta);
			ta.select();
			const ok = document.execCommand?.("copy");
			ta.remove();
			hinweis.textContent = ok ? "Kopiert." : "Kopieren ging nicht. Dein Browser erlaubt keinen Zugriff auf die Zwischenablage.";
		}
	});
	let resetScharf = false;
	const resetKnopf = document.getElementById("passReset");
	resetKnopf.addEventListener("click", () => {
		if (!resetScharf) {
			resetScharf = true;
			resetKnopf.textContent = "Wirklich alles löschen?";
			setTimeout(() => {
				resetScharf = false;
				resetKnopf.textContent = "Pass entwerten (alles löschen)";
			}, 4000);
			return;
		}
		stand = {};
		save();
		alles();
		resetScharf = false;
		resetKnopf.textContent = "Pass entwerten (alles löschen)";
		hinweis.textContent = "Pass entwertet. Alle Stationen sind wieder offen.";
	});

	// ---------- Werkzeug-Helfer ----------
	function macheUI(host, l) {
		const aufr = [];
		const el = (tag, cls, html) => {
			const e = document.createElement(tag);
			if (cls) e.className = cls;
			if (html != null) e.innerHTML = html;
			return e;
		};
		const ui = {
			farbe: l.farbe,
			reduced,
			fmt,
			tausend,
			esc,
			el,
			takt(fn, ms) {
				const id = setInterval(fn, ms);
				aufr.push(() => clearInterval(id));
				return id;
			},
			spaeter(fn, ms) {
				const id = setTimeout(fn, ms);
				aufr.push(() => clearTimeout(id));
				return id;
			},
			reihe(parent = host) {
				const r = el("div", "w-reihe");
				parent.append(r);
				return r;
			},
			regler(parent, { label, min, max, step = 1, value, zeige = (v) => fmt(v), bei }) {
				const lab = el("label", "w-regler");
				lab.innerHTML = `<span>${label} <output></output></span>`;
				const inp = el("input");
				Object.assign(inp, { type: "range", min, max, step, value });
				lab.append(inp);
				parent.append(lab);
				const o = lab.querySelector("output");
				const upd = () => (o.textContent = zeige(Number(inp.value)));
				upd();
				inp.addEventListener("input", () => {
					upd();
					bei?.(Number(inp.value));
				});
				return {
					input: inp,
					get wert() {
						return Number(inp.value);
					},
					set wert(v) {
						inp.value = v;
						upd();
					},
				};
			},
			knopf(parent, text, bei, { voll = false, gedrueckt } = {}) {
				const b = el("button", `w-knopf${voll ? " voll" : ""}`, text);
				b.type = "button";
				if (gedrueckt != null) b.setAttribute("aria-pressed", String(gedrueckt));
				b.addEventListener("click", bei);
				parent.append(b);
				return b;
			},
			gruppe(parent, optionen, start, bei) {
				const knoepfe = optionen.map(([wert, text], i) =>
					ui.knopf(parent, text, () => {
						knoepfe.forEach((k, j) => k.setAttribute("aria-pressed", String(j === i)));
						bei(wert);
					}, { gedrueckt: wert === start })
				);
				return knoepfe;
			},
			aus(parent = host) {
				const a = el("p", "w-aus");
				a.setAttribute("aria-live", "polite");
				parent.append(a);
				return a;
			},
			zahlen(parent, namen) {
				const box = el("div", "w-zahlen");
				const felder = namen.map((n) => {
					const z = el("div", "w-zahl", `<small>${n}</small><b>–</b>`);
					box.append(z);
					return z;
				});
				parent.append(box);
				return (werte, warn = []) =>
					werte.forEach((w, i) => {
						felder[i].querySelector("b").textContent = w;
						felder[i].classList.toggle("warn", !!warn[i]);
					});
			},
			// Canvas, das sich der Breite anpasst; zeichne(ctx, w, h)
			leinwand(parent, hoehe, zeichne, label) {
				const cv = el("canvas");
				if (label) cv.setAttribute("aria-label", label);
				cv.setAttribute("role", "img");
				parent.append(cv);
				const ctx = cv.getContext("2d");
				const s = { cv, ctx, w: 0, h: 0, redraw: () => s.w && zeichne(ctx, s.w, s.h) };
				const fit = () => {
					const w = cv.clientWidth;
					if (!w) return;
					const h = Math.round(typeof hoehe === "function" ? hoehe(w) : hoehe);
					const dpr = Math.min(devicePixelRatio || 1, 2);
					cv.style.height = `${h}px`;
					cv.width = Math.round(w * dpr);
					cv.height = Math.round(h * dpr);
					ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
					s.w = w;
					s.h = h;
					s.redraw();
				};
				const ro = new ResizeObserver(fit);
				ro.observe(cv);
				aufr.push(() => ro.disconnect());
				queueMicrotask(fit);
				return s;
			},
			zeiger(cv, { runter, zug, hoch }) {
				let aktiv = false;
				const pos = (e) => {
					const r = cv.getBoundingClientRect();
					return { x: e.clientX - r.left, y: e.clientY - r.top };
				};
				cv.addEventListener("pointerdown", (e) => {
					if (runter?.(pos(e)) === false) return;
					aktiv = true;
					cv.setPointerCapture(e.pointerId);
					e.preventDefault();
				});
				cv.addEventListener("pointermove", (e) => aktiv && zug?.(pos(e)));
				const ende = () => {
					if (aktiv) hoch?.();
					aktiv = false;
				};
				cv.addEventListener("pointerup", ende);
				cv.addEventListener("pointercancel", ende);
			},
			// Zeichenhelfer
			text(ctx, s, x, y, { size = 12, color = "#141414", align = "left", base = "middle", weight = 400, mono = true } = {}) {
				ctx.font = `${weight} ${size}px ${mono ? '"Space Mono", monospace' : '"Hanken Grotesk", sans-serif'}`;
				ctx.fillStyle = color;
				ctx.textAlign = align;
				ctx.textBaseline = base;
				ctx.fillText(s, x, y);
			},
			linie(ctx, x1, y1, x2, y2, color = "#141414", w = 1.5, dash) {
				ctx.save();
				ctx.strokeStyle = color;
				ctx.lineWidth = w;
				if (dash) ctx.setLineDash(dash);
				ctx.beginPath();
				ctx.moveTo(x1, y1);
				ctx.lineTo(x2, y2);
				ctx.stroke();
				ctx.restore();
			},
		};
		return { ui, aufraeumen: () => aufr.splice(0).forEach((f) => f()) };
	}

	// ---------- Haltestelle ----------
	const dlg = document.getElementById("halt");
	const innen = document.getElementById("haltInnen");
	let aktuell = null;
	let werkAufr = null;
	let zurueckFokus = null;

	function umsteigenLink(u) {
		if (typeof u === "string") {
			const t = index.get(u);
			if (!t) return "";
			return `<li><a href="#${u}" data-halt="${u}">${plakette(t.l)}${esc(t.s.name)}</a></li>`;
		}
		return `<li><a class="extern" href="${u.href}">${esc(u.text)} ↗</a></li>`;
	}

	function oeffne(id) {
		const t = index.get(id);
		if (!t) return;
		if (!dlg.open) zurueckFokus = document.activeElement;
		werkAufr?.();
		werkAufr = null;
		aktuell = id;
		const { s, l, i } = t;
		const v = lvl(id);
		const vor = l.stationen[i - 1];
		const nach = l.stationen[i + 1];
		dlg.setAttribute("style", farbStil(l));
		innen.innerHTML = `
			<div class="schild">${plakette(l)}<h2 id="haltName">${esc(s.name)}</h2><button type="button" class="schild-zu" data-zu aria-label="Schließen">×</button></div>
			<div class="halt-teil">
				<p class="halt-meta">Linie A${l.nr} · ${esc(l.name)} · Halt ${i + 1} von ${l.stationen.length} · Zone ${l.zone}${l.kern ? " · Express" : ""}</p>
				<ol class="band" aria-label="Alle Halte der Linie A${l.nr}">${l.stationen
					.map((x) => `<li><button type="button" data-halt="${x.id}" style="--lvl:${lvl(x.id)}" aria-label="${esc(x.name)}"${x.id === id ? ' aria-current="true"' : ""} title="${esc(x.name)}"><i></i></button></li>`)
					.join("")}</ol>
				<ul class="begriffe" aria-label="Stichworte">${s.begriffe.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
				<div class="halt-text">${s.text.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
				<p class="merke">${esc(s.merke)}</p>
				<div data-werk-host></div>
				<h3>Dein Stand</h3>
				<div class="stand" role="group" aria-label="Wie gut kannst du ${esc(s.name)}?">${[1, 2, 3]
					.map((k) => `<button type="button" data-stand="${k}" aria-pressed="${v === k}"><i style="--lvl:${k}"></i>${STUFEN[k]}</button>`)
					.join("")}</div>
				<p class="stand-hinweis">${l.kern ? "Kernlinie: Ziel ist „kann ich anwenden“." : "Ziel für diese Linie: „kann ich erklären“."} Nochmal tippen nimmt die Stufe zurück.</p>
				${s.um?.length ? `<h3>Umsteigen</h3><ul class="umsteigen">${s.um.map(umsteigenLink).join("")}</ul>` : ""}
				<div class="weiterfahrt">
					${vor ? `<button type="button" class="knopf" data-halt="${vor.id}">← ${esc(vor.name)}</button>` : "<span></span>"}
					${nach ? `<button type="button" class="knopf" data-halt="${nach.id}">${esc(nach.name)} →</button>` : '<button type="button" class="knopf" data-zu>Endstation · zurück zum Netz</button>'}
				</div>
			</div>`;
		if (s.werk && window.WERKE[s.werk]) {
			const W = window.WERKE[s.werk];
			const host = innen.querySelector("[data-werk-host]");
			const box = document.createElement("section");
			box.className = "werk";
			box.setAttribute("aria-label", `Werkzeug: ${W.titel}`);
			box.innerHTML = `<p class="werk-titel">${esc(W.titel)}<span>Werkzeug zum Anfassen</span></p>`;
			host.append(box);
			const { ui, aufraeumen } = macheUI(box, l);
			try {
				W.bau(box, ui);
			} catch (err) {
				console.error(err);
			}
			werkAufr = aufraeumen;
		}
		if (!dlg.open) dlg.showModal();
		dlg.scrollTop = 0;
		innen.querySelector(".schild-zu").focus({ preventScroll: true });
		if (location.hash !== `#${id}`) history.replaceState(null, "", `#${id}`);
	}

	function schliesse() {
		if (dlg.open) dlg.close();
	}
	dlg.addEventListener("close", () => {
		werkAufr?.();
		werkAufr = null;
		aktuell = null;
		history.replaceState(null, "", location.pathname + location.search);
		const ziel = zurueckFokus?.isConnected ? zurueckFokus : document.querySelector(`[data-halt]`);
		ziel?.focus?.({ preventScroll: true });
	});
	dlg.addEventListener("click", (e) => {
		if (e.target === dlg) return schliesse();
		if (e.target.closest("[data-zu]")) return schliesse();
		const st = e.target.closest("[data-stand]");
		if (st) {
			const k = Number(st.dataset.stand);
			const neu = lvl(aktuell) === k ? k - 1 : k;
			if (neu) stand[aktuell] = neu;
			else delete stand[aktuell];
			save();
			innen.querySelectorAll("[data-stand]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.stand) === neu)));
			const cur = innen.querySelector(`.band [data-halt="${aktuell}"]`);
			cur?.style.setProperty("--lvl", neu);
			alles(false);
			return;
		}
		const h = e.target.closest("[data-halt]");
		if (h) {
			e.preventDefault();
			oeffne(h.dataset.halt);
		}
	});

	function ausHash() {
		const id = decodeURIComponent(location.hash.slice(1));
		if (index.has(id)) {
			if (id !== aktuell) oeffne(id);
		} else if (dlg.open && id) schliesse();
	}
	window.addEventListener("hashchange", ausHash);

	function alles(netzNeu = true) {
		if (netzNeu || !dlg.open) zeichneNetz();
		else {
			// nur Punkte aktualisieren, damit der Fokus im Netz bleibt
			document.querySelectorAll(".halt-knopf").forEach((b) => {
				const t = index.get(b.dataset.halt);
				const v = lvl(t.s.id);
				b.style.setProperty("--lvl", v);
				b.classList.toggle("erreicht", v >= ziel(t.l));
				b.setAttribute("aria-label", `${t.s.name}: ${STUFEN[v]}${t.s.werk ? ", mit Werkzeug" : ""}`);
				b.querySelector(".stufe-text").textContent = v ? STUFEN[v] : t.s.werk ? "Werkzeug" : "";
			});
			document.querySelectorAll(".linie").forEach((box) => {
				const l = N.linien.find((x) => x.id === box.dataset.linie);
				box.querySelector(".linie-name small").textContent = `${l.stationen.length} Halte · ${Math.round(linienFortschritt(l) * 100)} % erreicht`;
			});
		}
		zeichneTafel();
		zeichnePass();
	}

	window.KINETZ = { oeffne };
	document.addEventListener("DOMContentLoaded", () => {
		alles();
		ausHash();
	});
})();
