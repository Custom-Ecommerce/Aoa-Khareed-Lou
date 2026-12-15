"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Captions } from "lucide-react";
import { motionAllowed } from "@/lib/motion-allowed";
import { LOOKS, currentLook, lookFile, type Look } from "./looks";

interface FilmPlayerProps {
  /** The file names without the look and the extension (film-data.ts): "<base>-<accent>-<light|dark>.webm" / ".webp". */
  videoBase: string;
  posterBase: string;
  captions: string;
  width: number;
  height: number;
  copy: { label: string; play: string; pause: string; captionsOn: string; captionsOff: string; videoLabel: string };
}

type Navigator2 = Navigator & { connection?: { saveData?: boolean } };

/**
 * The film player. It never starts on its own for a visitor who asked for less motion or is saving data: they see the poster and the step list. For everyone else
 * it loads the file and plays muted only while at least half of it is on screen, pauses when it leaves, and never starts again by itself after the visitor pressed
 * pause. There is no sound track at all. The poster stays in place until the first frame plays, so the box never changes size.
 */
export function FilmPlayer({ videoBase, posterBase, captions, width, height, copy }: FilmPlayerProps) {
  const box = useRef<HTMLDivElement>(null);
  const el = useRef<HTMLVideoElement>(null);
  const heldByVisitor = useRef(false);
  const [mode, setMode] = useState<"pending" | "film" | "still">("pending");
  const [attached, setAttached] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState(false);
  const [captionsShown, setCaptionsShown] = useState(true);
  // The look of the page (accent x light/dark) decides which film file is fetched. Null until the page is hydrated: nothing is fetched before that anyway.
  const [look, setLook] = useState<Look | null>(null);
  const resume = useRef<{ at: number; playing: boolean } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    setLook(currentLook(root));
    const watch = new MutationObserver(() => {
      const next = currentLook(root);
      setLook((now) => {
        if (now !== null && now !== next) {
          const video = el.current;
          resume.current = video && video.currentSrc ? { at: video.currentTime, playing: !video.paused } : null;
        }
        return next;
      });
    });
    watch.observe(root, { attributes: true, attributeFilter: ["class", "data-theme"] });
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const saving = (navigator as Navigator2).connection?.saveData === true;
    if (!motionAllowed() || saving) {
      setMode("still");
      document.documentElement.setAttribute("data-film-still", "");
      return () => document.documentElement.removeAttribute("data-film-still");
    }
    setMode("film");
    const target = box.current;
    if (!target || !("IntersectionObserver" in window)) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        const video = el.current;
        if (entry?.isIntersecting) {
          setAttached(true);
          if (video && !heldByVisitor.current) void video.play().catch(() => undefined);
        } else if (video) {
          video.pause();
        }
      },
      { threshold: 0.5 },
    );
    watch.observe(target);
    return () => watch.disconnect();
  }, []);

  // After the file is attached the first time, start it if it is still on screen.
  useEffect(() => {
    if (attached && look !== null && !heldByVisitor.current) void el.current?.play().catch(() => undefined);
  }, [attached, look]);

  // The visitor switched accent or light/dark while the film was loaded: the file of the new look starts where the old one was.
  const continueAfterSwitch = () => {
    const video = el.current;
    const keep = resume.current;
    resume.current = null;
    if (!video || !keep) return;
    video.currentTime = Math.min(keep.at, Math.max(0, (video.duration || keep.at) - 0.1));
    if (keep.playing && !heldByVisitor.current) void video.play().catch(() => undefined);
  };

  const toggle = () => {
    const video = el.current;
    if (!video) return;
    if (video.paused) {
      heldByVisitor.current = false;
      setAttached(true);
      void video.play().catch(() => undefined);
    } else {
      heldByVisitor.current = true;
      video.pause();
    }
  };

  const toggleCaptions = () => {
    const track = el.current?.textTracks[0];
    if (!track) return;
    const next = !captionsShown;
    track.mode = next ? "showing" : "hidden";
    setCaptionsShown(next);
  };

  return (
    <div className="cx-film-stage" ref={box} data-film={mode} data-playing={playing ? "true" : "false"}>
      <div className="cx-film-frame" style={{ aspectRatio: `${width} / ${height}` }}>
        {/* One poster per look; kit.css `.cx-look` shows the one that matches the page and the others are never fetched (display: none, lazy). */}
        {LOOKS.map((each) => (
          // eslint-disable-next-line @next/next/no-img-element -- the poster is a fixed file; it holds the place of the film
          <img key={each} className="cx-film-poster cx-look" data-look={each} src={lookFile(posterBase, each, "webp")} width={width} height={height} alt="" loading="lazy" decoding="async" data-hidden={shown ? "true" : "false"} />
        ))}
        {mode === "film" ? (
          <video
            ref={el}
            className="cx-film-video"
            muted
            playsInline
            preload="none"
            width={width}
            height={height}
            aria-label={copy.videoLabel}
            src={attached && look !== null ? lookFile(videoBase, look, "webm") : undefined}
            onLoadedMetadata={continueAfterSwitch}
            onPlay={() => setPlaying(true)}
            onPlaying={() => setShown(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => {
              setPlaying(false);
              setShown(false);
            }}
          >
            <track kind="captions" srcLang="en" label="English" src={captions} default />
          </video>
        ) : null}
        <span className="cx-film-label">{copy.label}</span>
      </div>
      {/* The row is always there (with its height), so the buttons appear without moving anything below them. */}
      <div className="cx-film-controls">
        {mode === "film" ? (
          <>
            <button type="button" className="cx-film-button" onClick={toggle} aria-pressed={playing}>
              {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
              <span>{playing ? copy.pause : copy.play}</span>
            </button>
            <button type="button" className="cx-film-button" onClick={toggleCaptions} aria-pressed={captionsShown}>
              <Captions aria-hidden="true" />
              <span>{captionsShown ? copy.captionsOn : copy.captionsOff}</span>
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
