/**
 * A film is data: one JSON file in video/films/<slug>.json, written from the prices a page of edmedprices.com shows
 * on the day the film is made. Every figure on screen is one the linked page states, read on the seller's own page.
 * The composition in Film.tsx draws any film in either format; scripts/voice.mjs adds the narration and
 * scripts/render.mjs renders the files YouTube gets.
 */

/** How a row is bought, which decides its color: a cash pharmacy needs a prescription the buyer already has; an online
 *  clinic writes it; brand and compounded rows are set apart because they are different products, not cheaper ones. */
export type Tone = "pharmacy" | "clinic" | "brand" | "compounded" | "device" | "plain";

export type Bar = {
  /** The seller, as the page names it. */
  label: string;
  /** What the price buys (strength, pack), so a figure never stands without its product. */
  note?: string;
  /** The number the bar's length is drawn from (per dose or per month, as the scene's unit says). */
  value: number;
  /** The figure as the page writes it ("$0.06", "$22.67"). */
  display: string;
  tone: Tone;
};

/** Every scene names its chapter (YouTube chapters in the description, from the scenes' timing). */
export type Scene = { chapter: string } & (
  | { kind: "title"; kicker: string; title: string; sub: string; narration: string }
  | { kind: "bars"; heading: string; caption?: string; unit: string; bars: Bar[]; narration: string }
  | { kind: "stat"; heading: string; value: string; label: string; range?: string; narration: string }
  | {
      kind: "versus";
      heading: string;
      left: { value: string; label: string; note?: string; tone: Tone };
      right: { value: string; label: string; note?: string; tone: Tone };
      narration: string;
    }
  | { kind: "outro"; url: string; lines: string[]; narration: string }
);

export type Film = {
  slug: string;
  /** Optional language for on-screen legend and outro chrome ("en" default, "es" for US Spanish). */
  lang?: "en" | "es";
  /** The page of edmedprices.com this film answers for and links to. */
  page: string;
  /** The day the page's prices were read for this film (YYYY-MM-DD). */
  readOn: string;
  /** Shown top right on every frame. */
  stamp: string;
  scenes: Scene[];
  /** The scenes (by index) the vertical Short keeps: the film's sharpest point in under a minute. */
  shorts: number[];
  youtube: { title: string; shortsTitle: string; description: string; tags: string[] };
};

/** Written by scripts/voice.mjs: one narration file per scene and how long it speaks. */
export type Voice = { voiceModel: string; scenes: { file: string; seconds: number }[] };

export type FilmProps = { film: Film; voice: Voice | null };
