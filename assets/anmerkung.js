// Anmerkung melden: ein kleiner Knopf auf jeder Seite. Er öffnet ein Formular und daraus ein fertig ausgefülltes
// GitHub-Issue (Vorlage .github/ISSUE_TEMPLATE/anmerkung.yml). Kein Server, kein Schlüssel: Abgeschickt wird auf
// GitHub selbst.
//
// Einbinden: <script src="../assets/anmerkung.js" defer></script>
// Optional pro Seite: window.ANMERKUNG_KONTEXT = () => "Text, der die aktuelle Stelle beschreibt" (oder null).
// Von außen öffnen (z. B. aus einem eigenen Dialog): window.ANMERKUNG.oeffne("Stelle").
(() => {
	if (window.ANMERKUNG) return;
	const REPO = "https://github.com/nEWBOBB/newbobb.github.io";
	const ARTEN = [
		["inhalt", "Inhalt unklar oder zu knapp"],
		["fehler", "Fehler im Inhalt"],
		["idee", "Idee oder Wunsch"],
		["technik", "Technik oder Darstellung"],
	];
	const MAX_TEXT = 2500;

	// ---------- Wo bin ich gerade? ----------
	const sauber = (t) => String(t || "").replace(/\s+/g, " ").trim();
	function seitenName() {
		const t = sauber(document.title).split(/\s+[—–|·]\s+|:\s/)[0];
		return t || location.pathname;
	}
	function stelleAusSeite() {
		const eigen = window.ANMERKUNG_KONTEXT?.();
		if (eigen) return { text: sauber(eigen), anker: location.hash.slice(1) };
		const sichtbar = (el) => el.getClientRects().length > 0 && !el.closest("[hidden], dialog:not([open])");
		// erst der Anker in der Adresse, wenn er zu einem sichtbaren Abschnitt gehört
		if (location.hash.length > 1) {
			const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
			if (el && sichtbar(el)) {
				const r = el.getBoundingClientRect();
				if (r.bottom > 0 && r.top < innerHeight) {
					const h = el.matches("h1,h2,h3") ? el : el.querySelector("h1,h2,h3");
					return { text: sauber(h?.textContent || el.id), anker: el.id };
				}
			}
		}
		// sonst die letzte Überschrift, die oberhalb der Bildschirmmitte liegt
		let best = null;
		for (const h of document.querySelectorAll("main h1, main h2, main h3, section h2, section h3, h1, h2")) {
			if (!sichtbar(h) || h.closest("#anmerkung-host")) continue;
			const top = h.getBoundingClientRect().top;
			if (top < innerHeight * 0.45 && (!best || top > best.top)) best = { h, top };
		}
		if (!best) return { text: "", anker: "" };
		// Eine Unterüberschrift wie „Prüf dich“ sagt wenig: dann die Hauptüberschrift ihres Abschnitts nehmen
		const abschnitt = best.h.closest("section[id], article[id], [id]");
		const haupt = best.h.matches("h3") ? abschnitt?.querySelector("h2") || best.h : best.h;
		const nr = abschnitt?.querySelector(".nr")?.textContent;
		return {
			text: sauber(`${nr ? `${sauber(nr)} · ` : ""}${haupt.textContent}`),
			anker: abschnitt && abschnitt !== document.body ? abschnitt.id : "",
		};
	}

	// ---------- Oberfläche im Shadow DOM, damit Seitenstile nicht hineinwirken ----------
	const host = document.createElement("div");
	host.id = "anmerkung-host";
	const root = host.attachShadow({ mode: "open" });
	root.innerHTML = `<style>
		:host { all: initial; }
		* { box-sizing: border-box; }
		.knopf {
			position: fixed; right: max(12px, env(safe-area-inset-right)); bottom: max(12px, env(safe-area-inset-bottom));
			z-index: 2147483000; display: flex; align-items: center; gap: 0; height: 44px; min-width: 44px; padding: 0 12px;
			border: 2px solid #141414; border-radius: 999px; background: #fffdf6; color: #141414;
			font: 600 14px/1 system-ui, -apple-system, "Segoe UI", sans-serif; cursor: pointer;
			box-shadow: 0 2px 0 #141414; opacity: .72; transition: opacity .2s, transform .2s;
		}
		.knopf:hover, .knopf:focus-visible { opacity: 1; }
		.knopf:focus-visible { outline: 3px solid #1f68c9; outline-offset: 2px; }
		.knopf span { max-width: 0; overflow: hidden; white-space: nowrap; transition: max-width .25s, margin .25s; }
		.knopf:hover span, .knopf:focus-visible span { max-width: 120px; margin-left: 6px; }
		.knopf svg { flex: none; }
		dialog {
			width: min(520px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); margin: auto; padding: 0;
			border: 2px solid #141414; border-radius: 14px; background: #fffdf6; color: #141414;
			font: 400 15px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; overflow: auto;
		}
		dialog::backdrop { background: rgba(20, 20, 20, .45); }
		form { display: grid; gap: 14px; padding: 18px; }
		.kopf { display: flex; align-items: start; justify-content: space-between; gap: 12px; }
		h2 { margin: 0; font-size: 19px; line-height: 1.25; }
		.zu { flex: none; width: 36px; height: 36px; border: 2px solid #141414; border-radius: 50%; background: #fff;
			color: #141414; font: 700 18px/1 system-ui, sans-serif; cursor: pointer; }
		.ort { margin: 0; padding: 10px 12px; border-radius: 10px; background: #efede5; font-size: 14px; overflow-wrap: anywhere; }
		.ort b { display: block; font-size: 12px; letter-spacing: .04em; text-transform: uppercase; color: #5b5b57; }
		label.mit { display: flex; gap: 8px; align-items: center; font-size: 14px; }
		fieldset { margin: 0; padding: 0; border: 0; display: flex; flex-wrap: wrap; gap: 6px; }
		legend { padding: 0; margin-bottom: 6px; font-weight: 700; font-size: 14px; }
		.art input { position: absolute; opacity: 0; pointer-events: none; }
		.art span { display: inline-block; padding: 7px 11px; border: 2px solid #141414; border-radius: 999px; background: #fff;
			font-size: 14px; cursor: pointer; }
		.art input:checked + span { background: #141414; color: #fff; }
		.art input:focus-visible + span { outline: 3px solid #1f68c9; outline-offset: 2px; }
		textarea { width: 100%; min-height: 130px; padding: 10px 12px; border: 2px solid #141414; border-radius: 10px;
			background: #fff; color: #141414; font: inherit; resize: vertical; }
		textarea:focus-visible, input:focus-visible { outline: 3px solid #1f68c9; outline-offset: 1px; }
		.zitat { margin: 0; padding: 8px 12px; border-left: 4px solid #c8c4b8; font-size: 14px; color: #3d3d3a; }
		.hinweis { margin: 0; font-size: 13px; color: #5b5b57; }
		.los { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
		.senden { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border-radius: 10px;
			border: 2px solid #141414; background: #141414; color: #fff; font-weight: 700; text-decoration: none; }
		.senden[aria-disabled="true"] { background: #8a8780; border-color: #8a8780; pointer-events: none; }
		.zweit { min-height: 44px; padding: 0 14px; border: 2px solid #141414; border-radius: 10px; background: #fff;
			color: #141414; font: 600 14px/1 system-ui, sans-serif; cursor: pointer; }
		.status { margin: 0; font-size: 13px; }
		@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
		@media print { .knopf { display: none; } }
	</style>
	<button class="knopf" type="button" aria-label="Anmerkung zu dieser Seite melden" title="Anmerkung melden">
		<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/></svg>
		<span>Anmerkung</span>
	</button>
	<dialog aria-labelledby="anmTitel">
		<form method="dialog">
			<div class="kopf"><h2 id="anmTitel">Anmerkung melden</h2><button class="zu" type="button" aria-label="Schließen">×</button></div>
			<p class="ort"><b>Stelle</b><span class="ort-text"></span></p>
			<label class="mit"><input type="checkbox" class="stelle-an" checked /> Stelle und Link mitschicken</label>
			<fieldset class="arten"><legend>Was ist dir aufgefallen?</legend>${ARTEN.map(
				([k, t], i) => `<label class="art"><input type="radio" name="art" value="${k}"${i ? "" : " checked"} /><span>${t}</span></label>`
			).join("")}</fieldset>
			<blockquote class="zitat" hidden></blockquote>
			<label><span style="display:block;font-weight:700;font-size:14px;margin-bottom:6px">Deine Anmerkung</span>
				<textarea maxlength="${MAX_TEXT}" placeholder="Zum Beispiel: Hier fehlt ein Beispiel, warum …"></textarea></label>
			<p class="hinweis">„Weiter zu GitHub“ öffnet ein fertig ausgefülltes Issue im Repository. Dort nur noch abschicken
				(GitHub-Konto nötig). Issues sind öffentlich sichtbar: bitte nichts Privates hineinschreiben.</p>
			<div class="los">
				<a class="senden" target="_blank" rel="noopener" aria-disabled="true">Weiter zu GitHub ↗</a>
				<button class="zweit kopie" type="button">Als Text kopieren</button>
			</div>
			<p class="status" aria-live="polite"></p>
		</form>
	</dialog>`;

	const $ = (s) => root.querySelector(s);
	const knopf = $(".knopf");
	const dlg = $("dialog");
	const feld = $("textarea");
	const senden = $(".senden");
	const status = $(".status");
	let ort = { text: "", anker: "" };
	let markiert = "";
	let vorher = null;

	function art() {
		const k = root.querySelector('input[name="art"]:checked')?.value || "inhalt";
		return ARTEN.find((a) => a[0] === k);
	}
	function link() {
		const u = new URL(location.href);
		u.hash = ort.anker ? `#${ort.anker}` : "";
		u.search = "";
		return u.href;
	}
	function bericht() {
		const mit = $(".stelle-an").checked;
		const text = feld.value.trim().slice(0, MAX_TEXT);
		const kurz = text.split("\n")[0].slice(0, 70) + (text.length > 70 ? "…" : "");
		const wo = mit && ort.text ? `${seitenName()} · ${ort.text}` : seitenName();
		return {
			titel: `[${wo}] ${kurz}`,
			seite: mit ? link() : `${location.origin}${location.pathname}`,
			stelle: mit ? ort.text || "(keine)" : "(nicht mitgeschickt)",
			text: markiert && mit ? `${text}\n\n> Markierter Text: ${markiert.slice(0, 400)}` : text,
			umgebung: `${new Date().toISOString().slice(0, 16).replace("T", " ")} · Fenster ${innerWidth}×${innerHeight} · ${matchMedia("(pointer: coarse)").matches ? "Touch" : "Maus"}`,
		};
	}
	function aktualisiere() {
		const b = bericht();
		const leer = !feld.value.trim();
		senden.setAttribute("aria-disabled", String(leer));
		if (leer) {
			senden.removeAttribute("href");
			return;
		}
		const q = new URLSearchParams({
			template: "anmerkung.yml",
			title: b.titel,
			labels: `feedback,${art()[0]}`,
			art: art()[1],
			seite: b.seite,
			stelle: b.stelle,
			text: b.text,
			umgebung: b.umgebung,
		});
		senden.href = `${REPO}/issues/new?${q}`;
	}

	function oeffne(stelle) {
		ort = stelle ? { text: sauber(stelle), anker: location.hash.slice(1) } : stelleAusSeite();
		$(".ort-text").textContent = ort.text ? `${seitenName()} · ${ort.text}` : seitenName();
		const z = $(".zitat");
		z.hidden = !markiert;
		z.textContent = markiert ? `„${markiert.slice(0, 400)}${markiert.length > 400 ? "…" : ""}“` : "";
		status.textContent = "";
		vorher = document.activeElement;
		aktualisiere();
		dlg.showModal();
		feld.focus();
	}
	// Markierung festhalten, bevor der Klick sie aufhebt
	const merke = () => (markiert = sauber(String(getSelection?.() || "")).slice(0, 1000));
	knopf.addEventListener("pointerdown", merke);
	knopf.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && merke());
	knopf.addEventListener("click", () => oeffne());
	$(".zu").addEventListener("click", () => dlg.close());
	dlg.addEventListener("click", (e) => e.target === dlg && dlg.close());
	root.addEventListener("input", aktualisiere);
	root.addEventListener("change", aktualisiere);
	senden.addEventListener("click", (e) => {
		if (!feld.value.trim()) {
			e.preventDefault();
			status.textContent = "Schreib erst kurz, was dir aufgefallen ist.";
			return;
		}
		status.textContent = "GitHub ist in einem neuen Tab offen. Dort unten auf „Create“ bzw. „Submit new issue“ drücken.";
	});
	$(".kopie").addEventListener("click", async () => {
		const b = bericht();
		const t = `${b.titel}\n\nArt: ${art()[1]}\nSeite: ${b.seite}\nStelle: ${b.stelle}\n\n${b.text}\n\n${b.umgebung}`;
		try {
			await navigator.clipboard.writeText(t);
			status.textContent = "Kopiert.";
		} catch {
			status.textContent = "Kopieren ging nicht. Markier den Text oben und kopier ihn selbst.";
		}
	});
	dlg.addEventListener("close", () => {
		markiert = "";
		(vorher && vorher !== document.body && vorher.isConnected ? vorher : knopf).focus({ preventScroll: true });
	});

	// Liegt unten rechts eine fest stehende Leiste der Seite (position: fixed), rückt der Knopf darüber.
	function platz() {
		knopf.style.bottom = "";
		const r = knopf.getBoundingClientRect();
		host.style.display = "none";
		let hoch = 0;
		for (const [x, y] of [[r.left + 4, r.top + r.height / 2], [r.right - 4, r.top + r.height / 2], [r.left + r.width / 2, r.bottom - 2]]) {
			for (let el = document.elementFromPoint(x, y); el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
				const st = getComputedStyle(el);
				if (st.position === "fixed" || st.position === "sticky") {
					const top = el.getBoundingClientRect().top;
					if (top > innerHeight * 0.5) hoch = Math.max(hoch, innerHeight - top);
					break;
				}
			}
		}
		host.style.display = "";
		if (hoch) knopf.style.bottom = `${Math.round(hoch + 10)}px`;
	}
	window.ANMERKUNG = { oeffne };
	let warte = 0;
	const spaeterPlatz = () => {
		clearTimeout(warte);
		warte = setTimeout(platz, 250);
	};
	addEventListener("resize", spaeterPlatz);
	addEventListener("load", () => setTimeout(platz, 600));
	const los = () => {
		document.body.append(host);
		spaeterPlatz();
	};
	document.body ? los() : document.addEventListener("DOMContentLoaded", los);
})();
