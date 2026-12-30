/**
 * How far a section has travelled through the screen, from 0 as its top
 * reaches `start` (a share of the screen's height from the top) to 1 as its
 * bottom passes `end`. Clamped to 0..1.
 */
export function progressThrough(
  top: number,
  height: number,
  viewport: number,
  start = 0.85,
  end = 0.5,
) {
  const from = viewport * start;
  const to = viewport * end - height;
  if (from === to) return 1;
  return Math.min(1, Math.max(0, (from - top) / (from - to)));
}

/** The words of a sentence lit at a given progress, so the last lights at 1. */
export const wordsLit = (progress: number, words: number) =>
  Math.min(words, Math.ceil(progress * words));

/**
 * The chapter whose middle is nearest the middle of the screen, from each
 * chapter's top and height. -1 when there are none.
 */
export function currentChapter(
  chapters: { top: number; height: number }[],
  viewport: number,
) {
  let best = -1;
  let distance = Infinity;
  chapters.forEach(({ top, height }, index) => {
    const away = Math.abs(top + height / 2 - viewport / 2);
    if (away < distance) {
      distance = away;
      best = index;
    }
  });
  return best;
}
