// KI-Netz, Werkzeuge Teil A: Grundlagen, Architektur, Training, Inference
(() => {
	const W = (window.WERKE = window.WERKE || {});
	const TINTE = "#141414";
	const GRAU = "#77756f";

	// ---------- A1 · Aktivierungsfunktionen ----------
	W.aktivierung = {
		titel: "Aktivierungs-Kurven",
		bau(host, ui) {
			const erf = (x) => {
				const t = 1 / (1 + 0.3275911 * Math.abs(x));
				const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
				return x >= 0 ? y : -y;
			};
			const F = {
				relu: { n: "ReLU", f: (x) => Math.max(0, x), c: "#d9481a" },
				gelu: { n: "GELU", f: (x) => 0.5 * x * (1 + erf(x / Math.SQRT2)), c: "#1f68c9" },
				swish: { n: "Swish (in SwiGLU)", f: (x) => x / (1 + Math.exp(-x)), c: "#23863f" },
				sig: { n: "Sigmoid", f: (x) => 1 / (1 + Math.exp(-x)), c: "#6a4bc4" },
			};
			const an = new Set(["relu", "gelu", "swish"]);
			let x0 = -0.8;
			const S = ui.leinwand(host, (w) => Math.min(260, w * 0.55), zeichne, "Kurven der Aktivierungsfunktionen mit verschiebbarer Markierung");
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				const X = (x) => w / 2 + (x / 4.2) * (w / 2);
				const Y = (y) => h * 0.72 - y * (h / 5.2);
				ui.linie(ctx, 0, Y(0), w, Y(0), "#c9c6bc");
				ui.linie(ctx, X(0), 0, X(0), h, "#c9c6bc");
				for (let k = -4; k <= 4; k++) if (k) ui.text(ctx, String(k).replace("-", "−"), X(k), Y(0) + 10, { size: 10, color: GRAU, align: "center" });
				Object.entries(F).forEach(([id, o]) => {
					if (!an.has(id)) return;
					ctx.beginPath();
					for (let i = 0; i <= 200; i++) {
						const x = -4.2 + (8.4 * i) / 200;
						i ? ctx.lineTo(X(x), Y(o.f(x))) : ctx.moveTo(X(x), Y(o.f(x)));
					}
					ctx.strokeStyle = o.c;
					ctx.lineWidth = 3;
					ctx.stroke();
					ctx.beginPath();
					ctx.arc(X(x0), Y(o.f(x0)), 5, 0, 7);
					ctx.fillStyle = o.c;
					ctx.fill();
				});
				ui.linie(ctx, X(x0), 0, X(x0), h, TINTE, 1, [4, 4]);
			}
			const r = ui.reihe();
			Object.entries(F).forEach(([id, o]) => {
				const b = ui.knopf(r, o.n, () => {
					an.has(id) ? an.delete(id) : an.add(id);
					b.setAttribute("aria-pressed", String(an.has(id)));
					S.redraw();
					upd();
				}, { gedrueckt: an.has(id) });
			});
			const r2 = ui.reihe();
			ui.regler(r2, { label: "Eingang x", min: -4, max: 4, step: 0.1, value: x0, bei: (v) => { x0 = v; S.redraw(); upd(); } });
			const aus = ui.aus();
			function upd() {
				const teile = [...an].map((id) => `${F[id].n}: ${ui.fmt(F[id].f(x0), 3)}`);
				aus.textContent = `x = ${ui.fmt(x0, 1)} → ${teile.join(" · ")}. ${x0 < 0 ? "Links von null: ReLU schneidet hart ab, GELU und Swish lassen ein kleines negatives Signal durch, das hilft beim Lernen." : "Rechts von null verhalten sich ReLU, GELU und Swish fast gleich: sie lassen x durch."}`;
			}
			upd();
			host.append(ui.el("p", "", "SwiGLU multipliziert zwei Wege: Swish(x·W) als Tor und x·V als Inhalt. Das Tor entscheidet pro Zahl, wie viel durchkommt."));
		},
	};

	// ---------- A2 · BPE-Tokenizer ----------
	W.bpe = {
		titel: "BPE-Werkbank",
		bau(host, ui) {
			const START = "der hund bellt. die hunde bellen. der bellende hund und die bellenden hunde.";
			const ta = ui.el("textarea", "w-text");
			ta.rows = 2;
			ta.value = START;
			ta.setAttribute("aria-label", "Text, aus dem das Vokabular gelernt wird");
			host.append(ta);
			const r = ui.reihe();
			const bEins = ui.knopf(r, "Nächste Verschmelzung", () => schritt(1), { voll: true });
			ui.knopf(r, "10 auf einmal", () => schritt(10));
			ui.knopf(r, "Zurück auf Buchstaben", () => neu());
			const zahlen = ui.zahlen(host, ["Tokens im Text", "Vokabular", "Zeichen pro Token"]);
			const box = ui.el("div", "tokens");
			box.setAttribute("aria-label", "Text in Tokens zerlegt");
			host.append(box);
			const aus = ui.aus();
			let woerter = [];
			let merges = [];
			const farbe = (t) => {
				let h = 0;
				for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 360;
				return `hsl(${h} 70% 88%)`;
			};
			function neu() {
				woerter = ta.value.toLowerCase().split(/\s+/).filter(Boolean).map((w) => ["▁", ...w]);
				merges = [];
				zeige("Start: jedes Zeichen ist ein Token. ▁ markiert einen Wortanfang.");
			}
			function schritt(n) {
				let last = "";
				for (let k = 0; k < n; k++) {
					const z = new Map();
					woerter.forEach((w) => {
						for (let i = 0; i < w.length - 1; i++) {
							const p = w[i] + "\u0000" + w[i + 1];
							z.set(p, (z.get(p) || 0) + 1);
						}
					});
					if (!z.size) {
						last = "Nichts mehr zu verschmelzen: Jedes Wort ist ein einziges Token.";
						break;
					}
					const [best, cnt] = [...z].sort((a, b) => b[1] - a[1])[0];
					if (cnt < 2) {
						last = "Kein Paar kommt mehr als einmal vor. Hier würde ein echter Tokenizer aufhören.";
						break;
					}
					const [a, b] = best.split("\u0000");
					merges.push(a + b);
					woerter = woerter.map((w) => {
						const o = [];
						for (let i = 0; i < w.length; i++) {
							if (i < w.length - 1 && w[i] === a && w[i + 1] === b) {
								o.push(a + b);
								i++;
							} else o.push(w[i]);
						}
						return o;
					});
					last = `Häufigstes Paar „${a}“ + „${b}“ (${cnt}-mal) wird zum neuen Token „${a + b}“.`;
				}
				zeige(last);
			}
			function zeige(msg) {
				const toks = woerter.flat();
				const zeichen = woerter.reduce((s, w) => s + w.length, 0);
				const basis = new Set(ta.value.toLowerCase().replace(/\s+/g, "").split("")).size + 1;
				zahlen([String(toks.length), String(basis + merges.length), ui.fmt(ta.value.replace(/\s+/g, " ").trim().length / Math.max(1, toks.length), 1)]);
				box.innerHTML = toks.map((t) => `<span style="background:${farbe(t)}">${ui.esc(t)}</span>`).join("");
				aus.innerHTML = `${ui.esc(msg)}<br><b>Gelernte Verschmelzungen:</b> ${merges.length ? merges.map(ui.esc).join(" · ") : "noch keine"}`;
				bEins.disabled = false;
			}
			ta.addEventListener("input", neu);
			neu();
		},
	};

	// ---------- A2 · Attention ----------
	W.attention = {
		titel: "Attention-Matrix",
		bau(host, ui) {
			const T = ["Die", "Katze", "jagt", "die", "Maus", ",", "weil", "sie", "Hunger", "hat"];
			// Merkmale: [Nomen, belebt, Verb, Funktionswort, Subjekt]
			const K = [[0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 0, 1, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 0], [0, 0, 0, 1, 0], [0, 0, 0, 1, 0], [0.3, 0.6, 0, 0.3, 0.5], [1, 0, 0, 0, 0], [0, 0, 1, 0, 0]];
			const Q = [[1, 0.5, 0, 0, 0], [0, 0, 1, 0, 0], [1.5, 1, 0, 0, 1], [1, 0.5, 0, 0, 0], [0, 0, 1.5, 0, 0], [0, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 2, 0, 0, 1.5], [0, 0, 0.5, 0.5, 0], [1, 1, 0, 0, 0.8]];
			const n = T.length;
			let kausal = true;
			let skala = 1.5;
			let wahl = 7;
			const gewichte = () =>
				Q.map((q, i) => {
					const s = K.map((k, j) => (kausal && j > i ? -Infinity : (q.reduce((a, x, d) => a + x * k[d], 0) * skala) / Math.sqrt(5) * 2));
					const m = Math.max(...s);
					const e = s.map((x) => (x === -Infinity ? 0 : Math.exp(x - m)));
					const z = e.reduce((a, b) => a + b, 0);
					return e.map((x) => x / z);
				});
			const S = ui.leinwand(host, (w) => Math.min(w, 430) + 4, zeichne, "Matrix der Attention-Gewichte: Zeilen fragen, Spalten antworten");
			function geo(w) {
				const L = Math.min(70, w * 0.2);
				const top = Math.min(66, w * 0.18);
				const c = Math.min(36, (Math.min(w, 430) - L - 6) / n);
				return { L, top, c };
			}
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				const G = gewichte();
				const { L, top, c } = geo(w);
				T.forEach((t, j) => {
					ctx.save();
					ctx.translate(L + j * c + c / 2 + 3, top - 6);
					ctx.rotate(-Math.PI / 3);
					ui.text(ctx, t, 0, 0, { size: 11, weight: 700, color: TINTE });
					ctx.restore();
				});
				G.forEach((row, i) => {
					ui.text(ctx, T[i], L - 6, top + i * c + c / 2, { size: 11, weight: i === wahl ? 700 : 400, align: "right", color: TINTE });
					row.forEach((g, j) => {
						const x = L + j * c;
						const y = top + i * c;
						if (kausal && j > i) {
							ctx.fillStyle = "#e8e6df";
							ctx.fillRect(x + 1, y + 1, c - 2, c - 2);
							return;
						}
						ctx.fillStyle = `rgba(31,104,201,${0.06 + g * 0.94})`;
						ctx.fillRect(x + 1, y + 1, c - 2, c - 2);
						if (c > 26 && g > 0.05) ui.text(ctx, String(Math.round(g * 100)), x + c / 2, y + c / 2, { size: 9, align: "center", color: g > 0.5 ? "#fff" : TINTE });
					});
				});
				ctx.strokeStyle = "#c81f63";
				ctx.lineWidth = 3;
				ctx.strokeRect(L, top + wahl * c, n * c, c);
			}
			ui.zeiger(S.cv, {
				runter: (p) => {
					const { top, c } = geo(S.w);
					const i = Math.floor((p.y - top) / c);
					if (i < 0 || i >= n) return false;
					wahl = i;
					upd();
				},
			});
			const r = ui.reihe();
			const bK = ui.knopf(r, "Causal Mask an", () => {
				kausal = !kausal;
				bK.setAttribute("aria-pressed", String(kausal));
				bK.textContent = kausal ? "Causal Mask an" : "Causal Mask aus";
				upd();
			}, { gedrueckt: true });
			ui.knopf(r, "Wort davor", () => { wahl = (wahl + n - 1) % n; upd(); });
			ui.knopf(r, "Wort danach", () => { wahl = (wahl + 1) % n; upd(); });
			const r2 = ui.reihe();
			ui.regler(r2, { label: "Schärfe (Skalierung)", min: 0.2, max: 4, step: 0.1, value: skala, bei: (v) => { skala = v; upd(); } });
			const aus = ui.aus();
			function upd() {
				S.redraw();
				const g = gewichte()[wahl];
				const top = g.map((x, j) => [x, j]).sort((a, b) => b[0] - a[0]).slice(0, 3).filter((x) => x[0] > 0.01);
				aus.innerHTML = `<b>„${T[wahl]}“ fragt:</b> ${top.map(([x, j]) => `${T[j]} ${Math.round(x * 100)} %`).join(" · ")}. Das neue „${T[wahl]}“ ist die Mischung der Values mit diesen Gewichten.${wahl === 7 ? " So findet das Pronomen „sie“ seinen Bezug: die Katze." : ""}${!kausal ? " Ohne Maske schaut jedes Wort auch nach rechts in die Zukunft. Beim Training wäre das Schummeln." : ""}`;
			}
			upd();
			host.append(ui.el("p", "", "Die Merkmale hier sind von Hand gesetzt, damit man ein Muster sieht. Im echten Modell lernt jeder Kopf seine eigenen Query- und Key-Matrizen. Tipp auf eine Zeile, um ein Wort zu wählen."));
		},
	};

	// ---------- A3 · Chinchilla ----------
	W.chinchilla = {
		titel: "Chinchilla-Rechner",
		bau(host, ui) {
			// Chinchilla-Formel L(N, D) = E + A/N^α + B/D^β, Werte aus der Nachrechnung von Besiroglu u. a. (2024)
			const E = 1.8172, A = 482.01, B = 2085.43, al = 0.3478, be = 0.3658;
			const L = (N, D) => E + A / N ** al + B / D ** be;
			let logC = 23;
			let ratio = 20;
			const kurz = (x) => {
				const u = [[1e12, "Bio."], [1e9, "Mrd."], [1e6, "Mio."]];
				for (const [f, n] of u) if (x >= f) return `${ui.fmt(x / f, x / f < 10 ? 1 : 0)} ${n}`;
				return ui.tausend(x);
			};
			const S = ui.leinwand(host, 200, zeichne, "Vorhergesagter Verlust je nach Verhältnis von Tokens zu Parametern bei festem Rechenbudget");
			function nd(C, r) {
				const N = Math.sqrt(C / (6 * r));
				return [N, r * N];
			}
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				const C = 10 ** logC;
				const pts = [];
				for (let i = 0; i <= 120; i++) {
					const r = 10 ** (0 + (3.3 * i) / 120);
					const [N, D] = nd(C, r);
					pts.push([r, L(N, D)]);
				}
				const ys = pts.map((p) => p[1]);
				const ymin = Math.min(...ys), ymax = Math.min(Math.max(...ys), ymin + 1.2);
				const X = (r) => 30 + (Math.log10(r) / 3.3) * (w - 44);
				const Y = (y) => 14 + ((ymax - y) / (ymax - ymin || 1)) * (h - 44);
				ui.linie(ctx, 30, h - 28, w - 10, h - 28, GRAU);
				[1, 10, 100, 1000].forEach((r) => ui.text(ctx, String(r), X(r), h - 16, { size: 10, align: "center", color: GRAU }));
				ui.text(ctx, "Tokens pro Parameter →", w - 10, h - 4, { size: 10, align: "right", color: GRAU });
				ctx.beginPath();
				pts.forEach(([r, y], i) => (i ? ctx.lineTo(X(r), Y(Math.min(y, ymax))) : ctx.moveTo(X(r), Y(Math.min(y, ymax)))));
				ctx.strokeStyle = ui.farbe;
				ctx.lineWidth = 3;
				ctx.stroke();
				const best = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
				ui.linie(ctx, X(best[0]), 10, X(best[0]), h - 28, "#23863f", 1.5, [4, 4]);
				ui.text(ctx, `Optimum ≈ ${Math.round(best[0])}`, X(best[0]) + 4, 18, { size: 10, color: "#23863f" });
				const [N, D] = nd(C, ratio);
				ctx.beginPath();
				ctx.arc(X(ratio), Y(Math.min(L(N, D), ymax)), 7, 0, 7);
				ctx.fillStyle = TINTE;
				ctx.fill();
				ui.text(ctx, "Verlust", 2, 10, { size: 10, color: GRAU });
			}
			const r = ui.reihe();
			ui.regler(r, { label: "Rechenbudget C", min: 20, max: 26.5, step: 0.1, value: logC, zeige: (v) => `10^${ui.fmt(v, 1)} FLOP`, bei: (v) => { logC = v; upd(); } });
			ui.regler(r, { label: "Tokens pro Parameter", min: 1, max: 1000, step: 1, value: ratio, bei: (v) => { ratio = v; upd(); } });
			const zahlen = ui.zahlen(host, ["Parameter N", "Trainings-Tokens D", "Verlust (Schätzung)", "Dauer auf 1000 H100"]);
			const aus = ui.aus();
			function upd() {
				const C = 10 ** logC;
				const [N, D] = nd(C, ratio);
				// 1000 GPUs, rund 1 PFLOP/s BF16 dicht, 40 % Auslastung
				const sek = C / (1000 * 0.989e15 * 0.4);
				const dauer = sek < 3600 ? `${ui.fmt(sek / 60, 0)} min` : sek < 86400 * 2 ? `${ui.fmt(sek / 3600, 1)} h` : `${ui.fmt(sek / 86400, 0)} Tage`;
				zahlen([kurz(N), kurz(D), ui.fmt(L(N, D), 3), dauer]);
				let best = [Infinity, 20];
				for (let i = 0; i <= 330; i++) {
					const rr = 10 ** (i / 100);
					const [n2, d2] = nd(C, rr);
					if (L(n2, d2) < best[0]) best = [L(n2, d2), rr];
				}
				aus.textContent = ratio < best[1] / 2.5 ? "Zu großes Modell für zu wenig Daten: Es hätte mehr lernen können, wenn du mehr Tokens und weniger Parameter genommen hättest." : ratio > best[1] * 4 ? "Kleines Modell, viele Daten: Beim Training etwas schlechter als optimal, aber im Betrieb viel billiger. So werden heute viele Modelle trainiert." : "Nah am Chinchilla-Optimum: Für dieses Budget holst du ungefähr den kleinsten Verlust heraus.";
				S.redraw();
			}
			upd();
			host.append(ui.el("p", "", "Kurve: Verlust nach der Chinchilla-Formel L = E + A/N^0,35 + B/D^0,37 (Werte aus der Nachrechnung von Besiroglu u. a., 2024), bei festem Budget C = 6·N·D. Dauer mit rund 1 PFLOP/s pro GPU und 40 % Auslastung."));
		},
	};

	// ---------- A3 · LoRA ----------
	W.lora = {
		titel: "LoRA-Rechner",
		bau(host, ui) {
			let d = 4096;
			let r = 16;
			let mrd = 8;
			const S = ui.leinwand(host, (w) => Math.min(220, w * 0.5), zeichne, "Volle Gewichtsmatrix im Vergleich zu zwei schmalen LoRA-Matrizen");
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				const s = Math.min(h - 30, w * 0.42);
				const x0 = 10;
				ctx.fillStyle = "#e8e6df";
				ctx.fillRect(x0, 10, s, s);
				ctx.strokeStyle = TINTE;
				ctx.lineWidth = 2;
				ctx.strokeRect(x0, 10, s, s);
				ui.text(ctx, `W: ${d} × ${d}`, x0 + s / 2, s + 22, { size: 11, align: "center", weight: 700 });
				ui.text(ctx, "eingefroren", x0 + s / 2, 10 + s / 2, { size: 11, align: "center", color: GRAU });
				const bx = x0 + s + 30;
				const thin = Math.max(2, (r / d) * s);
				ctx.fillStyle = ui.farbe;
				ctx.fillRect(bx, 10, thin, s);
				ui.text(ctx, "+", bx - 15, 10 + s / 2, { size: 18, align: "center", weight: 700 });
				ctx.fillRect(bx + thin + 14, 10, s, thin);
				ui.text(ctx, "B", bx + thin / 2, s + 22, { size: 11, align: "center", weight: 700 });
				ui.text(ctx, `A: ${r} × ${d}`, bx + thin + 14 + s / 2, 10 + thin + 14, { size: 11, align: "center", weight: 700 });
				ui.text(ctx, "trainiert: B·A", bx + thin + 14, s + 4, { size: 11, color: ui.farbe, weight: 700 });
			}
			const re = ui.reihe();
			ui.regler(re, { label: "Breite d", min: 9, max: 14, step: 1, value: 12, zeige: (v) => String(2 ** v), bei: (v) => { d = 2 ** v; upd(); } });
			ui.regler(re, { label: "Rang r", min: 0, max: 8, step: 1, value: 4, zeige: (v) => String(2 ** v), bei: (v) => { r = 2 ** v; upd(); } });
			ui.regler(re, { label: "Modellgröße", min: 1, max: 70, step: 1, value: mrd, zeige: (v) => `${v} Mrd.`, bei: (v) => { mrd = v; upd(); } });
			const zahlen = ui.zahlen(host, ["Voll pro Matrix", "LoRA pro Matrix", "Anteil", "Speicher Full FT", "Speicher LoRA", "Speicher QLoRA"]);
			const aus = ui.aus();
			function upd() {
				const voll = d * d;
				const lo = 2 * d * r;
				// Full FT mit Adam: Gewichte, Gradienten, zwei Momente, Master-Kopie ≈ 16 Byte pro Parameter
				const full = mrd * 16;
				const ad = 0.01; // grob 1 % trainierbare Parameter mit ihren Optimizer-Zuständen
				const loraGB = mrd * 2 + mrd * ad * 16;
				const qlora = mrd * 0.55 + mrd * ad * 16;
				zahlen([ui.tausend(voll), ui.tausend(lo), `${ui.fmt((lo / voll) * 100, 2)} %`, `≈ ${ui.fmt(full, 0)} GB`, `≈ ${ui.fmt(loraGB, 0)} GB`, `≈ ${ui.fmt(qlora, 0)} GB`]);
				aus.textContent = `Statt ${ui.tausend(voll)} Zahlen pro Matrix lernt LoRA nur ${ui.tausend(lo)}. Die Änderung B·A hat höchstens Rang ${r}, wie die Schichten-Näherung im Mathe-Heft. Beim Speicher zählen außerdem die eingefrorenen Gewichte (2 Byte bei 16 Bit, rund ein halbes Byte bei QLoRA mit 4 Bit) und Aktivierungen, die hier fehlen.`;
				S.redraw();
			}
			upd();
		},
	};

	// ---------- A4 · KV-Cache ----------
	W.kvcache = {
		titel: "Prefill, Decode und KV-Cache",
		bau(host, ui) {
			const P = 6;
			const MAXT = 10;
			let cache = true;
			let schritt = 3;
			let laeuft = 0;
			const S = ui.leinwand(host, (w) => Math.min(280, 40 + (MAXT + 1) * Math.min(22, (w - 80) / (P + MAXT))), zeichne, "Rechenarbeit pro Schritt: Prefill liest den Prompt parallel, Decode erzeugt ein Token pro Schritt");
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				const c = Math.min(22, (w - 80) / (P + MAXT));
				const L = 70;
				const top = 22;
				for (let j = 0; j < P + MAXT; j++) ui.text(ctx, j < P ? "P" : String(j - P + 1), L + j * c + c / 2, 10, { size: 9, align: "center", color: j < P ? GRAU : ui.farbe, weight: 700 });
				for (let s = 0; s <= Math.min(schritt, MAXT); s++) {
					const y = top + s * c;
					ui.text(ctx, s === 0 ? "Prefill" : `Decode ${s}`, L - 6, y + c / 2, { size: 9, align: "right", color: TINTE });
					const len = P + s;
					for (let j = 0; j < len; j++) {
						const neu = s === 0 || j === len - 1;
						const rechnet = neu || !cache;
						ctx.fillStyle = rechnet ? (s === 0 ? "#f4b08f" : ui.farbe) : "#dfe9f7";
						ctx.fillRect(L + j * c + 1, y + 1, c - 2, c - 2);
					}
				}
			}
			const r = ui.reihe();
			const bC = ui.knopf(r, "KV-Cache an", () => {
				cache = !cache;
				bC.setAttribute("aria-pressed", String(cache));
				bC.textContent = cache ? "KV-Cache an" : "KV-Cache aus";
				upd();
			}, { gedrueckt: true });
			ui.knopf(r, "Ein Token", () => { if (schritt < MAXT) schritt++; upd(); });
			const bLauf = ui.knopf(r, "Abspielen", () => {
				if (laeuft) return;
				schritt = 0;
				upd();
				if (ui.reduced) { schritt = MAXT; upd(); return; }
				laeuft = ui.takt(() => {
					schritt++;
					upd();
					if (schritt >= MAXT) { clearInterval(laeuft); laeuft = 0; }
				}, 420);
			}, { voll: true });
			bLauf.setAttribute("aria-label", "Abspielen: Prefill und zehn Decode-Schritte");
			const zahlen = ui.zahlen(host, ["Token-Berechnungen", "ohne Cache wären es", "Cache belegt"]);
			const aus = ui.aus();
			function upd() {
				let mit = 0, ohne = 0;
				for (let s = 0; s <= schritt; s++) {
					const len = P + s;
					ohne += len;
					mit += s === 0 ? P : 1;
				}
				// Beispiel: 32 Schichten, 8 KV-Köpfe, Kopfbreite 128, 16 Bit → 2·32·8·128·2 Byte = 128 KiB pro Token
				const kib = (P + schritt) * 128;
				zahlen([String(cache ? mit : ohne), String(ohne), cache ? `${ui.tausend(kib)} KiB` : "0 KiB"]);
				aus.textContent = schritt === 0 ? "Prefill: Alle Prompt-Tokens werden in einem Durchgang verarbeitet, parallel und rechenintensiv. Dabei entstehen ihre Keys und Values." : cache ? `Decode ${schritt}: Nur das neue Token wird berechnet (dunkel), Keys und Values der alten Tokens kommen aus dem Cache (hellblau). Dafür wächst der Cache um rund 128 KiB pro Token, in einem typischen 8-Mrd.-Modell.` : `Ohne Cache rechnet jeder Schritt alle ${P + schritt} Tokens neu. Der Aufwand wächst quadratisch mit der Länge.`;
				S.redraw();
			}
			upd();
		},
	};

	// ---------- A4 · Quantisierung ----------
	W.quant = {
		titel: "Gewichte runden",
		bau(host, ui) {
			let bits = 4;
			let ausreisser = false;
			let gruppen = false;
			const n = 64;
			let seed = 7;
			const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
			const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
			const basis = Array.from({ length: n }, () => gauss() * 0.4);
			const gewichte = () => basis.map((x, i) => (ausreisser && i === 37 ? 4.2 : x));
			function quant(ws) {
				const stufen = 2 ** (bits - 1) - 1;
				const g = gruppen ? 16 : n;
				const out = [];
				const skalen = [];
				for (let s = 0; s < n; s += g) {
					const block = ws.slice(s, s + g);
					const m = Math.max(...block.map(Math.abs)) || 1;
					const sk = m / stufen;
					skalen.push(sk);
					block.forEach((x) => out.push(Math.round(x / sk) * sk));
				}
				return { out, skalen };
			}
			const S = ui.leinwand(host, 220, zeichne, "64 Gewichte als Punkte, gerundet auf das Raster der gewählten Bitzahl");
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				const ws = gewichte();
				const { out, skalen } = quant(ws);
				const ymax = ausreisser ? 4.6 : 1.4;
				const X = (i) => 14 + (i + 0.5) * ((w - 28) / n);
				const Y = (v) => h / 2 - (v / ymax) * (h / 2 - 12);
				ui.linie(ctx, 10, Y(0), w - 10, Y(0), "#c9c6bc");
				// Rasterlinien der ersten Gruppe
				const g = gruppen ? 16 : n;
				const stufen = 2 ** (bits - 1) - 1;
				skalen.forEach((sk, gi) => {
					if (stufen > 40) return;
					for (let k = -stufen; k <= stufen; k++) {
						const y = Y(k * sk);
						ui.linie(ctx, X(gi * g) - 4, y, X(Math.min(n - 1, gi * g + g - 1)) + 4, y, "rgba(217,72,26,0.18)", 1);
					}
				});
				ws.forEach((x, i) => {
					ui.linie(ctx, X(i), Y(x), X(i), Y(out[i]), "#b3261e", 1.5);
					ctx.beginPath();
					ctx.arc(X(i), Y(x), 3.5, 0, 7);
					ctx.fillStyle = "#9a978e";
					ctx.fill();
					ctx.beginPath();
					ctx.arc(X(i), Y(out[i]), 3, 0, 7);
					ctx.fillStyle = TINTE;
					ctx.fill();
				});
			}
			const r = ui.reihe();
			ui.regler(r, { label: "Bits pro Gewicht", min: 2, max: 8, step: 1, value: bits, bei: (v) => { bits = v; upd(); } });
			const r2 = ui.reihe();
			const bA = ui.knopf(r2, "Ausreißer einbauen", () => {
				ausreisser = !ausreisser;
				bA.setAttribute("aria-pressed", String(ausreisser));
				upd();
			}, { gedrueckt: false });
			const bG = ui.knopf(r2, "Gruppen à 16 Gewichte", () => {
				gruppen = !gruppen;
				bG.setAttribute("aria-pressed", String(gruppen));
				upd();
			}, { gedrueckt: false });
			const zahlen = ui.zahlen(host, ["Stufen", "mittlerer Fehler", "Gewichte auf null", "70-Mrd.-Modell"]);
			const aus = ui.aus();
			function upd() {
				const ws = gewichte();
				const { out } = quant(ws);
				const fehler = ws.reduce((s, x, i) => s + Math.abs(x - out[i]), 0) / n;
				const null_ = out.filter((x, i) => x === 0 && Math.abs(ws[i]) > 0.02).length;
				const gb = (70e9 * (bits + (gruppen ? 16 / 16 : 0))) / 8 / 1e9;
				zahlen([String(2 ** bits), ui.fmt(fehler, 3), String(null_), `≈ ${ui.fmt(gb, 0)} GB`], [false, fehler > 0.08, null_ > 10, false]);
				aus.textContent = ausreisser && !gruppen ? `Ein einziger Ausreißer bestimmt die Skala für alle: Das Raster wird grob, und ${null_} Gewichte werden auf null gerundet. Genau dieses Problem lösen Gruppen und Verfahren wie AWQ.` : ausreisser && gruppen ? "Mit Gruppen hat jeder Block seine eigene Skala. Der Ausreißer verdirbt nur seine eigene Gruppe. Dafür kostet jede Gruppe eine zusätzliche Skalenzahl." : `Grau: Original, schwarz: gerundet, rot: Fehler. ${bits} Bit = ${2 ** bits} Stufen. Halb so viele Bits heißt halb so viel Speicher und halb so viele Bytes, die beim Decode gelesen werden.`;
				S.redraw();
			}
			upd();
		},
	};

	// ---------- A4 · VRAM-Rechner ----------
	W.vram = {
		titel: "GPU-Speicher-Rechner",
		bau(host, ui) {
			const MODELLE = {
				m8: { n: "8 Mrd. (32 Schichten)", p: 8, L: 32, kv: 8, hd: 128 },
				m32: { n: "32 Mrd. (64 Schichten)", p: 32, L: 64, kv: 8, hd: 128 },
				m70: { n: "70 Mrd. (80 Schichten)", p: 70, L: 80, kv: 8, hd: 128 },
			};
			const GPUS = { h100: { n: "H100 · 80 GB", gb: 80, bw: 3.35 }, h200: { n: "H200 · 141 GB", gb: 141, bw: 4.8 }, b200: { n: "B200 · 180 GB", gb: 180, bw: 8 } };
			let m = "m70", g = "h100", anzahl = 2, bits = 16, kvbits = 16, ctxK = 32, nutzer = 8;
			host.append(ui.el("p", "", "Modell"));
			ui.gruppe(ui.reihe(), Object.entries(MODELLE).map(([k, v]) => [k, v.n]), m, (v) => { m = v; upd(); });
			host.append(ui.el("p", "", "GPU"));
			ui.gruppe(ui.reihe(), Object.entries(GPUS).map(([k, v]) => [k, v.n]), g, (v) => { g = v; upd(); });
			const r = ui.reihe();
			ui.regler(r, { label: "Anzahl GPUs", min: 1, max: 8, value: anzahl, bei: (v) => { anzahl = v; upd(); } });
			ui.regler(r, { label: "Gewichte", min: 0, max: 2, value: 2, zeige: (v) => `${[4, 8, 16][v]} Bit`, bei: (v) => { bits = [4, 8, 16][v]; upd(); } });
			ui.regler(r, { label: "KV-Cache", min: 0, max: 1, value: 1, zeige: (v) => `${[8, 16][v]} Bit`, bei: (v) => { kvbits = [8, 16][v]; upd(); } });
			const r2 = ui.reihe();
			ui.regler(r2, { label: "Kontext pro Nutzer", min: 1, max: 7, value: 5, zeige: (v) => `${2 ** v}k Tokens`, bei: (v) => { ctxK = 2 ** v; upd(); } });
			ui.regler(r2, { label: "Gleichzeitige Nutzer", min: 1, max: 128, value: nutzer, bei: (v) => { nutzer = v; upd(); } });
			const S = ui.leinwand(host, 64, zeichne, "Balken: belegter GPU-Speicher, aufgeteilt in Gewichte, KV-Cache und Reserve");
			const zahlen = ui.zahlen(host, ["Gewichte", "KV-Cache pro Nutzer", "Gesamt belegt", "Max. Nutzer", "Tokens/s (1 Nutzer, max.)"]);
			const aus = ui.aus();
			let calc = {};
			function rechne() {
				const M = MODELLE[m];
				const G = GPUS[g];
				const gewGB = (M.p * 1e9 * bits) / 8 / 1e9;
				const kvTok = 2 * M.L * M.kv * M.hd * (kvbits / 8);
				const kvNutzer = (kvTok * ctxK * 1024) / 1e9;
				const frei = G.gb * anzahl * 0.9 - gewGB; // 10 % Reserve für Aktivierungen und Laufzeit
				const max = Math.max(0, Math.floor(frei / kvNutzer));
				const tps = (G.bw * anzahl * 1e12) / (gewGB * 1e9);
				return { gewGB, kvNutzer, ges: gewGB + kvNutzer * nutzer, kap: G.gb * anzahl, max, tps, kvTok };
			}
			function zeichne(ctx, w, h) {
				ctx.clearRect(0, 0, w, h);
				const c = calc;
				const sk = (w - 4) / Math.max(c.kap, c.ges);
				ctx.fillStyle = "#ecebe5";
				ctx.fillRect(2, 14, c.kap * sk, 30);
				ctx.fillStyle = "#555";
				ctx.fillRect(2, 14, c.gewGB * sk, 30);
				ctx.fillStyle = ui.farbe;
				ctx.fillRect(2 + c.gewGB * sk, 14, c.kvNutzer * nutzer * sk, 30);
				ui.linie(ctx, 2 + c.kap * sk, 6, 2 + c.kap * sk, 52, TINTE, 2);
				ui.text(ctx, `${ui.fmt(c.kap, 0)} GB vorhanden`, Math.min(w - 4, 2 + c.kap * sk), 60, { size: 10, align: "right", color: TINTE });
				ui.text(ctx, "Gewichte", 6, 7, { size: 10, color: "#555", weight: 700 });
				ui.text(ctx, "KV-Cache", 2 + c.gewGB * sk + 4, 7, { size: 10, color: ui.farbe, weight: 700 });
			}
			function upd() {
				calc = rechne();
				const c = calc;
				const passt = c.ges <= c.kap * 0.9;
				zahlen([`${ui.fmt(c.gewGB, 0)} GB`, `${ui.fmt(c.kvNutzer, 2)} GB`, `${ui.fmt(c.ges, 0)} / ${ui.fmt(c.kap, 0)} GB`, String(c.max), ui.fmt(c.tps, 0)], [c.gewGB > c.kap * 0.9, false, !passt, c.max < nutzer, false]);
				aus.textContent = c.gewGB > c.kap * 0.9 ? "Schon die Gewichte passen nicht. Mehr GPUs, weniger Bits oder ein kleineres Modell." : passt ? `Passt. Jedes Token im Kontext kostet ${ui.tausend(c.kvTok / 1024)} KiB KV-Cache. Platz wäre für bis zu ${c.max} Nutzer mit je ${ctxK}k Tokens.` : `Zu viel: ${nutzer} Nutzer mit ${ctxK}k Kontext brauchen ${ui.fmt(c.kvNutzer * nutzer, 0)} GB KV-Cache. Weniger Kontext, KV-Cache in 8 Bit oder mehr GPUs helfen. In der Praxis teilt PagedAttention den Platz dynamisch auf, weil selten alle den vollen Kontext nutzen.`;
				S.redraw();
			}
			upd();
			host.append(ui.el("p", "", "Tokens/s ist die Obergrenze für einen einzelnen Nutzer: Speicherbandbreite geteilt durch die Bytes der Gewichte, die pro Token gelesen werden. Echte Werte liegen darunter, der Gesamtdurchsatz mit vielen Nutzern weit darüber."));
		},
	};
})();
