"use client";

import { useMemo, useState } from "react";

/**
 * The homepage opens with an instrument instead of a headline, because the
 * claim the site makes is not one you can assert in a sentence — you have to be
 * able to move it. This is the shuffle lesson's central mechanism in miniature.
 */
const KEYS = 160;
const TOTAL = 240e6;
const SLOTS = 8;
const PARTS = 24;
const ROWS_PER_SEC = 9e6;
const OVERHEAD = 0.4;

function hash(n: number): number {
  let h = 2166136261 ^ n;
  h = Math.imul(h, 16777619) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

function model(skew: number) {
  const s = (skew / 100) * 2.4;
  const weights: number[] = [];
  let sum = 0;
  for (let i = 1; i <= KEYS; i++) {
    const w = 1 / Math.pow(i, s);
    weights.push(w);
    sum += w;
  }

  const buckets = new Array(PARTS).fill(0);
  weights.forEach((w, i) => {
    buckets[hash(i) % PARTS] += (w / sum) * TOTAL;
  });

  const times = buckets.map((rows) => rows / ROWS_PER_SEC + OVERHEAD);
  const lanes = new Array(SLOTS).fill(0);
  [...times]
    .sort((a, b) => b - a)
    .forEach((t) => {
      const i = lanes.indexOf(Math.min(...lanes));
      lanes[i] += t;
    });

  const wall = Math.max(...lanes);
  const cpu = times.reduce((a, b) => a + b, 0);
  const sorted = [...buckets].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] || 1;
  const max = sorted[sorted.length - 1];

  return { buckets, wall, cpu, ratio: max / median, idle: 1 - cpu / (wall * SLOTS) };
}

function fmt(seconds: number): string {
  if (seconds < 90) return `${seconds.toFixed(1)}s`;
  const m = Math.floor(seconds / 60);
  return `${m}m ${Math.round(seconds - m * 60)}s`;
}

export default function HeroSim() {
  const [skew, setSkew] = useState(0);
  const m = useMemo(() => model(skew), [skew]);
  const peak = Math.max(...m.buckets);

  return (
    <div className="dc-sim" style={{ marginTop: 0 }}>
      <div className="dc-controls">
        <label className="dc-ctl">
          <span className="dc-ctl-label">
            Distribution of the join key
            <b>{skew === 0 ? "uniform" : skew >= 92 ? "one dominant key" : `${skew}% skewed`}</b>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={skew}
            onChange={(e) => setSkew(Number(e.target.value))}
            aria-label="Key skew"
          />
        </label>
        <div className="dc-readouts" style={{ margin: 0, border: 0, background: "none", gap: "1.5rem" }}>
          <div className="dc-readout" style={{ padding: 0 }}>
            <b style={{ color: "var(--hot)", fontSize: "1.85rem" }}>{fmt(m.wall)}</b>
            <span>stage wall clock</span>
          </div>
          <div className="dc-readout" style={{ padding: 0 }}>
            <b>{fmt(m.cpu)}</b>
            <span>total work done</span>
          </div>
          <div className="dc-readout" style={{ padding: 0 }}>
            <b style={{ color: m.idle > 0.4 ? "var(--warm)" : undefined }}>
              {Math.round(m.idle * 100)}%
            </b>
            <span>cores sitting idle</span>
          </div>
        </div>
      </div>

      <figure className="dc-panel">
        <figcaption>24 reduce tasks · 8 executor cores</figcaption>
        <div
          className="dc-bars"
          role="img"
          aria-label={`Largest task is ${m.ratio.toFixed(1)} times the median. Stage takes ${fmt(m.wall)}.`}
        >
          {m.buckets.map((rows, i) => (
            <div
              key={i}
              className="dc-bar"
              data-kind={rows === peak ? "max" : ""}
              style={{ height: `${Math.max(1, (rows / peak) * 100)}%` }}
            />
          ))}
        </div>
        <p className="dc-caption">
          {skew === 0
            ? "Even distribution. Every core finishes together — the only state in which adding machines helps."
            : `One task now reads ${m.ratio.toFixed(1)}× the median. The cluster does the same total work; it just can no longer divide it.`}
        </p>
      </figure>
    </div>
  );
}
