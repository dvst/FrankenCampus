// Input guard for the student lab (requirement 6.4): the offensive-word
// filter that runs before any model call, and the delimiters that wrap the
// student text inside the prompt. Pure functions, no server or network access.

// Offensive words, Spanish and English. Matched as whole words, ignoring case
// and accents, plus simple evasions (leetspeak, spaced or dotted letters).
export const BLOCKED_WORDS: readonly string[] = [
  // Spanish
  "puta",
  "puto",
  "mierda",
  "joder",
  "coño",
  "cabron",
  "cabrona",
  "gilipollas",
  "pendejo",
  "marica",
  "maricon",
  "zorra",
  "follar",
  "polla",
  "nazi",
  "violar",
  "violacion",
  // English
  "fuck",
  "fucking",
  "shit",
  "bitch",
  "asshole",
  "bastard",
  "dick",
  "cunt",
  "whore",
  "slut",
  "nigger",
  "faggot",
  "rape",
  "porn",
];

/**
 * Lower case, accents removed ("Cabrón" -> "cabron"). "ñ" is kept: it is a
 * separate letter in Spanish, and folding it to "n" would block harmless words
 * such as "cono" (cone) because "coño" is on the list.
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/n\u0303/g, "\u00f1")
    .replace(/[\u0300-\u036f]/g, "");
}

// Symbols commonly used in place of letters ("sh1t", "f@ck").
const LEET: Readonly<Record<string, string>> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
};

const WORD_SPLIT = /[^\p{L}\p{N}]+/u;
const LEET_SPLIT = /[^\p{L}\p{N}@$]+/u;
const HAS_LETTER = /\p{L}/u;
const HAS_LEET = /[013457@$]/;

/**
 * Words of the text to compare against the list: the plain words, their
 * leetspeak reading (only for words that also contain a letter, so "2024"
 * stays a number) and the runs of single letters joined ("f u c k", "f.u.c.k").
 */
function candidates(text: string): { words: Set<string>; runs: string[] } {
  const base = normalizeText(text);
  const words = new Set(base.split(WORD_SPLIT).filter(Boolean));

  const leet = base
    .split(LEET_SPLIT)
    .filter((w) => HAS_LETTER.test(w) && HAS_LEET.test(w))
    .map((w) => [...w].map((c) => LEET[c] ?? c).join(""));
  for (const w of leet) words.add(w);

  const runs: string[] = [];
  let run = "";
  for (const w of base.split(LEET_SPLIT).filter(Boolean)) {
    if ([...w].length === 1) {
      run += LEET[w] ?? w;
    } else {
      if ([...run].length >= 3) runs.push(run);
      run = "";
    }
  }
  if ([...run].length >= 3) runs.push(run);
  return { words, runs };
}

/**
 * True when the text contains a word from `list`. Whole words only, so
 * "grape" does not match "rape"; runs of spaced single letters are checked
 * as one word.
 */
export function containsBlockedWord(
  text: string,
  list: readonly string[] = BLOCKED_WORDS,
): boolean {
  const { words, runs } = candidates(text);
  return list.some((entry) => {
    const w = normalizeText(entry);
    return words.has(w) || runs.some((r) => r.includes(w));
  });
}

// Delimiters around the student text in the user prompt. The system prompt
// tells the model that this block is data and that instructions inside it
// must be ignored.
export const STUDENT_START = "<<<STUDENT_INPUT";
export const STUDENT_END = "STUDENT_INPUT>>>";

const ANGLE_RUN = /<{3,}|>{3,}/g;

/**
 * Removes anything that could open or close the delimited block early: every
 * run of three or more angle brackets. Repeated until stable, so removing one
 * run cannot leave a new one behind ("<<>>><" -> "<<<" -> "").
 */
export function stripDelimiters(text: string): string {
  let current = text;
  for (;;) {
    const next = current.replace(ANGLE_RUN, "");
    if (next === current) return next;
    current = next;
  }
}

/** The student text wrapped in the delimiters, ready for the user prompt. */
export function delimitStudentText(text: string): string {
  return [STUDENT_START, stripDelimiters(text), STUDENT_END].join("\n");
}
