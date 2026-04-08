require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const xml2js = require('xml2js');
const NodeCache = require('node-cache');

const app = express();
const cache = new NodeCache({ stdTTL: 3600 }); // cache captions 1 hour

app.use(cors());
app.use(express.json());

const YT_API_KEY = process.env.YOUTUBE_API_KEY;
const TRANSLATE_API_KEY = process.env.GOOGLE_TRANSLATE_API_KEY;

// ─── Helpers ────────────────────────────────────────────────────────────────

function extractVideoId(url) {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /^([a-zA-Z0-9_-]{11})$/
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

async function fetchCaptionTrack(videoId, lang = 'en') {
  // 1. Get available caption tracks from YouTube API
  const tracksRes = await axios.get(
    `https://www.googleapis.com/youtube/v3/captions`,
    { params: { part: 'snippet', videoId, key: YT_API_KEY } }
  );

  const tracks = tracksRes.data.items || [];
  const track = tracks.find(t =>
    t.snippet.language === lang ||
    t.snippet.language.startsWith(lang) ||
    t.snippet.trackKind === 'standard'
  ) || tracks[0];

  if (!track) return null;

  // 2. Fetch the actual caption XML using the timedtext API
  // (This is the public endpoint YouTube uses for its own player)
  const captionUrl = `https://www.youtube.com/api/timedtext?lang=${lang}&v=${videoId}&fmt=srv3`;
  const captionRes = await axios.get(captionUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });

  return captionRes.data;
}

async function parseCaptionXml(xmlData) {
  const parser = new xml2js.Parser({ explicitArray: false });
  const result = await parser.parseStringPromise(xmlData);

  const transcript = result?.timedtext?.body?.p;
  if (!transcript) return [];

  const lines = Array.isArray(transcript) ? transcript : [transcript];

  return lines.map(line => {
    const text = typeof line._ === 'string'
      ? line._
      : (Array.isArray(line.s) ? line.s.map(s => s._ || s).join('') : String(line._ || ''));

    return {
      start: parseFloat(line.$.t) / 1000,      // ms → seconds
      duration: parseFloat(line.$.d) / 1000,
      end: (parseFloat(line.$.t) + parseFloat(line.$.d)) / 1000,
      text: text.replace(/\n/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim()
    };
  }).filter(line => line.text.length > 0);
}

async function translateBatch(texts, targetLang = 'vi') {
  if (!TRANSLATE_API_KEY) {
    // Fallback: return original text if no API key
    return texts.map(t => `[VI] ${t}`);
  }

  const res = await axios.post(
    `https://translation.googleapis.com/language/translate/v2`,
    { q: texts, target: targetLang, source: 'en', format: 'text' },
    { params: { key: TRANSLATE_API_KEY } }
  );

  return res.data.data.translations.map(t => t.translatedText);
}

// ─── Routes ─────────────────────────────────────────────────────────────────

// GET /video-info?url=...
// Returns video metadata + whether captions are available
app.get('/video-info', async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) return res.status(400).json({ error: 'url required' });

    const videoId = extractVideoId(url);
    if (!videoId) return res.status(400).json({ error: 'Invalid YouTube URL' });

    const cacheKey = `info:${videoId}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    // Get video details
    const videoRes = await axios.get(
      `https://www.googleapis.com/youtube/v3/videos`,
      { params: { part: 'snippet,contentDetails', id: videoId, key: YT_API_KEY } }
    );

    const video = videoRes.data.items?.[0];
    if (!video) return res.status(404).json({ error: 'Video not found' });

    // Check captions
    const captionsRes = await axios.get(
      `https://www.googleapis.com/youtube/v3/captions`,
      { params: { part: 'snippet', videoId, key: YT_API_KEY } }
    );

    const hasCaptions = captionsRes.data.items?.length > 0;
    const captionLangs = captionsRes.data.items?.map(t => t.snippet.language) || [];

    const info = {
      videoId,
      title: video.snippet.title,
      channel: video.snippet.channelTitle,
      thumbnail: video.snippet.thumbnails?.medium?.url,
      duration: video.contentDetails.duration,
      hasCaptions,
      captionLangs
    };

    cache.set(cacheKey, info);
    res.json(info);
  } catch (err) {
    console.error('video-info error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /captions?videoId=...&lang=en&target=vi
// Returns translated captions with timestamps
app.get('/captions', async (req, res) => {
  try {
    const { videoId, lang = 'en', target = 'vi' } = req.query;
    if (!videoId) return res.status(400).json({ error: 'videoId required' });

    const cacheKey = `captions:${videoId}:${lang}:${target}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    // 1. Fetch caption XML
    const xmlData = await fetchCaptionTrack(videoId, lang);
    if (!xmlData) {
      return res.status(404).json({ error: 'No captions found for this video' });
    }

    // 2. Parse into timed lines
    const lines = await parseCaptionXml(xmlData);
    if (lines.length === 0) {
      return res.status(404).json({ error: 'Caption track is empty' });
    }

    // 3. Translate in batches of 50 (API limit per request)
    const BATCH = 50;
    const translated = [];
    for (let i = 0; i < lines.length; i += BATCH) {
      const batch = lines.slice(i, i + BATCH);
      const texts = await translateBatch(batch.map(l => l.text), target);
      texts.forEach((t, j) => {
        translated.push({ ...batch[j], translated: t });
      });
    }

    const result = { videoId, sourceLang: lang, targetLang: target, captions: translated };
    cache.set(cacheKey, result);
    res.json(result);
  } catch (err) {
    console.error('captions error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/health', (_, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
