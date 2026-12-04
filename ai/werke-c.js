// KI-Netz, Werkzeuge Teil C: Lernraten-Plan, Normierung & Dropout, MoE, Hybrid-Suche, Chunking,
// Review-Stau, AI-Act-Sortierer, Modell-Routing, Paper-Check
(() => {
	const W = (window.WERKE = window.WERKE || {});
	const TINTE = "#141414";
	const GRAU = "#77756f";
	const ROT = "#b3261e";
	const GRUEN = "#23863f";
	const BLAU = "#1f68c9";
	// kleiner, fester Zufall, damit Ergebnisse reproduzierbar sind
	const rng = (seed) => () => {
		seed = (seed * 1664525 + 1013904223) >>> 0;
		return seed / 4294967296;
	};
	const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

	// ---------- A1 · Lernraten-Plan, Warmup, Weight Decay ----------
	W.lrplan = {
		titel: "Lernraten-Plan mit Warmup und Weight Decay",
		bau(host, ui) {
			const T = 400;
			let plan = "warmcos", peak = 0.3, warm = 0.15, wd = 0, seed = 7;
			host.append(ui.el("p", "", "Spielzeug-Training mit verrauschten Gradienten. Wie bei echten Netzen ist die Landschaft am Anfang steil und wird dann flacher. Eine Richtung hat gar keinen Einfluss auf den Loss: Dort wandern die Gewichte nur durch Rauschen."));
			const S = ui.leinwand(host, (w) => Math.min(300, w * 0.62), zeichne, "Oben die Lernrate über die Schritte, unten der Loss und die Länge der nutzlosen Gewichte");
			let sim = null;
			function lr(t) {
				const w = Math.max(1, Math.round(warm * T));
				if (plan === "konst") return peak;
				if (plan === "cos") return peak * 0.5 * (1 + Math.cos((Math.PI * t) / T));
				if (t < w) return (peak * (t + 1)) / w;
				if (plan === "warmcos") return peak * 0.5 * (1 + Math.cos((Math.PI * (t - w)) / (T - w)));
				// WSD: warmup, stabil, in den letzten 20 % auf null
				const d = Math.round(0.8 * T);
				return t < d ? peak : peak * (1 - (t - d) / (T - d));
			}
			const steil = (t) => 2 + 18 * Math.exp(-t / 40);
			function rechne() {
				const r = rng(seed);
				const ziel = [1, -1, 0];
				let w = [3, 3, 0];
				const loss = [], norm = [], lrs = [];
				let explodiert = -1, maxStab = 0;
				for (let t = 0; t < T; t++) {
					const a = lr(t);
					const h = [1, steil(t), 0];
					lrs.push(a);
					maxStab = Math.max(maxStab, a * h[1]);
					const g = w.map((x, i) => h[i] * (x - ziel[i]) + 0.5 * gauss(r));
					w = w.map((x, i) => x - a * g[i] - a * wd * x);
					const L = 0.5 * (h[0] * (w[0] - ziel[0]) ** 2 + h[1] * (w[1] - ziel[1]) ** 2);
					if (!isFinite(L) || L > 1e6) { explodiert = t; break; }
					loss.push(L);
					norm.push(Math.abs(w[2]));
				}
				return { loss, norm, lrs, explodiert, maxStab };
			}
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				if (!sim) return;
				const L = 40, R = w - 10, h1 = h * 0.32;
				const X = (t) => L + (t / (T - 1)) * (R - L);
				// Lernrate
				const Ylr = (v) => 8 + (1 - v / 0.5) * (h1 - 12);
				ui.text(ctx, "Lernrate", L, 8, { size: 10, color: GRAU, base: "top" });
				ctx.beginPath();
				for (let t = 0; t < T; t++) (t ? ctx.lineTo : ctx.moveTo).call(ctx, X(t), Ylr(lr(t)));
				ctx.strokeStyle = ui.farbe;
				ctx.lineWidth = 2.5;
				ctx.stroke();
				// Stabilitätsgrenze: lr muss kleiner als 2/steilheit sein
				ctx.beginPath();
				for (let t = 0; t < T; t++) (t ? ctx.lineTo : ctx.moveTo).call(ctx, X(t), Ylr(Math.min(0.5, 2 / steil(t))));
				ctx.setLineDash([4, 4]);
				ctx.strokeStyle = ROT;
				ctx.lineWidth = 1.2;
				ctx.stroke();
				ctx.setLineDash([]);
				ui.text(ctx, "Stabilitätsgrenze", R, Ylr(0.5) + 3, { size: 10, color: ROT, align: "right", base: "top" });
				// Loss (log)
				const top = h1 + 22, bot = h - 18;
				const Yl = (v) => top + (1 - (Math.log10(Math.max(v, 1e-3)) + 3) / 5) * (bot - top);
				[1e-3, 1e-1, 10].forEach((v) => { ui.linie(ctx, L, Yl(v), R, Yl(v), "#e2dfd6"); ui.text(ctx, v >= 1 ? String(v) : String(v).replace(".", ","), L - 4, Yl(v), { size: 9, align: "right", color: GRAU }); });
				ui.text(ctx, "Loss (log)", L, top - 12, { size: 10, color: GRAU });
				ctx.beginPath();
				sim.loss.forEach((v, t) => (t ? ctx.lineTo : ctx.moveTo).call(ctx, X(t), Yl(v)));
				ctx.strokeStyle = TINTE;
				ctx.lineWidth = 1.6;
				ctx.stroke();
				// nutzlose Gewichte
				ctx.beginPath();
				sim.norm.forEach((v, t) => (t ? ctx.lineTo : ctx.moveTo).call(ctx, X(t), Yl(Math.max(v, 1e-3))));
				ctx.strokeStyle = BLAU;
				ctx.setLineDash([5, 3]);
				ctx.stroke();
				ctx.setLineDash([]);
				if (sim.explodiert >= 0) {
					ui.linie(ctx, X(sim.explodiert), top, X(sim.explodiert), bot, ROT, 2);
					ui.text(ctx, `explodiert bei Schritt ${sim.explodiert}`, Math.min(X(sim.explodiert) + 6, R - 150), top + 10, { size: 11, color: ROT, weight: 700 });
				}
				ui.text(ctx, "— Loss   - - |nutzloses Gewicht|", L, h - 6, { size: 10, color: GRAU });
			}
			const r1 = ui.reihe();
			ui.gruppe(r1, [["konst", "Konstant"], ["cos", "Cosine"], ["warmcos", "Warmup + Cosine"], ["wsd", "Warmup-Stable-Decay"]], plan, (v) => { plan = v; upd(); });
			const r2 = ui.reihe();
			ui.regler(r2, { label: "Spitzen-Lernrate", min: 0.02, max: 0.5, step: 0.01, value: peak, bei: (v) => { peak = v; upd(); } });
			ui.regler(r2, { label: "Warmup", min: 0, max: 0.4, step: 0.01, value: warm, zeige: (v) => `${Math.round(v * 100)} %`, bei: (v) => { warm = v; upd(); } });
			ui.regler(r2, { label: "Weight Decay λ", min: 0, max: 0.2, step: 0.01, value: wd, bei: (v) => { wd = v; upd(); } });
			const r3 = ui.reihe();
			ui.knopf(r3, "Neues Rauschen", () => { seed = (seed * 7 + 3) % 9973; upd(); });
			const zahlen = ui.zahlen(host, ["Loss am Ende", "max. Lernrate × Steilheit", "|nutzloses Gewicht|"]);
			const aus = ui.aus();
			function upd() {
				sim = rechne();
				const end = sim.loss[sim.loss.length - 1];
				const n = sim.norm[sim.norm.length - 1] ?? 0;
				zahlen([sim.explodiert >= 0 ? "∞" : ui.fmt(end, 4), ui.fmt(sim.maxStab, 2), sim.explodiert >= 0 ? "–" : ui.fmt(n, 2)], [sim.explodiert >= 0, sim.maxStab > 2, n > 1.5]);
				let t;
				if (sim.explodiert >= 0) t = `Explodiert: Lernrate mal Steilheit lag über 2. Jeder Schritt springt dann über das Tal hinaus und landet weiter weg. ${plan === "konst" || plan === "cos" ? "Probier Warmup: Die Lernrate steigt erst, wenn die Landschaft flacher geworden ist." : "Mehr Warmup oder eine kleinere Spitze helfen."}`;
				else if (plan === "konst") t = "Stabil, aber am Ende zappelt der Loss: Mit konstanter Lernrate bleibt ein Rauschteppich, der mit der Lernrate wächst. Ein Schedule, der am Ende absenkt, landet tiefer.";
				else t = "Am Ende sinkt die Lernrate, das Rauschen mittelt sich heraus, der Loss fällt noch einmal. WSD hält die Lernrate lange hoch und senkt erst kurz vor Schluss: Praktisch, weil man vom stabilen Stück aus jederzeit abzweigen kann.";
				t += wd > 0 ? ` Weight Decay zieht alle Gewichte leicht zur Null: Das nutzlose Gewicht bleibt klein (${ui.fmt(n, 2)}), dafür liegt das Optimum minimal verschoben.` : ` Ohne Weight Decay wandert das nutzlose Gewicht frei herum (jetzt ${ui.fmt(n, 2)}). Schieb λ hoch.`;
				aus.textContent = t;
				S.redraw();
			}
			upd();
		},
	};

	// ---------- A2 · Normierung & Dropout ----------
	W.normierung = {
		titel: "LayerNorm, RMSNorm und Dropout",
		bau(host, ui) {
			const basis = [0.8, -1.2, 2.1, 0.3, -0.4, 1.5, -2.0, 0.9];
			let shift = 0, skala = 1, norm = "layer", p = 0, modus = "train", seed = 3;
			let maske = [];
			const neueMaske = () => { const r = rng(seed); maske = basis.map(() => r() >= p); };
			host.append(ui.el("p", "", "Acht Aktivierungen eines Tokens auf dem Weg durch einen Block. Verschieb und streck sie, und sieh, was die Normierung daraus macht. Danach schaltet Dropout im Training zufällig Werte ab."));
			const S = ui.leinwand(host, 240, zeichne, "Balken: Aktivierungen vor und nach Normierung und Dropout");
			function rechne() {
				const x = basis.map((v) => v * skala + shift);
				const n = x.length;
				const mu = x.reduce((a, b) => a + b, 0) / n;
				const sd = Math.sqrt(x.reduce((a, b) => a + (b - mu) ** 2, 0) / n + 1e-5);
				const rms = Math.sqrt(x.reduce((a, b) => a + b * b, 0) / n + 1e-5);
				let y = norm === "layer" ? x.map((v) => (v - mu) / sd) : norm === "rms" ? x.map((v) => v / rms) : x.slice();
				let z = y;
				if (modus === "train" && p > 0) z = y.map((v, i) => (maske[i] ? v / (1 - p) : 0));
				return { x, y, z, mu, sd, rms };
			}
			function balken(ctx, werte, y0, hoehe, w, titel, farbe, aus = []) {
				const L = 10, B = (w - 2 * L) / werte.length;
				const mid = y0 + hoehe / 2, s = hoehe / 2 / 5;
				ui.linie(ctx, L, mid, w - L, mid, "#cfcbc0");
				ui.text(ctx, titel, L, y0 - 2, { size: 10, color: GRAU, base: "bottom" });
				werte.forEach((v, i) => {
					const c = Math.max(-5, Math.min(5, v));
					const x = L + i * B + B * 0.18;
					ctx.fillStyle = aus[i] ? "#e2dfd6" : farbe;
					ctx.fillRect(x, Math.min(mid, mid - c * s), B * 0.64, Math.abs(c * s) || 1);
					if (aus[i]) ui.text(ctx, "×", x + B * 0.32, mid, { size: 13, align: "center", color: ROT, weight: 700 });
				});
			}
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				const r = rechne();
				const hh = (h - 40) / 2;
				balken(ctx, r.x, 16, hh, w, "Eingang", "#9a978e");
				const aus = modus === "train" && p > 0 ? maske.map((m) => !m) : [];
				balken(ctx, r.z, 36 + hh, hh, w, norm === "none" ? "ohne Normierung" + (aus.length ? " + Dropout" : "") : `nach ${norm === "layer" ? "LayerNorm" : "RMSNorm"}${aus.length ? " + Dropout" : ""}`, ui.farbe, aus);
			}
			const r1 = ui.reihe();
			ui.regler(r1, { label: "Verschiebung (+)", min: -3, max: 3, step: 0.1, value: shift, bei: (v) => { shift = v; upd(); } });
			ui.regler(r1, { label: "Streckung (×)", min: 0.2, max: 3, step: 0.1, value: skala, bei: (v) => { skala = v; upd(); } });
			const r2 = ui.reihe();
			ui.gruppe(r2, [["none", "Keine"], ["layer", "LayerNorm"], ["rms", "RMSNorm"]], norm, (v) => { norm = v; upd(); });
			const r3 = ui.reihe();
			ui.regler(r3, { label: "Dropout p", min: 0, max: 0.6, step: 0.05, value: p, zeige: (v) => `${Math.round(v * 100)} %`, bei: (v) => { p = v; neueMaske(); upd(); } });
			ui.gruppe(r3, [["train", "Training"], ["infer", "Inference"]], modus, (v) => { modus = v; upd(); });
			ui.knopf(r3, "Neue Maske", () => { seed = (seed * 13 + 5) % 9973; neueMaske(); upd(); });
			const zahlen = ui.zahlen(host, ["Mittelwert vorher", "Streuung vorher", "Mittelwert nachher", "RMS nachher"]);
			const aus = ui.aus();
			function upd() {
				const r = rechne();
				const m2 = r.z.reduce((a, b) => a + b, 0) / r.z.length;
				const rms2 = Math.sqrt(r.z.reduce((a, b) => a + b * b, 0) / r.z.length);
				zahlen([ui.fmt(r.mu), ui.fmt(r.sd), ui.fmt(m2), ui.fmt(rms2)]);
				let t = norm === "layer" ? "LayerNorm zieht den Mittelwert ab und teilt durch die Streuung: Verschieben und Strecken ändern nichts am Ergebnis." : norm === "rms" ? "RMSNorm teilt nur durch die Wurzel des mittleren Quadrats: Strecken ändert nichts, Verschieben schon. Dafür spart sie eine Rechnung, und in der Praxis reicht das." : "Ohne Normierung wandert alles mit: In einem tiefen Netz wachsen oder schrumpfen die Werte von Schicht zu Schicht, das Training wird instabil.";
				if (modus === "train" && p > 0) t += ` Dropout setzt im Training ${Math.round(p * 100)} % der Werte auf null und teilt die übrigen durch ${ui.fmt(1 - p)}: So bleibt die Summe im Mittel gleich, und das Netz kann sich auf keinen einzelnen Wert verlassen.`;
				else if (p > 0) t += " Bei Inference ist Dropout aus: Alle Werte bleiben, nichts wird skaliert. Große Sprachmodelle trainieren heute oft ganz ohne Dropout, weil sie jede Datenstelle nur einmal sehen.";
				aus.textContent = t;
				S.redraw();
			}
			neueMaske();
			upd();
		},
	};

	// ---------- A2 · Mixture of Experts ----------
	W.moe = {
		titel: "Router für 8 Experten",
		bau(host, ui) {
			const woerter = ["Der", "Kater", "frisst", "3", "+", "4", "Fische", "im", "Code", "return", "x", "."];
			const E = 8;
			let k = 2, balance = true, seed = 11;
			// feste Router-Logits: jedes Wort hat ein bis zwei Lieblingsexperten
			const neigung = { Der: [0], Kater: [2, 1], frisst: [2], 3: [4], "+": [3], 4: [4], Fische: [1], im: [0], Code: [5, 7], return: [7], x: [5, 3], ".": [6] };
			let logits = [];
			const baue = () => {
				const r = rng(seed);
				logits = woerter.map((wo) => Array.from({ length: E }, (_, e) => 0.6 * gauss(r) + (neigung[wo]?.includes(e) ? 2.2 : 0) + (!balance && e < 2 ? 3.2 : 0)));
			};
			host.append(ui.el("p", "", "Ein Router schaut jedes Token an und wählt die k Experten mit der höchsten Punktzahl. Nur sie rechnen. Ohne Ausgleich beim Training gewöhnt sich der Router an wenige Lieblinge, die übrigen Experten liegen brach."));
			const S = ui.leinwand(host, (w) => Math.min(360, 60 + woerter.length * 22 + 70), zeichne, "Tabelle: Tokens in Zeilen, Experten in Spalten, gewählte Experten markiert, darunter die Auslastung");
			function wahl() {
				return logits.map((l) => {
					const m = Math.max(...l);
					const ex = l.map((v) => Math.exp(v - m));
					const s = ex.reduce((a, b) => a + b, 0);
					const pr = ex.map((v) => v / s);
					const top = pr.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, k).map((x) => x[1]);
					return { pr, top };
				});
			}
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				const wa = wahl();
				const L = 64, Bx = (w - L - 8) / E, Bz = 22, top = 22;
				for (let e = 0; e < E; e++) ui.text(ctx, `E${e + 1}`, L + e * Bx + Bx / 2, 10, { size: 10, align: "center", color: GRAU });
				wa.forEach(({ pr, top: t }, i) => {
					const y = top + i * Bz;
					ui.text(ctx, woerter[i], L - 8, y + Bz / 2, { size: 11, align: "right" });
					pr.forEach((v, e) => {
						const x = L + e * Bx;
						ctx.fillStyle = `rgba(20,20,20,${0.05 + v * 0.55})`;
						ctx.fillRect(x + 2, y + 2, Bx - 4, Bz - 4);
						if (t.includes(e)) {
							ctx.strokeStyle = ui.farbe;
							ctx.lineWidth = 3;
							ctx.strokeRect(x + 2.5, y + 2.5, Bx - 5, Bz - 5);
						}
					});
				});
				// Auslastung
				const last = Array(E).fill(0);
				wa.forEach(({ top: t }) => t.forEach((e) => last[e]++));
				const y0 = top + woerter.length * Bz + 14, hb = h - y0 - 16;
				const max = woerter.length;
				ui.text(ctx, "Last", L - 8, y0 + hb / 2, { size: 10, align: "right", color: GRAU });
				last.forEach((n, e) => {
					const bh = (n / max) * hb;
					ctx.fillStyle = n === 0 ? "#e2dfd6" : ui.farbe;
					ctx.fillRect(L + e * Bx + Bx * 0.2, y0 + hb - bh, Bx * 0.6, Math.max(bh, 2));
					ui.text(ctx, String(n), L + e * Bx + Bx / 2, h - 6, { size: 10, align: "center", color: n === 0 ? ROT : TINTE });
				});
			}
			const r1 = ui.reihe();
			ui.regler(r1, { label: "Experten pro Token (Top-k)", min: 1, max: 4, value: k, bei: (v) => { k = v; upd(); } });
			ui.gruppe(r1, [[true, "Mit Load Balancing"], [false, "Ohne Ausgleich"]], balance, (v) => { balance = v; baue(); upd(); });
			const zahlen = ui.zahlen(host, ["Parameter gesamt", "aktiv pro Token", "Speicher (16 Bit)", "Rechnung wie"]);
			const aus = ui.aus();
			function upd() {
				// Größen grob wie ein 8×7B-MoE: geteilte Teile 1,6 Mrd., je Experte 5,6 Mrd. (über alle Schichten)
				const geteilt = 1.63, je = 5.63;
				const gesamt = geteilt + E * je, aktiv = geteilt + k * je;
				zahlen([`${ui.fmt(gesamt, 1)} Mrd.`, `${ui.fmt(aktiv, 1)} Mrd.`, `${Math.round(gesamt * 2)} GB`, `${ui.fmt(aktiv, 0)}B dicht`]);
				const last = Array(E).fill(0);
				wahl().forEach(({ top }) => top.forEach((e) => last[e]++));
				const leer = last.filter((n) => n === 0).length;
				const zwei = [...last].sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0);
				const anteil = Math.round((zwei / (woerter.length * k)) * 100);
				aus.textContent = `Die zwei meistgenutzten Experten bekommen ${anteil} % der Arbeit${leer ? `, ${leer} von ${E} bekommen gar nichts` : ""}. ${balance ? "Mit Ausgleich verteilt sich die Last: Ein Zusatz-Loss (oder ein Bias-Ausgleich) bestraft beim Training ungleiche Auslastung." : "Ohne Ausgleich hat sich der Router an E1 und E2 gewöhnt. Die Kapazität der anderen ist verschenkt, und die überlasteten Experten werden auf mehreren GPUs zum Engpass."} Speicher brauchst du für alle ${E} Experten, rechnen musst du pro Token nur mit ${k}.`;
				S.redraw();
			}
			baue();
			upd();
		},
	};

	// ---------- A6 · Hybrid-Suche ----------
	W.hybrid = {
		titel: "Hybrid-Suche: BM25 + Vektor + RRF",
		bau(host, ui) {
			// Bedeutungsachsen für die Vektoren (von Hand gesetzt, damit man nachrechnen kann)
			const ACH = ["Drucker", "Hitze", "Urlaub", "Passwort", "Netz", "Fehlercode", "Laptop", "Personal"];
			const docs = [
				{ t: "Drucker zeigt E-4012: Papierstau in Fach 2. Fach herausziehen und Papier entfernen.", v: [1, 0, 0, 0, 0, 0.6, 0, 0] },
				{ t: "Der Drucker im 3. Stock druckt nur blass. Toner tauschen, Anleitung hängt am Gerät.", v: [1, 0, 0, 0, 0, 0, 0, 0] },
				{ t: "Gerät überhitzt und der Lüfter dreht hoch: Lüftungsschlitze frei halten, nicht auf dem Sofa arbeiten.", v: [0, 1, 0, 0, 0, 0, 0.8, 0] },
				{ t: "Fehlercodes E-4000 bis E-4999 betreffen das WLAN-Modul. Treiber neu installieren.", v: [0, 0, 0, 0, 0.9, 0.8, 0.3, 0] },
				{ t: "Urlaub beantragst du im Personalportal unter Abwesenheiten. Die Führungskraft gibt frei.", v: [0, 0, 1, 0, 0, 0, 0, 0.8] },
				{ t: "Passwort vergessen? Im Self-Service mit der Authenticator-App zurücksetzen.", v: [0, 0, 0, 1, 0, 0, 0, 0] },
				{ t: "VPN bricht ab, wenn der Laptop in den Ruhezustand geht. Energiesparplan anpassen.", v: [0, 0, 0, 0, 1, 0, 0.7, 0] },
				{ t: "Freie Tage und Resturlaub siehst du im Personalportal auf der Startseite.", v: [0, 0, 0.9, 0, 0, 0, 0, 0.7] },
			];
			const fragen = [
				{ q: "Drucker Fehler E-4012", v: [0.8, 0, 0, 0, 0, 0.8, 0, 0], gut: 0, txt: "Exakter Code: BM25 trifft „E-4012“ wortgleich. Die Vektorsuche liegt hier auch richtig, unterscheidet aber E-4012 kaum von E-4000: Ein Embedding verwischt solche Zeichenfolgen." },
				{ q: "Mein Laptop wird heiß und laut", v: [0, 1, 0, 0, 0, 0, 0.7, 0], gut: 2, txt: "Kein Wort passt genau (heiß ≠ überhitzt, laut ≠ Lüfter). BM25 findet nur „Laptop“ im VPN-Text. Die Vektorsuche erkennt die Bedeutung." },
				{ q: "Wie viele Urlaubstage habe ich noch?", v: [0, 0, 1, 0, 0, 0, 0, 0.5], gut: 7, txt: "„Urlaubstage“ steht so nirgends, BM25 findet nichts. Die Vektorsuche trifft beide Urlaubs-Texte." },
			];
			let fi = 0;
			const wort = (s) => s.toLowerCase().replace(/[.,:?!]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !["der", "die", "das", "im", "in", "und", "mit", "ich", "du", "wie", "mein", "wird", "habe", "noch", "nur", "auf", "den", "dem", "zu", "bis", "nicht", "unter", "am", "an", "geht", "siehst", "viele"].includes(w));
			const D = docs.map((d) => wort(d.t));
			const avg = D.reduce((a, d) => a + d.length, 0) / D.length;
			function bm25(q) {
				const k1 = 1.2, b = 0.75, n = D.length;
				return D.map((d) => wort(q).reduce((s, t) => {
					const tf = d.filter((x) => x === t).length;
					if (!tf) return s;
					const df = D.filter((x) => x.includes(t)).length;
					const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
					return s + (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.length) / avg));
				}, 0));
			}
			const cos = (a, b) => { const d = a.reduce((s, x, i) => s + x * b[i], 0); const n = Math.hypot(...a) * Math.hypot(...b); return n ? d / n : 0; };
			// nur echte Treffer (Punktzahl > 0) bekommen einen Rang
			const rang = (sc) => sc.map((v, i) => [v, i]).filter((x) => x[0] > 1e-9).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
			const r1 = ui.reihe();
			ui.gruppe(r1, fragen.map((f, i) => [i, f.q]), 0, (v) => { fi = v; upd(); });
			const spalten = ui.el("div", "such-spalten");
			host.append(spalten);
			const aus = ui.aus();
			function liste(titel, ordnung, werte, gut, fmtW) {
				if (!ordnung.length) return `<div class="such-spalte"><p>${titel}</p><ol><li class="such-leer">kein Treffer</li></ol></div>`;
				return `<div class="such-spalte"><p>${titel}</p><ol>${ordnung.slice(0, 3).map((i) => `<li class="${i === gut ? "such-gut" : ""}"><b>${fmtW(werte[i])}</b>${ui.esc(docs[i].t.slice(0, 58))}…</li>`).join("")}</ol></div>`;
			}
			function upd() {
				const f = fragen[fi];
				const b = bm25(f.q), v = docs.map((d) => cos(f.v, d.v));
				const rb = rang(b), rv = rang(v);
				const K = 60;
				const teil = (r, i) => (r.includes(i) ? 1 / (K + r.indexOf(i) + 1) : 0);
				const rrf = docs.map((_, i) => teil(rb, i) + teil(rv, i));
				spalten.innerHTML = liste("BM25 (Stichwort)", rb, b, f.gut, (x) => ui.fmt(x, 2)) + liste("Vektor (Kosinus)", rv, v, f.gut, (x) => ui.fmt(x, 2)) + liste("Fusion (RRF, k = 60)", rang(rrf), rrf.map((x) => x * 1000), f.gut, (x) => ui.fmt(x, 1));
				const pos = (r) => (r.includes(f.gut) ? `Platz ${r.indexOf(f.gut) + 1}` : "nicht gefunden");
				const pf = rang(rrf).indexOf(f.gut) + 1;
				aus.textContent = `${f.txt} Der gesuchte Text (grün): BM25 ${pos(rb)}, Vektor ${pos(rv)}, Fusion Platz ${pf}. Reciprocal Rank Fusion addiert 1/(60 + Rang) aus beiden Listen und braucht keine vergleichbaren Punktzahlen. ${pf > 1 ? "Hier rutscht ein Text nach vorn, nur weil er in beiden Listen auftaucht. Genau dafür kommt danach ein Reranker: Er liest Frage und Kandidat zusammen und sortiert die Top-Treffer neu." : "Ein Reranker sortiert die Top-Treffer danach noch einmal genau."}`;
			}
			host.append(ui.el("p", "w-fuss", `Acht Wissensartikel. Die Vektoren haben acht Bedeutungsachsen (${ACH.join(", ")}), von Hand gesetzt statt von einem Embedding-Modell, damit du nachrechnen kannst. BM25 rechnet echt.`));
			upd();
		},
	};

	// ---------- A6 · Chunking & Contextual Retrieval ----------
	W.chunking = {
		titel: "Chunking und Kontext pro Chunk",
		bau(host, ui) {
			const titel = "Garantiebedingungen Akkuschrauber X200";
			const text = "Die Garantie für den Akkuschrauber X200 beträgt 24 Monate ab Kaufdatum. Sie gilt für Material- und Verarbeitungsfehler.\n\nFür Akkus gilt eine abweichende Regel. Sie beträgt 12 Monate, sofern der Akku nicht tiefentladen wurde.\n\nVerschleißteile wie Bits und Bohrfutter sind ausgenommen. Für die Abwicklung brauchst du den Kaufbeleg.";
			const antwort = ["Für Akkus gilt eine abweichende Regel.", "Sie beträgt 12 Monate"];
			let groesse = 80, ueber = 0, art = "fest", kontext = false;
			host.append(ui.el("p", "", "Frage an die Suche: <b>„Wie lange gilt die Garantie für Akkus?“</b> Die Antwort steht über zwei Sätze verteilt. Teil das Dokument so in Chunks, dass ein Chunk beides enthält."));
			const r1 = ui.reihe();
			ui.gruppe(r1, [["fest", "Feste Länge"], ["satz", "Nach Sätzen"], ["absatz", "Nach Absätzen"]], art, (v) => { art = v; upd(); });
			const r2 = ui.reihe();
			const gR = ui.regler(r2, { label: "Chunk-Größe", min: 40, max: 300, step: 10, value: groesse, zeige: (v) => `${v} Zeichen`, bei: (v) => { groesse = v; upd(); } });
			const uR = ui.regler(r2, { label: "Überlappung", min: 0, max: 0.5, step: 0.05, value: ueber, zeige: (v) => `${Math.round(v * 100)} %`, bei: (v) => { ueber = v; upd(); } });
			const r3 = ui.reihe();
			ui.gruppe(r3, [[false, "Chunk pur"], [true, "Mit Kontextzeile (Contextual Retrieval)"]], kontext, (v) => { kontext = v; upd(); });
			const box = ui.el("ol", "chunks");
			host.append(box);
			const aus = ui.aus();
			function teile() {
				if (art === "absatz") return text.split("\n\n");
				if (art === "satz") {
					const saetze = text.replace(/\n\n/g, " ").match(/[^.]+\./g).map((s) => s.trim());
					const out = [];
					let cur = "";
					saetze.forEach((s) => {
						if (cur && cur.length + s.length + 1 > groesse) { out.push(cur); cur = ""; }
						cur = cur ? `${cur} ${s}` : s;
					});
					if (cur) out.push(cur);
					if (ueber > 0) return out.map((c, i) => (i && ueber >= 0.25 ? `${out[i - 1].match(/[^.]+\.$/)?.[0].trim() || ""} ${c}` : c));
					return out;
				}
				const flach = text.replace(/\n\n/g, " ");
				const schritt = Math.max(10, Math.round(groesse * (1 - ueber)));
				const out = [];
				for (let i = 0; i < flach.length; i += schritt) {
					out.push(flach.slice(i, i + groesse));
					if (i + groesse >= flach.length) break;
				}
				return out;
			}
			function upd() {
				gR.input.disabled = art === "absatz";
				uR.input.disabled = art === "absatz";
				const ch = teile();
				const voll = ch.findIndex((c) => antwort.every((a) => c.includes(a)));
				box.innerHTML = ch.map((c, i) => {
					let h = ui.esc(c);
					antwort.forEach((a) => (h = h.split(ui.esc(a)).join(`<mark>${ui.esc(a)}</mark>`)));
					const teil = !antwort.every((a) => c.includes(a)) && antwort.some((a) => c.includes(a.slice(0, 12)));
					return `<li class="${i === voll ? "such-gut" : teil ? "chunk-halb" : ""}">${kontext ? `<small>Aus „${titel}“, Abschnitt ${i + 1}:</small>` : ""}${h}</li>`;
				}).join("");
				const halb = box.querySelectorAll(".chunk-halb").length;
				let t = voll >= 0 ? `Treffer: Chunk ${voll + 1} enthält Frage-Bezug und Antwort zusammen.` : "Kein Chunk enthält beides. „Sie beträgt 12 Monate“ steht allein, und niemand weiß mehr, wer „sie“ ist: Die Suche findet den Satz nicht, oder das Modell rät, es gehe um den Schrauber.";
				if (voll >= 0 && halb) t += " Andere Chunks schneiden den Satz an, das ist Rauschen für die Suche.";
				t += kontext ? " Die Kontextzeile sagt jedem Chunk, woher er stammt. So passt auch ein kleiner Chunk zu „Garantie Akkuschrauber“. Contextual Retrieval lässt ein Modell diese Zeile pro Chunk schreiben." : " Probier die Kontextzeile: Mit ihr wird auch ein kleiner Chunk eindeutig.";
				t += ` ${ch.length} Chunks. Kleine Chunks treffen genauer, verlieren aber Zusammenhang. Große behalten ihn, verwässern aber den Vektor.`;
				aus.textContent = t;
			}
			upd();
		},
	};

	// ---------- A8 · Review-Stau ----------
	W.reviewstau = {
		titel: "Review-Stau: Agenten schreiben, Menschen prüfen",
		bau(host, ui) {
			let prs = 5, zeilen = 400, stunden = 3, selbst = false;
			const TAGE = 20, TEMPO = 300; // geprüfte Zeilen pro Stunde bei sorgfältigem Review
			host.append(ui.el("p", "", "Agenten liefern Pull Requests schneller, als Menschen sie lesen. Wie groß darf ein PR sein, wie viele am Tag, bevor der Review zum Engpass wird und Fehler durchrutschen?"));
			const S = ui.leinwand(host, 200, zeichne, "Warteschlange offener Pull Requests über 20 Arbeitstage");
			let sim = null;
			// Annahmen: 0,6 Fehler pro 100 Zeilen; Entdeckung sinkt mit PR-Größe und Zeitdruck
			const entdeckt = (loc, druck) => 0.85 * Math.min(1, Math.sqrt(300 / loc)) * (1 - 0.45 * druck);
			function rechne() {
				const dichte = (selbst ? 0.3 : 0.6) / 100;
				let schlange = 0, durch = 0, gefunden = 0, gemergt = 0;
				const verlauf = [];
				for (let t = 0; t < TAGE; t++) {
					schlange += prs;
					const kap = (stunden * TEMPO) / zeilen; // PRs pro Tag bei sorgfältigem Lesen
					const druck = Math.min(1, Math.max(0, (schlange - kap) / Math.max(kap, 1) / 3));
					// unter Druck wird schneller gelesen: bis zu doppelt so viele PRs, aber schlechter
					const heute = Math.min(schlange, kap * (1 + druck));
					schlange -= heute;
					gemergt += heute;
					const fehler = heute * zeilen * dichte;
					const p = entdeckt(zeilen, druck);
					gefunden += fehler * p;
					durch += fehler * (1 - p);
					verlauf.push({ schlange, druck });
				}
				return { verlauf, durch, gefunden, gemergt, kap: (stunden * TEMPO) / zeilen };
			}
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				if (!sim) return;
				const L = 36, R = w - 10, top = 12, bot = h - 22;
				const max = Math.max(10, ...sim.verlauf.map((v) => v.schlange));
				const X = (t) => L + (t / (TAGE - 1)) * (R - L);
				const Y = (v) => bot - (v / max) * (bot - top);
				[0, max / 2, max].forEach((v) => { ui.linie(ctx, L, Y(v), R, Y(v), "#e2dfd6"); ui.text(ctx, String(Math.round(v)), L - 4, Y(v), { size: 10, align: "right", color: GRAU }); });
				const B = (R - L) / TAGE;
				sim.verlauf.forEach((v, t) => {
					ctx.fillStyle = v.druck > 0.3 ? ROT : v.druck > 0 ? "#d9822b" : ui.farbe;
					ctx.fillRect(X(t) - B * 0.35, Y(v.schlange), B * 0.7, bot - Y(v.schlange));
				});
				ui.text(ctx, "Tag 1", L, h - 8, { size: 10, color: GRAU });
				ui.text(ctx, "Tag 20", R, h - 8, { size: 10, align: "right", color: GRAU });
				ui.text(ctx, "offene PRs am Abend", L + 4, top + 2, { size: 10, color: GRAU, base: "top" });
			}
			const r1 = ui.reihe();
			ui.regler(r1, { label: "PRs pro Tag", min: 1, max: 30, value: prs, bei: (v) => { prs = v; upd(); } });
			ui.regler(r1, { label: "Zeilen pro PR", min: 50, max: 1500, step: 50, value: zeilen, bei: (v) => { zeilen = v; upd(); } });
			ui.regler(r1, { label: "Review-Stunden pro Tag", min: 1, max: 8, step: 0.5, value: stunden, zeige: (v) => `${ui.fmt(v, 1)} h`, bei: (v) => { stunden = v; upd(); } });
			const r2 = ui.reihe();
			ui.gruppe(r2, [[false, "Agent liefert direkt"], [true, "Agent testet und prüft sich vorher selbst"]], selbst, (v) => { selbst = v; upd(); });
			const zahlen = ui.zahlen(host, ["Kapazität PRs/Tag", "offen nach 20 Tagen", "Fehler gefunden", "Fehler durchgerutscht"]);
			const aus = ui.aus();
			function upd() {
				sim = rechne();
				const end = sim.verlauf[TAGE - 1];
				zahlen([ui.fmt(sim.kap, 1), String(Math.round(end.schlange)), ui.fmt(sim.gefunden, 0), ui.fmt(sim.durch, 0)], [false, end.schlange > prs * 2, false, sim.durch > sim.gefunden * 0.5]);
				const anteil = sim.gefunden + sim.durch ? sim.durch / (sim.gefunden + sim.durch) : 0;
				let t = end.schlange > prs * 2 ? `Stau: Pro Tag kommen ${prs} PRs, sorgfältig schaffst du ${ui.fmt(sim.kap, 1)}. Die Schlange wächst, unter Druck wird überflogen, ${Math.round(anteil * 100)} % der Fehler rutschen durch.` : `Kein Stau. ${Math.round(anteil * 100)} % der Fehler rutschen trotzdem durch${zeilen > 400 ? ": Bei großen PRs sinkt die Aufmerksamkeit pro Zeile" : ""}.`;
				t += " Hebel: kleinere PRs, Tests und Selbstprüfung vor dem Review, und nicht mehr Agenten starten, als Menschen prüfen können.";
				aus.textContent = t;
				S.redraw();
			}
			host.append(ui.el("p", "w-fuss", "Modellannahmen: 300 Zeilen pro Stunde sorgfältiges Review, 0,6 Fehler pro 100 Zeilen (halbiert mit Selbstprüfung), Entdeckung sinkt mit √(300/Zeilen) und bei Zeitdruck. Die Zahlen sind grob, die Richtung ist gut belegt."));
			upd();
		},
	};

	// ---------- A11 · AI-Act-Sortierer ----------
	W.risiko = {
		titel: "EU AI Act: Risikoklasse zuordnen",
		bau(host, ui) {
			const K = [["verboten", "Verboten"], ["hoch", "Hochrisiko"], ["transparenz", "Transparenzpflicht"], ["minimal", "Minimal"]];
			const faelle = [
				["Eine Behörde vergibt Bürgern Punkte für ihr Alltagsverhalten, die über Leistungen entscheiden.", "verboten", "Social Scoring ist nach Art. 5 verboten."],
				["Ein System liest per Kamera die Gefühle von Mitarbeitenden im Büro aus.", "verboten", "Emotionserkennung am Arbeitsplatz und in Bildungseinrichtungen ist nach Art. 5 verboten, außer aus medizinischen oder Sicherheitsgründen."],
				["Eine Firma sammelt ungezielt Gesichtsbilder aus dem Internet für eine Gesichtsdatenbank.", "verboten", "Ungezieltes Scraping von Gesichtsbildern ist nach Art. 5 verboten."],
				["Eine KI sortiert Bewerbungen vor und schlägt die besten Kandidaten vor.", "hoch", "Beschäftigung und Personalauswahl stehen in Anhang III. Pflichten: Risikomanagement, Datenqualität, Logging, menschliche Aufsicht."],
				["Eine Bank prüft mit KI die Kreditwürdigkeit von Privatpersonen.", "hoch", "Kreditwürdigkeit natürlicher Personen steht in Anhang III."],
				["Eine Hochschule bewertet Prüfungen automatisch.", "hoch", "Bewertung von Lernergebnissen in der Bildung steht in Anhang III."],
				["Ein Chatbot beantwortet Kundenfragen auf der Website.", "transparenz", "Nach Art. 50 müssen Menschen erfahren, dass sie mit einer KI sprechen."],
				["Eine Agentur erstellt ein täuschend echtes Video einer realen Person für Werbung.", "transparenz", "Deepfakes müssen nach Art. 50 als künstlich erzeugt gekennzeichnet werden."],
				["Ein Spamfilter sortiert E-Mails.", "minimal", "Keine besonderen Pflichten aus dem AI Act. Freiwillige Verhaltenskodizes sind möglich."],
				["Entwickler nutzen einen Code-Assistenten im eigenen Team.", "minimal", "Keine Risikoklasse mit Sonderpflichten. Aber: Art. 4 verlangt von allen Betreibern KI-Kompetenz der Mitarbeitenden."],
			];
			let punkte = 0, beantwortet = 0;
			host.append(ui.el("p", "", "Der AI Act ordnet nach Risiko der Anwendung, nicht nach Technik. Ordne jeden Fall einer Klasse zu."));
			const liste = ui.el("ol", "kacheln");
			host.append(liste);
			const aus = ui.aus();
			faelle.forEach(([txt, richtig, warum]) => {
				const li = ui.el("li", "kachel fall", `<span class="fall-text">${ui.esc(txt)}</span>`);
				const r = ui.el("div", "fall-wahl");
				K.forEach(([k, n]) => {
					const b = ui.knopf(r, n, () => {
						if (li.dataset.fertig) return;
						li.dataset.fertig = "1";
						const ok = k === richtig;
						punkte += ok ? 1 : 0;
						beantwortet++;
						li.classList.add(ok ? "treffer" : "fehl");
						r.querySelectorAll("button").forEach((x) => (x.disabled = true));
						b.setAttribute("aria-pressed", "true");
						li.append(ui.el("small", "fall-warum", `${ok ? "Richtig" : `Nein, ${K.find((x) => x[0] === richtig)[1]}`}: ${ui.esc(warum)}`));
						stand();
					});
				});
				li.append(r);
				liste.append(li);
			});
			function stand() {
				aus.textContent = beantwortet < faelle.length ? `${punkte} von ${beantwortet} richtig, ${faelle.length - beantwortet} offen.` : `${punkte} von ${faelle.length} richtig. Dazu kommen eigene Pflichten für Anbieter von Allzweck-Modellen (GPAI), etwa Dokumentation und Urheberrechts-Policy. Die Pflichten gelten gestaffelt seit 2025; prüfe für Hochrisiko-Fälle den aktuellen Zeitplan.`;
			}
			stand();
		},
	};

	// ---------- A12 · Modell-Routing ----------
	W.routing = {
		titel: "Modell-Routing: Kosten gegen Qualität",
		bau(host, ui) {
			// Beispielwerte: Erfolgsquote je Schwierigkeit, Preis je 1000 Anfragen
			const KLEIN = { q: [0.97, 0.8, 0.35], preis: 1.5 };
			const GROSS = { q: [0.99, 0.95, 0.8], preis: 30 };
			let schwer = 0.15, mittel = 0.35, genau = 0.85, pruef = 0.7;
			const S = ui.leinwand(host, 220, zeichne, "Streudiagramm: Kosten und Qualität der vier Strategien");
			function strategien() {
				const mix = [1 - schwer - mittel, mittel, schwer];
				const alle = (m) => ({ q: mix.reduce((s, p, i) => s + p * m.q[i], 0), k: m.preis });
				// Router schickt „schwer“ ans große Modell; mit Wahrscheinlichkeit 1-genau irrt er sich
				let rq = 0, rk = 0;
				mix.forEach((p, i) => {
					const zumGrossen = i === 2 ? genau : 1 - genau;
					rq += p * (zumGrossen * GROSS.q[i] + (1 - zumGrossen) * KLEIN.q[i]);
					rk += p * (zumGrossen * GROSS.preis + (1 - zumGrossen) * KLEIN.preis);
				});
				// Kaskade: erst klein; erkennt eine Prüfung den Fehler, nochmal mit groß
				let kq = 0, kk = 0;
				mix.forEach((p, i) => {
					const ok = KLEIN.q[i], erk = (1 - ok) * pruef;
					kq += p * (ok + erk * GROSS.q[i]);
					kk += p * (KLEIN.preis + erk * GROSS.preis);
				});
				return [
					{ n: "Alles klein", ...alle(KLEIN), c: "#9a978e" },
					{ n: "Alles groß", ...alle(GROSS), c: TINTE },
					{ n: "Router", q: rq, k: rk, c: ui.farbe },
					{ n: "Kaskade", q: kq, k: kk, c: BLAU },
				];
			}
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				const st = strategien();
				const L = 44, R = w - 14, top = 12, bot = h - 30;
				const X = (k) => L + (Math.log10(k) - Math.log10(1)) / (Math.log10(40) - Math.log10(1)) * (R - L);
				const qmin = 0.6;
				const Y = (q) => bot - ((q - qmin) / (1 - qmin)) * (bot - top);
				[0.6, 0.8, 1].forEach((q) => { ui.linie(ctx, L, Y(q), R, Y(q), "#e2dfd6"); ui.text(ctx, `${Math.round(q * 100)} %`, L - 4, Y(q), { size: 10, align: "right", color: GRAU }); });
				[1, 3, 10, 30].forEach((k) => ui.text(ctx, `${k} €`, X(k), bot + 12, { size: 10, align: "center", color: GRAU }));
				ui.text(ctx, "Kosten je 1000 Anfragen (log) →", R, h - 4, { size: 10, align: "right", color: GRAU });
				st.forEach((s) => {
					const x = X(s.k), y = Y(Math.max(qmin, s.q));
					ctx.beginPath();
					ctx.arc(x, y, 7, 0, 7);
					ctx.fillStyle = s.c;
					ctx.fill();
					const rechts = x < (L + R) / 2;
					ui.text(ctx, s.n, x + (rechts ? 11 : -11), y - 9, { size: 11, align: rechts ? "left" : "right", weight: 700, mono: false });
				});
			}
			const r1 = ui.reihe();
			ui.regler(r1, { label: "Anteil schwerer Anfragen", min: 0, max: 0.6, step: 0.05, value: schwer, zeige: (v) => `${Math.round(v * 100)} %`, bei: (v) => { schwer = v; mittel = Math.min(mittel, 1 - v); upd(); } });
			ui.regler(r1, { label: "Router liegt richtig", min: 0.5, max: 1, step: 0.05, value: genau, zeige: (v) => `${Math.round(v * 100)} %`, bei: (v) => { genau = v; upd(); } });
			ui.regler(r1, { label: "Prüfung findet Fehler", min: 0, max: 1, step: 0.05, value: pruef, zeige: (v) => `${Math.round(v * 100)} %`, bei: (v) => { pruef = v; upd(); } });
			const zahlen = ui.zahlen(host, ["Alles groß", "Router", "Kaskade"]);
			const aus = ui.aus();
			function upd() {
				const st = strategien();
				const f = (s) => `${Math.round(s.q * 100)} % · ${ui.fmt(s.k, 1)} €`;
				zahlen([f(st[1]), f(st[2]), f(st[3])]);
				const g = st[1], r = st[2], k = st[3];
				aus.textContent = `Das große Modell kostet hier das 20-Fache. Der Router erreicht ${Math.round(r.q * 100)} % statt ${Math.round(g.q * 100)} % für ${Math.round((r.k / g.k) * 100)} % der Kosten. Die Kaskade lohnt sich, wenn du Fehler billig erkennst, etwa durch Tests oder Schema-Prüfung: ${Math.round(k.q * 100)} % für ${Math.round((k.k / g.k) * 100)} %. Ohne verlässliche Prüfung rutschen Fehler des kleinen Modells durch. Die Erfolgsquoten sind Beispielwerte; miss sie mit deiner Eval.`;
				S.redraw();
			}
			upd();
		},
	};

	// ---------- A14 · Paper-Check ----------
	W.paper = {
		titel: "Paper-Check: Wo sind die Warnzeichen?",
		bau(host, ui) {
			const saetze = [
				["Wir stellen FlinkAttention vor, eine neue Attention-Variante für lange Kontexte.", false, "Eine Behauptung, was das Paper vorstellt. Unauffällig."],
				["FlinkAttention erreicht einen neuen State of the Art auf LongBench mit 61,4 statt 60,2 Punkten.", true, "1,2 Punkte ohne Fehlerbalken und ohne Angabe, wie viele Läufe. Das kann Rauschen sein."],
				["Als Vergleich dient ein Transformer mit Standard-Attention, den wir mit halb so vielen Tokens trainiert haben.", true, "Unfaire Baseline: Weniger Training erklärt den Unterschied womöglich allein."],
				["Die Lernrate und Fenstergröße haben wir auf dem Testset gewählt.", true, "Leakage: Hyperparameter gehören auf ein Validierungsset. So ist das Testergebnis geschönt."],
				["Auf unserem internen Datensatz verbessert sich die Genauigkeit um 9 %.", true, "Nicht überprüfbar und nicht vergleichbar. Ohne Daten oder Details ist das eine Behauptung."],
				["Speicherbedarf und Rechenzeit pro Token messen wir auf derselben Hardware wie die Baseline.", false, "Gut: gleiche Bedingungen beim Messen."],
				["Code und Gewichte veröffentlichen wir unter Apache 2.0.", false, "Gut: Andere können nachprüfen."],
				["Wir zeigen, dass FlinkAttention grundsätzlich jedes Problem langer Kontexte löst.", true, "Übertreibung: Ein Benchmark zeigt nicht „grundsätzlich jedes Problem“."],
			];
			host.append(ui.el("p", "", "Ein erfundenes Abstract. Tipp die Sätze an, die dich misstrauisch machen, dann löse auf."));
			const box = ui.el("div", "paper-text");
			host.append(box);
			const markiert = new Set();
			let aufgeloest = false;
			saetze.forEach(([s], i) => {
				const b = ui.el("button", "paper-satz", ui.esc(s));
				b.type = "button";
				b.setAttribute("aria-pressed", "false");
				b.addEventListener("click", () => {
					if (aufgeloest) return;
					markiert.has(i) ? markiert.delete(i) : markiert.add(i);
					b.setAttribute("aria-pressed", String(markiert.has(i)));
				});
				box.append(b, document.createTextNode(" "));
			});
			const r = ui.reihe();
			const los = ui.knopf(r, "Auflösen", () => {
				aufgeloest = !aufgeloest;
				los.textContent = aufgeloest ? "Nochmal" : "Auflösen";
				const knoepfe = box.querySelectorAll(".paper-satz");
				if (!aufgeloest) {
					markiert.clear();
					knoepfe.forEach((b) => { b.className = "paper-satz"; b.setAttribute("aria-pressed", "false"); b.disabled = false; });
					liste.innerHTML = "";
					aus.textContent = "";
					return;
				}
				let treffer = 0, falsch = 0;
				knoepfe.forEach((b, i) => {
					const flag = saetze[i][1];
					b.disabled = true;
					if (flag && markiert.has(i)) { b.classList.add("p-treffer"); treffer++; }
					else if (flag) b.classList.add("p-verpasst");
					else if (markiert.has(i)) { b.classList.add("p-falsch"); falsch++; }
				});
				const flags = saetze.filter((s) => s[1]).length;
				liste.innerHTML = saetze.map(([s, f, w]) => `<li class="kachel ${f ? "fehl" : "treffer"}"><span>${f ? "⚠" : "✓"}</span><span>${ui.esc(s.slice(0, 70))}${s.length > 70 ? "…" : ""}<br><small>${ui.esc(w)}</small></span><span></span></li>`).join("");
				aus.textContent = `${treffer} von ${flags} Warnzeichen gefunden${falsch ? `, ${falsch} ${falsch === 1 ? "harmlosen Satz" : "harmlose Sätze"} markiert` : ""}. Checkliste: Baseline fair? Fehlerbalken und mehrere Läufe? Testset sauber getrennt? Daten und Code offen? Behauptung so groß wie der Beleg?`;
			});
			const liste = ui.el("ol", "kacheln");
			host.append(liste);
			const aus = ui.aus();
		},
	};
})();
