import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  CalculateMetadataFunction,
} from "remotion";
import { loadFont as loadFraunces } from "@remotion/google-fonts/Fraunces";
import { loadFont as loadPlexSans } from "@remotion/google-fonts/IBMPlexSans";
import { loadFont as loadPlexMono } from "@remotion/google-fonts/IBMPlexMono";
import type { Bar, FilmProps, Scene, Tone } from "./types";
import { splitPhrases } from "./phrases";

const display = loadFraunces("normal", { weights: ["600", "700"], subsets: ["latin"] }).fontFamily;
const sans = loadPlexSans("normal", { weights: ["400", "500", "600"], subsets: ["latin"] }).fontFamily;
const mono = loadPlexMono("normal", { weights: ["500", "700"], subsets: ["latin"] }).fontFamily;

/** The site's own palette (site-config.ts brand): an untinted canvas, one ink, the brand blue, the terracotta accent. */
const C = {
  canvas: "#FAFAFA",
  card: "#FFFFFF",
  ink: "#18181B",
  muted: "#52525B",
  faint: "#E4E4E7",
  blue: "#1769E8",
  blueSoft: "#E8F0FD",
  accent: "#B4533A",
};

const TONE: Record<Tone, { bar: string; label: string; labelEs: string }> = {
  pharmacy: { bar: C.ink, label: "Cash pharmacy, bring a prescription", labelEs: "Farmacia, con tu receta" },
  device: { bar: C.ink, label: "No prescription needed", labelEs: "Sin receta" },
  /** Rows whose kind needs no key (a hospital's price, a share): the color alone. */
  plain: { bar: C.blue, label: "", labelEs: "" },
  clinic: { bar: C.blue, label: "Online clinic, prescription included", labelEs: "Clínica online, receta incluida" },
  brand: { bar: C.accent, label: "Brand name", labelEs: "De marca" },
  compounded: { bar: "#71717A", label: "Compounded", labelEs: "Compuesto" },
};
const toneLabel = (t: Tone, lang?: "en" | "es") => (lang === "es" ? TONE[t].labelEs : TONE[t].label);

export const FPS = 30;
const LEAD = 0.25; // seconds of picture before the voice starts in each scene
const TAIL = 0.55; // seconds after it ends

/** How long a scene runs: its narration, or a reading pace when the film has no voice yet. */
export const sceneSeconds = (scene: Scene, voiced?: number) =>
  LEAD + (voiced ?? Math.max(3, scene.narration.length / 15)) + TAIL;

export const calculateFilmMetadata: CalculateMetadataFunction<FilmProps> = ({ props }) => {
  const total = props.film.scenes.reduce((s, sc, i) => s + sceneSeconds(sc, props.voice?.scenes[i]?.seconds), 0);
  return { durationInFrames: Math.ceil(total * FPS) };
};

/** One unit = one pixel on a 1080-pixel short side, so the same scene reads the same in 16:9 and 9:16. */
const useLayout = () => {
  const { width, height } = useVideoConfig();
  const vertical = height > width;
  const u = Math.min(width, height) / 1080;
  return { width, height, vertical, u, pad: (vertical ? 64 : 120) * u };
};

const rise = (frame: number, fps: number, delay = 0) =>
  spring({ frame: frame - delay, fps, config: { damping: 200, stiffness: 120, mass: 0.8 } });

const Chrome: React.FC<{ stamp: string }> = ({ stamp }) => {
  const { u, pad, vertical } = useLayout();
  return (
    <div
      style={{
        position: "absolute",
        top: (vertical ? 90 : 56) * u,
        left: pad,
        right: pad,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        fontFamily: sans,
        color: C.muted,
        fontSize: (vertical ? 30 : 26) * u,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 * u }}>
        <Img src={staticFile("icon.svg")} style={{ width: 52 * u, height: 52 * u }} />
        <span style={{ fontFamily: display, fontWeight: 600, fontSize: 34 * u, color: C.ink, letterSpacing: -0.5 }}>
          <span style={{ color: C.blue }}>ED</span>medPrices.com
        </span>
      </div>
      {!vertical && <span>{stamp}</span>}
    </div>
  );
};

/** The narration on screen, a phrase at a time, for the many who watch with the sound off. */
const Captions: React.FC<{ text: string; seconds: number }> = ({ text, seconds }) => {
  const frame = useCurrentFrame();
  const { u, vertical, pad } = useLayout();
  const chunks = React.useMemo(() => splitPhrases(text), [text]);
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const t = frame / FPS - LEAD;
  let acc = 0;
  let current = "";
  for (const c of chunks) {
    const end = (acc + c.length) / total * seconds;
    if (t < end || c === chunks[chunks.length - 1]) {
      current = t >= 0 ? c : "";
      break;
    }
    acc += c.length;
  }
  if (!current) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: pad,
        right: pad,
        bottom: (vertical ? 330 : 54) * u,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          background: "rgba(24,24,27,0.86)",
          color: "#FFFFFF",
          fontFamily: sans,
          fontWeight: 500,
          fontSize: (vertical ? 40 : 34) * u,
          lineHeight: 1.3,
          padding: `${10 * u}px ${22 * u}px`,
          borderRadius: 14 * u,
          textAlign: "center",
          maxWidth: vertical ? "100%" : "78%",
        }}
      >
        {current}
      </div>
    </div>
  );
};

const Heading: React.FC<{ text: string; caption?: string }> = ({ text, caption }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical } = useLayout();
  const p = rise(frame, fps);
  return (
    <div style={{ opacity: p, transform: `translateY(${(1 - p) * 24 * u}px)` }}>
      <div
        style={{
          fontFamily: display,
          fontWeight: 700,
          fontSize: (vertical ? 66 : 64) * u,
          lineHeight: 1.08,
          color: C.ink,
          letterSpacing: -1,
        }}
      >
        {text}
      </div>
      {caption && (
        <div style={{ fontFamily: sans, fontSize: (vertical ? 34 : 30) * u, color: C.muted, marginTop: 14 * u }}>
          {caption}
        </div>
      )}
    </div>
  );
};

const TitleScene: React.FC<{ s: Extract<Scene, { kind: "title" }> }> = ({ s }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical, pad } = useLayout();
  const p = rise(frame, fps, 4);
  const rule = interpolate(frame, [8, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ padding: pad, justifyContent: "center" }}>
      <div style={{ opacity: p, transform: `translateY(${(1 - p) * 30 * u}px)` }}>
        <div
          style={{
            fontFamily: sans,
            fontWeight: 600,
            color: C.accent,
            fontSize: (vertical ? 34 : 30) * u,
            letterSpacing: 3 * u,
            textTransform: "uppercase",
          }}
        >
          {s.kicker}
        </div>
        <div
          style={{
            fontFamily: display,
            fontWeight: 700,
            color: C.ink,
            fontSize: (vertical ? 96 : 104) * u,
            lineHeight: 1.02,
            letterSpacing: -2,
            marginTop: 22 * u,
          }}
        >
          {s.title}
        </div>
        <div style={{ height: 8 * u, width: `${rule * (vertical ? 60 : 30)}%`, background: C.blue, borderRadius: 4 * u, marginTop: 36 * u }} />
        <div style={{ fontFamily: sans, color: C.muted, fontSize: (vertical ? 40 : 38) * u, marginTop: 30 * u, lineHeight: 1.35 }}>
          {s.sub}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const BarRow: React.FC<{ bar: Bar; max: number; index: number }> = ({ bar, max, index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical } = useLayout();
  const p = rise(frame, fps, 10 + index * 7);
  const share = Math.max(0.012, bar.value / max);
  const tone = TONE[bar.tone];
  const label = (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontFamily: sans, fontWeight: 600, fontSize: (vertical ? 38 : 36) * u, color: C.ink, lineHeight: 1.15 }}>
        {bar.label}
      </div>
      {bar.note && (
        <div style={{ fontFamily: sans, fontSize: (vertical ? 28 : 26) * u, color: C.muted, marginTop: 4 * u }}>{bar.note}</div>
      )}
    </div>
  );
  const track = (
    <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 18 * u }}>
      <div style={{ flex: 1, height: (vertical ? 30 : 34) * u, background: C.faint, borderRadius: 999, overflow: "hidden" }}>
        <div style={{ width: `${share * p * 100}%`, height: "100%", background: tone.bar, borderRadius: 999 }} />
      </div>
      <div
        style={{
          fontFamily: mono,
          fontWeight: 700,
          fontSize: (vertical ? 44 : 44) * u,
          color: tone.bar,
          minWidth: (vertical ? 190 : 210) * u,
          textAlign: "right",
          opacity: interpolate(p, [0.3, 1], [0, 1], { extrapolateLeft: "clamp" }),
        }}
      >
        {bar.display}
      </div>
    </div>
  );
  const appear = interpolate(p, [0, 0.4], [0, 1], { extrapolateRight: "clamp" });
  return vertical ? (
    <div style={{ opacity: appear, display: "flex", flexDirection: "column", gap: 10 * u }}>
      {label}
      {track}
    </div>
  ) : (
    <div style={{ opacity: appear, display: "flex", alignItems: "center", gap: 36 * u }}>
      <div style={{ width: 620 * u }}>{label}</div>
      {track}
    </div>
  );
};

const BarsScene: React.FC<{ s: Extract<Scene, { kind: "bars" }>; lang?: "en" | "es" }> = ({ s, lang }) => {
  const { u, vertical, pad } = useLayout();
  const max = Math.max(...s.bars.map((b) => b.value)) * 1.04;
  const tones = Array.from(new Set(s.bars.map((b) => b.tone))).filter((t) => toneLabel(t, lang));
  return (
    <AbsoluteFill style={{ padding: pad, paddingTop: (vertical ? 230 : 160) * u, paddingBottom: (vertical ? 460 : 150) * u }}>
      <Heading text={s.heading} caption={s.caption} />
      <div
        style={{
          marginTop: (vertical ? 56 : 44) * u,
          display: "flex",
          flexDirection: "column",
          gap: (vertical ? 40 : 26) * u,
          flex: 1,
          justifyContent: vertical ? "flex-start" : "center",
        }}
      >
        {s.bars.map((b, i) => (
          <BarRow key={b.label + i} bar={b} max={max} index={i} />
        ))}
      </div>
      <div style={{ display: "flex", gap: 30 * u, flexWrap: "wrap", fontFamily: sans, fontSize: 24 * u, color: C.muted }}>
        {tones.map((t) => (
          <span key={t} style={{ display: "flex", alignItems: "center", gap: 10 * u }}>
            <span style={{ width: 18 * u, height: 18 * u, borderRadius: 999, background: TONE[t].bar }} />
            {toneLabel(t, lang)}
          </span>
        ))}
        <span>{s.unit}</span>
      </div>
    </AbsoluteFill>
  );
};

const StatScene: React.FC<{ s: Extract<Scene, { kind: "stat" }> }> = ({ s }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical, pad } = useLayout();
  const p = rise(frame, fps, 8);
  const m = s.value.match(/^([^0-9]*)([0-9][0-9,]*\.?[0-9]*)(.*)$/);
  let shown = s.value;
  if (m) {
    const target = Number(m[2].replace(/,/g, ""));
    const decimals = (m[2].split(".")[1] ?? "").length;
    const v = interpolate(frame, [8, 40], [0, target], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    shown = `${m[1]}${v.toFixed(decimals)}${m[3]}`;
  }
  return (
    <AbsoluteFill style={{ padding: pad, paddingTop: (vertical ? 230 : 160) * u, justifyContent: vertical ? "flex-start" : "center" }}>
      <Heading text={s.heading} />
      <div style={{ opacity: p, marginTop: (vertical ? 120 : 50) * u }}>
        <div style={{ fontFamily: sans, fontWeight: 600, fontVariantNumeric: "tabular-nums", letterSpacing: -4 * u, fontSize: (vertical ? 210 : 230) * u, color: C.blue, lineHeight: 1 }}>
          {shown}
        </div>
        <div style={{ fontFamily: sans, fontSize: (vertical ? 44 : 42) * u, color: C.ink, marginTop: 24 * u, lineHeight: 1.3 }}>
          {s.label}
        </div>
        {s.range && (
          <div
            style={{
              display: "inline-block",
              fontFamily: sans,
              fontSize: (vertical ? 34 : 32) * u,
              color: C.blue,
              background: C.blueSoft,
              borderRadius: 14 * u,
              padding: `${12 * u}px ${22 * u}px`,
              marginTop: 30 * u,
            }}
          >
            {s.range}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

const VersusScene: React.FC<{ s: Extract<Scene, { kind: "versus" }> }> = ({ s }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical, pad } = useLayout();
  const side = (x: typeof s.left, delay: number) => {
    const p = rise(frame, fps, delay);
    return (
      <div
        style={{
          flex: 1,
          opacity: p,
          transform: `translateY(${(1 - p) * 30 * u}px)`,
          background: C.card,
          border: `${2 * u}px solid ${C.faint}`,
          borderRadius: 28 * u,
          padding: `${(vertical ? 44 : 50) * u}px`,
        }}
      >
        <div style={{ fontFamily: sans, fontWeight: 600, fontVariantNumeric: "tabular-nums", letterSpacing: -3 * u, fontSize: (vertical ? 140 : 150) * u, color: TONE[x.tone].bar, lineHeight: 1 }}>
          {x.value}
        </div>
        <div style={{ fontFamily: sans, fontWeight: 600, fontSize: (vertical ? 40 : 38) * u, color: C.ink, marginTop: 22 * u, lineHeight: 1.25 }}>
          {x.label}
        </div>
        {x.note && (
          <div style={{ fontFamily: sans, fontSize: (vertical ? 30 : 28) * u, color: C.muted, marginTop: 12 * u, lineHeight: 1.3 }}>{x.note}</div>
        )}
      </div>
    );
  };
  return (
    <AbsoluteFill style={{ padding: pad, paddingTop: (vertical ? 230 : 160) * u, paddingBottom: (vertical ? 460 : 150) * u, justifyContent: vertical ? "flex-start" : "center" }}>
      <Heading text={s.heading} />
      <div
        style={{
          display: "flex",
          flexDirection: vertical ? "column" : "row",
          gap: (vertical ? 34 : 48) * u,
          marginTop: (vertical ? 60 : 56) * u,
          alignItems: "stretch",
        }}
      >
        {side(s.left, 8)}
        {side(s.right, 20)}
      </div>
    </AbsoluteFill>
  );
};

const OutroScene: React.FC<{ s: Extract<Scene, { kind: "outro" }>; lang?: "en" | "es" }> = ({ s, lang }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical, pad } = useLayout();
  const p = rise(frame, fps, 4);
  return (
    <AbsoluteFill style={{ padding: pad, justifyContent: "center" }}>
      <div style={{ opacity: p, transform: `translateY(${(1 - p) * 24 * u}px)` }}>
        <Img src={staticFile("icon.svg")} style={{ width: 150 * u, height: 150 * u }} />
        <div style={{ fontFamily: display, fontWeight: 700, fontSize: (vertical ? 74 : 80) * u, color: C.ink, marginTop: 34 * u, lineHeight: 1.05, letterSpacing: -1 }}>
          {lang === "es" ? "Cada precio, con fecha, clínica por clínica" : "Every price, dated, seller by seller"}
        </div>
        <div
          style={{
            display: "inline-block",
            fontFamily: mono,
            fontWeight: 700,
            fontSize: (vertical ? 44 : 54) * u,
            color: C.blue,
            background: C.blueSoft,
            borderRadius: 18 * u,
            padding: `${14 * u}px ${26 * u}px`,
            marginTop: 36 * u,
          }}
        >
          {s.url.split("/").map((part, i, all) => (
            <React.Fragment key={i}>
              {part}
              {i < all.length - 1 && (
                <>
                  /<wbr />
                </>
              )}
            </React.Fragment>
          ))}
        </div>
        {s.lines.map((l) => (
          <div key={l} style={{ fontFamily: sans, fontSize: (vertical ? 34 : 32) * u, color: C.muted, marginTop: 22 * u, lineHeight: 1.35 }}>
            {l}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const SceneView: React.FC<{ s: Scene; lang?: "en" | "es" }> = ({ s, lang }) => {
  switch (s.kind) {
    case "title":
      return <TitleScene s={s} />;
    case "bars":
      return <BarsScene s={s} lang={lang} />;
    case "stat":
      return <StatScene s={s} />;
    case "versus":
      return <VersusScene s={s} />;
    case "outro":
      return <OutroScene s={s} lang={lang} />;
  }
};

export const Film: React.FC<FilmProps> = ({ film, voice }) => {
  let from = 0;
  return (
    <AbsoluteFill style={{ background: C.canvas }}>
      {film.scenes.map((s, i) => {
        const voiced = voice?.scenes[i]?.seconds;
        const frames = Math.ceil(sceneSeconds(s, voiced) * FPS);
        const start = from;
        from += frames;
        const file = voice?.scenes[i]?.file;
        return (
          <Sequence key={i} from={start} durationInFrames={frames} premountFor={FPS}>
            <SceneView s={s} lang={film.lang} />
            <Captions text={s.narration} seconds={voiced ?? Math.max(3, s.narration.length / 15)} />
            {file && (
              <Sequence from={Math.round(LEAD * FPS)}>
                <Audio src={staticFile(file)} />
              </Sequence>
            )}
          </Sequence>
        );
      })}
      <Chrome stamp={film.stamp} />
    </AbsoluteFill>
  );
};

/** The thumbnail: the film's sharpest contrast, large enough to read at phone size. */
export const Thumb: React.FC<FilmProps> = ({ film }) => {
  const { u, pad } = useLayout();
  const title = film.scenes.find((s) => s.kind === "title") as Extract<Scene, { kind: "title" }> | undefined;
  const vs = film.scenes.find((s) => s.kind === "versus") as Extract<Scene, { kind: "versus" }> | undefined;
  return (
    <AbsoluteFill style={{ background: C.canvas, padding: pad, justifyContent: "center" }}>
      <Chrome stamp={film.stamp} />
      <div style={{ fontFamily: display, fontWeight: 700, fontSize: 100 * u, color: C.ink, lineHeight: 1, letterSpacing: -2, marginTop: 70 * u }}>
        {title?.kicker ?? ""}
      </div>
      {vs && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 56 * u, marginTop: 36 * u }}>
          {[vs.left, vs.right].map((x, i) => (
            <React.Fragment key={i}>
              {i === 1 && <span style={{ fontFamily: display, fontSize: 80 * u, color: C.muted, alignSelf: "center" }}>vs</span>}
              <div>
                <div style={{ fontFamily: sans, fontWeight: 600, letterSpacing: -6 * u, fontSize: 210 * u, lineHeight: 1, color: TONE[x.tone].bar }}>{x.value}</div>
                <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 40 * u, color: C.ink, marginTop: 16 * u, maxWidth: 560 * u, lineHeight: 1.2 }}>{x.label}</div>
              </div>
            </React.Fragment>
          ))}
        </div>
      )}
      <div style={{ fontFamily: sans, fontWeight: 500, fontSize: 40 * u, color: C.muted, marginTop: 34 * u }}>{title?.sub ?? ""}</div>
    </AbsoluteFill>
  );
};

/** The channel's picture: the site's own icon, centered, at the 800 x 800 YouTube asks for. */
export const Avatar: React.FC = () => (
  <AbsoluteFill style={{ background: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
    <Img src={staticFile("icon.svg")} style={{ width: "86%", height: "86%" }} />
  </AbsoluteFill>
);

/**
 * The channel banner, 2560x1440: YouTube shows only the middle 1546x423 on every device, so the name and the line sit there,
 * and the faint price bars around them fill what a TV or a wide desktop shows.
 */
export const Banner: React.FC = () => {
  const bars = [0.42, 0.7, 0.28, 0.86, 0.55, 0.36, 0.64];
  const side = (flip: boolean) => (
    <div
      style={{
        position: "absolute",
        top: 470,
        bottom: 470,
        [flip ? "right" : "left"]: 120,
        width: 330,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        alignItems: flip ? "flex-end" : "flex-start",
      }}
    >
      {bars.map((b, i) => (
        <div key={i} style={{ height: 26, width: `${b * 100}%`, borderRadius: 13, background: i % 3 === 1 ? C.blueSoft : C.faint }} />
      ))}
    </div>
  );
  return (
    <AbsoluteFill style={{ background: C.canvas }}>
      {side(false)}
      {side(true)}
      <div
        style={{
          position: "absolute",
          left: (2560 - 1546) / 2,
          top: (1440 - 423) / 2,
          width: 1546,
          height: 423,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <Img src={staticFile("icon.svg")} style={{ width: 118, height: 118 }} />
          <span style={{ fontFamily: display, fontWeight: 600, fontSize: 112, color: C.ink, letterSpacing: -2 }}>
            <span style={{ color: C.blue }}>ED</span>medPrices.com
          </span>
        </div>
        <div style={{ fontFamily: sans, fontWeight: 500, fontSize: 46, color: C.ink, marginTop: 30 }}>
          What every US seller charges for ED medicine, per dose and dated
        </div>
        <div style={{ fontFamily: sans, fontSize: 34, color: C.muted, marginTop: 16 }}>
          Generic Viagra and Cialis, daily tadalafil, seller vs seller. A new price film every week.
        </div>
      </div>
    </AbsoluteFill>
  );
};
