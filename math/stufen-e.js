// Heft 4, Teil 2: Matrixkette, Jacobi-Matrix, Erwartungswert & Varianz, Overfitting & Regularisierung
(() => {
	const { C, fmt, stage, drag, pen, mark, reduced } = window.H;

	function frame(S, R) {
		const s = Math.min(S.w, S.h) / (2 * R);
		return { s, X: (x) => S.w / 2 + x * s, Y: (y) => S.h / 2 - y * s, ix: (px) => (px - S.w / 2) / s, iy: (py) => (S.h / 2 - py) / s };
	}
	function grid(ctx, F, w, h) {
		const n = Math.ceil(Math.max(w, h) / F.s / 2) + 1;
		for (let k = -n; k <= n; k++) {
			pen.line(ctx, F.X(k), 0, F.X(k), h, C.grid, 1);
			pen.line(ctx, 0, F.Y(k), w, F.Y(k), C.grid, 1);
		}
		pen.line(ctx, 0, F.Y(0), w, F.Y(0), C.gridStrong, 1.5);
		pen.line(ctx, F.X(0), 0, F.X(0), h, C.gridStrong, 1.5);
	}
	const mm = (A, B) => [
		[A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
		[A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]],
	];
	const mv = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1], M[1][0] * v[0] + M[1][1] * v[1]];
	const mtxt = (M) => `(${fmt(M[0][0])} ${fmt(M[0][1])} | ${fmt(M[1][0])} ${fmt(M[1][1])})`;
	function setPressed(sel, el) {
		document.querySelectorAll(sel).forEach((x) => x.setAttribute("aria-pressed", String(x === el)));
	}

	// ---------- Stufe 24: Matrixkette ----------
	(() => {
		const cv = document.getElementById("chainCv");
		if (!cv) return;
		const out = document.getElementById("chainOut");
		const note = document.getElementById("chainNote");
		const relB = document.getElementById("chainRelu");
		const MS = [
			[[1.6, 0], [0, 0.7]],
			[[1, 1], [0, 1]],
			[[0, -1], [1, 0]],
			[[-1, 0], [0, 1]],
		];
		const NAMEN = ["Strecken", "Scheren", "Drehen 90°", "Spiegeln"];
		let ia = 1, ib = 2, relu = false, getauscht = false;
		// ein F um den Ursprung, damit Spiegelungen und Drehungen sichtbar sind und ReLU etwas abschneidet
		const F_ = [[-0.6, -1.4], [-0.1, -1.4], [-0.1, -0.1], [0.7, -0.1], [0.7, 0.4], [-0.1, 0.4], [-0.1, 0.9], [1, 0.9], [1, 1.4], [-0.6, 1.4]];
		// Kanten fein unterteilen, damit ReLU-Knicke sauber aussehen
		const fein = [];
		F_.forEach((p, i) => {
			const q = F_[(i + 1) % F_.length];
			for (let t = 0; t < 12; t++) fein.push([p[0] + ((q[0] - p[0]) * t) / 12, p[1] + ((q[1] - p[1]) * t) / 12]);
		});
		const S = stage(cv, (w) => Math.min(w * 0.75, 380), draw);
		const F = () => frame(S, 3.2);
		const ReLU = (v) => [Math.max(0, v[0]), Math.max(0, v[1])];
		function form(ctx, f, pts, { fill, stroke, w = 2, dash } = {}) {
			ctx.save();
			ctx.beginPath();
			pts.forEach((p, i) => (i ? ctx.lineTo(f.X(p[0]), f.Y(p[1])) : ctx.moveTo(f.X(p[0]), f.Y(p[1]))));
			ctx.closePath();
			if (fill) {
				ctx.fillStyle = fill;
				ctx.fill();
			}
			if (stroke) {
				ctx.strokeStyle = stroke;
				ctx.lineWidth = w;
				if (dash) ctx.setLineDash(dash);
				ctx.stroke();
			}
			ctx.restore();
		}
		function draw(ctx, w, h) {
			ctx.clearRect(0, 0, w, h);
			const f = F();
			grid(ctx, f, w, h);
			const A = MS[ia], B = MS[ib];
			const zw = fein.map((p) => mv(A, p));
			const zw2 = relu ? zw.map(ReLU) : zw;
			const end = zw2.map((p) => mv(B, p));
			form(ctx, f, fein, { fill: "rgba(122,118,111,0.18)", stroke: C.muted, w: 1.5 });
			form(ctx, f, zw2, { stroke: C.inkSoft, w: 1.2, dash: [2, 3] });
			form(ctx, f, end, { fill: relu ? "rgba(200,53,46,0.2)" : "rgba(29,58,134,0.18)", stroke: relu ? C.red : C.ink, w: 3 });
			if (!relu) form(ctx, f, fein.map((p) => mv(mm(B, A), p)), { stroke: C.orange, w: 2, dash: [7, 6] });
			pen.mono(ctx, "Eingang", f.X(-0.6), f.Y(-1.4) + 14, { color: C.muted, align: "left" });
		}
		function update() {
			const P = mm(MS[ib], MS[ia]);
			out.textContent = relu ? "B · ReLU(A · x)" : `B·A = ${mtxt(P)}`;
			const Q = mm(MS[ia], MS[ib]);
			const gleich = P.every((r, i) => r.every((v, j) => Math.abs(v - Q[i][j]) < 1e-9));
			if (relu) note.textContent = "Mit ReLU dazwischen wird alles Negative auf null gesetzt: Die Form knickt an den Achsen. Keine einzelne Matrix kann das, darum lernen tiefe Netze mehr als eine Schicht.";
			else if (ia === ib) note.textContent = `Zweimal ${NAMEN[ia]}: Das Produkt ist A·A = ${mtxt(P)}. Die orange gestrichelte Form liegt genau auf dem Ergebnis.`;
			else note.textContent = `Erst ${NAMEN[ia]}, dann ${NAMEN[ib]}. Orange gestrichelt: die eine Matrix B·A, sie liegt genau auf dem Ergebnis. ${gleich ? "Diese beiden vertauschen: A·B = B·A." : `Andersherum gäbe es A·B = ${mtxt(Q)}, also etwas anderes.`}`;
			if (getauscht && !relu && ia !== ib && gleich) mark("24b", "Genau: Strecken und Spiegeln an derselben Achse vertauschen, weil beide Matrizen diagonal sind. Die meisten Paare tun das nicht.");
			S.redraw();
		}
		document.querySelectorAll("[data-ca]").forEach((b) => b.addEventListener("click", () => { ia = Number(b.dataset.ca); getauscht = false; setPressed("[data-ca]", b); update(); }));
		document.querySelectorAll("[data-cb]").forEach((b) => b.addEventListener("click", () => { ib = Number(b.dataset.cb); getauscht = false; setPressed("[data-cb]", b); update(); }));
		document.getElementById("chainSwap").addEventListener("click", () => {
			[ia, ib] = [ib, ia];
			getauscht = true;
			setPressed("[data-ca]", document.querySelector(`[data-ca="${ia}"]`));
			setPressed("[data-cb]", document.querySelector(`[data-cb="${ib}"]`));
			update();
		});
		relB.addEventListener("click", () => {
			relu = !relu;
			relB.setAttribute("aria-pressed", String(relu));
			update();
		});
		update();
	})();

	// ---------- Stufe 25: Jacobi-Matrix ----------
	(() => {
		const cv = document.getElementById("jacCv");
		if (!cv) return;
		const out = document.getElementById("jacOut");
		const note = document.getElementById("jacNote");
		const sE = document.getElementById("jacE");
		const f = (x, y) => [x + 0.25 * y * y, y + 0.6 * Math.sin(x)];
		const J = (x, y) => [[1, 0.5 * y], [0.6 * Math.cos(x), 1]];
		let P = [0.8, 1.2];
		const S = stage(cv, (w) => Math.min(w * 0.75, 400), draw);
		// Weltausschnitt: Bildbereich von f
		const Fr = () => frame(S, 3.4);
		function draw(ctx, w, h) {
			ctx.clearRect(0, 0, w, h);
			const F = Fr();
			// verbogenes Gitter: Bilder der Linien x = k und y = k
			for (let k = -4; k <= 4; k += 0.5) {
				[0, 1].forEach((dir) => {
					ctx.beginPath();
					for (let t = -5; t <= 5.001; t += 0.1) {
						const q = dir ? f(k, t) : f(t, k);
						t > -5 ? ctx.lineTo(F.X(q[0]), F.Y(q[1])) : ctx.moveTo(F.X(q[0]), F.Y(q[1]));
					}
					ctx.strokeStyle = k === 0 ? C.gridStrong : C.grid;
					ctx.lineWidth = k === 0 ? 1.6 : 1;
					ctx.stroke();
				});
			}
			const e = Number(sE.value) / 2;
			const fp = f(P[0], P[1]);
			// echtes Bild des Quadrats
			const rand = [];
			const N = 24;
			for (let i = 0; i < N; i++) rand.push([P[0] - e + (2 * e * i) / N, P[1] - e]);
			for (let i = 0; i < N; i++) rand.push([P[0] + e, P[1] - e + (2 * e * i) / N]);
			for (let i = 0; i < N; i++) rand.push([P[0] + e - (2 * e * i) / N, P[1] + e]);
			for (let i = 0; i < N; i++) rand.push([P[0] - e, P[1] + e - (2 * e * i) / N]);
			ctx.beginPath();
			rand.forEach((p, i) => {
				const q = f(p[0], p[1]);
				i ? ctx.lineTo(F.X(q[0]), F.Y(q[1])) : ctx.moveTo(F.X(q[0]), F.Y(q[1]));
			});
			ctx.closePath();
			ctx.fillStyle = "rgba(200,53,46,0.22)";
			ctx.fill();
			ctx.strokeStyle = C.red;
			ctx.lineWidth = 2;
			ctx.stroke();
			// lineare Näherung
			const M = J(P[0], P[1]);
			const ecken = [[-e, -e], [e, -e], [e, e], [-e, e]].map((d) => {
				const q = mv(M, d);
				return [fp[0] + q[0], fp[1] + q[1]];
			});
			ctx.save();
			ctx.beginPath();
			ecken.forEach((q, i) => (i ? ctx.lineTo(F.X(q[0]), F.Y(q[1])) : ctx.moveTo(F.X(q[0]), F.Y(q[1]))));
			ctx.closePath();
			ctx.setLineDash([6, 4]);
			ctx.strokeStyle = C.ink;
			ctx.lineWidth = 2.2;
			ctx.stroke();
			ctx.restore();
			pen.dot(ctx, F.X(fp[0]), F.Y(fp[1]), 8, C.red, "#fff");
		}
		function abweichung() {
			// größter Abstand zwischen echtem Bild und Näherung, relativ zur Quadratgröße
			const e = Number(sE.value) / 2;
			const M = J(P[0], P[1]);
			const fp = f(P[0], P[1]);
			let max = 0;
			for (const d of [[-e, -e], [e, -e], [e, e], [-e, e], [0, e], [e, 0], [0, -e], [-e, 0]]) {
				const a = f(P[0] + d[0], P[1] + d[1]);
				const q = mv(M, d);
				max = Math.max(max, Math.hypot(a[0] - fp[0] - q[0], a[1] - fp[1] - q[1]));
			}
			return max / (2 * e);
		}
		function update() {
			const M = J(P[0], P[1]);
			const det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
			document.getElementById("jacEo").textContent = fmt(Number(sE.value));
			out.textContent = `J = ${mtxt(M)} · det ${fmt(det)}`;
			const ab = abweichung();
			note.textContent = `Punkt (${fmt(P[0], 1)}, ${fmt(P[1], 1)}). Flächen werden hier um den Faktor ${fmt(det)} ${Math.abs(det) >= 1 ? "größer" : "kleiner"}${det < 0 ? " und gespiegelt" : ""}. Abweichung zwischen echtem Bild und Matrix-Näherung: ${fmt(ab * 100, 0)} % der Quadratgröße. ${ab < 0.03 ? "Praktisch deckungsgleich: Im Kleinen ist f eine Matrix." : "Mach das Quadrat kleiner."}`;
			S.redraw();
		}
		const greif = (p) => {
			const F = Fr();
			// Punkt im Urbild suchen, dessen Bild unter dem Finger liegt (ein paar Newton-Schritte)
			const ziel = [F.ix(p.x), F.iy(p.y)];
			let q = P.slice();
			for (let i = 0; i < 20; i++) {
				const r = f(q[0], q[1]);
				const M = J(q[0], q[1]);
				const d = M[0][0] * M[1][1] - M[0][1] * M[1][0];
				if (Math.abs(d) < 1e-6) break;
				const dx = ziel[0] - r[0], dy = ziel[1] - r[1];
				q = [q[0] + (M[1][1] * dx - M[0][1] * dy) / d, q[1] + (-M[1][0] * dx + M[0][0] * dy) / d];
				q = q.map((v) => Math.max(-2.6, Math.min(2.6, v)));
			}
			P = q;
			update();
		};
		drag(cv, { down: (p) => greif(p), move: (p) => greif(p) });
		cv.tabIndex = 0;
		cv.addEventListener("keydown", (e) => {
			const d = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
			if (!d) return;
			e.preventDefault();
			P = [Math.max(-2.6, Math.min(2.6, P[0] + d[0])), Math.max(-2.6, Math.min(2.6, P[1] + d[1]))];
			update();
		});
		sE.addEventListener("input", update);
		update();
	})();

	// ---------- Stufe 26: Erwartungswert, Varianz, zentraler Grenzwertsatz ----------
	(() => {
		const cv = document.getElementById("cltCv");
		if (!cv) return;
		const out = document.getElementById("cltOut");
		const note = document.getElementById("cltNote");
		const sN = document.getElementById("cltN");
		const go = document.getElementById("cltGo");
		const P = { fair: [1, 1, 1, 1, 1, 1].map((x) => x / 6), schief: [0.1, 0.1, 0.1, 0.1, 0.1, 0.5] };
		let art = "fair";
		let werte = [];
		let anim = 0;
		const S = stage(cv, (w) => Math.min(w * 0.55, 300), draw);
		const einzel = () => {
			const p = P[art];
			const mu = p.reduce((a, q, i) => a + q * (i + 1), 0);
			const v = p.reduce((a, q, i) => a + q * (i + 1 - mu) ** 2, 0);
			return { mu, v };
		};
		function wurf() {
			const p = P[art];
			const n = Number(sN.value);
			let s = 0;
			for (let k = 0; k < n; k++) {
				let r = Math.random(), i = 0;
				while (r > p[i] && i < 5) r -= p[i++];
				s += i + 1;
			}
			return s;
		}
		function draw(ctx, w, h) {
			ctx.clearRect(0, 0, w, h);
			const n = Number(sN.value);
			const lo = n, hi = 6 * n, bins = hi - lo + 1;
			const L = 8, R = w - 8, top = 14, bot = h - 22;
			const B = (R - L) / bins;
			const zaehl = Array(bins).fill(0);
			werte.forEach((v) => zaehl[v - lo]++);
			const { mu, v } = einzel();
			const M = n * mu, sd = Math.sqrt(n * v);
			const dichte = (x) => Math.exp(-((x - M) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
			const maxD = Math.max(...zaehl.map((z) => z / Math.max(1, werte.length)), n === 1 ? Math.max(...P[art]) : dichte(M));
			const Y = (q) => bot - (q / (maxD * 1.1)) * (bot - top);
			zaehl.forEach((z, i) => {
				const q = z / Math.max(1, werte.length);
				ctx.fillStyle = "rgba(29,58,134,0.55)";
				ctx.fillRect(L + i * B + B * 0.08, Y(q), Math.max(1, B * 0.84), bot - Y(q));
			});
			if (n > 1) {
				ctx.beginPath();
				for (let x = lo - 0.5; x <= hi + 0.5; x += 0.1) {
					const px = L + (x - lo + 0.5) * B;
					x === lo - 0.5 ? ctx.moveTo(px, Y(dichte(x))) : ctx.lineTo(px, Y(dichte(x)));
				}
				ctx.strokeStyle = C.red;
				ctx.lineWidth = 2.2;
				ctx.stroke();
			}
			// Erwartungswert markieren
			const xm = L + (M - lo + 0.5) * B;
			pen.line(ctx, xm, top, xm, bot, C.orange, 2, [5, 4]);
			pen.mono(ctx, `E = ${fmt(M, 2)}`, Math.min(xm + 6, R - 70), top + 4, { align: "left", color: C.orange, weight: 700 });
			pen.line(ctx, L, bot, R, bot, C.muted, 1);
			const schritt = Math.max(1, Math.ceil(bins / 12));
			for (let i = 0; i < bins; i += schritt) pen.mono(ctx, String(lo + i), L + i * B + B / 2, bot + 11, { size: 10, color: C.muted });
		}
		function update() {
			const n = Number(sN.value);
			document.getElementById("cltNo").textContent = String(n);
			const { mu, v } = einzel();
			const M = n * mu, Var = n * v;
			const m = werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : 0;
			const sv = werte.length > 1 ? werte.reduce((a, b) => a + (b - m) ** 2, 0) / (werte.length - 1) : 0;
			out.textContent = `Theorie: E = ${fmt(M, 2)}, σ = ${fmt(Math.sqrt(Var), 2)}`;
			note.textContent = werte.length
				? `${werte.length} Würfe. Gemessen: Mittelwert ${fmt(m, 2)}, Standardabweichung ${fmt(Math.sqrt(sv), 2)}. Ein Würfel: E = ${fmt(mu, 2)}, Varianz ${fmt(v, 2)}. ${n} Würfel: Varianz ${fmt(n, 0)} · ${fmt(v, 2)} = ${fmt(Var, 2)}. ${n >= 5 ? "Die Balken folgen schon der Glocke." : n === 1 ? (art === "fair" ? "Ein Würfel allein ist flach." : "Ein gezinkter Würfel allein ist schief.") : "Noch nicht ganz glockig, nimm mehr Würfel."}`
				: "Wirf, um die Verteilung zu sehen.";
			S.redraw();
		}
		function werfen() {
			cancelAnimationFrame(anim);
			werte = [];
			if (reduced) {
				for (let i = 0; i < 1000; i++) werte.push(wurf());
				update();
				return;
			}
			const tick = () => {
				for (let i = 0; i < 40 && werte.length < 1000; i++) werte.push(wurf());
				update();
				if (werte.length < 1000) anim = requestAnimationFrame(tick);
			};
			tick();
		}
		sN.addEventListener("input", () => { werte = []; cancelAnimationFrame(anim); update(); });
		go.addEventListener("click", werfen);
		document.querySelectorAll("[data-clt]").forEach((b) => b.addEventListener("click", () => { art = b.dataset.clt; setPressed("[data-clt]", b); werte = []; cancelAnimationFrame(anim); update(); }));
		update();
	})();

	// ---------- Stufe 27: Overfitting, Regularisierung, Cross-Validation ----------
	(() => {
		const cv = document.getElementById("fitCv");
		if (!cv) return;
		const out = document.getElementById("fitOut");
		const note = document.getElementById("fitNote");
		const sD = document.getElementById("fitD");
		const sL = document.getElementById("fitL");
		const LAMS = [0, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 0.1, 1, 10];
		const wahr = (x) => Math.sin(2.4 * x) + 0.3 * x;
		let seed = 5;
		const rnd = () => {
			seed = (seed * 1664525 + 1013904223) >>> 0;
			return seed / 4294967296;
		};
		const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
		let train = [], val = [];
		function daten() {
			train = Array.from({ length: 12 }, (_, i) => {
				const x = -1 + (2 * (i + 0.2 + 0.6 * rnd())) / 12;
				return [x, wahr(x) + 0.28 * gauss()];
			});
			val = Array.from({ length: 40 }, () => {
				const x = -1 + 2 * rnd();
				return [x, wahr(x) + 0.28 * gauss()];
			});
		}
		// Ridge-Regression mit Polynom-Merkmalen, gelöst per Gauß-Elimination
		function fit(pts, d, lam) {
			const n = d + 1;
			const A = Array.from({ length: n }, () => Array(n + 1).fill(0));
			pts.forEach(([x, y]) => {
				const phi = Array.from({ length: n }, (_, k) => x ** k);
				for (let i = 0; i < n; i++) {
					for (let j = 0; j < n; j++) A[i][j] += phi[i] * phi[j];
					A[i][n] += phi[i] * y;
				}
			});
			for (let i = 1; i < n; i++) A[i][i] += lam * pts.length;
			for (let i = 0; i < n; i++) A[i][i] += 1e-12;
			for (let c = 0; c < n; c++) {
				let p = c;
				for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
				[A[c], A[p]] = [A[p], A[c]];
				for (let r = 0; r < n; r++) {
					if (r === c || !A[c][c]) continue;
					const k = A[r][c] / A[c][c];
					for (let j = c; j <= n; j++) A[r][j] -= k * A[c][j];
				}
			}
			const w = A.map((row, i) => row[n] / row[i]);
			return (x) => w.reduce((s, wi, k) => s + wi * x ** k, 0);
		}
		const ef = (e) => (e >= 100 ? "über 100" : fmt(e, 3));
		const mse = (g, pts) => pts.reduce((s, [x, y]) => s + (g(x) - y) ** 2, 0) / pts.length;
		function cvFehler(d, lam) {
			let s = 0;
			for (let k = 0; k < 4; k++) {
				const tr = train.filter((_, i) => i % 4 !== k);
				const te = train.filter((_, i) => i % 4 === k);
				s += mse(fit(tr, d, lam), te);
			}
			return s / 4;
		}
		let kurven = null;
		function rechne() {
			const lam = LAMS[Number(sL.value)];
			kurven = { tr: [], va: [], cv: [] };
			for (let d = 0; d <= 11; d++) {
				const g = fit(train, d, lam);
				kurven.tr.push(mse(g, train));
				kurven.va.push(mse(g, val));
				kurven.cv.push(cvFehler(d, lam));
			}
			let best0 = Infinity;
			for (let d = 0; d <= 11; d++) best0 = Math.min(best0, mse(fit(train, d, 0), val));
			kurven.best0 = best0;
		}
		const S = stage(cv, (w) => (w < 560 ? Math.min(w * 1.25, 520) : Math.min(w * 0.48, 360)), draw);
		function draw(ctx, w, h) {
			ctx.clearRect(0, 0, w, h);
			const schmal = w < 560;
			const d = Number(sD.value), lam = LAMS[Number(sL.value)];
			// links bzw. oben: Daten und Kurve
			const b1 = schmal ? { x: 0, y: 0, w, h: h * 0.58 } : { x: 0, y: 0, w: w * 0.56, h };
			const b2 = schmal ? { x: 0, y: h * 0.6, w, h: h * 0.4 } : { x: w * 0.6, y: 0, w: w * 0.4, h };
			const X = (x) => b1.x + 10 + ((x + 1.05) / 2.1) * (b1.w - 20);
			const Y = (y) => b1.y + b1.h / 2 - (y / 2.6) * (b1.h / 2 - 10);
			pen.line(ctx, b1.x + 6, Y(0), b1.x + b1.w - 6, Y(0), C.gridStrong, 1);
			ctx.save();
			ctx.beginPath();
			ctx.rect(b1.x, b1.y, b1.w, b1.h);
			ctx.clip();
			ctx.beginPath();
			for (let x = -1.05; x <= 1.05; x += 0.01) (x === -1.05 ? ctx.moveTo : ctx.lineTo).call(ctx, X(x), Y(wahr(x)));
			ctx.strokeStyle = "rgba(34,120,62,0.5)";
			ctx.lineWidth = 2;
			ctx.setLineDash([4, 4]);
			ctx.stroke();
			ctx.setLineDash([]);
			const g = fit(train, d, lam);
			ctx.beginPath();
			for (let x = -1.05; x <= 1.05; x += 0.005) {
				const y = Math.max(-9, Math.min(9, g(x)));
				x === -1.05 ? ctx.moveTo(X(x), Y(y)) : ctx.lineTo(X(x), Y(y));
			}
			ctx.strokeStyle = C.red;
			ctx.lineWidth = 2.6;
			ctx.stroke();
			ctx.restore();
			val.forEach(([x, y]) => pen.dot(ctx, X(x), Y(y), 3.2, "rgba(29,58,134,0.3)"));
			train.forEach(([x, y]) => pen.dot(ctx, X(x), Y(y), 5, C.ink, "#fff"));
			// Fehlerkurven (log)
			const L = b2.x + 30, R = b2.x + b2.w - 8, T = b2.y + 16, Bo = b2.y + b2.h - 22;
			const lo = -3, hi = 1;
			const Xd = (k) => L + (k / 11) * (R - L);
			const Ye = (e) => Bo - ((Math.log10(Math.max(e, 1e-3)) - lo) / (hi - lo)) * (Bo - T);
			[0.01, 0.1, 1].forEach((e) => {
				pen.line(ctx, L, Ye(e), R, Ye(e), C.grid, 1);
				pen.mono(ctx, fmt(e, 2), L - 4, Ye(e), { size: 9, align: "right", color: C.muted });
			});
			[[kurven.tr, C.ink, "Training"], [kurven.va, C.red, "Validierung"], [kurven.cv, C.orange, "Cross-Val."]].forEach(([arr, col, name], j) => {
				ctx.beginPath();
				arr.forEach((e, k) => (k ? ctx.lineTo(Xd(k), Ye(Math.min(e, 10))) : ctx.moveTo(Xd(k), Ye(Math.min(e, 10)))));
				ctx.strokeStyle = col;
				ctx.lineWidth = j === 0 ? 2 : 2.4;
				if (j === 2) ctx.setLineDash([5, 3]);
				ctx.stroke();
				ctx.setLineDash([]);
				pen.mono(ctx, name, L + 4 + j * ((R - L) / 3), T - 8, { size: 10, align: "left", color: col, weight: 700 });
			});
			pen.line(ctx, Xd(d), T, Xd(d), Bo, C.muted, 1.5, [3, 3]);
			for (let k = 0; k <= 11; k += schmal ? 1 : 1) pen.mono(ctx, String(k), Xd(k), Bo + 11, { size: 9, color: k === d ? C.text : C.muted, weight: k === d ? 700 : 400 });
		}
		function update(neu) {
			if (neu || !kurven) rechne();
			const d = Number(sD.value), li = Number(sL.value);
			document.getElementById("fitDo").textContent = String(d);
			document.getElementById("fitLo").textContent = li ? `10^${Math.round(Math.log10(LAMS[li]))}`.replace("-", "−") : "0";
			const tr = kurven.tr[d], va = kurven.va[d], cvE = kurven.cv[d];
			out.textContent = `Trainingsfehler ${ef(tr)} · Validierung ${ef(va)}`;
			let t;
			if (d <= 1) t = "Underfitting: Die Gerade ist zu steif für die Welle. Beide Fehler sind hoch.";
			else if (va > kurven.best0 * 1.6 && tr < va / 3) t = "Overfitting: Die Kurve schlängelt sich durch die Trainingspunkte, dazwischen schießt sie weit daneben. Trainingsfehler winzig, Validierung schlecht.";
			else t = "Gute Balance: Die Kurve folgt dem Muster, nicht dem Rauschen.";
			t += ` Cross-Validation schätzt ${ef(cvE)}, nur mit den 12 Trainingspunkten.`;
			if (li && d >= 8) t += " λ zieht die Koeffizienten klein und glättet die Kurve, obwohl der Grad hoch ist.";
			note.textContent = t;
			if (d >= 10 && li > 0 && va <= kurven.best0 * 1.2) mark("27b", "Genau: Regularisierung macht auch ein zu großes Modell wieder brauchbar. So arbeiten große Netze: viele Parameter, aber gezähmt.");
			S.redraw();
		}
		sD.addEventListener("input", () => update(false));
		sL.addEventListener("input", () => update(true));
		document.getElementById("fitNeu").addEventListener("click", () => {
			daten();
			update(true);
		});
		daten();
		update(true);
	})();
})();
