/**
 * Date/time formatting helpers (Russian, meeting-card style).
 */

const WEEKDAYS_SHORT = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const MONTHS_SHORT = [
  "янв.",
  "февр.",
  "мар.",
  "апр.",
  "мая",
  "июня",
  "июля",
  "авг.",
  "сент.",
  "окт.",
  "нояб.",
  "дек.",
];

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** "суббота, 21 нояб." — used on the invitation card. */
export function formatFullDate(iso: string): string {
  const d = new Date(iso);
  const weekdayLong = [
    "воскресенье",
    "понедельник",
    "вторник",
    "среда",
    "четверг",
    "пятница",
    "суббота",
  ][d.getDay()];
  return `${weekdayLong}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** "Сб · 16:00" — compact date + time for card subtitles. */
export function formatWhen(iso: string): string {
  const d = new Date(iso);
  return `${WEEKDAYS_SHORT[d.getDay()]} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "21 нояб." */
export function formatDayMonth(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** "суббота, 21 нояб. · 16:00" — full date + time for detail screens. */
export function formatFullWhen(iso: string): string {
  const d = new Date(iso);
  return `${formatFullDate(iso)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "ДД.ММ.ГГГГ" + "ЧЧ:ММ" → ISO string (или null, если формат неверный). */
export function parseWhen(date: string, time: string): string | null {
  const dm = date.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  const tm = time.trim().match(/^(\d{2}):(\d{2})$/);
  if (!dm || !tm) return null;
  const [, d, m, y] = dm.map(Number) as unknown as number[];
  const [, hh, mm] = tm.map(Number) as unknown as number[];
  const dateObj = new Date(y, m - 1, d, hh, mm);
  if (Number.isNaN(dateObj.getTime())) return null;
  return dateObj.toISOString();
}
