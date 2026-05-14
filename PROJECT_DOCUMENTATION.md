# 📚 Motion County Story - Dokumentasi Project Lengkap

**Last Updated:** 16/11/2025 | **Version:** 2.0 | **Status:** ✅ Production Ready

---

## 📖 Daftar Isi

1. [Overview](#overview)
2. [Quick Start](#quick-start)
3. [Struktur Project](#struktur-project)
4. [Fitur Utama](#fitur-utama)
5. [Setup & Installation](#setup--installation)
6. [Deployment](#deployment)
7. [Database Schema](#database-schema)
8. [Security](#security)
9. [Maintenance](#maintenance)
10. [Troubleshooting](#troubleshooting)

---

## Overview

Motion County Story adalah platform publikasi digital yang dibangun dengan teknologi modern untuk menghadirkan cerita-cerita epik dari Motion County Roleplay. Platform ini menyediakan pengalaman membaca yang immersive dengan dukungan musik, customizable reading settings, interactive comments, dan real-time view tracking.

### Key Technologies

- **Frontend:** HTML5, CSS3, ES6+ JavaScript
- **Backend:** Firebase (Firestore, Realtime DB, Authentication, Hosting)
- **Infrastructure:** Global CDN, Automatic SSL, Auto-scaling
- **Security:** Firestore Rules, IP validation, XSS prevention, Rate limiting

### Live URL

```
https://motioncountystory.web.app
```

---

## Quick Start

### For Users

1. Buka https://motioncountystory.web.app
2. Jelajahi chapters dan baca cerita
3. Customize font size via button ⚙️
4. Gunakan music player 🎵 untuk background music
5. Berikan komentar pada halaman chapter

### For Admins

1. Login ke https://motioncountystory.web.app/login.html
2. Masukkan email: `motioncountyrp@gmail.com` atau `rangga102018@gmail.com`
3. Akses admin dashboard
4. Manage chapters, segments, view statistics

### For Developers

```bash
# Clone & setup
cd MotionCountyStory
npm install
firebase login

# Local development
firebase emulators:start

# Deploy
firebase deploy
```

---

## Struktur Project

```
MotionCountyStory/
│
├── 📄 public/                    # Frontend (hosted)
│   ├── index.html               # Home page
│   ├── chapter.html             # Chapter reading page
│   ├── about.html               # About page
│   ├── support.html             # Donation/support page
│   ├── admin.html               # Admin dashboard
│   ├── login.html               # Admin login
│   ├── ip-admin.html            # IP management (admin)
│   ├── security-test.html       # Security testing
│   ├── 404.html                 # Error page
│   ├── src/
│   │   ├── css/
│   │   │   ├── styles.css       # Global styles
│   │   │   ├── index.css        # Home styles
│   │   │   ├── landing.css      # Landing styles
│   │   │   ├── admin.css        # Admin styles
│   │   │   ├── login.css        # Login styles
│   │   │   └── theme.css        # Theme variables
│   │   ├── js/
│   │   │   ├── index.js         # Home page logic
│   │   │   ├── chapters.js      # Chapter loader
│   │   │   ├── admin-auth.js    # Admin auth
│   │   │   ├── admin-utils.js   # Admin utils
│   │   │   ├── comment-handler.js    # Comments
│   │   │   ├── ip-blocker.js         # IP validation
│   │   │   ├── ip-manager.js         # IP management
│   │   │   ├── music-player.js       # Music player
│   │   │   ├── views-counter.js      # View tracking
│   │   │   ├── visitor-tracker.js    # Visitor tracking
│   │   │   ├── cookies-tracker.js    # Cookie tracking
│   │   │   ├── security-console.js        # Admin console
│   │   │   ├── security-console-public.js # Public console
│   │   │   ├── login.js         # Login handler
│   │   │   ├── settings.js      # Font settings
│   │   │   ├── navigation.js    # Nav handler
│   │   │   └── script.module.js # Admin handler
│   │   ├── config/
│   │   │   └── firebase-config.js   # Firebase setup
│   │   └── data/
│   │       └── chapters.json        # Chapter metadata
│   └── music/                   # Local MP3 files
│
├── 📁 src/                       # Source backup
├── 📁 scripts/
│   ├── backup.js                # Backup script
│   ├── restore-firestore.js     # Restore script
│   └── serviceAccountKey.json   # Service account
│
├── 📁 functions/                # Cloud Functions (optional)
├── 📁 backups/                  # Backup storage
│
├── 📄 firestore.rules           # Firestore security
├── 📄 database.rules.json       # Realtime DB rules
├── 📄 firestore.indexes.json    # Firestore indexes
├── 📄 firebase.json             # Firebase config
├── 📄 package.json              # Dependencies
│
├── 📚 Documentation Files:
│   ├── README.md                # Main documentation
│   ├── BACKUP_GUIDE.md          # Backup procedures
│   ├── CLEANUP_REPORT.md        # Code cleanup log
│   ├── APPLICATION_GUIDE.md     # Feature guide
│   └── TESTING_CHECKLIST.md     # QA checklist
│
└── .env                         # Firebase credentials (local only)
```

---

## Fitur Utama

### 📖 Reading Experience

- **Multi-chapter Navigation:** Easy access to all story chapters
- **Customizable Font Size:** 4 levels (Kecil, Normal, Besar, Sangat Besar)
- **Progress Bar:** Visual indication of reading progress
- **Dark Theme:** Vintage western aesthetic optimized for reading
- **Responsive Design:** Works perfectly on desktop, tablet, mobile

### 🎵 Music Player

- **2-Track System:** Background music untuk immersion
- **Smart Dialog:** Auto-shows on chapter load with play/skip options
- **Volume Control:** Slider dengan 2.5x amplification (50% base = 125% actual)
- **Auto-Advance:** Automatically plays next track when current ends
- **Local Files:** MP3s stored locally (no CORS issues)

### 💬 Comments System

- **Real-time Loading:** Comments appear instantly
- **IP Validation:** Rate limiting (5 comments per 15 min per IP)
- **Injection Prevention:** SQL/JavaScript injection detection
- **XSS Protection:** HTML escaping on all output
- **Anonymous Support:** Can comment without login

### 📊 View Tracking

**Architecture:** Firestore-based view counter (migrated from RTDB on 19/11/2025)

**Structure:**

```
chapter_views/
├── {chapterId}/
│   └── viewers/
│       ├── {viewerId1}: { timestamp, viewerId }
│       ├── {viewerId2}: { timestamp, viewerId }
│       └── ... (unique viewer entries)
```

**How It Works:**

1. User visits chapter page
2. System generates unique `viewerId` = SHA-256(IP + User-Agent)
3. ViewerId stored in localStorage for consistency
4. System adds user to `chapter_views/{chapterId}/viewers/{viewerId}`
5. Firestore rules prevent duplicates (1 entry per IP+device)
6. View count = size of viewers collection

**Security:**

- ✅ No authentication required (public read/write)
- ✅ IP-based tracking prevents manipulation
- ✅ One entry per device/IP per chapter
- ✅ Cannot jump count directly (+1 only per device per chapter)
- ✅ Hacker needs 999 different IPs to reach 999 views

**Features:**

- Real-time view counts (onSnapshot listener)
- Prevents double-counting within session
- Automatic deduplication via Firestore structure
- Graceful fallback to random ID if IP fetch fails
- Previous view counts migrated from RTDB (965+912+316+312 views)

### ⚙️ Admin Features

- **Dashboard:** Manage chapters and segments
- **Chapter Editor:** Create/edit chapter content
- **Segment Manager:** Add story segments with timestamps
- **Statistics:** View count analytics
- **Login Audit:** Track all admin login attempts
- **IP Management:** Blacklist/unblock suspicious IPs
- **Security Console:** Monitor suspicious activity

### 🔒 Security Features

- **Sign-up Disabled:** Only authorized admins
- **Email Protection:** Admin emails in rules, not collection
- **IP Rate Limiting:** Prevent spam/abuse
- **Injection Detection:** Block malicious payloads
- **XSS Prevention:** Sanitize all inputs
- **HTTPS:** All connections encrypted
- **Regular Backups:** Automated daily snapshots

---

## Setup & Installation

### Prerequisites

```bash
# Required
- Node.js 14+
- npm 6+
- Firebase CLI
- Git

# Optional
- VS Code
- Firebase Emulator Suite
```

### Installation Steps

1. **Clone Repository**

   ```bash
   git clone <repo-url>
   cd MotionCountyStory
   ```

2. **Install Dependencies**

   ```bash
   npm install
   ```

3. **Setup Firebase**

   ```bash
   firebase login
   firebase use motioncountystory
   ```

4. **Configure Credentials (.env)**

   ```
   Get from: https://console.firebase.google.com/project/motioncountystory/settings/serviceaccounts

   Save as .env file:
   FIREBASE_PROJECT_ID=motioncountystory
   FIREBASE_PRIVATE_KEY=...
   FIREBASE_CLIENT_EMAIL=...
   ```

5. **Test Locally**

   ```bash
   firebase emulators:start
   # Opens http://localhost:5000
   ```

6. **Deploy to Production**
   ```bash
   firebase deploy
   ```

---

## Deployment

### Firebase Hosting Deployment

```bash
# Deploy hosting only
firebase deploy --only hosting

# Deploy rules (security)
firebase deploy --only firestore:rules,database

# Deploy everything
firebase deploy
```

### Pre-deployment Checklist

- [ ] All tests pass (see TESTING_CHECKLIST.md)
- [ ] No console errors in browser
- [ ] Music player works
- [ ] Comments load correctly
- [ ] View counter increments
- [ ] Admin login works
- [ ] Backup script tested

### Rollback

```bash
# View deployment history
firebase hosting:versions:list

# Rollback to previous version
firebase hosting:versions:promote <VERSION_ID>
```

---

## Database Schema

### Firestore Collections

#### `chapters`

```
{
  id: "chapter-id",
  title: "Chapter Title",
  description: "Short description",
  content: "Full chapter content",
  order: 1,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

#### `segments`

```
{
  id: "segment-id",
  chapterId: "chapter-id",
  title: "Segment Title",
  content: "Segment content",
  order: 1,
  createdAt: Timestamp
}
```

#### `comments`

```
{
  id: "comment-id",
  chapterId: "chapter-id",
  name: "Commenter Name",
  message: "Comment text",
  user_ip: "192.168.1.1",
  is_injection_attempt: false,
  timestamp: Timestamp,
  createdAt: "16/11/2025, 20:30"
}
```

#### `donations`

```
{
  id: "donation-id",
  donorName: "Donor Name",
  amount: 100000,
  timestamp: Timestamp,
  createdAt: "16/11/2025, 20:30"
}
```

#### `admin_login_logs`

```
{
  id: "log-id",
  email: "admin@example.com",
  ip: "192.168.1.1",
  userAgent: "Mozilla/5.0...",
  timestamp: Timestamp,
  loginTime: "16/11/2025, 20:30"
}
```

#### `visitor_ips`

```
{
  id: "visitor-id",
  ip: "192.168.1.1",
  latitude: 6.1751,
  longitude: 106.8650,
  accuracy: 50,
  page: "/",
  timestamp: Timestamp
}
```

#### `chapter_views` (NEW - 19/11/2025)

Nested collection structure for tracking chapter views:

```
{
  chapterId: {
    id: "chapter-id",
    // chapter data if any
    viewers: {
      {viewerId}: {
        timestamp: "2025-11-19T10:30:00Z",
        viewerId: "hash(IP+UserAgent)"
      },
      {viewerId2}: {
        timestamp: "2025-11-19T10:31:00Z",
        viewerId: "hash(IP+UserAgent)"
      }
      // ... one entry per unique viewer per chapter
    }
  }
}
```

**ViewerId Generation:**

- SHA-256 hash of (IP address + User-Agent)
- Stored in localStorage for persistence
- Fallback: random ID if IP fetch fails
- One entry per device/browser per chapter

### Realtime Database (Firebase)

#### `/views/{chapterId}`

```
{
  count: 150,
  lastViewed: "2025-11-16T20:30:00.000Z"
}
```

---

## Security

### Firestore Rules

- Admin emails protected (server-side only)
- Field validation per collection
- Read/write restrictions enforced
- Comments validated before acceptance

### Rate Limiting

- 5 comments per 15 minutes per IP
- Automatic blocking of rapid requests
- Manual IP blacklist management

### Data Protection

- XSS prevention (HTML escaping)
- SQL injection detection
- Payload size limits
- Input validation

### HTTPS & Encryption

- All traffic encrypted (Firebase Hosting)
- Automatic SSL certificates
- Secure session management

See `firestore.rules` and `database.rules.json` for detailed rules.

---

## Maintenance

### Regular Tasks

#### Daily

- Monitor error logs
- Check admin login attempts
- Verify view counter accuracy

#### Weekly

- Check comment moderation queue
- Review admin activity logs
- Test critical features

#### Monthly

- Review and clean old backups
- Update documentation if needed
- Performance analysis

### Backup Management

```bash
# Automatic backups (every 5 hours)
npm run backup:schedule

# Manual backup
npm run backup

# Restore from backup
node scripts/restore-firestore.js ./backups/backup_XXX/firestore-backup.json
```

### Monitoring

- **Firebase Console:** https://console.firebase.google.com/project/motioncountystory
- **Hosting Metrics:** View deployments, traffic, errors
- **Realtime Database:** Monitor view counter updates
- **Firestore:** Check collection sizes, document counts

---

## Troubleshooting

### Common Issues

#### 1. "Cannot read properties of null" (chapter.html)

**Solution:** Browser cache issue

```bash
# Clear cache and reload
Ctrl+Shift+Delete (or Cmd+Shift+Delete on Mac)
```

#### 2. PERMISSION_DENIED on view counter

**Solution:** Database rules need update

```bash
firebase deploy --only database
```

#### 3. Music player not playing

**Solution:** Browser autoplay policy

- Click music button manually
- Or interact with page (scroll/click)

#### 4. Comments not loading

**Solution:** Check IP blocker

```bash
# Check if IP is blacklisted in ip-admin.html
# Unblock if needed
```

#### 5. Backup fails

**Solution:** Check credentials

```bash
# Verify .env file exists with correct credentials
# Check Firebase permissions (service account needs Firestore Editor)
```

### Debug Mode

Enable console logging:

```javascript
// In browser console
localStorage.setItem("DEBUG", "true");
// Reload page
```

### Contact Support

- Firebase Issues: https://firebase.google.com/support
- Security Concerns: Review firestore.rules
- Code Issues: Check application logic

---

## Related Documentation

| File                 | Purpose                              |
| -------------------- | ------------------------------------ |
| README.md            | Main project documentation           |
| BACKUP_GUIDE.md      | Complete backup & restore procedures |
| CLEANUP_REPORT.md    | Code cleanup changelog               |
| APPLICATION_GUIDE.md | Feature documentation                |
| TESTING_CHECKLIST.md | Pre-deployment QA                    |

---

## File Manifest

### Active Documentation Files

- ✅ README.md - Main docs (15KB)
- ✅ BACKUP_GUIDE.md - Backup docs (8KB)
- ✅ CLEANUP_REPORT.md - Cleanup log (12KB)
- ✅ APPLICATION_GUIDE.md - Features (10KB)
- ✅ TESTING_CHECKLIST.md - QA checks (8KB)
- ✅ PROJECT_DOCUMENTATION.md - This file (15KB)

### Removed Documentation

- ❌ VISUAL_CHANGES_GUIDE.md - Outdated
- ❌ DONATION_SYSTEM_GUIDE.md - Outdated
- ❌ DONATION_QUICK_START.md - Outdated
- ❌ DEAD_CODE_ANALYSIS.md - Merged into CLEANUP_REPORT.md
- ❌ DEAD_CODE_CLEANUP_REPORT.md - Replaced
- ❌ IMPLEMENTATION_SUMMARY.md - Outdated
- ❌ IMPLEMENTATION_VERIFICATION.md - Outdated
- ❌ README-backup-\*.md - Backup files
- ❌ public/INFO.md - Outdated

---

## Project Statistics

| Metric               | Count        |
| -------------------- | ------------ |
| HTML Pages           | 9            |
| JavaScript Modules   | 18           |
| CSS Files            | 6            |
| Firebase Collections | 10           |
| Backup Documents     | 165          |
| Code Size            | ~8.5MB total |
| Documentation Pages  | 6            |

---

## Contact & Support

- **Project Owner:** Raden Siem
- **Roleplay Inspiration:** Akbar Ranggers & Yaraayay
- **Platform:** Motion County Roleplay (RedM/RDR2)
- **Live URL:** https://motioncountystory.web.app

---

**Version History:**

- v2.0 (16/11/2025) - Code cleanup, documentation update, backup improvements
- v1.0 (Previous) - Initial setup and features

**Last Reviewed:** 16/11/2025
**Status:** ✅ Production Ready
