import type { Announcement } from '../types'

// Display label and badge colour for each announcement audience.
export const TARGET_LABELS: Record<string, string> = {
  all: 'General',
  students: 'Students',
  staff: 'Staff',
  kiosk: 'Campus',
}

export const TARGET_COLORS: Record<string, string> = {
  all: 'bg-blue-100 text-blue-700',
  students: 'bg-green-100 text-green-700',
  staff: 'bg-purple-100 text-purple-700',
  kiosk: 'bg-amber-100 text-amber-700',
}

// All images of an announcement: the JSON list first, then the single legacy image.
export const getImages = (a: Announcement): string[] => {
  const list: string[] = []
  if (a.imageBase64List) {
    try { list.push(...JSON.parse(a.imageBase64List)) } catch { /* ignore */ }
  }
  if (a.imageBase64) list.push(a.imageBase64)
  return list
}
