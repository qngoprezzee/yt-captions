// src/services/api.js
import axios from 'axios';

// Change this to your deployed backend URL
const BASE_URL = __DEV__
  ? 'http://localhost:3001'
  : 'https://your-backend.railway.app';

const api = axios.create({ baseURL: BASE_URL, timeout: 15000 });

export async function getVideoInfo(url) {
  const { data } = await api.get('/video-info', { params: { url } });
  return data;
}

export async function getCaptions(videoId, sourceLang = 'en', targetLang = 'vi') {
  const { data } = await api.get('/captions', {
    params: { videoId, lang: sourceLang, target: targetLang }
  });
  return data;
}
