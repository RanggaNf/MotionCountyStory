<div align="center">

<img src="https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/colored.png" width="100%" />

# 📖 MotionCountyStory

**Platform Interaktif untuk Membaca & Menulis Cerita Berbasis Chapter**

Dilengkapi admin panel, manajemen konten, sistem views counter, proteksi spam, dan backup & restore data.

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)

</div>

---

## 📋 Deskripsi

**MotionCountyStory** adalah platform web interaktif untuk membaca dan menulis cerita dengan sistem **chapter**, mirip platform novel online. Penulis dapat mengelola konten cerita melalui admin panel, sementara pembaca dapat menikmati cerita dengan pengalaman baca yang nyaman.

Platform ini dilengkapi sistem **views counter** untuk melacak popularitas cerita, **proteksi anti-spam** untuk menjaga kualitas interaksi (komentar/like), serta fitur **backup & restore** untuk keamanan data konten.

Project ini merupakan bagian dari portfolio pengembangan software oleh **Mohamad Rangga Nur Faizin**, yang mencakup berbagai bidang mulai dari *Android Development*, *Backend Engineering*, *Internet of Things (IoT)*, *Machine Learning*, hingga *Web Development*.

---

## ✨ Fitur Utama

| Fitur | Deskripsi |
|---|---|
| 📚 **Baca & Tulis Cerita** | Antarmuka untuk membaca dan menulis cerita secara online |
| 📑 **Sistem Chapter** | Pengelolaan cerita berbasis chapter/bab yang terstruktur |
| 🛠️ **Admin Panel** | Dashboard khusus untuk mengelola konten dan pengguna |
| 📝 **Manajemen Konten** | CRUD cerita, chapter, dan metadata terkait |
| 👁️ **Views Counter** | Pelacakan jumlah pembaca pada tiap cerita/chapter |
| 🛡️ **Proteksi Anti-Spam** | Mencegah spam pada komentar, like, atau interaksi lain |
| 💾 **Backup & Restore** | Cadangan data konten dan pemulihan saat diperlukan |

---

## 🛠️ Teknologi yang Digunakan

**Frontend**
- 🟧 **HTML5** — Struktur markup halaman
- 🟦 **CSS3** — Styling antarmuka pengguna
- 🟨 **JavaScript (Vanilla)** — Logika interaktivitas di sisi client
- 📊 **Chart.js** — Visualisasi data statistik views/pembaca di admin panel

**Backend & Database**
- 🔥 **Firebase Firestore** — Database NoSQL untuk menyimpan cerita, chapter, dan komentar
- 🔐 **Firebase Authentication** — Autentikasi penulis & admin
- 📦 **Firebase Storage** — Penyimpanan aset (cover cerita, gambar)
- ☁️ **Firebase Cloud Functions** — Logika server-side (validasi, trigger otomatis)
- 🌐 **Firebase Hosting** — Deployment dan hosting aplikasi web

**Keamanan & Utilitas**
- 🤖 **Google reCAPTCHA** — Proteksi anti-spam pada form komentar dan interaksi
- 🧰 **Firebase Security Rules** — Kontrol akses data di level database
- 🗜️ **JSON Export/Import** — Mekanisme backup & restore data konten

**Tools & Development**
- 📦 **npm** — Manajemen dependensi package
- 🔧 **Git & GitHub** — Version control dan kolaborasi kode
- 🧹 **ESLint** — Menjaga konsistensi dan kualitas kode JavaScript

---

## 📁 Struktur Project

```
MotionCountyStory/
├── src/                    # Source code utama
│   ├── components/         # Komponen UI (reader, editor, dsb)
│   ├── pages/               # Halaman utama (Home, Baca, Tulis, Admin)
│   ├── admin/                # Modul admin panel & manajemen konten
│   └── services/             # Integrasi Firebase (Firestore, Auth, Storage)
├── assets/                  # Asset (gambar, font, ikon, dll)
├── config/                  # Konfigurasi project & Firebase
├── README.md                # Dokumentasi project
└── .gitignore                # File yang diabaikan Git
```

---

## 🚀 Cara Menjalankan

### Prasyarat

Pastikan tools berikut sudah terinstall di sistem Anda:

- [Node.js](https://nodejs.org/) (versi LTS direkomendasikan)
- npm atau yarn
- Akun [Firebase](https://firebase.google.com/) dengan project Firestore, Auth, dan Storage aktif

### Instalasi

```bash
# 1. Clone repository
git clone https://github.com/RanggaNf/MotionCountyStory.git

# 2. Masuk ke folder project
cd MotionCountyStory

# 3. Install dependencies
npm install
```

### Menjalankan Secara Lokal

```bash
npm run dev
```

Buka [http://localhost:5173](http://localhost:5173) (atau port yang tertera di terminal) untuk melihat hasilnya di browser.

### Build untuk Produksi

```bash
npm run build
```

---

## 📸 Screenshot

<img width="1672" height="941" alt="cbd710fb-d225-4a88-a2ed-3fd68eeb3632" src="https://github.com/user-attachments/assets/77d7e0b5-ed99-4329-ad8e-3af902659e2a" />


<div align="center">
  <img src="https://via.placeholder.com/800x400?text=MotionCountyStory" alt="MotionCountyStory Screenshot" width="600"/>
</div>

---

## 📊 Status Project

| Info | Detail |
|---|---|
| **Status** | ✅ Completed |
| **Kategori** | Website — Platform Baca & Tulis Cerita |
| **Periode** | 2024 – 2025 |

---

## 🤝 Kontribusi

Project ini adalah project personal untuk portfolio. Namun, jika Anda tertarik untuk berkontribusi atau memberikan saran, silakan ikuti langkah berikut:

1. **Fork** repository ini
2. Buat branch fitur baru
   ```bash
   git checkout -b fitur-keren
   ```
3. Commit perubahan Anda
   ```bash
   git commit -m "Menambahkan fitur keren"
   ```
4. Push ke branch Anda
   ```bash
   git push origin fitur-keren
   ```
5. Buat **Pull Request**

---

## 📝 Lisensi

Project ini dibuat untuk keperluan **portfolio** dan **pembelajaran**.

---

## 👤 Author

<div align="center">

<a href="https://github.com/RanggaNf">
  <img src="https://github.com/RanggaNf.png" width="100" style="border-radius: 50%;" alt="RanggaNf"/>
</a>

### Mohamad Rangga Nur Faizin

[![GitHub](https://img.shields.io/badge/GitHub-100000?style=for-the-badge&logo=github&logoColor=white)](https://github.com/RanggaNf)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://linkedin.com/in/rangganf)

🚀 Android Developer | IoT Engineer | Backend Developer | ML Enthusiast

</div>

---

<div align="center">

<img src="https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/colored.png" width="100%" />

⭐ **Jangan lupa beri bintang jika project ini bermanfaat!**

</div>
