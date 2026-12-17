import React, { useState, useEffect, useRef } from "react";
export async function api(url, body, method) {
  const token = sessionStorage.getItem("token");
  let r;
  try {
    r = await fetch("/api" + url, {
      method: method || (body ? "POST" : "GET"),
      headers: {
        ...(body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body:
        body instanceof FormData
          ? body
          : body
            ? JSON.stringify(body)
            : undefined,
    });
  } catch {
    throw Error("Tidak dapat terhubung ke server. Pastikan backend berjalan.");
  }
  const raw = await r.text();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Error(
      "API tidak mengirim JSON (HTTP " +
        r.status +
        "). Periksa terminal backend dan koneksi MySQL.",
    );
  }
  if (!r.ok) throw Error(data.error || "Permintaan gagal");
  return data;
}
export function Media({ url }) {
  if (!/^\/uploads\/[\w-]+\.(jpg|png|mp3|mp4)$/.test(url || "")) return null;
  return /mp3$/.test(url) ? (
    <audio controls src={url} />
  ) : /mp4$/.test(url) ? (
    <video controls src={url} width="100%" />
  ) : (
    <img src={url} alt="Ilustrasi materi fisika" style={{ maxWidth: "100%" }} />
  );
}
export function Account({ user, setUser, page, go }) {
  const params = new URLSearchParams(location.search);
  const [mode, M] = useState(
      params.has("reset") ? "reset" : params.has("verify") ? "verify" : "login",
    ),
    [msg, S] = useState(""),
    [list, L] = useState([]),
    [attempt, A] = useState(null),
    [answers, B] = useState({}),
    [result, R] = useState(null),
    [tick, T] = useState(Date.now()),
    [idx, I] = useState(0);
  const latest = useRef({});
  latest.current = answers;
  const action = async (f) => {
    try {
      S("");
      await f();
    } catch (e) {
      S(e.message);
    }
  };
  useEffect(() => {
    if (user?.role === "siswa" && ["Kuis", "Progres Saya"].includes(page))
      action(async () =>
        L(await api(page === "Kuis" ? "/quizzes" : "/history")),
      );
  }, [page, user]);
  useEffect(() => {
    if (!attempt || result) return;
    let busy = false;
    const save = async () => {
      if (busy) return;
      busy = true;
      try {
        const r = await api("/attempts/" + attempt.id, {
          answers: latest.current,
          submit: Date.now() >= attempt.deadline,
        });
        if (r.review) R(r);
      } catch (e) {
        S(e.message);
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(() => {
        T(Date.now());
        if (Date.now() >= attempt.deadline) save();
      }, 1000),
      autosave = setInterval(save, 5000);
    return () => {
      clearInterval(timer);
      clearInterval(autosave);
    };
  }, [attempt, result]);
  if (page === "Dasbor Guru" && user?.role === "guru") return <Teacher />;
  if (page === "Akun" || !user)
    return (
      <div className="auth-shell">
        <aside className="auth-story">
          <span className="auth-brand">◉ GerakLab / ruang belajar</span>
          <div>
            <span className="auth-kicker">FISIKA, LEBIH DEKAT.</span>
            <h2>
              Belajar gerak.
              <br />
              Temukan pola.
            </h2>
            <p>
              Eksplorasi GLB dan GLBB melalui simulasi interaktif, grafik, dan
              latihan yang bisa kamu pelajari sesuai ritmemu.
            </p>
          </div>
          <svg className="auth-art" viewBox="0 0 320 160" aria-hidden="true">
            <path d="M20 140H300M20 140V15" stroke="#a6cbb1" fill="none" />
            <path
              d="M20 140 Q150 140 290 20"
              stroke="#d8f0a9"
              strokeWidth="3"
              fill="none"
            />
            <path
              d="M20 140L290 65"
              stroke="#a6cbb1"
              strokeDasharray="6 6"
              fill="none"
            />
            <circle cx="290" cy="20" r="7" fill="#d8f0a9" />
            <text x="25" y="20" fill="white" fontSize="12">
              posisi (m)
            </text>
            <text x="240" y="155" fill="white" fontSize="12">
              waktu (s)
            </text>
          </svg>
          <small>01 / Eksplorasi · Simulasi · Evaluasi</small>
        </aside>
        <article className="auth-panel">
          <span className="auth-kicker">RUANG BELAJAR KAMU</span>
          <h1>
            {
              {
                login: "Masuk",
                register: "Daftar siswa",
                forgot: "Lupa kata sandi",
                reset: "Kata sandi baru",
                verify: "Verifikasi email",
              }[mode]
            }
          </h1>
          <p className="auth-intro">
            {mode === "register"
              ? "Buat akun untuk mulai perjalanan belajarmu."
              : mode === "login"
                ? "Selamat datang kembali! Lanjutkan perjalanan belajarmu."
                : "Ikuti langkah berikut untuk mengakses akunmu."}
          </p>
          {user ? (
            <>
              <p>
                {user.role === "guru"
                  ? "Guru GerakLab"
                  : user.name + " • Siswa"}
              </p>
              <button
                onClick={() => {
                  sessionStorage.clear();
                  setUser(null);
                  go("Beranda");
                }}
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const b = Object.fromEntries(new FormData(e.target));
                  action(async () => {
                    const r = await api(
                      ["verify", "reset"].includes(mode)
                        ? "/token"
                        : "/" + mode,
                      {
                        ...b,
                        ...(["verify", "reset"].includes(mode)
                          ? { kind: mode, token: params.get(mode) }
                          : {}),
                      },
                    );
                    if (r.token) {
                      sessionStorage.setItem("token", r.token);
                      sessionStorage.setItem("user", JSON.stringify(r.user));
                      setUser(r.user);
                      go(r.user.role === "guru" ? "Dasbor Guru" : "Beranda");
                    } else {
                      S(r.message);
                      if (["verify", "reset"].includes(mode)) {
                        history.replaceState(null, "", "/");
                        M("login");
                      }
                    }
                  });
                }}
              >
                {mode === "register" && (
                  <label>
                    Nama lengkap
                    <input name="name" autoComplete="name" required />
                  </label>
                )}
                {!["verify", "reset"].includes(mode) && (
                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      required
                    />
                  </label>
                )}
                {["register", "login", "reset"].includes(mode) && (
                  <label>
                    Kata sandi{mode !== "login" && " (minimal 8 karakter)"}
                    <input
                      type="password"
                      name="password"
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                      minLength={8}
                      required
                    />
                  </label>
                )}
                <button className="auth-submit">
                  {
                    {
                      login: "Masuk ke GerakLab",
                      register: "Buat akun",
                      forgot: "Kirim tautan",
                      reset: "Simpan kata sandi",
                      verify: "Verifikasi akun",
                    }[mode]
                  }{" "}
                  <span aria-hidden="true">→</span>
                </button>
              </form>
              <div className="auth-links">
                {["login", "register", "forgot"].map((x) => (
                  <button
                    key={x}
                    onClick={() => {
                      M(x);
                      S("");
                    }}
                  >
                    {
                      {
                        login: "Masuk",
                        register: "Daftar",
                        forgot: "Lupa kata sandi",
                      }[x]
                    }
                  </button>
                ))}
              </div>
            </>
          )}
          {msg && (
            <p className="auth-message" role="alert">
              {msg}
            </p>
          )}
        </article>
      </div>
    );
  if (user.role !== "siswa") return <article>Halaman khusus siswa.</article>;
  return (
    <article>
      <h1>{page}</h1>
      <p role="alert">{msg}</p>
      {page === "Progres Saya" ? (
        <>
          <p>Riwayat nilai kuis</p>
          {list.map((x) => (
            <p key={x.id}>
              {x.title}: {x.score}
            </p>
          ))}
        </>
      ) : result ? (
        <>
          <h2>Nilai: {result.score.toFixed(2)}</h2>
          {result.review.map((x, i) => (
            <section key={i}>
              <h3>{x.prompt}</h3>
              <p>
                {x.correct ? "Benar" : "Salah"} • Kunci: {x.answer}
              </p>
              <p>{x.explanation}</p>
            </section>
          ))}
          <button
            onClick={() => {
              A(null);
              R(null);
              action(async () => L(await api("/quizzes")));
            }}
          >
            Kembali
          </button>
        </>
      ) : attempt ? (
        <>
          <p>
            Sisa waktu:{" "}
            {Math.max(0, Math.ceil((attempt.deadline - tick) / 1000))} detik
          </p>
          <h2>
            Soal {idx + 1} / {attempt.questions.length}
          </h2>
          {(() => {
            const s = attempt.questions[idx];
            return (
              <>
                <p>{s.prompt}</p>
                {s.kind === "choice" ? (
                  s.options.map((x) => (
                    <label key={x}>
                      <input
                        type="radio"
                        checked={answers[s.id] === x}
                        onChange={() => B({ ...answers, [s.id]: x })}
                      />
                      {x}
                    </label>
                  ))
                ) : (
                  <input
                    aria-label="Jawaban angka"
                    value={answers[s.id] || ""}
                    onChange={(e) => B({ ...answers, [s.id]: e.target.value })}
                  />
                )}
              </>
            );
          })()}
          <button disabled={!idx} onClick={() => I(idx - 1)}>
            Sebelumnya
          </button>
          <button
            disabled={idx === attempt.questions.length - 1}
            onClick={() => I(idx + 1)}
          >
            Berikutnya
          </button>
          <button
            onClick={() =>
              action(async () =>
                R(
                  await api("/attempts/" + attempt.id, {
                    answers,
                    submit: true,
                  }),
                ),
              )
            }
          >
            Kirim jawaban
          </button>
        </>
      ) : (
        list.map((x) => (
          <section key={x.id}>
            <h2>{x.title}</h2>
            <p>
              {x.total} soal • {x.seconds} detik • Sisa kesempatan{" "}
              {Math.max(0, x.attempts - x.used)}
            </p>
            <button
              onClick={() =>
                action(async () => {
                  const a = await api("/quizzes/" + x.id + "/start", {});
                  A(a);
                  B(a.answers);
                  I(0);
                  T(Date.now());
                })
              }
            >
              Mulai / lanjutkan
            </button>
          </section>
        ))
      )}
    </article>
  );
}
const blankM = {
  topic: "GLB",
  title: "",
  body: "",
  media: "",
  published: false,
};
const blankQ = {
  topic: "GLB",
  prompt: "",
  kind: "number",
  options: [],
  answer: "",
  explanation: "",
  tolerance: "",
};
function Teacher() {
  const [m, M] = useState(blankM),
    [s, S] = useState(blankQ),
    [materials, ML] = useState([]),
    [questions, QL] = useState([]),
    [msg, E] = useState(""),
    [ids, I] = useState([]),
    [preview, P] = useState(false);
  const title = useRef(),
    prompt = useRef(),
    file = useRef();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!msg || busy) return;
    const timer = setTimeout(() => E(""), 6000);
    return () => clearTimeout(timer);
  }, [msg, busy]);
  const refresh = async () => {
    const [ms, qs] = await Promise.all([
      api("/teacher/materials"),
      api("/teacher/questions"),
    ]);
    ML(ms);
    QL(qs);
    I((old) => old.filter((id) => qs.some((q) => q.id === id)));
  };
  const act = async (f, message = "Perubahan tersimpan") => {
    if (busy) return;
    setBusy(true);
    E("Memproses…");
    try {
      await f();
      E(message);
      try {
        await refresh();
      } catch (e) {
        E(message + ". Daftar gagal dimuat ulang. " + e.message);
      }
    } catch (e) {
      E(e.message);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    refresh().catch((e) => E(e.message));
  }, []);
  function editMaterial(x) {
    M(x);
    P(false);
    file.current.value = "";
    title.current.focus();
    E(x.id ? "Edit materi" : "Isi judul dan materi baru");
  }
  function editQuestion(x) {
    S({
      ...x,
      options:
        typeof x.options === "string" ? JSON.parse(x.options) : x.options || [],
    });
    prompt.current.focus();
    E(x.id ? "Edit soal" : "Isi pertanyaan baru");
  }
  const field = (obj, set, key, label, type = "text") => (
    <label>
      {label}
      <input
        ref={key === "title" ? title : key === "prompt" ? prompt : null}
        step={type === "number" ? "any" : undefined}
        type={type}
        value={obj[key] ?? ""}
        onChange={(e) => set({ ...obj, [key]: e.target.value })}
      />
    </label>
  );
  return (
    <>
      <h1>Dasbor Guru</h1>
      <div className="teacher-status" role="status">
        {msg}
      </div>
      <fieldset className="teacher-fields" disabled={busy}>
        <article>
          <h2>Materi</h2>
          {materials.map((x) => (
            <p key={x.id}>
              {x.title} ({x.published ? "Terbit" : "Draf"}){" "}
              <button onClick={() => editMaterial(x)}>Edit</button>
              <button
                onClick={() =>
                  act(async () => {
                    await api("/teacher/materials/" + x.id, null, "DELETE");
                    if (m.id === x.id) editMaterial(blankM);
                  }, "Materi dihapus")
                }
              >
                Hapus
              </button>
            </p>
          ))}
          <button onClick={() => editMaterial(blankM)}>Materi baru</button>
          {field(m, M, "topic", "Topik")}
          {field(m, M, "title", "Judul")}
          <label>
            Isi materi (pisahkan bagian dengan baris kosong)
            <textarea
              value={m.body}
              onChange={(e) => M({ ...m, body: e.target.value })}
            />
          </label>
          <label>
            Media JPG/PNG/MP3/MP4 (maks. 50 MB)
            <input
              ref={file}
              type="file"
              accept=".jpg,.jpeg,.png,.mp3,.mp4"
              onChange={(e) => {
                if (!e.target.files.length) return;
                const f = new FormData();
                f.append("file", e.target.files[0]);
                act(
                  async () => M({ ...m, media: (await api("/upload", f)).url }),
                  "Media siap disimpan",
                );
              }}
            />
          </label>
          <button onClick={() => P(!preview)}>
            {preview ? "Tutup pratinjau" : "Pratinjau"}
          </button>
          {preview && (
            <section>
              <h3>{m.title || "Judul belum diisi"}</h3>
              <p>{m.body}</p>
              <Media url={m.media} />
            </section>
          )}
          <button
            onClick={() =>
              act(async () => {
                await api("/teacher/materials", { ...m, published: false });
                M(blankM);
                P(false);
                file.current.value = "";
              })
            }
          >
            Simpan draf
          </button>
          <button
            onClick={() =>
              act(async () => {
                await api("/teacher/materials", { ...m, published: true });
                M(blankM);
                P(false);
                file.current.value = "";
              })
            }
          >
            Terbitkan
          </button>
        </article>
        <article>
          <h2>Bank soal</h2>
          {questions.map((x) => (
            <p key={x.id}>
              {x.prompt} <button onClick={() => editQuestion(x)}>Edit</button>
              <button
                onClick={() =>
                  act(async () => {
                    await api("/teacher/questions/" + x.id, null, "DELETE");
                    if (s.id === x.id) S(blankQ);
                  }, "Soal dihapus")
                }
              >
                Hapus
              </button>
            </p>
          ))}
          <button onClick={() => editQuestion(blankQ)}>Soal baru</button>
          {field(s, S, "topic", "Topik")}
          {field(s, S, "prompt", "Pertanyaan")}
          <label>
            Jenis
            <select
              value={s.kind}
              onChange={(e) => S({ ...s, kind: e.target.value })}
            >
              <option value="number">Isian angka</option>
              <option value="choice">Pilihan ganda</option>
            </select>
          </label>
          {s.kind === "choice" && (
            <label>
              Pilihan (pisahkan dengan |)
              <input
                value={s.options.join("|")}
                onChange={(e) =>
                  S({ ...s, options: e.target.value.split("|") })
                }
              />
            </label>
          )}
          {field(s, S, "answer", "Kunci jawaban")}
          {field(s, S, "explanation", "Pembahasan")}
          {field(
            s,
            S,
            "tolerance",
            "Toleransi absolut (kosong = 1%)",
            "number",
          )}
          <button
            onClick={() =>
              act(async () => {
                await api("/teacher/questions", {
                  ...s,
                  options: s.options.map((v) => v.trim()),
                  answer: String(s.answer).trim(),
                });
                S(blankQ);
              })
            }
          >
            Simpan soal
          </button>
        </article>
        <article>
          <h2>Buat kuis</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const b = Object.fromEntries(new FormData(e.target));
              const form = e.target;
              act(async () => {
                await api("/teacher/quizzes", {
                  title: b.title,
                  seconds: Number(b.seconds),
                  attempts: Number(b.attempts),
                  passing: Number(b.passing),
                  shuffle: !!b.shuffle,
                  ids,
                });
                form.reset();
                I([]);
              }, "Kuis berhasil dibuat");
            }}
          >
            <label>
              Judul
              <input name="title" required />
            </label>
            <label>
              Waktu (detik)
              <input name="seconds" type="number" defaultValue={300} />
            </label>
            <label>
              Kesempatan
              <input name="attempts" type="number" defaultValue={3} />
            </label>
            <label>
              Ketuntasan
              <input name="passing" type="number" defaultValue={75} />
            </label>
            <label>
              <input name="shuffle" type="checkbox" />
              Acak soal dan pilihan
            </label>
            {questions.map((x) => (
              <label key={x.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(x.id)}
                  onChange={(e) =>
                    I(
                      e.target.checked
                        ? [...ids, x.id]
                        : ids.filter((y) => y !== x.id),
                    )
                  }
                />
                {x.prompt}
              </label>
            ))}
            <p>
              {questions.length
                ? ids.length + " soal dipilih"
                : "Simpan soal di Bank soal terlebih dahulu."}
            </p>
            <button disabled={!ids.length}>Buat kuis</button>
          </form>
        </article>
      </fieldset>
    </>
  );
}
export function Published({ user, topic }) {
  const [items, setItems] = useState([]);
  const [progress, setProgress] = useState({});
  const [saving, setSaving] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const student = user?.role === "siswa";
  const sessionKey = "materialProgress:" + (user?.id ?? "guest");

  useEffect(() => {
    let active = true;
    async function load() {
      const materials = await api("/materials");
      const saved = student
        ? Object.fromEntries(
            (await api("/progress")).map((row) => [row.material_id, row]),
          )
        : JSON.parse(sessionStorage.getItem(sessionKey) || "{}");
      if (active) {
        setProgress(saved);
        setItems(materials);
      }
    }
    load().catch((e) => {
      if (active) setError(e.message);
    });
    return () => {
      active = false;
    };
  }, [student, sessionKey, retry]);

  async function advance(id, section, done) {
    setSaving(id);
    setError("");
    const updated = { ...progress, [id]: { section, done } };
    try {
      if (student) await api("/progress", { id, section, done });
      else sessionStorage.setItem(sessionKey, JSON.stringify(updated));
      setProgress(updated);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(null);
    }
  }

  return (
    <>
      {items
        .filter((x) => x.topic === topic)
        .map((x) => {
          const sections = x.body.split(/\n\s*\n/);
          const n = Math.min(progress[x.id]?.section || 1, sections.length);
          const last = n === sections.length;
          const done = last && Boolean(Number(progress[x.id]?.done));
          return (
            <article key={x.id}>
              <h2>{x.title}</h2>
              <p>{sections[n - 1]}</p>
              <Media url={x.media} />
              <p>
                Bagian {n}/{sections.length}
              </p>
              <div role="status">
                {done ? (
                  <strong>✓ Materi selesai</strong>
                ) : (
                  <button
                    disabled={saving !== null}
                    onClick={() => advance(x.id, last ? n : n + 1, last)}
                  >
                    {saving === x.id
                      ? "Menyimpan…"
                      : last
                        ? "Tandai selesai"
                        : "Lanjut"}
                  </button>
                )}
              </div>
              {!student && (
                <small>
                  Progres hanya tersimpan di tab ini selama sesi berlangsung.
                </small>
              )}
            </article>
          );
        })}
      {error && (
        <p role="alert">
          {error}{" "}
          {!items.length && (
            <button
              onClick={() => {
                setError("");
                setRetry((r) => r + 1);
              }}
            >
              Coba lagi
            </button>
          )}
        </p>
      )}
    </>
  );
}
