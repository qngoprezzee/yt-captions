// src/utils/useCaptionSync.js
import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Given a sorted array of caption lines and the current playback time,
 * returns the caption line that should currently be displayed.
 *
 * Uses binary search for O(log n) lookup — efficient even for long videos.
 */
function findCurrentCaption(captions, currentTime) {
  if (!captions || captions.length === 0) return null;

  let lo = 0, hi = captions.length - 1;
  let result = null;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const cap = captions[mid];

    if (currentTime >= cap.start && currentTime <= cap.end) {
      return cap;
    } else if (currentTime < cap.start) {
      hi = mid - 1;
    } else {
      result = cap; // keep last seen for gaps between lines
      lo = mid + 1;
    }
  }

  // In a gap between captions — show nothing
  if (result && currentTime > result.end + 1.5) return null;
  return null;
}

export function useCaptionSync(captions) {
  const [currentCaption, setCurrentCaption] = useState(null);
  const playerRef = useRef(null);
  const intervalRef = useRef(null);
  const lastTimeRef = useRef(0);

  const startSync = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);

    intervalRef.current = setInterval(async () => {
      if (!playerRef.current) return;
      try {
        const time = await playerRef.current.getCurrentTime();
        if (Math.abs(time - lastTimeRef.current) > 0.05) {
          lastTimeRef.current = time;
          const cap = findCurrentCaption(captions, time);
          setCurrentCaption(prev => {
            if (!cap && !prev) return prev;
            if (!cap || !prev) return cap;
            if (cap.start === prev.start) return prev;
            return cap;
          });
        }
      } catch (e) {}
    }, 100);
  }, [captions]);

  const stopSync = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopSync();
  }, [stopSync]);

  return { playerRef, currentCaption, startSync, stopSync };
}
