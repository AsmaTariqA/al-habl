/** Number of ayahs in each surah (1 to 114), for validating a verse reference. */
export const CHAPTER_VERSE_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128,
  111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73,
  54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49,
  62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28,
  28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20,
  15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
] as const

/**
 * Reads an ayah reference the way people type it ("2:255", "2 255", "2.255") and returns it as "2:255",
 * or null when it isn't a real ayah (surah 1 to 114, ayah within that surah).
 */
export function parseVerseRef(input: string): string | null {
  const match = input.trim().match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/)
  if (!match) return null
  const surah = Number(match[1])
  const ayah = Number(match[2])
  const count = CHAPTER_VERSE_COUNTS[surah - 1]
  if (!count || ayah < 1 || ayah > count) return null
  return `${surah}:${ayah}`
}

/** The most ayahs a reflection can add besides the day's ayah. */
export const MAX_EXTRA_REFS = 3
