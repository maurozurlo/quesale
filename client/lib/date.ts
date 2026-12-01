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
