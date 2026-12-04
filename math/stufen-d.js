// Heft 4: Mathe für KI. Skalarprodukt, Eigenvektoren, SVD, Kettenregel, Gradientenabstieg, Bayes,
// Maximum Likelihood, Entropie
(() => {
	const { C, fmt, stage, drag, pen, mark, feedback, reduced } = window.H;

	// Gitter im Weltkoordinatensystem (gleicher Maßstab in x und y)
	function worldFrame(S, R) {
		const s = Math.min(S.w, S.h) / (2 * R);
		return { s, X: (x) => S.w / 2 + x * s, Y: (y) => S.h / 2 - y * s, ix: (px) => (px - S.w / 2) / s, iy: (py) => (S.h / 2 - py) / s };
	}
	function worldGrid(ctx, F, w, h) {
		const n = Math.ceil(Math.max(w, h) / F.s / 2) + 1;
		for (let k = -n; k <= n; k++) {
			pen.line(ctx, F.X(k), 0, F.X(k), h, C.grid, 1);
			pen.line(ctx, 0, F.Y(k), w, F.Y(k), C.grid, 1);
		}
		pen.line(ctx, 0, F.Y(0), w, F.Y(0), C.gridStrong, 1.5);
		pen.line(ctx, F.X(0), 0, F.X(0), h, C.gridStrong, 1.5);
	}

	// ---------- Stufe 16: Skalarprodukt ----------
	(() => {
		const cv = document.getElementById("dotCv");
		if (!cv) return;
		const out = document.getElementById("dotOut");
		const note = document.getElementById("dotNote");
		let A = [3, 1];
		let B = [1, 3];
		let grab = null;
		let viaButton = false;
		const S = stage(cv, (w) => Math.min(w * 0.75, 380), draw);
		const F = () => worldFrame(S, 4.6);
		const dot = () => A[0] * B[0] + A[1] * B[1];
		const len = (v) => Math.hypot(v[0], v[1]);

		function draw(ctx, w, h) {
			ctx.clearRect(0, 0, w, h);
			const f = F();
			worldGrid(ctx, f, w, h);
			const la = len(A);
			if (la > 0) {
				// Schatten von B auf A
				const t = dot() / (la * la);
				const P = [A[0] * t, A[1] * t];
				ctx.save();
				ctx.globalAlpha = 0.85;
				pen.line(ctx, f.X(0), f.Y(0), f.X(P[0]), f.Y(P[1]), C.hl, 12);
				ctx.restore();
				pen.line(ctx, f.X(B[0]), f.Y(B[1]), f.X(P[0]), f.Y(P[1]), C.muted, 1.5, [4, 4]);
				// Verlängerung von A als Linie
				pen.line(ctx, f.X(-A[0] * 3), f.Y(-A[1] * 3), f.X(A[0] * 3), f.Y(A[1] * 3), "rgba(200,53,46,0.25)", 1);
			}
			// Winkelbogen
			if (la > 0 && len(B) > 0) {
				const a1 = Math.atan2(A[1], A[0]);
				let a2 = Math.atan2(B[1], B[0]);
				let d = a2 - a1;
				while (d > Math.PI) d -= 2 * Math.PI;
				while (d < -Math.PI) d += 2 * Math.PI;
				ctx.save();
				ctx.strokeStyle = C.orange;
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.arc(f.X(0), f.Y(0), 26, -a1, -(a1 + d), d > 0);
				ctx.stroke();
				ctx.restore();
				pen.text(ctx, "θ", f.X(0) + 38 * Math.cos(a1 + d / 2), f.Y(0) - 38 * Math.sin(a1 + d / 2), { size: 20, color: C.orange });
			}
			pen.arrow(ctx, f.X(0), f.Y(0), f.X(A[0]), f.Y(A[1]), C.red, 3.5);
			pen.arrow(ctx, f.X(0), f.Y(0), f.X(B[0]), f.Y(B[1]), C.ink, 3.5);
			pen.dot(ctx, f.X(A[0]), f.Y(A[1]), 9, C.red, "#fff");
			pen.dot(ctx, f.X(B[0]), f.Y(B[1]), 9, C.ink, "#fff");
			pen.text(ctx, "a", f.X(A[0]) + 14, f.Y(A[1]) - 12, { size: 24, color: C.red });
			pen.text(ctx, "b", f.X(B[0]) + 14, f.Y(B[1]) - 12, { size: 24, color: C.ink });
		}

		function update() {
			const la = len(A);
			const lb = len(B);
			const d = dot();
			const cos = la && lb ? d / (la * lb) : 0;
			out.textContent = `‖a‖ = ${fmt(la)} · ‖b‖ = ${fmt(lb)} · a·b = ${fmt(d)} · cos θ = ${fmt(cos)}`;
			const word = cos > 0.95 ? "fast gleiche Richtung: sehr ähnlich" : cos > 0.3 ? "grob in dieselbe Richtung" : cos > -0.3 ? "fast senkrecht: haben nichts miteinander zu tun" : cos > -0.95 ? "eher entgegengesetzt" : "genau entgegen";
			note.textContent = `a = (${fmt(A[0])}, ${fmt(A[1])}), b = (${fmt(B[0])}, ${fmt(B[1])}). a·b = ${fmt(A[0])}·${fmt(B[0])} + ${fmt(A[1])}·${fmt(B[1])} = ${fmt(d)}. Kosinus ${fmt(cos)}: ${word}.`;
			S.redraw();
			if (!viaButton && la >= 2 && lb >= 2 && Math.abs(d) < 1e-9) mark("16b", "Skalarprodukt 0: Die Pfeile stehen senkrecht, b wirft keinen Schatten auf a.");
		}

		drag(cv, {
			down: (p) => {
				const f = F();
				const dA = Math.hypot(p.x - f.X(A[0]), p.y - f.Y(A[1]));
				const dB = Math.hypot(p.x - f.X(B[0]), p.y - f.Y(B[1]));
				if (Math.min(dA, dB) > 34) return false;
				grab = dA <= dB ? "A" : "B";
				viaButton = false;
			},
			move: (p) => {
				const f = F();
				const v = [f.ix(p.x), f.iy(p.y)].map((q) => Math.max(-4, Math.min(4, Math.round(q * 2) / 2)));
				if (grab === "A") A = v;
				else B = v;
				update();
			},
		});
		const P = { same: [[3, 1], [1.5, 0.5]], perp: [[3, 1], [-1, 3]], opp: [[3, 1], [-3, -1]] };
		document.querySelectorAll("[data-dot]").forEach((b) =>
			b.addEventListener("click", () => {
				[A, B] = P[b.dataset.dot].map((v) => [...v]);
				viaButton = true;
				update();
			})
		);
		update();
	})();

	// ---------- Stufe 17: Eigenvektoren ----------
	(() => {
		const cv = document.getElementById("eigCv");
		if (!cv) return;
		const out = document.getElementById("eigOut");
		const note = document.getElementById("eigNote");
		const c30 = Math.cos(Math.PI / 6);
		const s30 = Math.sin(Math.PI / 6);
		const MS = [
			[[2, 1], [1, 2]],
			[[3, 0], [1, 1]],
			[[c30, -s30], [s30, c30]],
		];
		let mi = 0;
		let phi = 0.35;
		const found = new Set();
		const S = stage(cv, (w) => Math.min(w * 0.8, 400), draw);
		const F = () => worldFrame(S, 3.6);
		const M = () => MS[mi];
		const apply = (v) => [M()[0][0] * v[0] + M()[0][1] * v[1], M()[1][0] * v[0] + M()[1][1] * v[1]];

		// Eigenrichtungen einer 2×2-Matrix (Winkel modulo π), leer bei Drehung
		function eigen() {
			const [[a, b], [c, d]] = M();
			const tr = a + d;
			const det = a * d - b * c;
			const disc = (tr * tr) / 4 - det;
			if (disc < -1e-12) return [];
			const r = Math.sqrt(Math.max(0, disc));
			return [tr / 2 + r, tr / 2 - r].map((l) => {
				let v;
				if (Math.abs(b) > 1e-12) v = [b, l - a];
				else if (Math.abs(c) > 1e-12) v = [l - d, c];
				else v = Math.abs(l - a) < 1e-12 ? [1, 0] : [0, 1];
				let ang = Math.atan2(v[1], v[0]);
				if (ang < 0) ang += Math.PI;
				if (ang >= Math.PI - 1e-9) ang -= Math.PI;
				return { l, ang };
			});
		}
		const angDiff = (a, b) => {
			let d = Math.abs(a - b) % Math.PI;
			return Math.min(d, Math.PI - d);
		};

		function draw(ctx, w, h) {
			ctx.clearRect(0, 0, w, h);
			const f = F();
			worldGrid(ctx, f, w, h);
			// Bild des Einheitskreises
			ctx.save();
			ctx.beginPath();
			for (let i = 0; i <= 96; i++) {
				const t = (i / 96) * Math.PI * 2;
				const q = apply([Math.cos(t), Math.sin(t)]);
				i ? ctx.lineTo(f.X(q[0]), f.Y(q[1])) : ctx.moveTo(f.X(q[0]), f.Y(q[1]));
			}
			ctx.fillStyle = "rgba(143,177,255,0.14)";
			ctx.fill();
			ctx.restore();
			ctx.save();
			ctx.setLineDash([4, 5]);
			ctx.strokeStyle = C.muted;
			ctx.beginPath();
			ctx.arc(f.X(0), f.Y(0), f.s, 0, Math.PI * 2);
			ctx.stroke();
			ctx.restore();
			// gefundene Eigenrichtungen
			eigen().forEach((e, i) => {
				if (!found.has(`${mi}-${i}`)) return;
				const L = 6;
				pen.line(ctx, f.X(-L * Math.cos(e.ang)), f.Y(-L * Math.sin(e.ang)), f.X(L * Math.cos(e.ang)), f.Y(L * Math.sin(e.ang)), "rgba(34,120,62,0.55)", 3);
				pen.mono(ctx, `λ = ${fmt(e.l)}`, f.X(2.9 * Math.cos(e.ang)) + 8, f.Y(2.9 * Math.sin(e.ang)) - 12, { size: 12, weight: 700, color: C.green, align: "left" });
			});
			const v = [Math.cos(phi), Math.sin(phi)];
			const Av = apply(v);
			pen.line(ctx, f.X(-6 * v[0]), f.Y(-6 * v[1]), f.X(6 * v[0]), f.Y(6 * v[1]), "rgba(200,53,46,0.3)", 1, [5, 5]);
			pen.arrow(ctx, f.X(0), f.Y(0), f.X(Av[0]), f.Y(Av[1]), C.ink, 3.5);
			pen.arrow(ctx, f.X(0), f.Y(0), f.X(v[0]), f.Y(v[1]), C.red, 3.5);
			pen.dot(ctx, f.X(v[0]), f.Y(v[1]), 9, C.red, "#fff");
			pen.text(ctx, "v", f.X(v[0] * 1.25), f.Y(v[1] * 1.25) - 4, { size: 24, color: C.red });
			pen.text(ctx, "A·v", f.X(Av[0]) + 18, f.Y(Av[1]) - 12, { size: 22, color: C.ink });
		}

		function update(snap) {
			const ev = eigen();
			if (snap) ev.forEach((e) => {
				if (angDiff(phi, e.ang) < (2.5 * Math.PI) / 180) phi = Math.round((phi - e.ang) / Math.PI) * Math.PI + e.ang;
			});
			const v = [Math.cos(phi), Math.sin(phi)];
			const Av = apply(v);
			const cross = v[0] * Av[1] - v[1] * Av[0];
			const lAv = Math.hypot(Av[0], Av[1]);
			const off = (Math.asin(Math.max(-1, Math.min(1, cross / lAv))) * 180) / Math.PI;
			const hit = ev.findIndex((e) => angDiff(phi, e.ang) < 1e-6);
			if (hit >= 0) found.add(`${mi}-${hit}`);
			const deg = ((((phi * 180) / Math.PI) % 360) + 360) % 360;
			out.textContent = `v bei ${Math.round(deg)}° · A·v um ${fmt(Math.abs(off), 0)}° verdreht`;
			if (!ev.length) note.textContent = "Bei einer Drehung bleibt kein Pfeil auf seiner Linie. Diese Matrix hat keine (reellen) Eigenvektoren.";
			else if (hit >= 0) note.textContent = `Treffer! A·v liegt auf derselben Linie wie v und ist ${fmt(ev[hit].l)}-mal so lang. Eigenwert λ = ${fmt(ev[hit].l)}.`;
			else note.textContent = `Gefunden: ${ev.filter((_, i) => found.has(`${mi}-${i}`)).length} von ${ev.length} Eigenrichtungen. Dreh v (ziehen oder Pfeiltasten), bis A·v auf der gestrichelten Linie liegt.`;
			S.redraw();
			if (found.has("0-0") && found.has("0-1")) mark("17a", "Beide gefunden: Die Diagonale wird um 3 gestreckt, die Gegendiagonale bleibt, wie sie ist (λ = 1).");
		}

		cv.tabIndex = 0;
		drag(cv, {
			down: (p) => {
				const f = F();
				phi = Math.atan2(f.iy(p.y), f.ix(p.x));
				update(true);
			},
			move: (p) => {
				const f = F();
				phi = Math.atan2(f.iy(p.y), f.ix(p.x));
				update(true);
			},
		});
		cv.addEventListener("keydown", (e) => {
			if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
			e.preventDefault();
			phi += ((e.key === "ArrowLeft" || e.key === "ArrowUp" ? 1 : -1) * Math.PI) / 180;
			update(true);
		});
		document.querySelectorAll("[data-eig]").forEach((b) =>
			b.addEventListener("click", () => {
				mi = Number(b.dataset.eig);
				document.querySelectorAll("[data-eig]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
				update(false);
			})
		);
		update(false);
	})();

	// ---------- Stufe 18: SVD ----------
	(() => {
		const cv = document.getElementById("svdCv");
		if (!cv) return;
		const out = document.getElementById("svdOut");
		const note = document.getElementById("svdNote");
		const slider = document.getElementById("svdK");
		const kOut = document.getElementById("svdKo");
		const N = 32;
		let pic = 0;
		let img = [];
		let svd = null;

		// Bilder als Graustufen 0 (weiß) bis 1 (Tinte)
		function paint(i) {
			const c = document.createElement("canvas");
			c.width = c.height = N;
			const x = c.getContext("2d");
			x.fillStyle = "#fff";
			x.fillRect(0, 0, N, N);
			x.fillStyle = "#000";
			x.strokeStyle = "#000";
			if (i === 0) {
				// Haus mit Sonne
				x.fillRect(6, 16, 16, 13);
				x.beginPath();
				x.moveTo(4, 17);
				x.lineTo(14, 7);
				x.lineTo(24, 17);
				x.fill();
				x.fillStyle = "#fff";
				x.fillRect(12, 21, 4, 8);
				x.fillRect(8, 19, 3, 3);
				x.fillRect(17, 19, 3, 3);
				x.fillStyle = "#555";
				x.beginPath();
				x.arc(26, 6, 4, 0, Math.PI * 2);
				x.fill();
				x.fillStyle = "#999";
				x.fillRect(0, 29, N, 3);
			} else if (i === 1) {
				// Gesicht
				x.lineWidth = 2.5;
				x.beginPath();
				x.arc(16, 16, 12, 0, Math.PI * 2);
				x.stroke();
				x.beginPath();
				x.arc(11, 13, 2.2, 0, Math.PI * 2);
				x.arc(21, 13, 2.2, 0, Math.PI * 2);
				x.fill();
				x.beginPath();
				x.arc(16, 17, 6.5, 0.2, Math.PI - 0.2);
				x.stroke();
			} else {
				// Schriftzug KI
				x.font = "bold 24px sans-serif";
				x.textAlign = "center";
				x.textBaseline = "middle";
				x.fillText("KI", 16, 17);
			}
			const d = x.getImageData(0, 0, N, N).data;
			return Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, cc) => 1 - d[(r * N + cc) * 4] / 255));
		}

		// Jacobi-Verfahren für symmetrische Matrizen: Eigenwerte und Eigenvektoren (Spalten von V)
		function jacobi(A0) {
			const n = A0.length;
			const A = A0.map((r) => r.slice());
			const V = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
			for (let sweep = 0; sweep < 60; sweep++) {
				let off = 0;
				for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] * A[p][q];
				if (off < 1e-18) break;
				for (let p = 0; p < n; p++)
					for (let q = p + 1; q < n; q++) {
						if (Math.abs(A[p][q]) < 1e-15) continue;
						const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
						const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
						const c = 1 / Math.sqrt(t * t + 1);
						const s = t * c;
						for (let k = 0; k < n; k++) {
							const akp = A[k][p];
							const akq = A[k][q];
							A[k][p] = c * akp - s * akq;
							A[k][q] = s * akp + c * akq;
						}
						for (let k = 0; k < n; k++) {
							const apk = A[p][k];
							const aqk = A[q][k];
							A[p][k] = c * apk - s * aqk;
							A[q][k] = s * apk + c * aqk;
						}
						for (let k = 0; k < n; k++) {
							const vkp = V[k][p];
							const vkq = V[k][q];
							V[k][p] = c * vkp - s * vkq;
							V[k][q] = s * vkp + c * vkq;
						}
					}
			}
			return { vals: A.map((r, i) => r[i]), V };
		}

		function decompose(M) {
			const n = M.length;
			const MtM = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => {
				let s = 0;
				for (let k = 0; k < n; k++) s += M[k][i] * M[k][j];
				return s;
			}));
			const { vals, V } = jacobi(MtM);
			const order = vals.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
			return order.map(([lam, i]) => {
				const sigma = Math.sqrt(Math.max(0, lam));
				const v = V.map((r) => r[i]);
				const u = M.map((row) => (sigma > 1e-9 ? row.reduce((s, x, k) => s + x * v[k], 0) / sigma : 0));
				return { sigma, u, v };
			});
		}

		function approx(k) {
			const R = Array.from({ length: N }, () => new Array(N).fill(0));
			for (let l = 0; l < k; l++) {
				const { sigma, u, v } = svd[l];
				for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) R[i][j] += sigma * u[i] * v[j];
			}
			return R;
		}

		const S = stage(cv, (w) => {
			const s = Math.min(210, (w - 24) / 2);
			return Math.round(s + 120);
		}, draw);

		function drawImg(ctx, M, x0, y0, s, title) {
			const px = s / N;
			for (let i = 0; i < N; i++)
				for (let j = 0; j < N; j++) {
					const g = Math.round(255 * (1 - Math.max(0, Math.min(1, M[i][j]))));
					ctx.fillStyle = `rgb(${g},${g},${Math.min(255, g + 10)})`;
					ctx.fillRect(x0 + j * px, y0 + i * px, px + 0.5, px + 0.5);
				}
			ctx.strokeStyle = C.ink;
			ctx.lineWidth = 2;
			ctx.strokeRect(x0, y0, s, s);
			pen.mono(ctx, title, x0 + s / 2, y0 + s + 14, { size: 11, weight: 700 });
		}

		function draw(ctx, w, h) {
			ctx.clearRect(0, 0, w, h);
			if (!svd) return;
			const k = Number(slider.value);
			const s = Math.min(210, (w - 24) / 2);
			const x0 = (w - 2 * s - 24) / 2;
			drawImg(ctx, img, x0, 4, s, "Original");
			drawImg(ctx, approx(k), x0 + s + 24, 4, s, `Rang ${k}`);
			// Singulärwerte
			const top = s + 34;
			const bh = h - top - 18;
			const bw = (w - 20) / N;
			const max = svd[0].sigma;
			svd.forEach((l, i) => {
				const hh = (l.sigma / max) * bh;
				ctx.fillStyle = i < k ? C.ink : "rgba(29,58,134,0.18)";
				ctx.fillRect(10 + i * bw + 1, top + bh - hh, bw - 2, hh);
			});
			pen.line(ctx, 8, top + bh, w - 8, top + bh, C.text, 1);
			pen.mono(ctx, "σ₁ … σ₃₂: wie wichtig jede Schicht ist", 10, top + bh + 11, { size: 10, color: C.muted, align: "left" });
		}

		function update() {
			const k = Number(slider.value);
			kOut.textContent = String(k);
			const R = approx(k);
			let e = 0;
			let t = 0;
			for (let i = 0; i < N; i++)
				for (let j = 0; j < N; j++) {
					e += (img[i][j] - R[i][j]) ** 2;
					t += img[i][j] ** 2;
				}
			const err = Math.sqrt(e / t);
			const store = k * (N + N + 1);
			out.textContent = `${store} statt ${N * N} Zahlen · Fehler ${fmt(err * 100, 1)} %`;
			const energy = svd.slice(0, k).reduce((s, l) => s + l.sigma ** 2, 0) / svd.reduce((s, l) => s + l.sigma ** 2, 0);
			note.textContent = `${k === 1 ? "Die erste Schicht trägt" : `Die ersten ${k} Schichten tragen`} ${fmt(energy * 100, 1)} % der Energie (Summe der σ²).${store >= N * N ? " Ab hier sparst du nichts mehr." : ""}`;
			S.redraw();
		}

		function load() {
			img = paint(pic);
			svd = decompose(img);
			update();
		}
		slider.addEventListener("input", update);
		document.getElementById("svdPic").addEventListener("click", () => {
			pic = (pic + 1) % 3;
			load();
		});
		load();
	})();

	// ---------- Stufe 19: Rechengraph ----------
	(() => {
		const cv = document.getElementById("bpCv");
		if (!cv) return;
		const out = document.getElementById("bpOut");
		const note = document.getElementById("bpNote");
		const sw = document.getElementById("bpW");
		const sb = document.getElementById("bpB");
		const X = 2;
		const Yt = 1;
		const LR = 0.05;
		let shown = 0; // wie viele Ebenen der Rückwärtsrechnung sichtbar sind (0 bis 5)
		let timer = 0;
		const S = stage(cv, (w) => (w < 520 ? 250 : 230), draw);

		function vals() {
			const w = Number(sw.value);
			const b = Number(sb.value);
			const p = w * X;
			const z = p + b;
			const e = z - Yt;
			const L = e * e;
			const g = 2 * e;
			return { w, b, p, z, e, L, gL: 1, ge: g, gz: g, gp: g, gb: g, gw: g * X, gx: g * w };
		}

		function draw(ctx, W, H) {
			ctx.clearRect(0, 0, W, H);
			const v = vals();
			const nar = W < 520;
			const bw = nar ? 40 : 52;
			const col = (i) => 8 + bw / 2 + (i * (W - 16 - bw)) / 5;
			const nodes = {
				x: { c: 0, y: 0.22, lab: "x", val: X, g: v.gx, lvl: 5 },
				w: { c: 0, y: 0.5, lab: "w", val: v.w, g: v.gw, lvl: 5 },
				b: { c: 1, y: 0.8, lab: "b", val: v.b, g: v.gb, lvl: 4 },
				mul: { c: 1, y: 0.36, lab: "×", val: v.p, g: v.gp, lvl: 4 },
				add: { c: 2, y: 0.5, lab: "+", val: v.z, g: v.gz, lvl: 3 },
				sub: { c: 3, y: 0.5, lab: "− y", val: v.e, g: v.ge, lvl: 2 },
				sq: { c: 4, y: 0.5, lab: "( )²", val: v.L, g: v.gL, lvl: 1 },
				L: { c: 5, y: 0.5, lab: "L", val: v.L, g: 1, lvl: 1 },
			};
			const P = (n) => [col(nodes[n].c), 14 + nodes[n].y * (H - 40)];
			const edges = [["x", "mul"], ["w", "mul"], ["mul", "add"], ["b", "add"], ["add", "sub"], ["sub", "sq"], ["sq", "L"]];
			edges.forEach(([a, b]) => {
				const [x1, y1] = P(a);
				const [x2, y2] = P(b);
				const back = shown >= nodes[b].lvl;
				pen.line(ctx, x1 + bw / 2, y1, x2 - bw / 2, y2, back ? C.red : C.inkSoft, back ? 2.5 : 1.5);
			});
			Object.entries(nodes).forEach(([k, n]) => {
				const [x, y] = P(k);
				const op = !["x", "w", "b", "L"].includes(k);
				ctx.fillStyle = op ? "#fff" : k === "L" ? "#ffe7ef" : "#eef3ff";
				ctx.strokeStyle = C.ink;
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.roundRect(x - bw / 2, y - 15, bw, 30, op ? 15 : 5);
				ctx.fill();
				ctx.stroke();
				pen.text(ctx, n.lab, x, y + 1, { size: nar ? 17 : 20, color: C.ink });
				pen.mono(ctx, fmt(n.val), x, y - 24, { size: nar ? 10 : 11, weight: 700, color: C.ink });
				if (shown >= n.lvl) pen.mono(ctx, `∂ ${fmt(n.g)}`, x, y + 25, { size: nar ? 10 : 11, weight: 700, color: C.red });
			});
		}

		function update(resetBack) {
			const v = vals();
			document.getElementById("bpWo").textContent = fmt(v.w);
			document.getElementById("bpBo").textContent = fmt(v.b);
			if (resetBack) {
				clearInterval(timer);
				shown = 0;
			}
			out.textContent = `z = ${fmt(v.z)} · Verlust L = ${fmt(v.L, 3)}`;
			if (shown < 5) note.textContent = "Blau: Werte vorwärts. Drück „Rückwärts rechnen“, um die Schuld von L zurück zu verteilen.";
			else
				note.textContent = `∂L/∂w = 2e · 1 · x = 2·${fmt(v.e)}·2 = ${fmt(v.gw)} · ∂L/∂b = 2e = ${fmt(v.gb)}. ${Math.abs(v.gw) < 1e-9 ? "Alles null: Das Neuron liegt richtig." : `Ein Lernschritt (Lernrate ${fmt(LR)}) dreht w um ${fmt(-LR * v.gw, 3)} und b um ${fmt(-LR * v.gb, 3)}.`}`;
			S.redraw();
		}

		function backward() {
			clearInterval(timer);
			if (reduced) {
				shown = 5;
				update(false);
				return;
			}
			shown = 0;
			timer = setInterval(() => {
				shown++;
				update(false);
				if (shown >= 5) clearInterval(timer);
			}, 380);
		}

		sw.addEventListener("input", () => update(true));
		sb.addEventListener("input", () => update(true));
		document.getElementById("bpBack").addEventListener("click", backward);
		document.getElementById("bpStep").addEventListener("click", () => {
			const v = vals();
			sw.value = String(Math.max(-2, Math.min(2, v.w - LR * v.gw)));
			sb.value = String(Math.max(-2, Math.min(2, v.b - LR * v.gb)));
			shown = 5;
			update(false);
		});
		update(true);
	})();

	// ---------- Stufe 20: Gradientenabstieg ----------
	(() => {
		const cv = document.getElementById("gdCv");
		if (!cv) return;
		const out = document.getElementById("gdOut");
		const note = document.getElementById("gdNote");
		const sLr = document.getElementById("gdLr");
		const sN = document.getElementById("gdN");
		const START = [-3.6, 2];
		const GOAL = 0.1;
		const MAX = 150;
		let start = [...START];
		let opt = "gd";
		let path = [];
		let timer = 0;
		const f = (x, y) => 0.5 * x * x + 5 * y * y;
		const grad = (x, y) => [x, 10 * y];
		const S = stage(cv, (w) => Math.min(Math.round(w * 0.62), 330), draw);
		const frame = () => {
			const s = Math.min(S.w / 8.6, S.h / 5.4);
			return { s, X: (x) => S.w / 2 + x * s, Y: (y) => S.h / 2 - y * s, ix: (px) => (px - S.w / 2) / s, iy: (py) => (S.h / 2 - py) / s };
		};
		const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

		function simulate() {
			const lr = Number(sLr.value);
			const noise = Number(sN.value);
			let [x, y] = start;
			const pts = [[x, y]];
			let v = [0, 0];
			let m = [0, 0];
			let s2 = [0, 0];
			for (let t = 1; t <= MAX; t++) {
				let g = grad(x, y);
				if (noise) g = [g[0] + noise * 2.5 * gauss(), g[1] + noise * 2.5 * gauss()];
				let d;
				if (opt === "gd") d = [lr * g[0], lr * g[1]];
				else if (opt === "mom") {
					v = [0.9 * v[0] + g[0], 0.9 * v[1] + g[1]];
					d = [lr * v[0], lr * v[1]];
				} else {
					m = [0.9 * m[0] + 0.1 * g[0], 0.9 * m[1] + 0.1 * g[1]];
					s2 = [0.999 * s2[0] + 0.001 * g[0] ** 2, 0.999 * s2[1] + 0.001 * g[1] ** 2];
					const mh = m.map((q) => q / (1 - 0.9 ** t));
					const sh = s2.map((q) => q / (1 - 0.999 ** t));
					d = [lr * mh[0] / (Math.sqrt(sh[0]) + 1e-8), lr * mh[1] / (Math.sqrt(sh[1]) + 1e-8)];
				}
				x -= d[0];
				y -= d[1];
				pts.push([x, y]);
				if (Math.hypot(x, y) > 60 || !Number.isFinite(x + y)) return { pts, end: "boom", steps: t };
				if (Math.hypot(x, y) < GOAL) return { pts, end: "goal", steps: t };
			}
			return { pts, end: "slow", steps: MAX };
		}

		function draw(ctx, w, h) {
			ctx.clearRect(0, 0, w, h);
			const F = frame();
			// Höhenlinien f = c sind Ellipsen mit Halbachsen √(2c) und √(c/5)
			for (let k = -4; k <= 5; k++) {
				const c = 0.5 * 2 ** k;
				ctx.beginPath();
				ctx.ellipse(F.X(0), F.Y(0), Math.sqrt(2 * c) * F.s, Math.sqrt(c / 5) * F.s, 0, 0, Math.PI * 2);
				ctx.strokeStyle = `rgba(29,58,134,${0.12 + (5 - k) * 0.03})`;
				ctx.lineWidth = 1.5;
				ctx.stroke();
			}
			pen.dot(ctx, F.X(0), F.Y(0), GOAL * F.s + 4, "rgba(34,120,62,0.25)", C.green);
			pen.dot(ctx, F.X(start[0]), F.Y(start[1]), 7, C.orange, "#fff");
			if (path.length > 1) {
				ctx.save();
				ctx.beginPath();
				path.forEach((p, i) => {
					const px = F.X(Math.max(-50, Math.min(50, p[0])));
					const py = F.Y(Math.max(-50, Math.min(50, p[1])));
					i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
				});
				ctx.strokeStyle = C.red;
				ctx.lineWidth = 2;
				ctx.stroke();
				ctx.restore();
				path.forEach((p, i) => i && pen.dot(ctx, F.X(p[0]), F.Y(p[1]), 2.5, C.red));
			}
			pen.mono(ctx, "Tippen: Startpunkt setzen", 8, 12, { size: 10, color: C.muted, align: "left" });
		}

		function run() {
			clearInterval(timer);
			const r = simulate();
			const finish = () => {
				const lr = sLr.value.replace(".", ",");
				const name = { gd: "Gradient Descent", mom: "Momentum", adam: "Adam" }[opt];
				if (r.end === "goal") {
					out.textContent = `Ziel nach ${r.steps} Schritten`;
					note.textContent = `${name} mit Lernrate ${lr}: angekommen nach ${r.steps} Schritten. Verlust am Ende ${fmt(f(...r.pts.at(-1)), 4)}.`;
				} else if (r.end === "boom") {
					out.textContent = `explodiert nach ${r.steps} Schritten`;
					note.textContent = `Lernrate ${lr} ist zu groß: Quer zum Tal springt jeder Schritt über die Mitte hinaus und landet höher als vorher.`;
				} else {
					out.textContent = `nach ${MAX} Schritten nicht am Ziel`;
					note.textContent = `${name} mit Lernrate ${lr} kommt nicht an. Zu vorsichtig, oder das Rauschen schubst immer wieder weg.`;
				}
				const fromCorner = Math.hypot(start[0], start[1]) >= 3;
				if (r.end === "goal" && opt === "gd" && Number(sN.value) === 0 && r.steps <= 40 && fromCorner)
					mark("20a", `${r.steps} Schritte mit Lernrate ${lr}. Über 0,2 explodiert es, unter 0,1 dauert es zu lange: Das steile Quertal begrenzt die Schrittweite.`);
				else if (r.end === "goal" && opt === "gd" && r.steps > 40) feedback(document.querySelector('[data-task="20a"]'), `Angekommen, aber erst nach ${r.steps} Schritten. Trau dich an eine größere Lernrate.`, false);
			};
			if (reduced) {
				path = r.pts;
				S.redraw();
				finish();
				return;
			}
			let i = 1;
			path = [r.pts[0]];
			out.textContent = "läuft …";
			timer = setInterval(() => {
				path = r.pts.slice(0, ++i);
				S.redraw();
				if (i >= r.pts.length) {
					clearInterval(timer);
					finish();
				}
			}, 45);
		}

		drag(cv, {
			down: (p) => {
				const F = frame();
				start = [Math.max(-4.2, Math.min(4.2, F.ix(p.x))), Math.max(-2.6, Math.min(2.6, F.iy(p.y)))];
				clearInterval(timer);
				path = [];
				S.redraw();
				run();
			},
			move: () => {},
		});
		sLr.addEventListener("input", () => (document.getElementById("gdLro").textContent = sLr.value.replace(".", ",")));
		sN.addEventListener("input", () => (document.getElementById("gdNo").textContent = sN.value.replace(".", ",")));
		document.querySelectorAll("[data-opt]").forEach((b) =>
			b.addEventListener("click", () => {
				opt = b.dataset.opt;
				document.querySelectorAll("[data-opt]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
			})
		);
		document.getElementById("gdRun").addEventListener("click", run);
		out.textContent = "bereit";
		note.textContent = "Wähle Optimierer und Lernrate, dann „Loslaufen“. Grüner Kreis: das Ziel.";
	})();

	// ---------- Stufe 21: Bayes ----------
	(() => {
		const cv = document.getElementById("bayCv");
		if (!cv) return;
		const out = document.getElementById("bayOut");
		const note = document.getElementById("bayNote");
		const sP = document.getElementById("bayP");
		const sS = document.getElementById("bayS");
		const sF = document.getElementById("bayF");
		const cols = () => (S.w < 520 ? 25 : 40);
		const S = stage(cv, (w) => {
			const c = w < 520 ? 25 : 40;
			return Math.round((1000 / c) * (w / c)) + 4;
		}, draw);

		function counts() {
			const sick = Math.round(1000 * (Number(sP.value) / 100));
			const tp = Math.round(sick * (Number(sS.value) / 100));
			const healthy = 1000 - sick;
			const fp = Math.round(healthy * (Number(sF.value) / 100));
			return { sick, tp, fn: sick - tp, healthy, fp, tn: healthy - fp };
		}

		function draw(ctx, w) {
			ctx.clearRect(0, 0, w, S.h);
			const k = counts();
			const c = cols();
			const cell = w / c;
			const kinds = [];
			for (let i = 0; i < k.tp; i++) kinds.push([C.red, true]);
			for (let i = 0; i < k.fn; i++) kinds.push([C.red, false]);
			for (let i = 0; i < k.fp; i++) kinds.push(["#9fb3dd", true]);
			for (let i = 0; i < k.tn; i++) kinds.push(["#c4cfe8", false]);
			kinds.forEach(([col, pos], i) => {
				const x = (i % c) * cell + cell / 2;
				const y = Math.floor(i / c) * cell + cell / 2 + 2;
				pen.dot(ctx, x, y, cell * 0.28, col);
				if (pos) {
					ctx.beginPath();
					ctx.arc(x, y, cell * 0.43, 0, Math.PI * 2);
					ctx.strokeStyle = C.ink;
					ctx.lineWidth = 1.4;
					ctx.stroke();
				}
			});
		}

		function update() {
			document.getElementById("bayPo").textContent = `${fmt(Number(sP.value), 1)} %`;
			document.getElementById("baySo").textContent = `${sS.value} %`;
			document.getElementById("bayFo").textContent = `${fmt(Number(sF.value), 1)} %`;
			const k = counts();
			const pos = k.tp + k.fp;
			const post = pos ? k.tp / pos : 0;
			out.textContent = `P(krank | positiv) ≈ ${fmt(post * 100, 1)} %`;
			note.textContent = `Rot = krank (${k.sick}), blau = gesund (${k.healthy}). Mit Ring = positiv: ${k.tp} Kranke + ${k.fp} Gesunde = ${pos}. Von den Positiven sind ${k.tp} von ${pos} wirklich krank.`;
			S.redraw();
		}
		[sP, sS, sF].forEach((s) => s.addEventListener("input", update));
		update();
	})();

	// ---------- Stufe 22: Maximum Likelihood ----------
	(() => {
		const cv = document.getElementById("mlCv");
		if (!cv) return;
		const out = document.getElementById("mlOut");
		const note = document.getElementById("mlNote");
		const bShow = document.getElementById("mlShow");
		let p = 0;
		let k = 0;
		let n = 0;
		let seq = [];
		let show = false;
		const S = stage(cv, (w) => (w < 520 ? 230 : 250), draw);
		const newCoin = () => {
			p = Math.round((0.15 + Math.random() * 0.7) * 100) / 100;
			k = 0;
			n = 0;
			seq = [];
		};
		const z = 1.96;
		function wilson() {
			if (!n) return [0, 1];
			const ph = k / n;
			const d = 1 + (z * z) / n;
			const c = (ph + (z * z) / (2 * n)) / d;
			const hw = (z / d) * Math.sqrt((ph * (1 - ph)) / n + (z * z) / (4 * n * n));
			return [Math.max(0, c - hw), Math.min(1, c + hw)];
		}

		function draw(ctx, w, h) {
			ctx.clearRect(0, 0, w, h);
			const L = 14;
			const R = w - 14;
			const T = 34;
			const B = h - 26;
			const X = (q) => L + q * (R - L);
			const Y = (v) => B - v * (B - T);
			if (n) {
				const [lo, hi] = wilson();
				ctx.fillStyle = "rgba(122,118,111,0.18)";
				ctx.fillRect(X(lo), T, X(hi) - X(lo), B - T);
				const ph = k / n;
				const logL = (q) => (k ? k * Math.log(q) : 0) + (n - k ? (n - k) * Math.log(1 - q) : 0);
				const top = logL(Math.min(0.9999, Math.max(0.0001, ph)));
				ctx.beginPath();
				for (let i = 0; i <= 300; i++) {
					const q = Math.min(0.9999, Math.max(0.0001, i / 300));
					const v = Math.exp(logL(q) - top);
					i ? ctx.lineTo(X(q), Y(v)) : ctx.moveTo(X(q), Y(v));
				}
				ctx.strokeStyle = C.ink;
				ctx.lineWidth = 3;
				ctx.stroke();
				pen.line(ctx, X(ph), Y(1) - 6, X(ph), B, C.ink, 1.5, [3, 3]);
				pen.text(ctx, `p̂ = ${fmt(ph)}`, X(ph), Y(1) - 14, { size: 20, color: C.ink });
			}
			if (show) {
				pen.line(ctx, X(p), T, X(p), B, C.red, 2.5, [7, 4]);
				pen.text(ctx, `wahr ${fmt(p)}`, X(p) + (p > 0.8 ? -6 : 6), B - 12, { size: 18, color: C.red, align: p > 0.8 ? "right" : "left" });
			}
			pen.line(ctx, L, B, R, B, C.text, 1.5);
			for (let i = 0; i <= 10; i++) {
				pen.line(ctx, X(i / 10), B, X(i / 10), B + 4, C.text, 1);
				if (i % 2 === 0) pen.mono(ctx, fmt(i / 10), X(i / 10), B + 14, { size: 10, color: C.muted });
			}
			const tail = seq.slice(-28).join(" ");
			pen.mono(ctx, n ? tail : "Noch keine Würfe", L, 12, { size: 11, align: "left", color: C.text });
		}

		function update() {
			const ph = n ? k / n : 0;
			const [lo, hi] = wilson();
			out.textContent = n ? `${k} × Kopf aus ${n} · p̂ = ${fmt(ph)}` : "Münze bereit";
			note.textContent = n ? `95-%-Band: ${fmt(lo)} bis ${fmt(hi)} (Breite ${fmt(hi - lo)}).${show ? ` Wahres p = ${fmt(p)}${p >= lo && p <= hi ? ", liegt im Band." : ", liegt außerhalb: passiert in etwa 5 % der Fälle."}` : ""}` : "Wirf die Münze. K = Kopf, Z = Zahl.";
			S.redraw();
		}
		document.querySelectorAll("[data-ml]").forEach((b) =>
			b.addEventListener("click", () => {
				for (let i = 0; i < Number(b.dataset.ml); i++) {
					const head = Math.random() < p;
					k += head ? 1 : 0;
					n++;
					seq.push(head ? "K" : "Z");
				}
				if (seq.length > 60) seq = seq.slice(-60);
				update();
			})
		);
		document.getElementById("mlNew").addEventListener("click", () => {
			newCoin();
			update();
		});
		bShow.addEventListener("click", () => {
			show = !show;
			bShow.setAttribute("aria-pressed", String(show));
			update();
		});
		newCoin();
		update();
	})();

	// ---------- Stufe 23: Entropie ----------
	(() => {
		const cv = document.getElementById("entCv");
		if (!cv) return;
		const out = document.getElementById("entOut");
		const note = document.getElementById("entNote");
		const WORDS = ["Postboten", "Nachbarn", "Mond", "Ball", "Kuchen"];
		const TRUE = [0.5, 0.25, 0.12, 0.09, 0.04];
		let p = [...TRUE];
		let q = [0.3, 0.3, 0.2, 0.1, 0.1];
		let grab = null;
		const S = stage(cv, (w) => (w < 520 ? 290 : 300), draw);
		const log2 = (x) => Math.log(x) / Math.LN2;
		const H = (a) => -a.reduce((s, x) => s + (x > 0 ? x * log2(x) : 0), 0);
		const CE = (a, b) => -a.reduce((s, x, i) => s + (x > 0 ? x * log2(b[i]) : 0), 0);
		const geo = () => {
			const w = S.w;
			const h = S.h;
			const L = 6;
			const cw = (w - 2 * L) / WORDS.length;
			const ph = (h - 70) / 2;
			return { L, cw, rows: [{ top: 18, h: ph }, { top: 18 + ph + 26, h: ph }] };
		};

		function setBar(arr, i, val, min) {
			val = Math.max(min, Math.min(1 - min * (arr.length - 1), val));
			const rest = arr.reduce((s, x, j) => s + (j === i ? 0 : x), 0);
			const target = 1 - val;
			return arr.map((x, j) => (j === i ? val : rest > 0 ? Math.max(min, (x / rest) * target) : target / (arr.length - 1)));
		}

		function draw(ctx, w, h) {
			ctx.clearRect(0, 0, w, h);
			const g = geo();
			[[p, "Wahrheit p", C.ink], [q, "Modell q", C.red]].forEach(([arr, label, col], r) => {
				const row = g.rows[r];
				pen.text(ctx, label, g.L, row.top - 8, { size: 18, color: col, align: "left" });
				pen.line(ctx, g.L, row.top + row.h, w - g.L, row.top + row.h, C.text, 1);
				arr.forEach((x, i) => {
					const bh = x * row.h;
					const bx = g.L + i * g.cw + g.cw * 0.18;
					const bwid = g.cw * 0.64;
					ctx.fillStyle = r ? "rgba(200,53,46,0.75)" : "rgba(29,58,134,0.75)";
					ctx.fillRect(bx, row.top + row.h - bh, bwid, bh);
					pen.mono(ctx, `${Math.round(x * 100)} %`, bx + bwid / 2, row.top + row.h - bh - 8, { size: 10, weight: 700, color: col });
				});
			});
			WORDS.forEach((word, i) => pen.mono(ctx, word, g.L + (i + 0.5) * g.cw, h - 12, { size: w < 400 ? 9 : 11, weight: 700 }));
		}

		function update() {
			const hp = H(p);
			const ce = CE(p, q);
			const kl = ce - hp;
			out.textContent = `H(p) = ${fmt(hp)} Bit · H(p,q) = ${fmt(ce)} Bit · KL = ${fmt(kl)} Bit · Perplexity ${fmt(2 ** ce, 1)}`;
			const worst = p.map((x, i) => [x * -log2(q[i]), i]).sort((a, b) => b[0] - a[0])[0][1];
			note.textContent = kl < 0.005 ? `Das Modell glaubt genau die Wahrheit: Cross-Entropy = Entropie, KL = 0. Besser geht es nicht, die ${fmt(hp)} Bit Restüberraschung stecken im Text selbst.` : `Die meiste Überraschung kostet „${WORDS[worst]}“: Es kommt in ${Math.round(p[worst] * 100)} % der Fälle, das Modell gibt ihm nur ${Math.round(q[worst] * 100)} %. Jeder solche Fall kostet ${fmt(-log2(q[worst]))} Bit.`;
			S.redraw();
		}

		drag(cv, {
			down: (pt) => {
				const g = geo();
				const i = Math.floor((pt.x - g.L) / g.cw);
				if (i < 0 || i >= WORDS.length) return false;
				const r = pt.y < g.rows[1].top - 10 ? 0 : 1;
				grab = { i, r };
				move(pt);
			},
			move: (pt) => move(pt),
		});
		function move(pt) {
			if (!grab) return;
			const row = geo().rows[grab.r];
			const v = (row.top + row.h - pt.y) / row.h;
			if (grab.r === 0) p = setBar(p, grab.i, v, 0);
			else q = setBar(q, grab.i, v, 0.01);
			update();
		}
		document.querySelectorAll("[data-ent]").forEach((b) =>
			b.addEventListener("click", () => {
				const t = b.dataset.ent;
				if (t === "copy") q = [...p];
				else if (t === "flat") q = p.map(() => 1 / p.length);
				else q = [0.02, 0.02, 0.9, 0.04, 0.02];
				update();
			})
		);
		update();
	})();
})();
