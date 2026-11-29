"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";

const SCREENS = [
  {
    title: "A good photo means accurate numbers.",
    body: "The reader can only read what it can see. These are the photos that cause mistakes:",
    list: ["✓ Sharp and the whole page", "✕ Blurry", "✕ Too dark", "✕ Cut off", "✕ Glare on the page", "✕ Too far away"],
  },
  {
    title: "Three things every time",
    body: "",
    list: ["The whole page in the frame: all four corners inside.", "Good light, no glare: daylight or the flash; tilt a little if the page shines.", "Hold still for a second before you take it."],
  },
  {
    title: "Got the lab’s PDF or Excel?",
    body: "Upload it instead. It is always perfectly clear, and it’s read without any guessing. Photos are for field sheets and the pages you only have on paper.",
    list: [],
  },
];
const SECONDS = 5; // per screen: 15 seconds in all, shown once

/** The compulsory 15-second guide shown before a person's first snap. */
export function SnapGuide({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(SECONDS);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left, i]);

  const s = SCREENS[i];
  const last = i === SCREENS.length - 1;
  return (
    <section className="card pad stack guide" aria-labelledby="guide-title" aria-live="polite">
      <div className="spread">
        <span className="muted small">Before your first snap · {i + 1} of 3</span>
        <span className="chip info" aria-label={`${left} seconds`}>
          <Icon name="Timer1" size={14} /> {left > 0 ? `0:0${left}` : "ready"}
        </span>
      </div>
      <div className="progress" aria-hidden="true">
        <i style={{ width: `${((i * SECONDS + (SECONDS - left)) / (SCREENS.length * SECONDS)) * 100}%` }} />
      </div>
      <h2 id="guide-title" style={{ fontSize: 22, lineHeight: "28px" }}>
        {s.title}
      </h2>
      {s.body && <p className="muted">{s.body}</p>}
      {s.list.length > 0 && (
        <ul className="guide-list">
          {s.list.map((l) => (
            <li key={l} className={l.startsWith("✕") ? "bad" : l.startsWith("✓") ? "good" : ""}>
              {l}
            </li>
          ))}
        </ul>
      )}
      <button
        className="btn primary block"
        disabled={left > 0}
        onClick={() => {
          if (last) return onDone();
          setI(i + 1);
          setLeft(SECONDS);
        }}
      >
        {left > 0 ? `Read this first · ${left}s` : last ? "Start snapping" : "Next"}
      </button>
      <p className="subtle small" style={{ textAlign: "center" }}>
        Takes 15 seconds, shown once.
      </p>
    </section>
  );
}

export const guideKey = (userId: string) => `gs.snapGuide.${userId}`;
