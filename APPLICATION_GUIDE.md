# 📖 Motion County Story - Dokumentasi Aplikasi

## Daftar Isi

1. [Struktur Project](#struktur-project)
2. [Teknologi yang Digunakan](#teknologi)
3. [Setup Awal](#setup-awal)
4. [Deployment](#deployment)
5. [Security](#security)
6. [Collections & Data](#collections--data)

---

## Struktur Project

```
MotionCountyStory/
├── public/                 # Frontend aplikasi
│   ├── index.html         # Landing page
│   ├── chapter.html       # Halaman chapter detail
│   ├── admin.html         # Admin panel
│   ├── login.html         # Login page
│   ├── src/
│   │   ├── css/           # Stylesheet
│   │   ├── js/            # Frontend JavaScript
│   │   │   ├── chapters.js
│   │   │   ├── comment-handler.js (XSS protection ✅)
│   │   │   ├── admin-auth.js
│   │   │   └── views-counter.js
│   │   └── config/
│   │       └── firebase-config.js
│   └── test-security.html # Security testing page
│
├── functions/             # Cloud Functions
│   ├── index.js          # Main function handlers
│   └── security-monitoring.js
│
├── scripts/              # Utility scripts
│   ├── backup.js         # Backup database
│   └── serviceAccountKey.json (in .gitignore)
│
├── firestore.rules       # Database security rules ✅
├── storage.rules         # Storage security rules
├── firebase.json         # Firebase config
├── .env                  # Environment variables (credentials)
└── package.json
```

---

## Teknologi

| Layer            | Technology                               |
| ---------------- | ---------------------------------------- |
| **Frontend**     | Vanilla JavaScript ES6, HTML5, CSS3      |
| **Backend**      | Node.js, Firebase Cloud Functions        |
| **Database**     | Firestore (NoSQL)                        |
| **Storage**      | Firebase Storage                         |
| **Auth**         | Firebase Authentication                  |
| **Hosting**      | Firebase Hosting                         |
| **SDK Versions** | Firebase SDK v10.6.0, Admin SDK v11.11.1 |

---

## Setup Awal

### 1. Install Dependencies

```bash
npm install
cd functions && npm install && cd ..
```

### 2. Setup Environment

Buat file `.env` di root project:

```env
FIREBASE_PROJECT_ID=motioncountystory
FIREBASE_PRIVATE_KEY=<your-private-key>
FIREBASE_CLIENT_EMAIL=<your-service-account-email>
FIREBASE_AUTH_URI=https://accounts.google.com/o/oauth2/auth
FIREBASE_TOKEN_URI=https://oauth2.googleapis.com/token
```

### 3. Configure Firebase CLI

```bash
firebase login
firebase use motioncountystory
```

### 4. Test Locally

```bash
firebase emulators:start
# Di terminal lain:
npm run backup
```

---

## Deployment

### Deploy Firestore Rules

```bash
firebase deploy --only firestore:rules
```

✅ Rules deploy otomatis saat perubahan di `firestore.rules`

### Deploy Storage Rules

```bash
firebase deploy --only storage
```

### Deploy Cloud Functions

```bash
firebase deploy --only functions
```

### Deploy Aplikasi (Frontend)

```bash
firebase deploy --only hosting
```

### Deploy Semua

```bash
firebase deploy
```

**Live URL:** https://motioncountystory.web.app

---

## Security

### 🔒 Proteksi XSS

- Semua input user di-escape sebelum disimpan ke database
- Display-time escaping untuk extra protection
- Implementasi: `escapeHtml()` di `comment-handler.js`

### 🔒 Firestore Rules

```
- CREATE: Admin only (dari app)
- READ: Public (untuk chapters/segments)
- UPDATE: Admin only (dari Firebase Console saja)
- DELETE: Admin only (dari Firebase Console saja)
```

### 🔒 Rate Limiting

- 10 comments per IP per jam
- Cloud Function monitoring
- Automatic blocking IP violations

### 🔒 Immutable Collections

| Collection            | Immutable? | Reason             |
| --------------------- | ---------- | ------------------ |
| chapters              | ✅ Yes     | Content protection |
| segments              | ✅ Yes     | Content protection |
| comments              | ✅ Yes     | Audit trail        |
| contacts              | ✅ Yes     | Audit trail        |
| admin_login_logs      | ✅ Yes     | Security logs      |
| security_visitor_logs | ✅ Yes     | Security logs      |

---

## Collections & Data

### 📚 chapters

```javascript
{
  id: "chapter-1",
  title: "Chapter Title",
  content: "Chapter content...",
  author: "Author name",
  createdAt: timestamp,
  views: 1234,
  published: true
}
```

### 📄 segments

```javascript
{
  id: "segment-1",
  chapterId: "chapter-1",
  text: "Segment text...",
  order: 1
}
```

### 💬 comments

```javascript
{
  id: "comment-1",
  segmentId: "segment-1",
  author: "User name",
  text: "Comment text (escaped)",
  createdAt: timestamp,
  // NO UPDATE/DELETE ALLOWED
}
```

### 👤 users

```javascript
{
  id: "user-uid",
  email: "user@example.com",
  role: "user|admin",
  createdAt: timestamp
}
```

### 📋 contacts

```javascript
{
  id: "contact-1",
  name: "Name",
  email: "email@example.com",
  message: "Message content",
  createdAt: timestamp
}
```

---

## Testing Security

### Dari Browser Console

Buka aplikasi, tekan F12, paste di console:

```javascript
// Test DELETE (should be blocked)
let db;
if (typeof getFirestore !== "undefined") {
  db = getFirestore();
}
db.collection("chapters")
  .limit(1)
  .get()
  .then((s) => {
    s.forEach((d) => {
      db.collection("chapters")
        .doc(d.id)
        .delete()
        .catch((e) => console.log("✅ PROTECTED:", e.code));
    });
  });
```

**Expected result:** `✅ PROTECTED: permission-denied`

---

## Maintenance

### Backup Database

```bash
npm run backup
```

Backup otomatis tersimpan di folder `backups/`

### Monitor Logs

- Admin login logs: Firestore Console → admin_login_logs
- Security visitor logs: Firestore Console → security_visitor_logs
- Rate limit violations: Cloud Functions logs

### Update Content

1. Login ke admin panel
2. Buat chapter baru via form
3. Approve comments via admin dashboard
4. Data otomatis tersimpan ke Firestore

---

## Links Penting

- 🌐 **Live App:** https://motioncountystory.web.app
- 🔑 **Firebase Console:** https://console.firebase.google.com/project/motioncountystory
- 📚 **Firestore Database:** https://console.firebase.google.com/project/motioncountystory/firestore
- 👤 **Users:** https://console.firebase.google.com/project/motioncountystory/authentication
- ⚙️ **Cloud Functions:** https://console.firebase.google.com/project/motioncountystory/functions

---

## Support

Untuk pertanyaan atau masalah:

1. Check Firestore rules di Firebase Console
2. Check Cloud Functions logs
3. Test security dari browser console
4. Backup database sebelum melakukan perubahan besar
