"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Captions, CaptionsOff, Maximize, Minimize, Pause, Play, RotateCcw, SkipBack, SkipForward, StepBack, StepForward, Volume2, VolumeX } from "lucide-react";
import type { FilmFile } from "@/content/watch";
import { loadFilm } from "@/content/watch/load";
import { composeLesson, type FilmTopic } from "@/lib/watch/compose";
import { captionWords, pickVoices, speakable, speechBudgetMs } from "@/lib/watch/speech";
import { beatIndexAt, minutesLabel, pictureAt, sceneIndexOf, settleMs, wordCount } from "@/lib/watch/timeline";
import { SCENE_KIND_LABELS, type Film, type Lesson, type SceneKind } from "@/lib/watch/types";
import { actions, useProgress } from "@/lib/progress/store";
import { useClientProgress } from "@/lib/progress/hooks";
import { useReducedMotionPreference } from "@/components/shell/Providers";
import { FilmCheck } from "./FilmCheck";
import { SlideDeck } from "./SlideDeck";
import { Stage } from "./Stage";

export type ChapterInfo = { title: string; kind: SceneKind; start: number };

const AUTOPLAY_KEY = "techprep-os:autoplay";
const VOICE_KEY = "techprep-os:voice";
const SPEEDS = [0.75, 1, 1.25, 1.5] as const;
const NEXT_COUNTDOWN = 8;
/** Narration is spoken at about this many words a second at normal speed (see lib/watch/timeline). */
const WORDS_PER_SECOND = 2.6;

/* ---------- Speech: external stores, so the server and the first client render agree ---------- */

const noopSubscribe = () => () => {};
const hasSpeech = () => "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
const NO_VOICES: SpeechSynthesisVoice[] = [];
let voiceCache: SpeechSynthesisVoice[] = NO_VOICES;
function subscribeVoices(onChange: () => void) {
  if (!hasSpeech()) return () => {};
  const synth = window.speechSynthesis;
  const update = () => {
    voiceCache = pickVoices(synth.getVoices());
    onChange();
  };
  voiceCache = pickVoices(synth.getVoices());
  synth.addEventListener("voiceschanged", update);
  return () => synth.removeEventListener("voiceschanged", update);
}
const getVoices = () => voiceCache;
const getNoVoices = () => NO_VOICES;
const voiceNameListeners = new Set<() => void>();
function subscribeVoiceName(listener: () => void) {
  voiceNameListeners.add(listener);
  return () => {
    voiceNameListeners.delete(listener);
  };
}
function readVoiceName() {
  try {
    return window.localStorage.getItem(VOICE_KEY) ?? "";
  } catch {
    return "";
  }
}
function saveVoiceName(name: string) {
  try {
    window.localStorage.setItem(VOICE_KEY, name);
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
  voiceNameListeners.forEach((l) => l());
}
const cancelSpeech = () => {
  if (hasSpeech()) window.speechSynthesis.cancel();
};

/* ---------- The clock ---------- */

type Utterance = { beat: number; at: number; until: number; started: boolean };

/**
 * Plays a lesson against a requestAnimationFrame clock. With narration on, each
 * beat is spoken as it begins and the picture holds at the end of the beat until
 * the voice finishes, so slow voices never fall behind. A watchdog releases the
 * hold if a speech engine stalls.
 */
function usePlayer({ lesson, slug, rate, narration, voice, onEnded }: { lesson: Lesson | null; slug: string; rate: number; narration: boolean; voice: SpeechSynthesisVoice | null; onEnded: () => void }) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [spoken, setSpoken] = useState<{ beat: number; fraction: number } | null>(null);
  const time = useRef(0);
  const shownBeat = useRef(-1);
  const utterance = useRef<Utterance | null>(null);
  const savedAt = useRef(0);
  const ended = useRef(onEnded);
  useEffect(() => {
    ended.current = onEnded;
  });

  const stopVoice = useCallback(() => {
    utterance.current = null;
    cancelSpeech();
    setSpoken(null);
  }, []);

  const speak = useCallback(
    (i: number) => {
      const say = lesson?.beats[i]?.say;
      if (!say || !hasSpeech()) return;
      const synth = window.speechSynthesis;
      const text = speakable(say);
      const u = new SpeechSynthesisUtterance(text);
      const now = performance.now();
      const token: Utterance = { beat: i, at: now, until: now + speechBudgetMs(text, rate), started: false };
      u.rate = rate;
      u.lang = voice?.lang ?? "en-US";
      if (voice) u.voice = voice;
      u.onstart = () => {
        token.started = true;
      };
      u.onboundary = (e) => {
        if (utterance.current === token && e.name !== "sentence") setSpoken({ beat: i, fraction: e.charIndex / text.length });
      };
      u.onend = u.onerror = () => {
        if (utterance.current !== token) return;
        utterance.current = null;
        setSpoken(null);
      };
      utterance.current = token;
      // Some engines drop an utterance queued in the same task as cancel(), so give the cancel a moment.
      if (synth.speaking || synth.pending) {
        synth.cancel();
        window.setTimeout(() => utterance.current === token && synth.speak(u), 60);
      } else synth.speak(u);
    },
    [lesson, rate, voice],
  );

  useEffect(() => {
    if (!playing || !lesson) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const step = Math.min(120, now - last) * rate;
      last = now;
      const current = beatIndexAt(lesson, time.current);
      const beat = lesson.beats[current]!;
      let next = time.current + step;
      const u = utterance.current;
      if (u) {
        if ((!u.started && now - u.at > 2500) || now > u.until) {
          cancelSpeech();
          utterance.current = null;
        } else if (u.beat === current) next = Math.min(next, beat.start + beat.ms - 1);
      }
      if (next >= lesson.ms) {
        time.current = lesson.ms;
        setT(lesson.ms);
        setPlaying(false);
        ended.current();
        return;
      }
      time.current = next;
      const i = beatIndexAt(lesson, next);
      if (i !== shownBeat.current) {
        shownBeat.current = i;
        if (narration) speak(i);
      }
      if (now - savedAt.current > 5000) {
        savedAt.current = now;
        actions.saveWatch(slug, next, lesson.ms, false);
      }
      setT(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, lesson, rate, narration, speak, slug]);

  /** Starts playback. A paused beat restarts from its first word, so picture and voice begin together. */
  const play = useCallback(
    (from?: number) => {
      if (!lesson) return;
      let at = from ?? (time.current >= lesson.ms ? 0 : time.current);
      const beat = lesson.beats[beatIndexAt(lesson, at)]!;
      if (narration && beat.say && at - beat.start > 400) at = beat.start;
      time.current = at;
      shownBeat.current = -1;
      savedAt.current = performance.now();
      setT(at);
      setPlaying(true);
    },
    [lesson, narration],
  );

  const pause = useCallback(() => {
    setPlaying(false);
    stopVoice();
    if (lesson && time.current > 0) actions.saveWatch(slug, time.current, lesson.ms, false);
  }, [lesson, slug, stopVoice]);

  /** Moves the clock. While paused, `settle` shows the beat's finished picture instead of the start of its animation. */
  const seek = useCallback(
    (ms: number, settle = false) => {
      if (!lesson) return;
      const target = Math.max(0, Math.min(ms, lesson.ms));
      const i = beatIndexAt(lesson, Math.min(target, lesson.ms - 1));
      const beat = lesson.beats[i]!;
      const at = settle ? beat.start + settleMs(beat) : target;
      time.current = at;
      stopVoice();
      // Speak the beat only when the jump lands on its first words; otherwise wait for the next beat.
      shownBeat.current = playing && at - beat.start < 400 ? -1 : i;
      setT(at);
    },
    [lesson, playing, stopVoice],
  );

  return { t, playing, spoken, play, pause, seek, begin: setPlaying };
}

/* ---------- The lesson ---------- */

export function WatchLesson({
  topic,
  topicId,
  file,
  runtime,
  chapters,
  next,
  poster,
  check,
}: {
  topic: FilmTopic;
  topicId: string;
  file: FilmFile;
  runtime: number;
  chapters: ChapterInfo[];
  next: { slug: string; title: string } | null;
  poster: ReactNode;
  check: Film["check"];
}) {
  const router = useRouter();
  const reduced = useReducedMotionPreference();
  const { settings } = useProgress();
  const progress = useClientProgress();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [full, setFull] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const root = useRef<HTMLElement>(null);
  const supported = useSyncExternalStore(noopSubscribe, hasSpeech, () => false);
  const voices = useSyncExternalStore(subscribeVoices, getVoices, getNoVoices);
  const voiceName = useSyncExternalStore(subscribeVoiceName, readVoiceName, () => "");
  const voice = voices.find((v) => v.name === voiceName) ?? voices[0] ?? null;
  const narration = supported && settings.narration;
  const rate = settings.lessonSpeed;

  const onEnded = useCallback(() => {
    setEnded(true);
    if (lesson) actions.saveWatch(topic.slug, lesson.ms, lesson.ms, true);
    if (next && settings.autoplayNext && !reduced) setCountdown(NEXT_COUNTDOWN);
  }, [lesson, next, reduced, settings.autoplayNext, topic.slug]);
  const player = usePlayer({ lesson, slug: topic.slug, rate, narration, voice, onEnded });
  const { begin } = player;

  useEffect(() => {
    let live = true;
    loadFilm(file, topic.slug)
      .then((film) => {
        if (!live) return;
        setLesson(composeLesson(topic, film));
        let auto = false;
        try {
          auto = window.sessionStorage.getItem(AUTOPLAY_KEY) === topic.slug;
          window.sessionStorage.removeItem(AUTOPLAY_KEY);
        } catch {
          // Storage is blocked: no autoplay.
        }
        if (auto) {
          setStarted(true);
          begin(true);
        }
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [file, topic, begin]);

  // The next lesson starts on its own after a short countdown, unless the learner cancels it.
  useEffect(() => {
    if (countdown === null || !next) return;
    if (countdown === 0) {
      try {
        window.sessionStorage.setItem(AUTOPLAY_KEY, next.slug);
      } catch {
        // Storage is blocked: the next lesson opens paused.
      }
      router.push(`/watch/${next.slug}`);
      return;
    }
    const id = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [countdown, next, router]);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const pauseRef = useRef(player.pause);
  useEffect(() => {
    pauseRef.current = player.pause;
  });
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) pauseRef.current();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      cancelSpeech();
    };
  }, []);

  const n = lesson?.beats.length ?? 0;
  const beatIndex = lesson ? beatIndexAt(lesson, player.t) : 0;
  const sceneIndex = lesson ? sceneIndexOf(lesson, beatIndex) : 0;
  const beat = lesson?.beats[beatIndex];
  const scene = lesson?.scenes[sceneIndex];
  const total = lesson?.ms ?? runtime;
  const saved = progress?.watched[topic.slug];
  const resumeAt = saved && !saved.done && saved.position > 5000 && saved.position < total - 5000 ? saved.position : null;

  const start = (from?: number) => {
    setStarted(true);
    setEnded(false);
    setCountdown(null);
    player.play(from);
  };
  const toggle = () => (player.playing ? player.pause() : start());
  const goBeat = (i: number) => {
    if (!lesson) return;
    setEnded(false);
    setStarted(true);
    player.seek(lesson.beats[Math.max(0, Math.min(n - 1, i))]!.start, !player.playing);
  };
  const prevBeat = () => {
    if (!lesson || !beat) return;
    goBeat(player.t - beat.start > 1500 && !player.playing ? beatIndex : beatIndex - 1);
  };
  const goScene = (i: number) => {
    if (!lesson) return;
    const target = lesson.scenes[Math.max(0, Math.min(lesson.scenes.length - 1, i))]!;
    goBeat(target.firstBeat);
  };
  const replay = () => start(0);
  // A stable handle for the slide deck, which is memoized and must not re-render with every frame.
  const jump = useRef(goScene);
  useEffect(() => {
    jump.current = goScene;
  });
  const onJump = useCallback((i: number) => jump.current(i), []);
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.();
  };
  const toggleVoice = () => {
    if (settings.narration) cancelSpeech();
    actions.updateSettings({ narration: !settings.narration });
  };

  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (!lesson || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.target as HTMLElement;
    if (el.closest("input, select, textarea")) return;
    const k = e.key.toLowerCase();
    if (k === " " && el.closest("button, a, summary")) return;
    const handled: Record<string, () => void> = {
      " ": toggle,
      k: toggle,
      arrowright: () => (e.shiftKey ? goScene(sceneIndex + 1) : goBeat(beatIndex + 1)),
      arrowleft: () => (e.shiftKey ? goScene(sceneIndex - 1) : prevBeat()),
      home: () => goBeat(0),
      f: fullscreen,
      c: () => setCaptions((v) => !v),
      m: toggleVoice,
    };
    const run = handled[k];
    if (!run) return;
    e.preventDefault();
    run();
  };

  const view = lesson && started ? pictureAt(lesson, player.t, reduced) : null;
  const words = beat ? captionWords(beat.say) : [];
  const local = beat ? player.t - beat.start : 0;
  const fraction = player.spoken && player.spoken.beat === beatIndex ? player.spoken.fraction : beat ? local / Math.max(1, (wordCount(beat.say) / WORDS_PER_SECOND) * 1000) : 0;
  const wordAt = player.playing ? Math.min(words.length - 1, Math.floor(Math.max(0, fraction) * words.length)) : -1;
  const list = lesson ? lesson.scenes.map((s) => ({ title: s.title, kind: s.kind, start: s.start })) : chapters;
  const timeText = `${minutesLabel(player.t)} of ${minutesLabel(total)}`;

  return (
    <div className="grid gap-8">
      <section ref={root} className={`tp-player no-print${full ? " tp-player--full" : ""}`} aria-label={`Animated lesson: ${topic.title}`} onKeyDown={onKey}>
        <div className="tp-player__screen">
          {view ? <Stage marks={view.marks} clock={reduced ? null : player.t} label={scene ? `${SCENE_KIND_LABELS[scene.kind]}: ${scene.title}` : topic.title} /> : poster}
          {!started && (
            <div className="tp-player__overlay">
              <button type="button" className="tp-player__big" onClick={() => start(0)} disabled={!lesson} aria-describedby="lesson-length">
                <Play aria-hidden />
                <span>{failed ? "Lesson unavailable" : lesson ? "Play lesson" : "Loading lesson"}</span>
              </button>
              <p id="lesson-length" className="t-body-sm">
                {list.length} chapters · {minutesLabel(total)}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {resumeAt !== null && lesson && (
                  <button type="button" className="tp-btn tp-btn--secondary tp-btn--sm" onClick={() => start(resumeAt)}>
                    <RotateCcw className="tp-icon" aria-hidden />
                    Resume at {minutesLabel(resumeAt)}
                  </button>
                )}
                {supported && (
                  <button type="button" className="tp-btn tp-btn--secondary tp-btn--sm" aria-pressed={settings.narration} onClick={toggleVoice}>
                    {settings.narration ? <Volume2 className="tp-icon" aria-hidden /> : <VolumeX className="tp-icon" aria-hidden />}
                    Voice {settings.narration ? "on" : "off"}
                  </button>
                )}
              </div>
            </div>
          )}
          {ended && (
            <div className="tp-player__overlay tp-player__overlay--end" role="group" aria-label="Lesson finished">
              <p className="t-heading">Lesson complete</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button type="button" className="tp-btn tp-btn--secondary" onClick={replay}>
                  <RotateCcw className="tp-icon" aria-hidden />
                  Watch again
                </button>
                {next && (
                  <Link className="tp-btn tp-btn--primary" href={`/watch/${next.slug}`}>
                    Up next: {next.title}
                    <ArrowRight className="tp-icon" aria-hidden />
                  </Link>
                )}
              </div>
              {countdown !== null && (
                <p className="t-body-sm" role="status">
                  Next lesson in {countdown} s.{" "}
                  <button type="button" className="tp-link" onClick={() => setCountdown(null)}>
                    Stay here
                  </button>
                </p>
              )}
            </div>
          )}
        </div>
        {captions && (
          <div className="tp-player__caption">
            {started && beat ? (
              beat.think ? (
                <p className="tp-muted">Pause and think it through before the answer appears.</p>
              ) : (
                <p>
                  {words.map((w, i) => (
                    <span key={i} className={i === wordAt ? "tp-player__word" : i < wordAt ? "tp-player__said" : undefined}>
                      {w}{" "}
                    </span>
                  ))}
                </p>
              )
            ) : (
              <p className="tp-muted">{failed ? "This lesson could not load. Refresh the page to try again." : "Captions follow the narration. Press Play lesson to begin."}</p>
            )}
          </div>
        )}
        <div className="tp-player__bar">
          <div className="tp-player__timeline">
            <div className="tp-player__segments" aria-hidden>
              {list.map((c, i) => {
                const end = list[i + 1]?.start ?? total;
                const fill = Math.max(0, Math.min(1, (player.t - c.start) / Math.max(1, end - c.start)));
                return (
                  <span key={i} className={i === sceneIndex && started ? "is-current" : undefined} style={{ flexGrow: Math.max(1, end - c.start) }}>
                    <span style={{ transform: `scaleX(${fill})` }} />
                  </span>
                );
              })}
            </div>
            <input
              type="range"
              className="tp-player__range"
              min={0}
              max={Math.max(1, Math.round(total))}
              step={250}
              value={Math.round(player.t)}
              disabled={!lesson}
              aria-label="Lesson position"
              aria-valuetext={`${timeText}, chapter ${sceneIndex + 1} of ${list.length}: ${list[sceneIndex]?.title ?? ""}`}
              onChange={(e) => {
                setStarted(true);
                setEnded(false);
                player.seek(Number(e.target.value));
              }}
            />
          </div>
          <div className="tp-player__controls">
            <div className="tp-player__group">
              <button type="button" className="tp-btn tp-btn--ghost tp-btn--icon tp-btn--sm" onClick={() => goScene(sceneIndex - 1)} disabled={!lesson} aria-label="Previous chapter" title="Previous chapter (Shift+Left)">
                <SkipBack className="tp-icon" aria-hidden />
              </button>
              <button type="button" className="tp-btn tp-btn--ghost tp-btn--icon tp-btn--sm" onClick={prevBeat} disabled={!lesson} aria-label="Previous beat" title="Previous beat (Left)">
                <StepBack className="tp-icon" aria-hidden />
              </button>
              <button type="button" className="tp-btn tp-btn--primary tp-btn--icon" onClick={toggle} disabled={!lesson} aria-label={player.playing ? "Pause lesson" : "Play lesson"} title="Play or pause (Space or K)">
                {player.playing ? <Pause className="tp-icon" aria-hidden /> : <Play className="tp-icon" aria-hidden />}
              </button>
              <button type="button" className="tp-btn tp-btn--ghost tp-btn--icon tp-btn--sm" onClick={() => goBeat(beatIndex + 1)} disabled={!lesson} aria-label="Next beat" title="Next beat (Right)">
                <StepForward className="tp-icon" aria-hidden />
              </button>
              <button type="button" className="tp-btn tp-btn--ghost tp-btn--icon tp-btn--sm" onClick={() => goScene(sceneIndex + 1)} disabled={!lesson} aria-label="Next chapter" title="Next chapter (Shift+Right)">
                <SkipForward className="tp-icon" aria-hidden />
              </button>
              <span className="t-caption tp-player__time">
                {minutesLabel(player.t)} / {minutesLabel(total)}
              </span>
            </div>
            <p className="t-caption tp-player__chapter" aria-live="polite">
              {started && scene ? `${sceneIndex + 1}. ${scene.title}` : `${list.length} chapters`}
            </p>
            <div className="tp-player__group">
              <button type="button" className="tp-btn tp-btn--ghost tp-btn--icon tp-btn--sm" aria-pressed={captions} onClick={() => setCaptions((v) => !v)} aria-label="Captions" title="Captions (C)">
                {captions ? <Captions className="tp-icon" aria-hidden /> : <CaptionsOff className="tp-icon" aria-hidden />}
              </button>
              {supported && (
                <button type="button" className="tp-btn tp-btn--ghost tp-btn--icon tp-btn--sm" aria-pressed={settings.narration} onClick={toggleVoice} aria-label="Narration voice" title="Narration voice (M)">
                  {settings.narration ? <Volume2 className="tp-icon" aria-hidden /> : <VolumeX className="tp-icon" aria-hidden />}
                </button>
              )}
              {narration && voices.length > 1 && (
                <select className="tp-select tp-player__select" aria-label="Voice" value={voice?.name ?? ""} onChange={(e) => saveVoiceName(e.target.value)}>
                  {voices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name}
                    </option>
                  ))}
                </select>
              )}
              <select className="tp-select tp-player__select" aria-label="Playback speed" value={rate} onChange={(e) => actions.updateSettings({ lessonSpeed: Number(e.target.value) })}>
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}x
                  </option>
                ))}
              </select>
              <button type="button" className="tp-btn tp-btn--ghost tp-btn--icon tp-btn--sm" onClick={fullscreen} aria-label={full ? "Exit full screen" : "Full screen"} title="Full screen (F)">
                {full ? <Minimize className="tp-icon" aria-hidden /> : <Maximize className="tp-icon" aria-hidden />}
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="no-print grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="grid content-start gap-3" aria-labelledby="chapters-title">
          <h2 id="chapters-title" className="t-heading">
            Chapters
          </h2>
          <ol className="tp-chapters">
            {list.map((c, i) => (
              <li key={i}>
                <button type="button" onClick={() => goScene(i)} disabled={!lesson} aria-current={started && i === sceneIndex ? "step" : undefined}>
                  <span className="t-caption tp-muted">{minutesLabel(c.start)}</span>
                  <span className="t-body-sm">{c.title}</span>
                  <span className="t-caption tp-muted">{SCENE_KIND_LABELS[c.kind]}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="t-caption tp-muted">Keys: Space or K plays and pauses, Left and Right step through beats, Shift with an arrow changes chapter, C toggles captions, M the voice and F full screen.</p>
        </section>
        <FilmCheck check={check} slug={topic.slug} topicId={topicId} />
      </div>

      <SlideDeck lesson={lesson} title={topic.title} onJump={onJump} />
    </div>
  );
}
