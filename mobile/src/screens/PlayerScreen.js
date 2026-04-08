// src/screens/PlayerScreen.js
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, Dimensions,
  ActivityIndicator, TouchableOpacity, ScrollView, StatusBar
} from 'react-native';
import YoutubeIframe from 'react-native-youtube-iframe';
import { useCaptionSync } from '../utils/useCaptionSync';
import { getCaptions } from '../services/api';

const { width: SCREEN_W } = Dimensions.get('window');
const PLAYER_HEIGHT = SCREEN_W * (9 / 16);

const CAPTION_STATES = {
  LOADING: 'loading',
  READY: 'ready',
  ERROR: 'error',
  UNAVAILABLE: 'unavailable',
};

export default function PlayerScreen({ route }) {
  const { info } = route.params;
  const [playing, setPlaying] = useState(false);
  const [captionState, setCaptionState] = useState(CAPTION_STATES.LOADING);
  const [captions, setCaptions] = useState([]);
  const [showOriginal, setShowOriginal] = useState(false);
  const [captionsVisible, setCaptionsVisible] = useState(true);

  const { playerRef, currentCaption, startSync, stopSync } = useCaptionSync(captions);

  useEffect(() => {
    loadCaptions();
  }, [info.videoId]);

  async function loadCaptions() {
    setCaptionState(CAPTION_STATES.LOADING);
    try {
      const result = await getCaptions(info.videoId, 'en', 'vi');
      setCaptions(result.captions);
      setCaptionState(CAPTION_STATES.READY);
    } catch (err) {
      if (err.response?.status === 404) {
        setCaptionState(CAPTION_STATES.UNAVAILABLE);
      } else {
        setCaptionState(CAPTION_STATES.ERROR);
      }
    }
  }

  const onPlayerStateChange = useCallback((state) => {
    if (state === 'playing') {
      setPlaying(true);
      startSync();
    } else {
      setPlaying(false);
      stopSync();
    }
  }, [startSync, stopSync]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />

      {/* YouTube Player */}
      <View style={styles.playerWrapper}>
        <YoutubeIframe
          ref={playerRef}
          height={PLAYER_HEIGHT}
          width={SCREEN_W}
          videoId={info.videoId}
          play={playing}
          onChangeState={onPlayerStateChange}
          initialPlayerParams={{
            cc_load_policy: 0,  // disable YouTube's own captions
            rel: 0,
            modestbranding: 1,
          }}
        />

        {/* Caption overlay — sits on top of the player */}
        {captionsVisible && captionState === CAPTION_STATES.READY && currentCaption && (
          <View style={styles.captionOverlay} pointerEvents="none">
            {showOriginal && (
              <Text style={styles.captionOriginal}>{currentCaption.text}</Text>
            )}
            <Text style={styles.captionVi}>{currentCaption.translated}</Text>
          </View>
        )}
      </View>

      {/* Caption status bar */}
      <View style={styles.statusBar}>
        <View style={styles.statusLeft}>
          {captionState === CAPTION_STATES.LOADING && (
            <>
              <ActivityIndicator size="small" color="#ef4444" style={{ marginRight: 8 }} />
              <Text style={styles.statusText}>Đang tải phụ đề...</Text>
            </>
          )}
          {captionState === CAPTION_STATES.READY && (
            <>
              <View style={styles.dot} />
              <Text style={styles.statusText}>{captions.length} dòng phụ đề</Text>
            </>
          )}
          {captionState === CAPTION_STATES.UNAVAILABLE && (
            <Text style={[styles.statusText, { color: '#f59e0b' }]}>Không có phụ đề cho video này</Text>
          )}
          {captionState === CAPTION_STATES.ERROR && (
            <TouchableOpacity onPress={loadCaptions}>
              <Text style={[styles.statusText, { color: '#ef4444' }]}>Lỗi — Thử lại</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statusRight}>
          <TouchableOpacity
            style={[styles.toggleBtn, showOriginal && styles.toggleBtnActive]}
            onPress={() => setShowOriginal(v => !v)}
          >
            <Text style={styles.toggleBtnText}>EN</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, !captionsVisible && styles.toggleBtnOff]}
            onPress={() => setCaptionsVisible(v => !v)}
          >
            <Text style={styles.toggleBtnText}>CC</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Video info + caption list */}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.videoTitle}>{info.title}</Text>
        <Text style={styles.channelName}>{info.channel}</Text>

        {captionState === CAPTION_STATES.READY && captions.length > 0 && (
          <View style={styles.captionList}>
            <Text style={styles.captionListTitle}>Phụ đề đầy đủ</Text>
            {captions.map((cap, i) => (
              <View
                key={i}
                style={[
                  styles.captionListItem,
                  currentCaption?.start === cap.start && styles.captionListItemActive
                ]}
              >
                <Text style={styles.captionListTime}>
                  {formatTime(cap.start)}
                </Text>
                <View style={styles.captionListText}>
                  <Text style={styles.captionListVi}>{cap.translated}</Text>
                  {showOriginal && (
                    <Text style={styles.captionListEn}>{cap.text}</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0f0f0f' },
  playerWrapper: { position: 'relative', backgroundColor: '#000' },
  captionOverlay: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    alignItems: 'center',
  },
  captionOriginal: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 4,
    marginBottom: 4,
    overflow: 'hidden',
  },
  captionVi: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.72)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 6,
    overflow: 'hidden',
    lineHeight: 22,
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#2d2d2d',
    backgroundColor: '#1a1a1a',
  },
  statusLeft: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#22c55e', marginRight: 8 },
  statusText: { fontSize: 13, color: '#9ca3af' },
  statusRight: { flexDirection: 'row', gap: 8 },
  toggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: '#3d3d3d',
    backgroundColor: 'transparent',
  },
  toggleBtnActive: { backgroundColor: '#ef4444', borderColor: '#ef4444' },
  toggleBtnOff: { opacity: 0.35 },
  toggleBtnText: { fontSize: 11, fontWeight: '600', color: '#fff' },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },
  videoTitle: { fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 4, lineHeight: 22 },
  channelName: { fontSize: 13, color: '#9ca3af', marginBottom: 20 },
  captionList: { gap: 2 },
  captionListTitle: {
    fontSize: 12, fontWeight: '600', color: '#6b7280',
    textTransform: 'uppercase', letterSpacing: 0.5,
    marginBottom: 10,
  },
  captionListItem: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  captionListItemActive: { backgroundColor: '#1f2937' },
  captionListTime: { fontSize: 11, color: '#6b7280', width: 36, paddingTop: 2, fontVariant: ['tabular-nums'] },
  captionListText: { flex: 1, gap: 2 },
  captionListVi: { fontSize: 14, color: '#e5e7eb', lineHeight: 20 },
  captionListEn: { fontSize: 12, color: '#6b7280', lineHeight: 18 },
});
