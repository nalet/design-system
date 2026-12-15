/**
 * Splits a header of two or more words into two parts, so a header that may
 * wrap (`wrapHeader`) takes at most two lines. The split is at the word
 * boundary that makes the longer part shortest, counted in characters (the
 * header's font is monospace). With two splits as good as each other, the one
 * with more in the first part wins: "next air date" is "next air" / "date".
 *
 * A header that is not made of words joined by single spaces (one word, an
 * empty string, a double or edge space, another kind of white space) gives
 * `null`: it is drawn as it is, so its text stays the very same string.
 */
export function splitHeader(header: string): [string, string] | null {
  if (!/^\S+( \S+)+$/.test(header)) return null;
  const words = header.split(' ');
  let best = 1;
  let bestLongest = Infinity;
  for (let i = 1; i < words.length; i++) {
    const first = words.slice(0, i).join(' ').length;
    const second = words.slice(i).join(' ').length;
    const longest = Math.max(first, second);
    // `<=`: on a tie the later boundary wins, which puts more in the first part.
    if (longest <= bestLongest) {
      best = i;
      bestLongest = longest;
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}
