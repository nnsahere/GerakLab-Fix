# GerakLab

GerakLab adalah aplikasi belajar fisika untuk gerak lurus beraturan (GLB), gerak lurus berubah beraturan (GLBB), dan gerak parabola. Pengunjung bisa membaca materi dan mencoba simulasi. Guru bisa menerbitkan materi dan membuat kuis. Siswa yang sudah masuk bisa menyimpan progres dan melihat riwayat nilai.

**Langsung ke** [Menjalankan proyek](#menjalankan-proyek) · [Instalasi pertama](#instalasi-pertama) · [Akun](#akun) · [Simulasi](#simulasi) · [Panduan guru](#panduan-guru) · [Panduan siswa](#panduan-siswa) · [Pemecahan masalah](#pemecahan-masalah) · [Pengujian dan build](#pengujian-dan-build)

## Menjalankan proyek

Jika proyek sudah dikonfigurasi, pastikan MySQL aktif. Buka folder proyek di VS Code lalu buka dua terminal di folder yang berisi `package.json`.

**Terminal 1 — server dan database**

```sh
npm run server
```

Tunggu pesan `GerakLab API siap`. Buka [pemeriksaan API](http://localhost:3001/api/health). Hasil `{"ok":true}` berarti API dapat mengakses MySQL.

**Terminal 2 — tampilan aplikasi**

```sh
npm run dev
```

Buka [GerakLab](http://localhost:5173) atau alamat **Local** yang ditampilkan Vite. Biarkan kedua terminal berjalan. Untuk berhenti, tekan **Ctrl+C** di masing-masing terminal. Setelah mengubah `.env`, hentikan dan jalankan ulang server.

## Instalasi pertama

Siapkan Node.js 20 atau lebih baru, npm, dan MySQL 8 atau lebih baru. Panduan ini mengikuti konfigurasi MySQL lokal di `server/index.js`.

### 1. Pasang dependensi

```sh
node --version
npm --version
mysql --version
npm ci
```

Jalankan perintah di folder utama proyek. `npm ci` memasang dependensi sesuai `package-lock.json` dan mengganti isi `node_modules`.

### 2. Buat database

Jalankan layanan MySQL, lalu buka klien MySQL.

```sh
mysql -u root -p
```

Masukkan kata sandi MySQL saat diminta. Di prompt MySQL, jalankan perintah berikut.

```sql
CREATE DATABASE IF NOT EXISTS geraklab CHARACTER SET utf8mb4;
SHOW VARIABLES LIKE 'socket';
EXIT;
```

Server memakai pengguna `root`, database `geraklab`, dan socket `/tmp/mysql.sock`. Bila lokasi socket berbeda, sesuaikan `socketPath` pada `mysql.createPool` di `server/index.js`. Untuk MySQL melalui TCP, misalnya di Windows, ganti properti `socketPath` dengan `host: "127.0.0.1", port: 3306` dan sesuaikan pengguna bila perlu.

Saat server mulai, tabel yang belum ada dibuat dari `server/schema.sql`. Perubahan struktur tabel lama perlu ditangani terpisah.

### 3. Atur file .env

Buka `.env` di folder yang sama dengan `package.json`. Jika belum ada, buat file tersebut. Pertahankan nilai yang sudah berfungsi. Tulis satu pengaturan per baris dengan format `NAMA_VARIABEL=nilai`. Untuk menjalankan aplikasi lokal, gunakan dua pengaturan berikut dan lengkapi variabel lain sesuai tabel.

```dotenv
APP_URL=http://localhost:5173
PORT=3001
```

Buat nilai acak untuk `JWT_SECRET` dengan perintah ini.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

| Variabel                            | Kegunaan                                                                                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `DB_PASSWORD`                       | Kata sandi pengguna MySQL. Jika akun lokal memang tanpa sandi, gunakan `DB_PASSWORD=`. Kode saat ini mengabaikan `MYSQL_URL`. |
| `JWT_SECRET`                        | Rahasia penandatanganan sesi, minimal 32 karakter. Menggantinya membuat sesi lama tidak berlaku.                              |
| `APP_URL`                           | Alamat aplikasi tanpa garis miring di akhir. Tautan verifikasi dan pemulihan memakai alamat ini.                              |
| `PORT`                              | Port API, bawaan 3001. Jika diubah, sesuaikan kedua target di `vite.config.js` lalu mulai ulang Vite.                         |
| `TEACHER_EMAIL`, `TEACHER_PASSWORD` | Akun guru yang disiapkan saat server mulai. Gunakan email yang berbeda dari akun siswa.                                       |

Simpan `.env` secara pribadi. Jangan sertakan file tersebut, tautan pemulihan, atau data pengguna saat membagikan proyek. Folder ini belum memiliki `.gitignore`. Jika memakai Git, abaikan setidaknya `.env`, `node_modules/`, `dist/`, dan `uploads/` sebelum menambahkan file.

### 4. Atur pengiriman email bila diperlukan

Untuk pengujian lokal, biarkan `SMTP_HOST` kosong. Cari baris `DEV EMAIL` di terminal **server** sesudah mendaftar atau meminta pemulihan. Salin seluruh tautan ke browser. Tautan berlaku satu jam.

Untuk mengirim melalui email, masukkan alamat server di `SMTP_HOST`, port di `SMTP_PORT` (bawaan 587), nama pengguna di `SMTP_USER`, dan kata sandi layanan di `SMTP_PASS`. Isi `SMTP_FROM` dengan alamat pengirim yang disetujui penyedia email.

Port 465 mengaktifkan TLS langsung. Dalam mode `NODE_ENV=production`, pengiriman tautan memerlukan SMTP. Setelah selesai, ikuti [Menjalankan proyek](#menjalankan-proyek).

## Akun

- **Guru** — Buka **Masuk / Daftar**, gunakan email dan sandi guru dari `.env`, lalu pilih **Masuk ke GerakLab**. Akun guru baru langsung terverifikasi. Dalam mode pengembangan, server menyamakan kembali sandi guru dengan `TEACHER_PASSWORD` saat mulai. Dalam mode produksi, sandi akun yang sudah ada tidak disamakan otomatis.
- **Siswa** — Pilih **Masuk / Daftar → Daftar**, isi nama, email, dan sandi, lalu pilih **Buat akun**. Buka tautan verifikasi dari email atau terminal server, tekan **Verifikasi akun**, lalu masuk.
- **Lupa sandi** — Pilih **Lupa kata sandi**, isi email, tekan **Kirim tautan**, buka tautannya, lalu pilih **Simpan kata sandi** setelah mengisi sandi baru.
- **Keluar** — Buka **Akun Saya** lalu pilih **Keluar**. Sesi login berlaku delapan jam. Gunakan jendela privat terpisah untuk menguji peran siswa saat guru masih masuk.

Gunakan sandi minimal 8 karakter dan maksimal 72 byte. Beberapa karakter memakai lebih dari satu byte. Lima kegagalan berturut-turut pada akun yang ada menyebabkan penundaan login selama 15 menit.

## Simulasi

Buka **Simulasi**, pilih topik, isi parameter, lalu tekan **Jalankan**. Gunakan **Jeda**, **Lanjutkan**, atau **Ulangi** untuk mengatur animasi. Baca **Hasil akhir** setelah mengubah parameter dan menjalankan ulang simulasi.

| Topik    | Contoh masukan                                                        | Hasil yang bisa diperiksa                 |
| -------- | --------------------------------------------------------------------- | ----------------------------------------- |
| GLB      | Posisi awal 0 m, kecepatan 5 m/s, waktu 4 s                           | Posisi akhir 20 m                         |
| GLBB     | Posisi awal 0 m, kecepatan awal 5 m/s, percepatan 2 m/s², waktu 4 s   | Posisi akhir 36 m, kecepatan akhir 13 m/s |
| Parabola | Kecepatan awal 20 m/s, sudut 30°, tinggi awal 0 m, gravitasi 9.8 m/s² | Waktu terbang sekitar 2,04 s              |

Periksa pilihan satuan **m/s** atau **km/jam** untuk gerak lurus. Pada GLBB, coba **Mode pengereman** atau **Bandingkan GLB**. Di **Kalkulator GLB**, pilih besaran yang dicari lalu tekan **Hitung**. Menu **Contoh** menyediakan **Lihat penyelesaian** dan **Coba di simulasi**.

## Panduan guru

### Menerbitkan materi

1. Masuk sebagai guru, lalu buka **Dasbor Guru → Materi → Materi baru**.
2. Isi topik persis `GLB`, `GLBB`, atau `Parabola`. Aplikasi mencocokkan huruf besar dan kecil.
3. Isi judul dan isi materi. Pisahkan setiap bagian dengan satu baris kosong agar siswa bisa memilih **Lanjut**.
4. Jika perlu, pilih satu berkas JPG, PNG, MP3, atau MP4 maksimal 50 MB. Tunggu unggahan selesai. Berkas disimpan di `uploads/` dan dapat diakses melalui URL. Hindari media pribadi.
5. Tekan **Pratinjau**, lalu **Simpan draf** untuk menyimpan secara privat di daftar guru atau **Terbitkan** agar materi muncul di menu **Materi**.
6. Untuk mengubah materi, pilih **Edit** lalu simpan kembali. Memilih **Simpan draf** pada materi terbit akan menyembunyikannya dari daftar publik. **Hapus** langsung menghapus entri.

### Mengisi bank soal

Pilih **Bank soal → Soal baru**. Isi topik, pertanyaan, jenis, kunci jawaban, dan pembahasan. Tekan **Simpan soal**.

| Jenis         | Contoh pertanyaan                                                   | Pilihan dan kunci                                                                       |
| ------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Isian angka   | Benda bergerak 5 m/s selama 4 s. Berapa perpindahannya dalam meter? | Kunci `20`, tanpa satuan. Pembahasan `5 × 4 = 20 m`.                                    |
| Pilihan ganda | Besaran apa yang tetap pada GLB?                                    | Masukkan `Kecepatan\|Posisi\|Waktu`. Isi kunci `Kecepatan` persis seperti teks pilihan. |

Pisahkan minimal dua pilihan dengan karakter `|`. Untuk kunci angka desimal gunakan titik. Toleransi kosong berarti 1% dari nilai mutlak kunci. Untuk kunci 20, rentangnya 19,8 sampai 20,2. Toleransi yang diisi bersifat absolut sehingga nilai `0.5` menerima 19,5 sampai 20,5.

### Membuat kuis

1. Simpan soal terlebih dahulu. Di **Buat kuis**, isi judul dan pengaturan.
2. Atur waktu 10–7.200 detik, kesempatan 1–20 kali, dan ketuntasan 0–100. Nilai awal masing-masing 300 detik, 3 kali, dan 75.
3. Centang **Acak soal dan pilihan** jika diperlukan. Pilih 1–100 soal lalu tekan **Buat kuis**.
4. Pastikan muncul pesan **Kuis berhasil dibuat**. Periksa daftar **Kuis** melalui akun siswa.

Kuis tersedia bagi semua siswa yang masuk. Belum ada pembagian kelas, panel admin, atau editor kuis. Hindari menghapus soal yang sudah dipakai karena siswa bisa gagal memulai kuis. Percobaan yang sudah dimulai memakai salinan soal saat itu.

## Panduan siswa

### Membaca dan menyelesaikan materi

1. Masuk sebagai siswa agar progres tersimpan di MySQL.
2. Buka **Materi**, pilih topik, lalu cari judul materi yang diterbitkan guru di bawah ringkasan bawaan.
3. Pilih **Lanjut** sampai bagian terakhir. Klik **Tandai selesai** dan tunggu **✓ Materi selesai**.
4. Buka ulang topik yang sama untuk melihat status. Guru dan pengunjung menyimpan progres hanya di sesi tab tersebut. Ringkasan bawaan tidak memiliki tombol selesai.

### Mengerjakan kuis

1. Buka **Kuis** dan pilih **Mulai / lanjutkan**. Percobaan aktif dilanjutkan dengan batas waktu semula.
2. Isi jawaban. Gunakan **Sebelumnya** dan **Berikutnya** untuk berpindah soal. Jawaban angka boleh memakai koma atau titik desimal.
3. Aplikasi mencoba menyimpan jawaban setiap 5 detik. Waktu tetap berjalan saat tab ditutup. Tekan **Kirim jawaban** sebelum waktu habis agar jawaban terakhir terkirim.
4. Saat waktu habis, server menyelesaikan percobaan dari jawaban yang diterima. Nilai dihitung dari persentase jawaban benar. Baca pembahasan pada layar hasil.
5. Buka **Progres Saya** untuk riwayat nilai kuis. Status selesai membaca ada di halaman **Materi**.

## Pemecahan masalah

| Gejala                                        | Langkah pemeriksaan                                                                                                                                            |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Halaman tidak terbuka                         | Periksa kedua terminal dan buka alamat yang dicetak Vite. Jika port berubah, sesuaikan `APP_URL`.                                                              |
| API 502 atau koneksi gagal                    | Cek [kesehatan API](http://localhost:3001/api/health), pesan terminal server, port, dan layanan MySQL.                                                         |
| `ENOENT /tmp/mysql.sock` atau `Access denied` | Periksa lokasi socket, pengguna MySQL, dan `DB_PASSWORD` sesuai langkah instalasi.                                                                             |
| `Unknown database 'geraklab'`                 | Buat database terlebih dahulu, lalu mulai ulang server.                                                                                                        |
| `JWT_SECRET minimal 32 karakter`              | Buat rahasia acak, simpan di `.env` pada folder utama, lalu jalankan ulang server.                                                                             |
| Email atau kata sandi salah                   | Periksa akun yang digunakan, huruf kapital, dan spasi pada sandi. Jika login ditunda, tunggu 15 menit. Gunakan pemulihan sandi bila perlu.                     |
| Email verifikasi tidak masuk                  | Periksa spam atau cari `DEV EMAIL` di terminal server lokal. Pastikan alamat aplikasi pada tautan sesuai dengan port yang aktif.                               |
| Dasbor tidak merespons                        | Pastikan masuk sebagai guru. Tunggu proses simpan selesai dan baca pesan di kanan bawah. Jika muncul permintaan login, keluar lalu masuk lagi.                 |
| Materi tidak muncul                           | Pastikan status **Terbit**, ejaan topik sesuai, lalu buka ulang menu **Materi**.                                                                               |
| Tombol selesai tidak muncul                   | Cari materi terbitan guru dan lanjutkan ke bagian terakhir. Jika sudah ada tanda centang, materi sudah selesai.                                                |
| Kuis tidak bisa dibuat                        | Isi judul, periksa batas angka, lalu centang setidaknya satu soal yang sudah tersimpan.                                                                        |
| Tampilan masih versi lama                     | Muat ulang dengan **Command+Shift+R** di Mac atau **Ctrl+Shift+R** di Windows/Linux. Jika memakai `npm start`, jalankan ulang build setelah mengubah tampilan. |

## Pengujian dan build

| Perintah        | Fungsi                                                                 |
| --------------- | ---------------------------------------------------------------------- |
| `npm test`      | Menjalankan pengujian modul fisika di `physics.test.js`.               |
| `npm run build` | Membuat berkas tampilan di `dist/`.                                    |
| `npm start`     | Menjalankan server yang menyajikan API dan hasil build pada satu port. |

Untuk mencoba hasil build lokal, hentikan server pengembangan, ubah `APP_URL` menjadi `http://localhost:3001` bila memakai port bawaan, lalu jalankan perintah berikut.

```sh
npm run build
npm start
```

Buka [hasil build lokal](http://localhost:3001). Saat kembali memakai Vite, kembalikan `APP_URL` ke alamat Vite. Perintah `npm start` tidak mengatur `NODE_ENV=production` secara otomatis.

### Pemeriksaan sebelum digunakan di kelas

- [ ] API mengembalikan `{"ok":true}`.
- [ ] Guru dapat membuat draf, melihat pratinjau, dan menerbitkan materi dua bagian.
- [ ] Siswa dapat mendaftar, memverifikasi akun, dan masuk.
- [ ] Siswa dapat menyelesaikan materi dan melihat tanda centang setelah memuat ulang.
- [ ] Guru dapat membuat satu soal angka, satu pilihan ganda, dan satu kuis.
- [ ] Siswa dapat mengirim jawaban dan melihat nilai di **Progres Saya**.
- [ ] Simulasi menghasilkan nilai sesuai contoh.

### Berkas penting

| Lokasi                                 | Isi                                                            |
| -------------------------------------- | -------------------------------------------------------------- |
| `index.html`, `src/main.jsx`           | Halaman utama, navigasi, dan simulasi                          |
| `src/account.jsx`                      | Akun, dasbor guru, materi terbitan, progres, dan kuis          |
| `src/physics.js`, `physics.test.js`    | Perhitungan fisika dan pengujiannya                            |
| `src/style.css`                        | Tampilan aplikasi                                              |
| `server/index.js`, `server/schema.sql` | API, autentikasi, koneksi MySQL, dan struktur tabel            |
| `vite.config.js`                       | Penerusan permintaan `/api` dan `/uploads` selama pengembangan |

Gunakan akun uji saat memeriksa alur pembelajaran. Sebelum memakai data siswa nyata, siapkan HTTPS, SMTP, akun database dengan hak terbatas, cadangan MySQL dan `uploads/`, kebijakan privasi, serta persetujuan wali. Lakukan audit keamanan dan pengujian integrasi, aksesibilitas, beban, serta penggunaan serentak. Materi bawaan masih ringkas dan belum dilengkapi paket audio, video, atau takarir.
