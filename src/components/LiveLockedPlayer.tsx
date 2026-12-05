import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RectangleHorizontal,
  RotateCw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ClassBookmark, LockedClassSession } from '../types';
import { createBookmark, pingLiveAttendance, syncClassExactDuration } from '../lib/api';
import {
  formatHMS,
  formatIstDateTimeHMS,
  getClassLifecycleStatus,
} from '../lib/istTime';
import { loadYouTubeIframeApi, type YTPlayerInstance } from '../lib/youtube';

interface LiveLockedPlayerProps {
  session: LockedClassSession;
  nowUtcMs: number;
  bookmarks: ClassBookmark[];
  onBookmarkAdded: (bookmark: ClassBookmark) => void;
  onClassesSynced: (classes: LockedClassSession[]) => void;
}

const BACKDROP_IMAGE = '/src/assets/images/lecture_stage_backdrop_1796438742984.jpg';

interface ResolvedPartTarget {
  partIndex: number;
  partCount: number;
  partTitle: string | null;
  youtubeId: string;
  partElapsedSec: number;
  partDurationSec: number;
}

function resolveLivePartTarget(
  session: LockedClassSession,
  totalElapsedSec: number
): ResolvedPartTarget {
  const parts = session.parts;
  if (!parts || parts.length === 0) {
    return {
      partIndex: 0,
      partCount: 1,
      partTitle: null,
      youtubeId: session.youtubeId,
      partElapsedSec: Math.max(0, totalElapsedSec),
      partDurationSec: session.durationSeconds ?? session.durationMinutes * 60,
    };
  }

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (totalElapsedSec < part.endOffsetSeconds || i === parts.length - 1) {
      return {
        partIndex: i,
        partCount: parts.length,
        partTitle: part.title,
        youtubeId: part.youtubeId,
        partElapsedSec: Math.max(0, totalElapsedSec - part.startOffsetSeconds),
        partDurationSec: part.durationSeconds,
      };
    }
  }

  const last = parts[parts.length - 1];
  return {
    partIndex: parts.length - 1,
    partCount: parts.length,
    partTitle: last.title,
    youtubeId: last.youtubeId,
    partElapsedSec: Math.max(0, totalElapsedSec - last.startOffsetSeconds),
    partDurationSec: last.durationSeconds,
  };
}

export const LiveLockedPlayer: React.FC<LiveLockedPlayerProps> = ({
  session,
  nowUtcMs,
  bookmarks,
  onBookmarkAdded,
  onClassesSynced,
}) => {
  const status = getClassLifecycleStatus(session, nowUtcMs);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const activeYoutubeIdRef = useRef<string>(session.youtubeId);
  const activePartIndexRef = useRef<number>(0);
  const hideControlsTimerRef = useRef<number | null>(null);
  const nowUtcRef = useRef(nowUtcMs);
  nowUtcRef.current = nowUtcMs;
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [playerReady, setPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [needsUserJoin, setNeedsUserJoin] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(85);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isRotatedFullscreen, setIsRotatedFullscreen] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [sourceEndedEarly, setSourceEndedEarly] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activePartInfo, setActivePartInfo] = useState<{
    index: number;
    count: number;
    title: string | null;
  }>({
    index: 0,
    count: session.parts?.length ?? 1,
    title: session.parts?.[0]?.title ?? null,
  });

  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  const totalDurationSec = session.durationSeconds ?? session.durationMinutes * 60;
  const elapsedSec =
    status === 'LIVE'
      ? Math.min(totalDurationSec, Math.max(0, Math.floor((nowUtcMs - session.startUtcMs) / 1000)))
      : 0;

  const secondsUntilStart =
    status === 'UPCOMING' ? Math.max(0, Math.ceil((session.startUtcMs - nowUtcMs) / 1000)) : 0;

  const sessionBookmarks = useMemo(
    () => bookmarks.filter((b) => b.classId === session.id),
    [bookmarks, session.id]
  );

  const revealControlsTemporarily = () => {
    setControlsVisible(true);
    if (hideControlsTimerRef.current !== null) {
      window.clearTimeout(hideControlsTimerRef.current);
    }
    hideControlsTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (hideControlsTimerRef.current !== null) {
        window.clearTimeout(hideControlsTimerRef.current);
      }
    };
  }, []);

  // Sync fullscreen state with browser
  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) {
        const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
        if (orientation && typeof orientation.unlock === 'function') {
          try {
            orientation.unlock();
          } catch {
            // ignore unsupported orientation unlock
          }
        }
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Block seeking & speed shortcuts while live broadcast is mounted
  useEffect(() => {
    if (status !== 'LIVE') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'Escape' && isRotatedFullscreen) {
        setIsRotatedFullscreen(false);
        return;
      }
      const blockedKeys = [
        'ArrowLeft',
        'ArrowRight',
        'j',
        'J',
        'l',
        'L',
        'k',
        'K',
        '<',
        '>',
        '0',
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
        '7',
        '8',
        '9',
        'Home',
        'End',
        'MediaTrackNext',
        'MediaTrackPrevious',
        'MediaFastForward',
        'MediaRewind',
      ];
      if (blockedKeys.includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        setSyncNotice('Live stream locked · Seeking disabled');
        window.setTimeout(() => setSyncNotice(null), 2000);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [status, isRotatedFullscreen]);

  // Mount YouTube IFrame Player only when LIVE
  useEffect(() => {
    if (status !== 'LIVE') {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore cleanup error
        }
        playerRef.current = null;
      }
      setPlayerReady(false);
      setIsPlaying(false);
      setSourceEndedEarly(false);
      return;
    }

    let cancelled = false;
    setLoadError(null);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !playerHostRef.current) return;

        const hostEl = playerHostRef.current;
        hostEl.innerHTML = '';
        const mountNode = document.createElement('div');
        hostEl.appendChild(mountNode);

        const initialTotalOffset = Math.max(
          0,
          Math.floor((nowUtcRef.current - session.startUtcMs) / 1000)
        );
        const initialTarget = resolveLivePartTarget(session, initialTotalOffset);
        activeYoutubeIdRef.current = initialTarget.youtubeId;
        activePartIndexRef.current = initialTarget.partIndex;
        setActivePartInfo({
          index: initialTarget.partIndex,
          count: initialTarget.partCount,
          title: initialTarget.partTitle,
        });

        const ytPlayer = new YT.Player(mountNode, {
          videoId: initialTarget.youtubeId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            iv_load_policy: 3,
            playsinline: 1,
            start: initialTarget.partElapsedSec,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              const p = ev.target;
              playerRef.current = p;
              setPlayerReady(true);
              try {
                p.setPlaybackRate(1);
                p.setVolume(volume);
                if (isMuted) {
                  p.mute();
                } else {
                  p.unMute();
                }
                const liveTotalSec = Math.max(
                  0,
                  Math.floor((nowUtcRef.current - sessionRef.current.startUtcMs) / 1000)
                );
                const readyTarget = resolveLivePartTarget(sessionRef.current, liveTotalSec);
                activeYoutubeIdRef.current = readyTarget.youtubeId;
                activePartIndexRef.current = readyTarget.partIndex;
                setActivePartInfo({
                  index: readyTarget.partIndex,
                  count: readyTarget.partCount,
                  title: readyTarget.partTitle,
                });

                const ytDur = Math.round(p.getDuration());
                if (
                  sessionRef.current.needsExactDurationSync &&
                  (!sessionRef.current.parts || sessionRef.current.parts.length <= 1) &&
                  ytDur >= 60 &&
                  ytDur <= 43200
                ) {
                  syncClassExactDuration(sessionRef.current.id, ytDur)
                    .then((res) => onClassesSynced(res.classes))
                    .catch(() => {
                      // ignore
                    });
                }
                if (
                  readyTarget.partIndex === readyTarget.partCount - 1 &&
                  ytDur > 0 &&
                  readyTarget.partElapsedSec >= ytDur
                ) {
                  setSourceEndedEarly(true);
                } else {
                  p.seekTo(readyTarget.partElapsedSec, true);
                  p.playVideo();
                }
              } catch {
                setNeedsUserJoin(true);
              }
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              const state = ev.data;
              if (state === YT.PlayerState.PLAYING) {
                setIsPlaying(true);
                setNeedsUserJoin(false);
                setSourceEndedEarly(false);
                revealControlsTemporarily();
              } else if (state === YT.PlayerState.PAUSED) {
                setIsPlaying(false);
                setNeedsUserJoin(true);
                setControlsVisible(true);
              } else if (state === YT.PlayerState.ENDED) {
                const curParts = sessionRef.current.parts;
                if (curParts && activePartIndexRef.current + 1 < curParts.length) {
                  const nextPartIndex = activePartIndexRef.current + 1;
                  const nextPart = curParts[nextPartIndex];
                  const liveTotalSec = Math.max(
                    0,
                    Math.floor((nowUtcRef.current - sessionRef.current.startUtcMs) / 1000)
                  );
                  const nextOffset = Math.max(0, liveTotalSec - nextPart.startOffsetSeconds);
                  activeYoutubeIdRef.current = nextPart.youtubeId;
                  activePartIndexRef.current = nextPartIndex;
                  setActivePartInfo({
                    index: nextPartIndex,
                    count: curParts.length,
                    title: nextPart.title,
                  });
                  try {
                    ev.target.loadVideoById({
                      videoId: nextPart.youtubeId,
                      startSeconds: nextOffset,
                    });
                    ev.target.setPlaybackRate(1);
                    setSyncNotice(`Streaming Part ${nextPartIndex + 1} of ${curParts.length} · 0s gap`);
                    window.setTimeout(() => setSyncNotice(null), 2200);
                    return;
                  } catch {
                    // fallback to ended notice
                  }
                }
                setIsPlaying(false);
                setSourceEndedEarly(true);
                setControlsVisible(true);
              }
            },
            onPlaybackRateChange: (ev) => {
              if (ev.data !== 1) {
                try {
                  ev.target.setPlaybackRate(1);
                } catch {
                  // ignore
                }
              }
            },
            onError: () => {
              if (!cancelled) {
                setLoadError('This YouTube stream does not allow embedded playback.');
              }
            },
          },
        });

        playerRef.current = ytPlayer;
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load YouTube player.');
        }
      });

    return () => {
      cancelled = true;
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
      setPlayerReady(false);
    };
  }, [status, session.id, session.youtubeId, session.startUtcMs]);

  // Continuous 500ms clock-lock drift correction while LIVE
  useEffect(() => {
    if (status !== 'LIVE' || !playerReady) return;

    const timer = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;

      try {
        if (p.getPlaybackRate() !== 1) {
          p.setPlaybackRate(1);
        }

        const totalExpectedSec = Math.max(
          0,
          Math.floor((nowUtcRef.current - sessionRef.current.startUtcMs) / 1000)
        );
        const target = resolveLivePartTarget(sessionRef.current, totalExpectedSec);

        if (target.youtubeId !== activeYoutubeIdRef.current) {
          activeYoutubeIdRef.current = target.youtubeId;
          activePartIndexRef.current = target.partIndex;
          setActivePartInfo({
            index: target.partIndex,
            count: target.partCount,
            title: target.partTitle,
          });
          setSourceEndedEarly(false);
          p.loadVideoById({
            videoId: target.youtubeId,
            startSeconds: target.partElapsedSec,
          });
          p.setPlaybackRate(1);
          setSyncNotice(`Part ${target.partIndex + 1} of ${target.partCount} · Joined Stream`);
          window.setTimeout(() => setSyncNotice(null), 2200);
          return;
        }

        const ytDuration = p.getDuration();

        if (
          target.partIndex === target.partCount - 1 &&
          ytDuration > 0 &&
          target.partElapsedSec >= ytDuration
        ) {
          setSourceEndedEarly(true);
          return;
        }

        const currentTime = p.getCurrentTime();
        if (Math.abs(currentTime - target.partElapsedSec) > 2.5) {
          p.seekTo(target.partElapsedSec, true);
          setSyncNotice('Synced to live edge');
          window.setTimeout(() => setSyncNotice(null), 1600);
        }
      } catch {
        // player not ready
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [status, playerReady, session.startUtcMs]);

  // Real attendance heartbeat every 15s while live video is playing
  useEffect(() => {
    if (status !== 'LIVE' || !isPlaying) return;
    const pingTimer = window.setInterval(() => {
      pingLiveAttendance(session.id, 15).catch(() => {
        // non-blocking telemetry
      });
    }, 15_000);
    return () => window.clearInterval(pingTimer);
  }, [status, isPlaying, session.id]);

  const handleJoinLive = () => {
    const p = playerRef.current;
    if (!p) return;
    const liveTotalSec = Math.max(
      0,
      Math.floor((nowUtcRef.current - sessionRef.current.startUtcMs) / 1000)
    );
    const target = resolveLivePartTarget(sessionRef.current, liveTotalSec);
    try {
      if (target.youtubeId !== activeYoutubeIdRef.current) {
        activeYoutubeIdRef.current = target.youtubeId;
        activePartIndexRef.current = target.partIndex;
        setActivePartInfo({
          index: target.partIndex,
          count: target.partCount,
          title: target.partTitle,
        });
        p.loadVideoById({ videoId: target.youtubeId, startSeconds: target.partElapsedSec });
        p.setPlaybackRate(1);
        setNeedsUserJoin(false);
        revealControlsTemporarily();
        return;
      }

      const ytDur = p.getDuration();
      if (target.partIndex === target.partCount - 1 && ytDur > 0 && target.partElapsedSec >= ytDur) {
        setSourceEndedEarly(true);
        return;
      }
      p.seekTo(target.partElapsedSec, true);
      p.setPlaybackRate(1);
      p.playVideo();
      setNeedsUserJoin(false);
      revealControlsTemporarily();
    } catch {
      // ignore
    }
  };

  const handleLiveEdgeButton = () => {
    revealControlsTemporarily();
    const p = playerRef.current;
    if (!p || status !== 'LIVE') return;
    const liveTotalSec = Math.max(
      0,
      Math.floor((nowUtcRef.current - sessionRef.current.startUtcMs) / 1000)
    );
    const target = resolveLivePartTarget(sessionRef.current, liveTotalSec);
    try {
      if (target.youtubeId !== activeYoutubeIdRef.current) {
        activeYoutubeIdRef.current = target.youtubeId;
        activePartIndexRef.current = target.partIndex;
        setActivePartInfo({
          index: target.partIndex,
          count: target.partCount,
          title: target.partTitle,
        });
        p.loadVideoById({ videoId: target.youtubeId, startSeconds: target.partElapsedSec });
      } else {
        p.seekTo(target.partElapsedSec, true);
        p.playVideo();
      }
      p.setPlaybackRate(1);
      setSyncNotice('At live IST edge');
      window.setTimeout(() => setSyncNotice(null), 1400);
    } catch {
      // ignore
    }
  };

  const handleToggleMute = () => {
    revealControlsTemporarily();
    const p = playerRef.current;
    if (!p) return;
    try {
      if (isMuted) {
        p.unMute();
        p.setVolume(volume);
        setIsMuted(false);
      } else {
        p.mute();
        setIsMuted(true);
      }
    } catch {
      // ignore
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    revealControlsTemporarily();
    setVolume(nextVol);
    const p = playerRef.current;
    if (!p) return;
    try {
      p.setVolume(nextVol);
      if (nextVol > 0 && isMuted) {
        p.unMute();
        setIsMuted(false);
      } else if (nextVol === 0 && !isMuted) {
        p.mute();
        setIsMuted(true);
      }
    } catch {
      // ignore
    }
  };

  const handleToggleFullscreen = async () => {
    revealControlsTemporarily();
    const container = stageContainerRef.current;
    if (!container) return;

    if (isRotatedFullscreen) {
      setIsRotatedFullscreen(false);
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
      return;
    }

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await container.requestFullscreen();
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        if (orientation && typeof orientation.lock === 'function') {
          orientation.lock('landscape').catch(() => {
            // desktop / iOS browsers may deny lock; rotate button handles CSS rotation
          });
        }
      }
    } catch {
      // fallback to rotated landscape overlay on devices without Fullscreen API
      setIsRotatedFullscreen((prev) => !prev);
    }
  };

  const handleRotateFullscreen = async () => {
    revealControlsTemporarily();
    const container = stageContainerRef.current;

    // Try native fullscreen + landscape lock first, and toggle rotated viewport fallback if needed
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
      unlock?: () => void;
    };

    if (!isRotatedFullscreen) {
      if (container && !document.fullscreenElement) {
        try {
          await container.requestFullscreen();
        } catch {
          // fallback handled below
        }
      }
      if (orientation && typeof orientation.lock === 'function') {
        try {
          await orientation.lock('landscape');
          return;
        } catch {
          // fallback to CSS 90-degree landscape rotation
        }
      }
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
      setIsRotatedFullscreen(true);
    } else {
      setIsRotatedFullscreen(false);
      if (orientation && typeof orientation.unlock === 'function') {
        try {
          orientation.unlock();
        } catch {
          // ignore
        }
      }
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoteError(null);
    if (!noteInput.trim()) return;
    setSavingNote(true);
    try {
      const res = await createBookmark({
        classId: session.id,
        offsetSeconds: elapsedSec,
        note: noteInput.trim(),
      });
      onBookmarkAdded(res.bookmark);
      setNoteInput('');
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Unable to save note.');
    } finally {
      setSavingNote(false);
    }
  };

  const rotatedViewportStyle: React.CSSProperties | undefined = isRotatedFullscreen
    ? {
        position: 'fixed',
        top: '50%',
        left: '50%',
        width: '100vh',
        height: '100vw',
        transform: 'translate(-50%, -50%) rotate(90deg)',
        zIndex: 60,
      }
    : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left/Top Zone: YouTube-Live Replicated Video Stage */}
      <div className={`${isTheaterMode ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-4`}>
        <div
          ref={stageContainerRef}
          style={rotatedViewportStyle}
          onMouseMove={revealControlsTemporarily}
          onMouseEnter={() => setControlsVisible(true)}
          onMouseLeave={() => {
            if (isPlaying) setControlsVisible(false);
          }}
          className={`bg-black overflow-hidden flex flex-col select-none ${
            isFullscreen || isRotatedFullscreen
              ? 'rounded-none border-0 w-full h-full'
              : 'rounded-xl border border-slate-200 dark:border-slate-800'
          }`}
        >
          <div
            className={`relative w-full bg-black overflow-hidden ${
              isFullscreen || isRotatedFullscreen ? 'flex-1 h-full' : 'aspect-video'
            }`}
          >
            {status === 'UPCOMING' && (
              <>
                <img
                  src={BACKDROP_IMAGE}
                  alt="Waiting room for scheduled live broadcast"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-50"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/45" />
                <div className="relative z-10 h-full flex flex-col items-center justify-center p-6 text-center">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 mb-3">
                    <Lock className="w-3.5 h-3.5 text-[#FF0000]" />
                    <span>Live Stream Scheduled · Starts Soon</span>
                  </div>
                  <p className="font-mono text-4xl sm:text-5xl font-bold text-white tracking-tight tabular-nums">
                    {formatHMS(secondsUntilStart)}
                  </p>
                  <p className="mt-3 text-sm text-slate-200 max-w-md">
                    {session.title} goes live at {formatIstDateTimeHMS(session.startUtcMs)}
                  </p>
                </div>
              </>
            )}

            {status === 'LIVE' && (
              <>
                <div ref={playerHostRef} className="absolute inset-0 w-full h-full" />

                {/* Transparent full-surface shield blocking YouTube scrub bar, speed menu, and right-click */}
                <div
                  className="absolute inset-0 z-10 bg-transparent cursor-pointer"
                  onClick={revealControlsTemporarily}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Locked live stream shield"
                />

                {/* YouTube-style Top Gradient Title Overlay */}
                <div
                  className={`pointer-events-none absolute top-0 inset-x-0 z-20 bg-gradient-to-b from-black/80 via-black/35 to-transparent px-4 pt-3.5 pb-10 flex items-start justify-between gap-4 transition-opacity duration-200 ${
                    controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-medium text-white truncate drop-shadow-sm">
                      {session.title}
                    </p>
                    <p className="text-xs text-white/75 truncate">
                      {session.instructor} · {session.subject}
                      {activePartInfo.count > 1 && ` · Part ${activePartInfo.index + 1} of ${activePartInfo.count} (Joined)`}
                    </p>
                  </div>
                </div>

                {loadError && (
                  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/95 p-6 text-center">
                    <p className="text-sm font-semibold text-rose-400">{loadError}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      Video ID: {session.youtubeId}
                    </p>
                  </div>
                )}

                {sourceEndedEarly && !loadError && (
                  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/92 p-6 text-center">
                    <ShieldCheck className="w-7 h-7 text-white/80 mb-2" />
                    <p className="text-sm font-semibold text-white">
                      Broadcast stream finished
                    </p>
                    <p className="mt-1 text-xs text-slate-400 max-w-sm">
                      Waiting for the next scheduled live session.
                    </p>
                  </div>
                )}

                {needsUserJoin && !sourceEndedEarly && !loadError && (
                  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/65 p-6 text-center">
                    <button
                      type="button"
                      onClick={handleJoinLive}
                      aria-label="Join Live Stream"
                      className="inline-flex items-center gap-3 px-6 py-3.5 rounded-full bg-[#FF0000] hover:bg-[#e60000] text-white text-sm font-semibold shadow-xl transition-transform active:scale-95"
                    >
                      <Play className="w-5 h-5 fill-current" />
                      Watch Live
                    </button>
                  </div>
                )}

                {syncNotice && (
                  <div className="pointer-events-none absolute top-14 right-4 z-30 px-3 py-1 rounded bg-black/85 text-xs text-white/95 font-medium">
                    {syncNotice}
                  </div>
                )}

                {/* Replicated YouTube Live Bottom Control Bar (no duration, no scrub handle) */}
                <div
                  className={`absolute bottom-0 inset-x-0 z-20 bg-gradient-to-t from-black/90 via-black/60 to-transparent pt-8 pb-2.5 px-3 sm:px-4 transition-opacity duration-200 ${
                    controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  {/* Solid YouTube Live Red Edge Bar (non-interactive, hides total length) */}
                  <div className="relative w-full h-[3px] bg-[#FF0000] mb-2.5 pointer-events-none">
                    <span
                      aria-hidden="true"
                      className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#FF0000]"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-white">
                    {/* Bottom-left: Mute/Volume + Exact YouTube LIVE badge button */}
                    <div className="flex items-center gap-2 sm:gap-3">
                      <button
                        type="button"
                        onClick={handleToggleMute}
                        aria-label={isMuted ? 'Unmute' : 'Mute'}
                        className="p-1.5 rounded hover:bg-white/15 transition-colors"
                      >
                        {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                      </button>

                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={isMuted ? 0 : volume}
                        onChange={(e) => handleVolumeChange(Number(e.target.value))}
                        aria-label={`Volume ${isMuted ? 0 : volume}%`}
                        className="hidden sm:block w-16 accent-white cursor-pointer"
                      />

                      <button
                        type="button"
                        onClick={handleLiveEdgeButton}
                        title="Live stream locked to IST"
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded hover:bg-white/15 text-xs font-semibold tracking-wide text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        <span className="w-2 h-2 rounded-full bg-[#FF0000] shrink-0" aria-hidden="true" />
                        <span>LIVE</span>
                      </button>
                    </div>

                    {/* Bottom-right: Theater, Rotate Fullscreen, Fullscreen */}
                    <div className="flex items-center gap-1 sm:gap-1.5">
                      {!isFullscreen && !isRotatedFullscreen && (
                        <button
                          type="button"
                          onClick={() => setIsTheaterMode((prev) => !prev)}
                          aria-label={isTheaterMode ? 'Default view' : 'Theater mode'}
                          title={isTheaterMode ? 'Default view' : 'Theater mode'}
                          className="hidden lg:inline-flex p-1.5 rounded hover:bg-white/15 transition-colors"
                        >
                          <RectangleHorizontal className="w-5 h-5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleRotateFullscreen}
                        aria-label={isRotatedFullscreen ? 'Exit rotated fullscreen' : 'Rotate to landscape fullscreen'}
                        title="Rotate screen"
                        className={`p-1.5 rounded hover:bg-white/15 transition-colors ${
                          isRotatedFullscreen ? 'text-[#FF0000] bg-white/15' : 'text-white'
                        }`}
                      >
                        <RotateCw className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleFullscreen}
                        aria-label={isFullscreen || isRotatedFullscreen ? 'Exit full screen' : 'Full screen'}
                        title={isFullscreen || isRotatedFullscreen ? 'Exit full screen' : 'Full screen'}
                        className="p-1.5 rounded hover:bg-white/15 transition-colors"
                      >
                        {isFullscreen || isRotatedFullscreen ? (
                          <Minimize2 className="w-5 h-5" />
                        ) : (
                          <Maximize2 className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {status === 'ENDED' && (
              <>
                <img
                  src={BACKDROP_IMAGE}
                  alt="Completed live broadcast"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/85 to-black/60" />
                <div className="relative z-10 h-full flex flex-col items-center justify-center p-6 text-center">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 mb-2">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Live Stream Ended</span>
                  </div>
                  <h3 className="text-xl font-semibold text-white">{session.title}</h3>
                  <p className="mt-2 text-xs text-slate-400 font-mono">
                    Started {formatIstDateTimeHMS(session.startUtcMs)} · Permanently Locked
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Clean Unboxed Metadata Below Stage (Duration & End Time hidden for suspense) */}
        <div className="px-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {status === 'LIVE' && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF0000]">
                <span className="w-2 h-2 rounded-full bg-[#FF0000]" aria-hidden="true" />
                LIVE
              </span>
            )}
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {session.title}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
            {session.seriesName && (
              <>
                <span className="font-semibold text-sky-600 dark:text-sky-400">
                  {session.seriesName}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="font-medium text-slate-800 dark:text-slate-200">{session.subject}</span>
            <span aria-hidden="true">·</span>
            <span>{session.instructor}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">Started {formatIstDateTimeHMS(session.startUtcMs)}</span>
            {activePartInfo.count > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {activePartInfo.count} Parts Joined (0s gap)
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Locked Live Broadcast</span>
          </div>
        </div>
      </div>

      {/* Right Zone: Live Timestamp Notes Deck */}
      <aside
        className={`${
          isTheaterMode ? 'lg:col-span-12' : 'lg:col-span-4'
        } rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Live Class Notes
          </h3>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {sessionBookmarks.length} saved
          </span>
        </div>

        <form onSubmit={handleSaveNote} className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Note synced to live IST moment</span>
            <span className="font-mono text-rose-500">
              {status === 'LIVE' ? 'LIVE' : status}
            </span>
          </div>
          <textarea
            rows={2}
            maxLength={300}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="Write a key formula, proof step, or doubt..."
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
          />
          {noteError && (
            <p className="text-xs text-rose-500">{noteError}</p>
          )}
          <button
            type="submit"
            disabled={savingNote || !noteInput.trim()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-45 text-white transition-colors"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            {savingNote ? 'Saving Note...' : 'Save Note'}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5 max-h-80 overflow-y-auto">
          {sessionBookmarks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              No notes captured for this live class yet.
            </p>
          ) : (
            sessionBookmarks.map((b) => (
              <div
                key={b.id}
                className="py-2.5 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 space-y-1"
              >
                <div className="text-xs font-mono text-sky-600 dark:text-sky-400">
                  {formatIstDateTimeHMS(b.createdAtUtcMs)}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {b.note}
                </p>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
