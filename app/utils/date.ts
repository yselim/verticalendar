/** Local calendar day as "YYYY-MM-DD". Never use toISOString() for this: it converts to UTC. */
export function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

/** Local midnight of a "YYYY-MM-DD" key. (`new Date(key)` would parse it as UTC.) */
export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number)
  return new Date(year, month - 1, day)
}

/** Local date and time of a reminder. */
export function parseReminderDate(dateKey: string, time: string): Date {
  const date = parseDateKey(dateKey)
  const [hours, minutes] = time.split(":").map(Number)
  date.setHours(hours, minutes, 0, 0)
  return date
}
