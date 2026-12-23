/**
 * The opening hours, said in a sentence.
 *
 * The site printed its hours in six places and worked out "open now" in a
 * seventh. The seventh read the clinic's record; the six were sentences typed
 * into the dictionary. Changing the closing time in the panel would have moved
 * one of the seven, and left a page saying 7 PM at the top and 8 PM in the
 * footer. So the sentences are made from the record too.
 */
import { clockLabel, type Lang } from "@/lib/i18n";
import type { Hours } from "@/lib/site";

/** The working week as it runs here, Saturday first. */
const WEEK = [6, 0, 1, 2, 3, 4, 5];

const FULL = {
  bn: ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
const SHORT = {
  bn: FULL.bn,
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

/** `[6,0,1,2,3,4]` as "শনি – বৃহস্পতি"; two days that touch as "a ও b". */
function days(list: number[], names: string[], lang: Lang): string {
  const runs: number[][] = [];
  for (const day of list) {
    const last = runs[runs.length - 1];
    const touches = last && WEEK.indexOf(day) === WEEK.indexOf(last[last.length - 1]) + 1;
    if (touches) last.push(day);
    else runs.push([day]);
  }

  const parts = runs.flatMap((run) =>
    run.length > 2
      ? [`${names[run[0]]} – ${names[run[run.length - 1]]}`]
      : run.map((day) => names[day])
  );
  if (parts.length < 2) return parts.join("");
  const and = lang === "bn" ? " ও " : " and ";
  return `${parts.slice(0, -1).join(", ")}${and}${parts[parts.length - 1]}`;
}

export function hoursText(hours: Hours, lang: Lang) {
  const bn = lang === "bn";
  const names = FULL[lang];

  // Days that keep the same hours are said together, in week order.
  const spans = new Map<string, { days: number[]; time: string }>();
  const closed: number[] = [];

  for (const day of WEEK) {
    const span = hours[day];
    if (!span || span.length < 2) {
      closed.push(day);
      continue;
    }
    const time = `${clockLabel(span[0], lang)} – ${clockLabel(span[1], lang)}`;
    const same = spans.get(time);
    if (same) same.days.push(day);
    else spans.set(time, { days: [day], time });
  }

  const open = (between: string) =>
    Array.from(spans.values())
      .map((s) => {
        const which =
          s.days.length === 7 ? (bn ? "প্রতিদিন" : "Every day") : days(s.days, names, lang);
        return `${which}${between}${s.time}`;
      })
      .join(" · ");

  const shut = days(closed, names, lang);
  const shutShort = days(closed, SHORT[lang], lang);

  return {
    /** "শনি – বৃহস্পতি: সকাল ১০টা – রাত ৮টা" */
    open: open(": "),
    /** "শুক্রবার বন্ধ", or nothing for a clinic that never shuts. */
    closed: !shut ? "" : bn ? `${shut}বার বন্ধ` : `Closed on ${shut}`,
    /** The three-figure strip, under the closing time. */
    until: bn
      ? `পর্যন্ত${shut ? ` · ${shut} বন্ধ` : ""}`
      : `till${shut ? ` · closed ${shutShort}` : ""}`,
    /** The whole of it, with the holidays. */
    sentence: bn
      ? `${open(", ")}। ${shut ? `${shut}বার ও ` : ""}সরকারি ছুটিতে বন্ধ।`
      : `${open(", ")}. Closed ${shut ? `${shut} and ` : "on "}government holidays.`,
  };
}
