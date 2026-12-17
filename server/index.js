import "dotenv/config";
import express from "express";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import nodemailer from "nodemailer";
import multer from "multer";
import fs from "node:fs/promises";
import path from "node:path";
const app = express(),
  db = mysql.createPool({
    user: "root",
    password: process.env.DB_PASSWORD || "",
    database: "geraklab",
    socketPath: "/tmp/mysql.sock",
  });
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32)
  throw Error("JWT_SECRET minimal 32 karakter");
const q = async (s, p = []) => (await db.execute(s, p))[0];
const wrap = (f) => (req, res, next) =>
  Promise.resolve(f(req, res, next)).catch(next);
const fail = (msg, status = 400) => {
  throw Object.assign(Error(msg), { status });
};
const json = (x) => (typeof x === "string" ? JSON.parse(x) : x);
const now = () => Date.now();
const hash = (x) => crypto.createHash("sha256").update(x).digest("hex");
const email = (x) =>
  String(x || "")
    .trim()
    .toLowerCase();
const password = (x) => {
  if (typeof x !== "string" || x.length < 8 || Buffer.byteLength(x) > 72)
    fail("Kata sandi 8–72 byte");
  return x;
};
const str = (x, n = 200) => {
  if (typeof x !== "string" || !x.trim() || x.length > n)
    fail("Isian teks tidak valid");
  return x.trim();
};
const integer = (x, min, max) => {
  if (!Number.isInteger(x) || x < min || x > max) fail("Angka di luar rentang");
  return x;
};
for (const s of (
  await fs.readFile(new URL("./schema.sql", import.meta.url), "utf8")
)
  .split(";")
  .filter((x) => x.trim()))
  await q(s);
if (process.env.TEACHER_EMAIL && process.env.TEACHER_PASSWORD) {
  const e = email(process.env.TEACHER_EMAIL),
    pw = password(process.env.TEACHER_PASSWORD);
  const [existing] = await q(
    "SELECT id,role,password FROM users WHERE email=?",
    [e],
  );
  if (existing && existing.role !== "guru")
    throw Error("TEACHER_EMAIL sudah digunakan akun non-guru");
  if (!existing)
    await q(
      "INSERT INTO users(name,email,password,role,verified) VALUES(?,?,?,?,1)",
      ["Guru GerakLab", e, await bcrypt.hash(pw, 12), "guru"],
    );
  else if (
    process.env.NODE_ENV !== "production" &&
    !(await bcrypt.compare(pw, existing.password))
  )
    await q(
      "UPDATE users SET password=?,failed=0,locked=0 WHERE id=? AND role=?",
      [await bcrypt.hash(pw, 12), existing.id, "guru"],
    );
  console.log("Akun guru dikonfigurasi:", e);
}
app.use(express.json({ limit: "1mb" }));
await fs.mkdir("uploads", { recursive: true });
app.use(
  "/uploads",
  express.static("uploads", {
    setHeaders: (r) => r.setHeader("X-Content-Type-Options", "nosniff"),
  }),
);
const auth = (...roles) =>
  wrap(async (req, res, next) => {
    let token;
    try {
      token = jwt.verify(
        req.headers.authorization?.split(" ")[1] || "",
        secret,
      );
    } catch {
      fail("Silakan login", 401);
    }
    const [u] = await q(
      "SELECT id,name,email,role,verified FROM users WHERE id=?",
      [token.id],
    );
    if (!u?.verified || (roles.length && !roles.includes(u.role)))
      fail("Akses ditolak", 403);
    req.user = u;
    next();
  });
async function send(u, kind) {
  const raw = crypto.randomBytes(32).toString("hex");
  await q("INSERT INTO tokens VALUES(?,?,?,?)", [
    hash(raw),
    u.id,
    kind,
    now() + 3600000,
  ]);
  const link = `${process.env.APP_URL || "http://localhost:5173"}/?${kind}=${raw}`;
  if (process.env.SMTP_HOST) {
    await nodemailer
      .createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_PORT === "465",
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      })
      .sendMail({
        from: process.env.SMTP_FROM,
        to: u.email,
        subject: "GerakLab " + kind,
        text: link,
      });
  } else if (process.env.NODE_ENV !== "production")
    console.log("DEV EMAIL", link);
  else fail("SMTP belum dikonfigurasi", 503);
}
app.post(
  "/api/register",
  wrap(async (req, res) => {
    const b = req.body,
      e = email(b.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) fail("Email tidak valid");
    const r = await q("INSERT INTO users(name,email,password) VALUES(?,?,?)", [
      str(b.name, 120),
      e,
      await bcrypt.hash(password(b.password), 12),
    ]);
    await send({ id: r.insertId, email: e }, "verify");
    res.json({ message: "Periksa email verifikasi" });
  }),
);
app.post(
  "/api/forgot",
  wrap(async (req, res) => {
    const [u] = await q("SELECT * FROM users WHERE email=?", [
      email(req.body.email),
    ]);
    if (u) await send(u, "reset");
    res.json({ message: "Jika akun tersedia, tautan dikirim" });
  }),
);
app.post(
  "/api/token",
  wrap(async (req, res) => {
    const { token, kind } = req.body;
    if (!["verify", "reset"].includes(kind) || typeof token !== "string")
      fail("Token tidak valid");
    const [r] = await q(
      "SELECT * FROM tokens WHERE token=? AND kind=? AND expires>?",
      [hash(token), kind, now()],
    );
    if (!r) fail("Tautan tidak valid atau kedaluwarsa");
    const pw =
      kind === "reset"
        ? await bcrypt.hash(password(req.body.password), 12)
        : null;
    const deleted = await q("DELETE FROM tokens WHERE token=?", [hash(token)]);
    if (!deleted.affectedRows) fail("Tautan sudah digunakan");
    if (kind === "verify")
      await q("UPDATE users SET verified=1 WHERE id=?", [r.user_id]);
    else
      await q("UPDATE users SET password=?,failed=0,locked=0 WHERE id=?", [
        pw,
        r.user_id,
      ]);
    res.json({ message: "Berhasil, silakan login" });
  }),
);
app.post(
  "/api/login",
  wrap(async (req, res) => {
    const [u] = await q("SELECT * FROM users WHERE email=?", [
      email(req.body.email),
    ]);
    if (!u) fail("Email atau kata sandi salah", 401);
    if (u.locked > now()) fail("Login ditunda 15 menit", 429);
    if (
      typeof req.body.password !== "string" ||
      !(await bcrypt.compare(req.body.password, u.password))
    ) {
      const n = u.locked && u.locked <= now() ? 1 : u.failed + 1;
      await q("UPDATE users SET failed=?,locked=? WHERE id=?", [
        n,
        n >= 5 ? now() + 900000 : 0,
        u.id,
      ]);
      fail("Email atau kata sandi salah", 401);
    }
    if (!u.verified) fail("Verifikasi email terlebih dahulu", 403);
    await q("UPDATE users SET failed=0,locked=0 WHERE id=?", [u.id]);
    res.json({
      token: jwt.sign({ id: u.id }, secret, { expiresIn: "8h" }),
      user: { id: u.id, name: u.name, role: u.role },
    });
  }),
);
app.get(
  "/api/materials",
  wrap(async (req, res) =>
    res.json(await q("SELECT * FROM materials WHERE published=1")),
  ),
);
app.get(
  "/api/teacher/materials",
  auth("guru"),
  wrap(async (req, res) =>
    res.json(await q("SELECT * FROM materials WHERE owner=?", [req.user.id])),
  ),
);
app.post(
  "/api/teacher/materials",
  auth("guru"),
  wrap(async (req, res) => {
    const b = req.body,
      p = [
        str(b.topic, 30),
        str(b.title),
        str(b.body, 50000),
        String(b.media || ""),
        !!b.published,
      ];
    if (b.id)
      await q(
        "UPDATE materials SET topic=?,title=?,body=?,media=?,published=? WHERE id=? AND owner=?",
        [...p, b.id, req.user.id],
      );
    else
      await q(
        "INSERT INTO materials(topic,title,body,media,published,owner) VALUES(?,?,?,?,?,?)",
        [...p, req.user.id],
      );
    res.json({ ok: true });
  }),
);
app.delete(
  "/api/teacher/materials/:id",
  auth("guru"),
  wrap(async (req, res) => {
    await q("DELETE FROM materials WHERE id=? AND owner=?", [
      req.params.id,
      req.user.id,
    ]);
    res.json({ ok: true });
  }),
);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});
app.post(
  "/api/upload",
  auth("guru"),
  upload.single("file"),
  wrap(async (req, res) => {
    const f = req.file;
    if (!f) fail("Pilih berkas");
    const b = f.buffer;
    let ext =
      b[0] === 255 && b[1] === 216
        ? "jpg"
        : b
              .subarray(0, 8)
              .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
          ? "png"
          : b.subarray(4, 8).toString() === "ftyp"
            ? "mp4"
            : b.subarray(0, 3).toString() === "ID3" ||
                (b[0] === 255 && (b[1] & 224) === 224)
              ? "mp3"
              : null;
    if (!ext) fail("Format tidak didukung");
    const name = crypto.randomUUID() + "." + ext;
    await fs.writeFile(path.join("uploads", name), b);
    res.json({ url: "/uploads/" + name });
  }),
);
app.post(
  "/api/progress",
  auth("siswa"),
  wrap(async (req, res) => {
    const b = req.body;
    await q(
      "INSERT INTO progress VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE section=VALUES(section),done=GREATEST(done,VALUES(done))",
      [
        req.user.id,
        integer(b.id, 1, 2147483647),
        integer(b.section, 1, 1000),
        !!b.done,
      ],
    );
    res.json({ ok: true });
  }),
);
app.get(
  "/api/progress",
  auth("siswa"),
  wrap(async (req, res) =>
    res.json(await q("SELECT * FROM progress WHERE user_id=?", [req.user.id])),
  ),
);
app.get(
  "/api/teacher/questions",
  auth("guru"),
  wrap(async (req, res) =>
    res.json(await q("SELECT * FROM questions WHERE owner=?", [req.user.id])),
  ),
);
app.post(
  "/api/teacher/questions",
  auth("guru"),
  wrap(async (req, res) => {
    const b = req.body;
    const opts = b.kind === "choice" ? b.options : [];
    if (
      !["choice", "number"].includes(b.kind) ||
      !Array.isArray(opts) ||
      opts.some((x) => typeof x !== "string") ||
      (b.kind === "choice" && (!opts.includes(b.answer) || opts.length < 2)) ||
      (b.kind === "number" &&
        (!String(b.answer).trim() || !Number.isFinite(Number(b.answer))))
    )
      fail("Kunci atau pilihan tidak valid");
    const tol =
      b.tolerance === "" || b.tolerance == null ? null : Number(b.tolerance);
    if (tol !== null && (!Number.isFinite(tol) || tol < 0))
      fail("Toleransi tidak valid");
    const p = [
      str(b.topic, 30),
      str(b.prompt, 5000),
      b.kind,
      JSON.stringify(opts),
      str(String(b.answer)),
      str(b.explanation, 5000),
      tol,
    ];
    if (b.id)
      await q(
        "UPDATE questions SET topic=?,prompt=?,kind=?,options=?,answer=?,explanation=?,tolerance=? WHERE id=? AND owner=?",
        [...p, b.id, req.user.id],
      );
    else
      await q(
        "INSERT INTO questions(topic,prompt,kind,options,answer,explanation,tolerance,owner) VALUES(?,?,?,?,?,?,?,?)",
        [...p, req.user.id],
      );
    res.json({ ok: true });
  }),
);
app.delete(
  "/api/teacher/questions/:id",
  auth("guru"),
  wrap(async (req, res) => {
    await q("DELETE FROM questions WHERE id=? AND owner=?", [
      req.params.id,
      req.user.id,
    ]);
    res.json({ ok: true });
  }),
);
app.post(
  "/api/teacher/quizzes",
  auth("guru"),
  wrap(async (req, res) => {
    const b = req.body,
      ids = b.ids;
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 100 ||
      new Set(ids).size !== ids.length
    )
      fail("Pilih soal");
    for (const id of ids) {
      if (
        !(
          await q("SELECT id FROM questions WHERE id=? AND owner=?", [
            id,
            req.user.id,
          ])
        ).length
      )
        fail("Soal tidak tersedia");
    }
    await q(
      "INSERT INTO quizzes(owner,title,seconds,attempts,passing,shuffle,question_ids) VALUES(?,?,?,?,?,?,?)",
      [
        req.user.id,
        str(b.title),
        integer(b.seconds, 10, 7200),
        integer(b.attempts, 1, 20),
        integer(b.passing, 0, 100),
        !!b.shuffle,
        JSON.stringify(ids),
      ],
    );
    res.json({ ok: true });
  }),
);
app.get(
  "/api/quizzes",
  auth("siswa"),
  wrap(async (req, res) =>
    res.json(
      await q(
        "SELECT q.id,q.title,q.seconds,q.attempts,q.passing,JSON_LENGTH(q.question_ids) AS total,(SELECT COUNT(*) FROM attempts a WHERE a.quiz_id=q.id AND a.user_id=?) AS used FROM quizzes q",
        [req.user.id],
      ),
    ),
  ),
);
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const publicAttempt = (a) => ({
  id: a.id,
  deadline: a.deadline,
  answers: json(a.answers),
  questions: json(a.snapshot).map(({ id, prompt, kind, options }) => ({
    id,
    prompt,
    kind,
    options,
  })),
});
app.post(
  "/api/quizzes/:id/start",
  auth("siswa"),
  wrap(async (req, res) => {
    const c = await db.getConnection();
    try {
      await c.beginTransaction();
      await c.execute("SELECT id FROM users WHERE id=? FOR UPDATE", [
        req.user.id,
      ]);
      const [[quiz]] = await c.execute("SELECT * FROM quizzes WHERE id=?", [
        req.params.id,
      ]);
      if (!quiz) fail("Kuis tidak ditemukan");
      const [old] = await c.execute(
        "SELECT * FROM attempts WHERE user_id=? AND quiz_id=?",
        [req.user.id, quiz.id],
      );
      const active = old.find((a) => a.finished === null);
      if (active) {
        await c.commit();
        return res.json(publicAttempt(active));
      }
      if (old.length >= quiz.attempts) fail("Kesempatan habis");
      let items = [];
      for (const id of json(quiz.question_ids)) {
        const [[s]] = await c.execute("SELECT * FROM questions WHERE id=?", [
          id,
        ]);
        if (!s) fail("Guru perlu memperbarui kuis");
        s.options = json(s.options);
        if (quiz.shuffle) shuffle(s.options);
        items.push(s);
      }
      if (quiz.shuffle) shuffle(items);
      const started = now(),
        deadline = started + quiz.seconds * 1000;
      const [r] = await c.execute(
        "INSERT INTO attempts(user_id,quiz_id,started,deadline,snapshot,answers) VALUES(?,?,?,?,?,?)",
        [req.user.id, quiz.id, started, deadline, JSON.stringify(items), "{}"],
      );
      await c.commit();
      res.json(
        publicAttempt({
          id: r.insertId,
          deadline,
          snapshot: items,
          answers: {},
        }),
      );
    } catch (e) {
      await c.rollback();
      throw e;
    } finally {
      c.release();
    }
  }),
);
async function finish(a) {
  const answers = json(a.answers),
    items = json(a.snapshot);
  const review = items.map((s) => {
    const value = String(answers[s.id] ?? "")
      .trim()
      .replace(",", ".");
    const correct =
      s.kind === "choice"
        ? answers[s.id] === s.answer
        : value !== "" &&
          Number.isFinite(Number(value)) &&
          Math.abs(Number(value) - Number(s.answer)) <=
            (s.tolerance ?? Math.abs(Number(s.answer)) * 0.01) + 1e-10;
    return {
      prompt: s.prompt,
      answer: s.answer,
      explanation: s.explanation,
      given: answers[s.id],
      correct,
    };
  });
  const score = (100 * review.filter((x) => x.correct).length) / items.length;
  await q(
    "UPDATE attempts SET score=?,finished=? WHERE id=? AND finished IS NULL",
    [score, now(), a.id],
  );
  return { score, review };
}
app.post(
  "/api/attempts/:id",
  auth("siswa"),
  wrap(async (req, res) => {
    const [a] = await q("SELECT * FROM attempts WHERE id=? AND user_id=?", [
      req.params.id,
      req.user.id,
    ]);
    if (!a) fail("Percobaan tidak ditemukan", 404);
    if (!a.finished && now() < a.deadline) {
      const answers = {};
      for (const s of json(a.snapshot)) {
        const v = req.body.answers?.[s.id];
        if (typeof v === "string" && v.length <= 500) answers[s.id] = v;
      }
      await q(
        "UPDATE attempts SET answers=? WHERE id=? AND finished IS NULL AND deadline>?",
        [JSON.stringify(answers), a.id, now()],
      );
      a.answers = answers;
    }
    if (a.finished || req.body.submit || now() >= a.deadline)
      return res.json(await finish(a));
    res.json({ ok: true });
  }),
);
setInterval(async () => {
  try {
    for (const a of await q(
      "SELECT * FROM attempts WHERE finished IS NULL AND deadline<=?",
      [now()],
    ))
      await finish(a);
  } catch (e) {
    console.error(e.message);
  }
}, 5000).unref();
app.get(
  "/api/history",
  auth("siswa"),
  wrap(async (req, res) =>
    res.json(
      await q(
        "SELECT a.id,q.title,a.score,a.finished FROM attempts a JOIN quizzes q ON q.id=a.quiz_id WHERE a.user_id=? AND a.finished IS NOT NULL",
        [req.user.id],
      ),
    ),
  ),
);
app.get(
  "/api/health",
  wrap(async (req, res) => {
    await q("SELECT 1");
    res.json({ ok: true });
  }),
);
app.use("/api", (req, res) =>
  res.status(404).json({ error: "Endpoint API tidak ditemukan" }),
);
app.use(express.static("dist"));
app.get(/.*/, (req, res) => res.sendFile(path.resolve("dist/index.html")));
app.use((e, req, res, next) => {
  console.error(e.message);
  res.status(e.status || (e.code === "ER_DUP_ENTRY" ? 409 : 500)).json({
    error: e.status
      ? e.message
      : e.code === "ER_DUP_ENTRY"
        ? "Data sudah terdaftar"
        : "Terjadi kesalahan server",
  });
});
app.listen(process.env.PORT || 3001, () => console.log("GerakLab API siap"));
