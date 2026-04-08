# YouTube Vietnamese Captions — React Native App

Watch any YouTube video with real-time Vietnamese captions. Fetches existing English captions, translates them to Vietnamese, and syncs them to video playback time.

---

## How it works

```
User pastes URL
    ↓
Backend: YouTube Data API v3
    → video metadata
    → fetch caption track (SRT timing)
    ↓
Backend: Google Translate API
    → translate each line EN → VI
    ↓
Mobile app:
    → embed YouTube player (react-native-youtube-iframe)
    → poll getCurrentTime() every 100ms
    → binary search captions array for current line
    → overlay Vietnamese text on video
```

---

## Setup

### 1. Get API keys

**YouTube Data API v3** (free)
- Go to https://console.cloud.google.com
- Create a project → Enable "YouTube Data API v3"
- Create credentials → API Key
- Free quota: 10,000 units/day (each video info call = ~3 units)

**Google Translate API** (~$20/million characters)
- Same GCP console → Enable "Cloud Translation API"
- Same API key works for both
- A typical video has ~500 lines × 50 chars = 25,000 chars ≈ $0.0005 per video

### 2. Backend setup

```bash
cd backend
cp .env.example .env
# Fill in your API keys in .env

npm install
npm run dev
# Server runs on http://localhost:3001
```

### 3. Mobile setup

```bash
cd mobile
npm install

# iOS
cd ios && pod install && cd ..
npx react-native run-ios

# Android
npx react-native run-android
```

Make sure the backend URL in `src/services/api.js` points to your local IP (not localhost) when testing on a physical device:
```js
const BASE_URL = 'http://192.168.1.x:3001'; // your machine's local IP
```

---

## Features

- Paste any YouTube URL → instant Vietnamese captions
- Caption overlay directly on the video (like Netflix)
- Toggle English original text on/off (EN button)
- Toggle captions on/off (CC button)
- Full scrollable caption list below the video
- Active caption line highlighted in the list
- Captions cached — same video loads instantly on rewatch

---

## File structure

```
yt-vn-captions/
├── backend/
│   ├── server.js        Express API — fetches + translates captions
│   ├── .env.example     API key template
│   └── package.json
└── mobile/
    ├── App.js           Navigation root
    └── src/
        ├── screens/
        │   ├── HomeScreen.js    URL input screen
        │   └── PlayerScreen.js  YouTube player + captions
        ├── services/
        │   └── api.js           HTTP calls to backend
        └── utils/
            └── useCaptionSync.js  Binary search + 100ms polling hook
```

---

## Deploy backend (free)

Railway.app (easiest):
```bash
npm install -g @railway/cli
railway login
railway init
railway up
# Set env vars in Railway dashboard
```

Then update `BASE_URL` in `mobile/src/services/api.js`.

---

## Limitations & next steps

- Videos without English captions won't work yet → add Whisper fallback
- Auto-generated captions (YouTube's ASR) work but are less accurate than manual ones
- Rate limits: YouTube API has a daily quota; add caching (already done) to stay within it
- Could add more target languages beyond Vietnamese
