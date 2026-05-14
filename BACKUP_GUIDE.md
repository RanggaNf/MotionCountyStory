# 💾 Backup & Restore Guide - Motion County Story

**Last Updated:** 19/11/2025 | **Status:** ✅ Active

Panduan lengkap untuk backup dan restore data Firestore & Realtime Database Motion County Story.

---

## 🔄 Backup System Overview

### Automated Backup

- **Frequency:** Every 5 hours automatically
- **Trigger:** npm script dalam background
- **Location:** `backups/` folder dengan timestamp
- **Retention:** All backup versions kept (auto-cleanup per config)

### Manual Backup

- **Command:** `npm run backup`
- **Output:** Single backup snapshot ke `backups/` folder
- **Includes:** All Firestore collections + metadata

---

## 📋 Collections Backed Up

| Collection              | Purpose                         | Status       | Write Protected     |
| ----------------------- | ------------------------------- | ------------ | ------------------- |
| `chapters`              | Chapter metadata & content      | ✅ Backed up | Admins only         |
| `segments`              | Story segments & chapters       | ✅ Backed up | Admins only         |
| `comments`              | User comments & feedback        | ✅ Backed up | ✅ Immutable        |
| `donations`             | Donation records & donor names  | ✅ Backed up | Admins only         |
| `chapter_views`         | View count tracking per chapter | ✅ Backed up | Public (structured) |
| `visitor_ips`           | Visitor IP tracking             | ✅ Backed up | Auto-created        |
| `visitor_cookies`       | Browser cookies tracking        | ✅ Backed up | Auto-created        |
| `security_visitor_logs` | Security event logging          | ✅ Backed up | Auto-created        |
| `admin_login_logs`      | Admin login audit trail         | ✅ Backed up | ✅ Auto-created     |

---

## 🚀 Quick Start

### One-Time Backup

```bash
npm run backup
```

**Output:**

```
📝 Loading credentials from .env file...
🔄 Starting Firestore Backup at 16/11/2025, 13:45:30
⏳ Backing up collection: chapters... ✓ Found X documents
⏳ Backing up collection: segments... ✓ Found X documents
✅ Backup completed successfully!
   📊 Total documents backed up: XX
   📁 Backup location: backups/backup_2025-11-16_134530-XXX
```

### Scheduled Automatic Backup

```bash
npm run backup:schedule
```

**Features:**

- Runs automatically in background
- Creates new backup every 5 hours
- Continues running until stopped

---

## 📁 Backup File Structure

```
backups/
├── backup_2025-11-16_134530-abc123/
│   ├── firestore-backup.json       # All Firestore collections
│   └── metadata.json               # Timestamp & collection stats
├── backup_2025-11-16_094530-def456/
│   ├── firestore-backup.json
│   └── metadata.json
└── ...
```

### Backup JSON Format

**firestore-backup.json:**

```json
{
  "chapters": [
    {
      "id": "chapter-id",
      "title": "Chapter Title",
      "content": "...",
      "createdAt": "2025-11-16T...",
      "updatedAt": "2025-11-16T..."
    }
  ],
  "segments": [...],
  "comments": [...],
  "donations": [
    {
      "id": "donation-id",
      "name": "Donor Name",
      "amount": 100000,
      "timestamp": "2025-11-16T...",
      "createdAt": "16/11/2025, 20:30"
    }
  ],
  "chapter_views": [
    {
      "id": "chapter-id",
      "viewers": [
        {
          "id": "viewerId-hash",
          "timestamp": "2025-11-16T...",
          "viewerId": "viewer-hash"
        }
      ]
    }
  ],
  "visitor_ips": [...],
  "visitor_cookies": [...],
  "security_visitor_logs": [...],
  "admin_login_logs": [...]
}
```

**metadata.json:**

```json
{
  "backupDate": "2025-11-16T13:45:30.123Z",
  "collections": {
    "chapters": 4,
    "segments": 24,
    "comments": 12,
    "donations": 1,
    "chapter_views": 4,
    "visitor_ips": 217,
    "visitor_cookies": 123,
    "security_visitor_logs": 30,
    "admin_login_logs": 5
  },
  "totalDocuments": 420,
  "backupSize": "2.5 MB",
  "status": "success"
}
```

---

## 📊 Special Collections

### chapter_views (Nested Collection)

**Structure dalam backup:**

```
chapter_views/
├── {chapterId}/
│   └── viewers/
│       ├── {viewerId1}: { timestamp, viewerId }
│       ├── {viewerId2}: { timestamp, viewerId }
│       └── ... (up to thousands per chapter)
```

**Backup format:**

```json
{
  "chapter_views": [
    {
      "id": "hCPCPNivGNzG7uP55f7L",
      "viewers": [
        {
          "id": "migrated_1_1234567890",
          "timestamp": "2025-11-19T...",
          "viewerId": "..."
        },
        {
          "id": "migrated_2_1234567890",
          "timestamp": "2025-11-19T...",
          "viewerId": "..."
        }
      ]
    }
  ]
}
```

**Important:**

- ViewerId = SHA-256(IP + User-Agent)
- One entry per viewer per chapter
- Viewer count = size of viewers subcollection
- Migrated data marked with `type: "migrated"` field

### donations

**Sample data:**

```json
{
  "id": "donation-id",
  "name": "Donor Name",
  "amount": 100000,
  "timestamp": "2025-11-19T10:30:00Z",
  "createdAt": "19/11/2025, 10:30"
}
```

---

### Prerequisites

- Node.js 14+
- Firebase CLI
- `.env` file dengan service account credentials

### .env File

```env
FIREBASE_PROJECT_ID=motioncountystory
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@motioncountystory.iam.gserviceaccount.com
```

### Get Service Account Credentials

1. Go to: https://console.firebase.google.com/project/motioncountystory/settings/serviceaccounts
2. Click "Generate New Private Key"
3. Copy JSON content ke `.env` file format

---

## 🔄 Restore from Backup

### Firebase Console (Recommended)

1. Go to: https://console.firebase.google.com/project/motioncountystory/firestore
2. Click **"Start Collection"** → Create new collection
3. Upload data from `firestore-backup.json`

### CLI Restore Script

```bash
node scripts/restore-firestore.js ./backups/backup_2025-11-16_134530-abc123/firestore-backup.json
```

**Process:**

- ✅ Validates backup file format
- ✅ Checks collection structure
- ✅ Imports documents to Firestore
- ✅ Logs success/failure per collection

### Manual Restore (Document by Document)

```bash
firebase firestore:bulk-import ./backups/backup_2025-11-16_134530-abc123/firestore-backup.json
```

---

## 🆘 Disaster Recovery

### If Data is Lost

1. **Stop app immediately** - Prevent further issues
2. **Choose latest valid backup** from `backups/` folder
3. **Verify backup integrity** - Check metadata.json for document counts
4. **Restore to Firestore** - Use restore script
5. **Test thoroughly** - Check all pages before re-enabling

### If Backup Fails

1. **Check `.env` file** - Verify credentials are correct
2. **Check Firebase permissions** - Service account needs Firestore access
3. **Check disk space** - Ensure `backups/` folder has space
4. **Run manual backup** - Try `npm run backup` in terminal

---

## 📊 Backup Schedule

**Default:** Every 5 hours

| Time  | Runs   | Output                          |
| ----- | ------ | ------------------------------- |
| 00:00 | ✅ Yes | `backup_2025-XX-XX_000000-XXX/` |
| 05:00 | ✅ Yes | `backup_2025-XX-XX_050000-XXX/` |
| 10:00 | ✅ Yes | `backup_2025-XX-XX_100000-XXX/` |
| 15:00 | ✅ Yes | `backup_2025-XX-XX_150000-XXX/` |
| 20:00 | ✅ Yes | `backup_2025-XX-XX_200000-XXX/` |

**Customize:**

- Edit `scripts/backup.js` → Change `BACKUP_INTERVAL` constant
- Set to `3600000` for 1 hour, `86400000` for 24 hours, etc.

---

## 🔒 Security Considerations

### Backup Security

- ✅ `.env` file in `.gitignore` (not committed)
- ✅ Service account key stored locally only
- ✅ Backups are unencrypted JSON (store securely)
- ✅ Sensitive data: Admin emails, comment data

### Restore Security

- ✅ Verify backup integrity before restore
- ✅ Check metadata.json for document counts
- ✅ Test restore in staging first if possible
- ✅ Keep backup versions for rollback

### Recommendations

1. **Store backups securely** - Consider encrypted storage
2. **Regular test restores** - Verify backups are valid
3. **Offsite backup** - Keep copies outside local machine
4. **Retention policy** - Delete old backups after X months

---

## 📝 Backup Checklist

- [ ] `.env` file created with credentials
- [ ] `npm run backup` tested successfully
- [ ] Backup folder contains `firestore-backup.json` & `metadata.json`
- [ ] Scheduled backup running (check every 5 hours)
- [ ] Restoration procedure tested
- [ ] Backup location documented
- [ ] Team members aware of backup location

---

## 🎯 Troubleshooting

### Backup Fails with "Permission Denied"

**Solution:**

- Verify service account has Firestore Editor role
- Regenerate `.env` with new private key
- Check Firebase project has billing enabled

### Backup is Too Large

**Solution:**

- Filter collections by date range (optional enhancement)
- Archive old backups to separate storage
- Check for unused data in Firestore

### Restore Fails

**Solution:**

- Verify backup file structure
- Check Firebase quotas not exceeded
- Try restoring to new collection first
- Review restore script logs

### `.env` File Missing

**Solution:**

- Generate new service account credentials
- Create `.env` file in project root
- Add to `.gitignore` if not already there

---

## 📚 Related Documentation

- `README.md` - Project overview & setup
- `APPLICATION_GUIDE.md` - Feature documentation
- `TESTING_CHECKLIST.md` - Pre-deployment checks
- `firestore.rules` - Security rules
- `database.rules.json` - Realtime DB rules

---

## 📞 Quick Reference

**Backup commands:**

```bash
npm run backup              # Manual one-time backup
npm run backup:schedule     # Start automatic backup (every 5h)
npm run backup:stop         # Stop automatic backup
```

**Restore commands:**

```bash
node scripts/restore-firestore.js ./backups/backup_XXX/firestore-backup.json
firebase firestore:bulk-import ./backups/backup_XXX/firestore-backup.json
```

**Location:**

- Backups: `c:\FOLDERKU\PROJEKU\MotionCountyStory\backups\`
- Scripts: `c:\FOLDERKU\PROJEKU\MotionCountyStory\scripts\`
- Credentials: `c:\FOLDERKU\PROJEKU\MotionCountyStory\.env` (local only)

---

**Status:** ✅ Production Ready
**Last Test:** 19/11/2025
**Version:** 2.1 (Updated with chapter_views & donations)
