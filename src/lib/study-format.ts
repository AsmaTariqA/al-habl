/**
 * Tidying for the Librarian's answers (api/study). The model replies in light markdown and closes with a "Sources"
 * line, usually bold (`**Sources:** …`). Both the API route and the screen use these, so a stray `**` can never
 * reach the reader: the route splits the answer from its sources, and the screen cleans whatever it is given.
 */

const MARK = String.raw`(?:\*{1,3}|_{1,3})`
// "Sources:", "**Sources:**", "**Sources**:", "*Sources: …*", "## Sources" (the last two words of a sentence never match)
const SOURCES_LINE = new RegExp(String.raw`^[ \t]*(?:#{1,6}[ \t]*)?${MARK}?[ \t]*sources?[ \t]*${MARK}?[ \t]*(:?)[ \t]*${MARK}?[ \t]*(.*)$`, "i")

/** A line that is only emphasis marks or a rule: `**`, `*`, `__`, `---`. */
const MARKS_ONLY = /^[ \t]*(?:[*_]{1,4}|-{3,}|—+)[ \t]*$/

/** Drops lines that hold nothing but markdown marks, and the blank runs they leave behind. */
export function stripStrayMarks(text: string) {
  return text
    .split("\n")
    .filter((line) => !MARKS_ONLY.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/** The text of a sources note with its label, markers, bullets and line breaks removed: "a; b". */
export function cleanSources(text: string) {
  const lines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) =>
      line
        .replace(/^[ \t]*(?:#{1,6}[ \t]*)?(?:[-•]|\*(?!\*))[ \t]+/, "")
        // emphasis marks only: an underscore inside a name such as fetch_tafsir stays
        .replace(/[*`]+/g, "")
        .replace(/(^|\s)_{1,3}(?=\S)/g, "$1")
        .replace(/(\S)_{1,3}(?=\s|$|[.,;:!?])/g, "$1")
        .trim(),
    )
    .filter(Boolean)
  const joined = lines.join("; ").replace(/^sources?[ \t]*:?[ \t]*/i, "").replace(/^[;:,.\s]+|[;:\s]+$/g, "")
  return joined.replace(/\s{2,}/g, " ")
}

/** Splits a reply into the answer and its closing sources note ("" when it has none). */
export function splitSources(raw: string): { body: string; sources: string } {
  const lines = raw.replace(/\r\n/g, "\n").split("\n")
  let at = -1
  let first = ""
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const match = SOURCES_LINE.exec(lines[i])
    if (match && (match[1] === ":" || match[2].trim() === "")) {
      at = i
      first = match[2]
      break
    }
  }
  if (at === -1) return { body: stripStrayMarks(raw), sources: "" }
  return {
    body: stripStrayMarks(lines.slice(0, at).join("\n")),
    sources: cleanSources([first, ...lines.slice(at + 1)].join("\n")),
  }
}
