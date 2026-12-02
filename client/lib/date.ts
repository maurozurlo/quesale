/** Events are in Buenos Aires; format in that zone no matter where the server runs. */
export const EVENT_TIME_ZONE = "America/Argentina/Buenos_Aires";

const WEEK_DAYS = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];
const MONTHS = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
const WEEK_DAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Date parts as seen in the event time zone. */
function zonedParts(date: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: EVENT_TIME_ZONE,
      weekday: "short",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map(({type, value}) => [type, value]),
  );

  return {
    weekDay: WEEK_DAY_INDEX[parts.weekday],
    year: Number(parts.year),
    month: Number(parts.month) - 1,
    day: Number(parts.day),
    hours: Number(parts.hour),
    minutes: Number(parts.minute),
  };
}

/** e.g. "JUE · AGO 3 · 7:30 PM" */
export function formatDate(date: Date) {
  const {weekDay, month, day, hours, minutes} = zonedParts(date);
  const period = hours >= 12 ? "PM" : "AM";
  const hours12 = hours % 12 === 0 ? 12 : hours % 12;

  return `${WEEK_DAYS[weekDay]} · ${MONTHS[month]} ${day} · ${hours12}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function getMonth(date: Date) {
  return MONTHS[zonedParts(date).month];
}

export function getDay(date: Date) {
  return zonedParts(date).day;
}

/** e.g. "jueves, 3 de agosto, 19:30" (capitalized via CSS) */
export function formatLongDate(date: Date) {
  return date.toLocaleDateString("es-AR", {
    timeZone: EVENT_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ---------------------------------------------------------------------------
// <input type="datetime-local"> values, which have no time zone: they are read and
// written as Buenos Aires wall-clock time, whatever the browser's or server's zone.
// ---------------------------------------------------------------------------

const pad = (value: number) => String(value).padStart(2, "0");

/** How far Buenos Aires wall-clock time is from UTC at `date`, in ms (negative: behind). */
function zoneOffsetMs(date: Date) {
  const {year, month, day, hours, minutes} = zonedParts(date);
  const wallClock = Date.UTC(year, month, day, hours, minutes);

  return wallClock - Math.floor(date.getTime() / 60000) * 60000;
}

/** ISO date → "2026-12-05T21:00" in Buenos Aires time. Empty for no date. */
export function toDateTimeLocal(value: string | Date | null | undefined): string {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const {year, month, day, hours, minutes} = zonedParts(date);

  return `${year}-${pad(month + 1)}-${pad(day)}T${pad(hours)}:${pad(minutes)}`;
}

/** "2026-12-05T21:00" in Buenos Aires time → ISO date (UTC). Null when it isn't a real date. */
export function fromDateTimeLocal(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value.trim());

  if (!match) return null;

  const [year, month, day, hours, minutes] = match.slice(1).map(Number);
  const wallClock = Date.UTC(year, month - 1, day, hours, minutes);
  const date = new Date(wallClock - zoneOffsetMs(new Date(wallClock)));

  // Rejects impossible dates like 31 February, which Date.UTC would roll over.
  if (toDateTimeLocal(date) !== value.trim().slice(0, 16)) return null;

  return date.toISOString();
}

/** Midnight at the start of today in Buenos Aires, as an ISO date. */
export function startOfTodayInBuenosAires(now = new Date()): string {
  const {year, month, day} = zonedParts(now);

  return fromDateTimeLocal(`${year}-${pad(month + 1)}-${pad(day)}T00:00`)!;
}

/** Whether an event's start time has passed. Events without a date never start. */
export function hasStarted(date: string | Date | null | undefined, now = new Date()): boolean {
  if (!date) return false;

  const time = new Date(date).getTime();

  return !Number.isNaN(time) && time < now.getTime();
}
