"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Clapperboard } from "lucide-react";
import type { FilmFile } from "@/content/watch";
import { loadFilm } from "@/content/watch/load";
import { resolvePicture } from "@/lib/watch/timeline";
import type { Mark } from "@/lib/watch/types";
import { Stage } from "./Stage";

/** A frame from the film itself: its first explanation, drawn only when the card scrolls near the screen. */
export function FilmPoster({ slug, file, children }: { slug: string; file: FilmFile; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<Mark[] | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let live = true;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        loadFilm(file, slug)
          .then((film) => {
            if (!live) return;
            const beats = film.scenes[0]!.beats();
            const { frames } = resolvePicture(beats[beats.length - 1]![1]);
            setMarks(frames[frames.length - 1]!);
          })
          .catch(() => {
            // The placeholder stays: the card still links to the lesson.
          });
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => {
      live = false;
      io.disconnect();
    };
  }, [file, slug]);
  return (
    <div ref={box} className="tp-poster">
      {marks ? (
        <Stage marks={marks} />
      ) : (
        <div className="tp-poster__wait">
          <Clapperboard aria-hidden />
        </div>
      )}
      {children}
    </div>
  );
}
