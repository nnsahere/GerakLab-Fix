import { Account, Published } from "./account.jsx";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import p5 from "p5";
import { motion, parabola } from "./physics";
import "./style.css";
const topics = ["GLB", "GLBB", "Parabola"];
const examples = [
  ["Eskalator", "GLB", [0, 0.5, 0, 24]],
  ["Kereta", "GLB", [0, 25, 0, 120]],
  ["Motor mulai berjalan", "GLBB", [0, 0, 2.5, 4]],
  ["Mangga jatuh", "GLBB", [0, 0, 9.8, 1]],
  ["Tendangan bola", "Parabola", [20, 30, 0, 9.8]],
  ["Bola dari meja", "Parabola", [1.5, 0, 0.8, 9.8]],
];
const fmt = (n) =>
  Number(n).toLocaleString("id-ID", { maximumFractionDigits: 2 });
function App() {
  let [page, P] = useState(location.search ? "Akun" : "Beranda"),
    [topic, Q] = useState("GLB"),
    [vals, V] = useState([0, 5, 2, 4]),
    [unit, U] = useState("m/s"),
    [brake, B] = useState(false),
    [compare, C] = useState(false),
    [run, R] = useState(null),
    [error, E] = useState(""),
    [playing, S] = useState(false),
    [time, T] = useState(0),
    [solve, K] = useState("s"),
    [answer, A] = useState(""),
    [shown, H] = useState({});
  let [user, setUser] = useState(() =>
    JSON.parse(sessionStorage.getItem("user") || "null"),
  );
  let host = useRef(),
    clock = useRef(0);
  function select(t, v) {
    Q(t);
    V(v || (t === "Parabola" ? [20, 30, 0, 9.8] : [0, 5, 2, 4]));
    U("m/s");
    R(null);
    S(false);
    T(0);
    E("");
  }
  function start() {
    try {
      let n = vals.map((x) => Number(String(x).replace(",", ".")));
      if (vals.some((x) => String(x).trim() === ""))
        throw Error("Semua kolom wajib diisi.");
      if (topic === "Parabola") {
        let r = parabola(...n);
        R({ n, r, duration: r.T, topic });
      } else {
        if (unit === "km/jam") n[1] /= 3.6;
        if (topic === "GLB") n[2] = 0;
        let r = motion(...n, brake);
        R({ n, r, duration: n[3], topic, brake, compare });
      }
      clock.current = 0;
      T(0);
      S(true);
      E("");
    } catch (e) {
      E(e.message);
      S(false);
      R(null);
    }
  }
  useEffect(() => {
    if (!playing || !run) return;
    let last = performance.now();
    let id = setInterval(() => {
      let now = performance.now();
      clock.current = Math.min(
        run.duration,
        clock.current + ((now - last) / 1000) * Math.max(1, run.duration / 5),
      );
      last = now;
      T(clock.current);
      if (clock.current >= run.duration) S(false);
    }, 33);
    return () => clearInterval(id);
  }, [playing, run]);
  useEffect(() => {
    if (!run || !host.current || page !== "Simulasi") return;
    let sketch = new p5((p) => {
      p.setup = () => {
        p.createCanvas(720, 330);
        p.frameRate(30);
      };
      p.draw = () => {
        let t = clock.current,
          { n, r, duration, topic, brake, compare } = run;
        p.background("#edf5ed");
        p.fill("#173c30");
        p.noStroke();
        p.textSize(14);
        p.text("Waktu: " + fmt(t) + " s", 20, 25);
        let pos = (z) => {
          if (topic === "Parabola")
            return [r.vx * z, n[2] + r.vy * z - (n[3] * z * z) / 2];
          let u = brake && r.stop !== null ? Math.min(z, r.stop) : z;
          return [n[0] + n[1] * u + (n[2] * u * u) / 2, n[1] + n[2] * u];
        };
        let samples = Array.from({ length: 101 }, (_, i) =>
          pos((duration * i) / 100),
        );
        let xs = samples.map((a) => a[0]),
          ys = samples.map((a) => a[1]);
        let min = Math.min(...xs, n[0]),
          max = Math.max(...xs),
          span = Math.max(1, max - min);
        let scale = Math.min(640 / span, 230 / Math.max(1, ...ys));
        let xy = ([x, y]) =>
          topic === "Parabola"
            ? [40 + x * scale, 280 - y * scale]
            : [40 + ((x - min) / span) * 640, 80];
        p.stroke("#829d8b");
        p.line(
          40,
          topic === "Parabola" ? 280 : 80,
          680,
          topic === "Parabola" ? 280 : 80,
        );
        p.stroke("#39845c");
        p.noFill();
        p.beginShape();
        for (let i = 0; i <= (100 * t) / duration; i++)
          p.vertex(...xy(samples[i]));
        p.endShape();
        p.fill("#216747");
        p.noStroke();
        p.circle(...xy(pos(t)), 18);
        if (topic !== "Parabola") {
          if (compare) {
            p.fill("#a66b24");
            p.circle(40 + ((n[0] + n[1] * t - min) / span) * 640, 105, 12);
          }
          for (let j = 0; j < 2; j++) {
            let left = 40 + j * 350,
              top = 155,
              arr = j ? ys : xs,
              lo = Math.min(...arr),
              hi = Math.max(...arr);
            p.fill("#173c30");
            p.text(j ? "Kecepatan (m/s)" : "Posisi (m)", left, 145);
            p.stroke("#829d8b");
            p.line(left, top, left, 300);
            p.line(left, 300, left + 280, 300);
            p.stroke("#216747");
            p.noFill();
            p.beginShape();
            for (let i = 0; i <= (100 * t) / duration; i++)
              p.vertex(
                left + i * 2.8,
                290 - ((arr[i] - lo) / Math.max(1, hi - lo)) * 120,
              );
            p.endShape();
            p.noStroke();
            p.fill("#173c30");
            p.text("Waktu (s)", left + 190, 320);
          }
        } else {
          p.text("x (m) / y (m) • skala sama", 40, 310);
          p.text(
            "vx = " + fmt(r.vx) + " m/s; vy = " + fmt(r.vy - n[3] * t) + " m/s",
            250,
            25,
          );
        }
      };
    }, host.current);
    return () => sketch.remove();
  }, [run, page]);
  if (
    page === "Akun" ||
    (!user && ["Kuis", "Progres Saya", "Dasbor Guru"].includes(page))
  )
    return (
      <main className="auth-page">
        <button
          className="auth-back"
          onClick={() => {
            history.replaceState(null, "", "/");
            P("Beranda");
          }}
        >
          ← Kembali ke beranda
        </button>
        <Account user={user} setUser={setUser} page={page} go={P} />
      </main>
    );
  return (
    <>
      <header className="site-header">
        <div className="nav-inner">
          <button className="nav-brand" onClick={() => P("Beranda")}>
            <span className="brand-mark">◉</span>
            <span>
              GerakLab<small>LAB FISIKA DIGITAL</small>
            </span>
          </button>
          <nav aria-label="Navigasi utama">
            {[
              "Beranda",
              "Materi",
              "Simulasi",
              "Contoh",
              ...(user?.role === "guru"
                ? ["Dasbor Guru"]
                : ["Kuis", ...(user ? ["Progres Saya"] : [])]),
            ].map((x) => (
              <button
                key={x}
                onClick={() => P(x)}
                aria-current={page === x ? "page" : undefined}
                className={page === x ? "active" : ""}
              >
                {x}
              </button>
            ))}
          </nav>
          <button className="nav-account" onClick={() => P("Akun")}>
            {user ? "Akun Saya" : "Masuk / Daftar"}{" "}
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </header>
      <main>
        {["Akun", "Kuis", "Progres Saya", "Dasbor Guru"].includes(page) ? (
          <Account user={user} setUser={setUser} page={page} go={P} />
        ) : page === "Beranda" ? (
          <>
            <section className="hero">
              <small>LABORATORIUM FISIKA DIGITAL</small>
              <h1>
                Belajar gerak,
                <br />
                lihat fisika bekerja.
              </h1>
              <p>
                Eksplorasi GLB, GLBB, dan gerak parabola melalui simulasi
                interaktif.
              </p>
              <button onClick={() => P("Materi")}>Mulai belajar →</button>
            </section>
            <div className="grid">
              {topics.map((x, i) => (
                <article>
                  <small>MODUL 0{i + 1}</small>
                  <h2>{x}</h2>
                  <p>
                    {
                      [
                        "Kecepatan tetap",
                        "Percepatan tetap",
                        "Gerak dua dimensi",
                      ][i]
                    }
                  </p>
                  <button
                    onClick={() => {
                      select(x);
                      P("Materi");
                    }}
                  >
                    Pelajari →
                  </button>
                </article>
              ))}
            </div>
          </>
        ) : page === "Materi" ? (
          <>
            <h1>Materi pembelajaran</h1>
            <div className="tabs">
              {topics.map((x) => (
                <button onClick={() => select(x)}>{x}</button>
              ))}
            </div>
            <article>
              <h2>{topic}</h2>
              <p>
                Tujuan: memahami hubungan posisi, waktu, kecepatan dan
                percepatan.
              </p>
              <h3>Konsep dan rumus</h3>
              <p>
                {topic === "GLB"
                  ? "Kecepatan tetap: s = v × t; x = x₀ + s."
                  : topic === "GLBB"
                    ? "Percepatan tetap: v = v₀ + at; s = v₀t + ½at²."
                    : "GLB horizontal dan GLBB vertikal: x = v₀ cos θ × t; y = h₀ + v₀ sin θ × t − ½gt²."}
              </p>
              <p>
                x, s, h₀ dalam meter; v dalam m/s; a dan g dalam m/s²; t dalam
                sekon; θ dalam derajat.
              </p>
              <p>
                Jarak adalah panjang lintasan, perpindahan adalah perubahan
                posisi berarah. Kelajuan adalah besarnya kecepatan.
              </p>
              <button onClick={() => P("Simulasi")}>Coba simulasi</button>
            </article>
            <Published user={user} topic={topic} />
          </>
        ) : page === "Contoh" ? (
          <>
            <h1>Contoh sehari-hari</h1>
            <div className="grid">
              {examples.map(([name, t, n], i) => (
                <article>
                  <small>{t}</small>
                  <h2>{name}</h2>
                  <p>Model ideal tanpa hambatan udara. Data: {n.join(" / ")}</p>
                  <button onClick={() => H({ ...shown, [i]: !shown[i] })}>
                    Lihat penyelesaian
                  </button>
                  {shown[i] && (
                    <p>
                      {t === "Parabola"
                        ? "Jangkauan = " + fmt(parabola(...n).range) + " m"
                        : "s = v₀t + ½at² = " + fmt(motion(...n).s) + " m"}
                    </p>
                  )}
                  <button
                    onClick={() => {
                      select(t, n);
                      P("Simulasi");
                    }}
                  >
                    Coba di simulasi
                  </button>
                </article>
              ))}
            </div>
          </>
        ) : (
          <>
            <h1>Laboratorium gerak</h1>
            <div className="tabs">
              {topics.map((x) => (
                <button
                  className={topic === x ? "active" : ""}
                  onClick={() => select(x)}
                >
                  {x}
                </button>
              ))}
            </div>
            <div className="layout">
              <article>
                <h2>Parameter</h2>
                {(topic === "Parabola"
                  ? [
                      "Kecepatan awal (m/s)",
                      "Sudut (°)",
                      "Tinggi awal (m)",
                      "Gravitasi (m/s²)",
                    ]
                  : [
                      "Posisi awal (m)",
                      "Kecepatan (" + unit + ")",
                      "Percepatan (m/s²)",
                      "Waktu (s)",
                    ]
                ).map((x, i) =>
                  topic === "GLB" && i === 2 ? null : (
                    <label>
                      {x}
                      <input
                        value={vals[i]}
                        onChange={(e) =>
                          V(vals.map((v, j) => (j === i ? e.target.value : v)))
                        }
                      />
                    </label>
                  ),
                )}
                {topic !== "Parabola" && (
                  <select value={unit} onChange={(e) => U(e.target.value)}>
                    <option>m/s</option>
                    <option>km/jam</option>
                  </select>
                )}
                {topic === "GLBB" && (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        checked={brake}
                        onChange={(e) => B(e.target.checked)}
                      />{" "}
                      Mode pengereman
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={compare}
                        onChange={(e) => C(e.target.checked)}
                      />{" "}
                      Bandingkan GLB
                    </label>
                  </>
                )}
                <button onClick={start}>Jalankan</button>
                <button onClick={() => S(!playing)} disabled={!run}>
                  {playing ? "Jeda" : "Lanjutkan"}
                </button>
                <button onClick={start}>Ulangi</button>
                <p role="alert">{error}</p>
              </article>
              <article>
                <h2>Visualisasi</h2>
                {run ? (
                  <>
                    <div ref={host} />
                    <p>
                      {run.duration > 5
                        ? "Animasi dipercepat • waktu sebenarnya: "
                        : "Waktu: "}
                      {fmt(time)} s
                    </p>
                    <h3>Hasil akhir</h3>
                    <div className="results">
                      {Object.entries(run.r)
                        .filter(([k, v]) => v !== null)
                        .map(([k, v]) => (
                          <div>
                            <small>
                              {
                                {
                                  s: "Perpindahan (m)",
                                  x: "Posisi (m)",
                                  v: "Kecepatan (m/s)",
                                  d: "Jarak (m)",
                                  avg: "Kecepatan rata-rata (m/s)",
                                  stop: "Waktu berhenti (s)",
                                  T: "Waktu udara (s)",
                                  peak: "Waktu puncak (s)",
                                  height: "Tinggi maksimum (m)",
                                  range: "Jangkauan (m)",
                                  speed: "Laju akhir (m/s)",
                                  vx: "vx (m/s)",
                                  vy: "vy awal (m/s)",
                                }[k]
                              }
                            </small>
                            <h2>{fmt(v)}</h2>
                          </div>
                        ))}
                    </div>
                    <p>
                      {run.topic === "Parabola"
                        ? "T = (vy + √(vy² + 2gh₀))/g"
                        : `s = ${run.n[1]} × ${run.n[3]} + ½ × ${run.n[2]} × ${run.n[3]}² (waktu efektif dibatasi pada mode pengereman)`}
                    </p>
                  </>
                ) : (
                  <p>
                    Masukkan parameter dan tekan Jalankan untuk melihat animasi.
                  </p>
                )}
              </article>
            </div>
            {topic === "GLB" && (
              <article>
                <h2>Kalkulator GLB</h2>
                <select value={solve} onChange={(e) => K(e.target.value)}>
                  <option value="s">Cari perpindahan</option>
                  <option value="v">Cari kecepatan</option>
                  <option value="t">Cari waktu</option>
                </select>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    let a = Number(e.target.a.value.replace(",", ".")),
                      b = Number(e.target.b.value.replace(",", "."));
                    A(
                      !Number.isFinite(a) ||
                        !Number.isFinite(b) ||
                        (solve !== "s" && b === 0) ||
                        (solve !== "t" && b <= 0) ||
                        (solve === "t" && a / b <= 0)
                        ? "Masukan tidak valid"
                        : fmt(solve === "s" ? a * b : a / b) +
                            " " +
                            { s: "m", v: "m/s", t: "s" }[solve],
                    );
                  }}
                >
                  <label>
                    {solve === "s" ? "v (m/s)" : "s (m)"}
                    <input name="a" required />
                  </label>
                  <label>
                    {solve === "t" ? "v (m/s)" : "t (s)"}
                    <input name="b" required />
                  </label>
                  <button>Hitung</button>
                </form>
                <p>{answer}</p>
              </article>
            )}
          </>
        )}
      </main>
      <footer>GerakLab • Pembelajaran interaktif fisika</footer>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
