# Offline Public-Domain Bible Datasets

Drop verified public-domain Bible JSON files (e.g. `kjv.json`, `web.json`, `asv.json`, `bbe.json`, `ylt.json`, `adb.json`) into this folder to bundle them automatically with the app (`extraResources` -> `bibles/`).

## Expected Normalized JSON Format

```json
{
  "id": "kjv",
  "abbreviation": "KJV",
  "name": "King James Version",
  "language": "English",
  "isPublicDomain": true,
  "books": {
    "1": {
      "1": {
        "1": "In the beginning God created the heaven and the earth."
      }
    }
  }
}
```

Users can also import local `.json` or `.xml` (**Zefania XML**, **OpenSong XML**, **OSIS XML**) files directly inside the app via **File → Import Bible Translation…** or the **Bible** tab's **Translations** manager. Imported files are normalized into `userData/bibles/` without modifying original source files.
