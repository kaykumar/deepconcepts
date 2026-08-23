// Full sweep of dc-bbr. Every reachable control combination.
import { open } from "./replay.mjs";
const s = open("content/lessons/tcp-bbr.html", "dc-bbr");

const RATES = [10, 50, 100, 500, 1000];
const RTTS = [1, 10, 30, 60, 100, 200];
const BUFS = [0.1, 0.25, 0.5, 1, 2, 4, 8, 16];
const DURS = [5, 15, 30, 60];
const RNDS = [0, 0.0001, 0.001, 0.005, 0.01, 0.02, 0.05];

let n = 0, bad = [];
const t0 = Date.now();
for (let rate = 0; rate < 5; rate++)
for (let rtt = 0; rtt < 6; rtt++)
for (let buf = 0; buf < 8; buf++)
for (let dur = 0; dur < 4; dur++)
for (const comp of ["none", "cubic", "bbr"])
for (const stag of comp === "none" ? [false] : [false, true])
for (const prt of [true, false])
for (const rnd of [0,1,2,3,4,5,6]) {
  n++;
  const cfg = { rate, rtt, buf, dur, "dc-bbr-comp": comp, stag, prt, rnd };
  let r;
  try { r = s.set(cfg); } catch (e) { bad.push(["THROW " + e.message, cfg]); continue; }
  const tag = (m) => bad.push([m, { rate: RATES[rate], rtt: RTTS[rtt], buf: BUFS[buf], dur: DURS[dur], comp, stag, prt, rnd: RNDS[rnd] }, r]);

  const conserve = +s.root.dataset.conserve;
  if (!(conserve < 1e-3)) tag("CONSERVATION residual " + s.root.dataset.conserve);

  const text = Object.entries(r).map(([k, v]) => k + "=" + v).join(" | ") + " " + s.outs.log.innerHTML;
  if (/NaN|Infinity|undefined|-\d/.test(text)) tag("BAD TOKEN in readouts/log");

  // Completion invariant: a saturating sender with a working controller always
  // moves data. 0.00 Mbps is the wedge signature.
  const thr = parseFloat(r.thr);
  if (!(thr > 0)) tag("ZERO THROUGHPUT");
  const util = parseFloat(r.util);
  if (!(util > 0) || util > 105) tag("UTIL out of range " + r.util);

  // Both flows together must not exceed the link.
  if (comp !== "none") {
    const o = parseFloat(r.comp) * (/Gbps/.test(r.comp) ? 1000 : 1);
    const a = thr * (/Gbps/.test(r.thr) ? 1000 : 1);
    if (!stag && a + o > RATES[rate] * 1.06) tag("OVERSUBSCRIBED " + (a + o).toFixed(1) + " of " + RATES[rate]);
    if (!(o > 0) && !(stag && DURS[dur] <= 5)) tag("OTHER FLOW ZERO");
  }

  // PROBE_RTT costs 200 ms per 10 s window plus drain. It must never become
  // the state the flow lives in.
  const m = /^(\d+) \/ (.+)$/.exec(r.prt);
  if (!m) tag("PRT unparseable");
  else {
    const msTxt = m[2];
    const msVal = /s$/.test(msTxt) && !/ms$/.test(msTxt) ? parseFloat(msTxt) * 1000 : parseFloat(msTxt);
    if (msVal > DURS[dur] * 1000 * 0.45) tag("PROBE_RTT WEDGE " + msTxt + " of " + DURS[dur] + "s");
    if (!prt && +m[1] !== 0) tag("PROBE_RTT fired while disabled");
  }

  // min_rtt can never be BELOW the true propagation delay.
  const stale = parseFloat(r.stale);
  if (!(stale >= 0.999)) tag("min_rtt BELOW propagation " + r.stale);

  // Count agreement, both directions.
  const bodies = text;
  if (/\b1 (packets|round trips|times|bytes)\b/.test(bodies)) tag("PLURAL after 1");
  if (/\b([02-9]|\d\d+) (packet|round trip|time)\b/.test(bodies)) tag("SINGULAR after n");

  for (const key of ["c1", "c2"]) {
    const al = /aria-label="([^"]*)"/.exec(s.outs[key].innerHTML);
    if (!al || al[1].length < 20) tag("MISSING aria-label " + key);
  }
}
console.log("swept", n, "configs in", Date.now() - t0, "ms;", bad.length, "problems");
const seen = new Map();
for (const b of bad) { const k = b[0].replace(/[\d.]+/g, "#"); seen.set(k, (seen.get(k) || 0) + 1); }
for (const [k, c] of seen) console.log("  " + c + "x  " + k);
for (const b of bad.filter(x=>!/aria/.test(x[0])).slice(0, 10)) console.log(JSON.stringify(b[1]), b[0], b[2] && JSON.stringify(b[2]).slice(0, 300));
console.log(s.done());
