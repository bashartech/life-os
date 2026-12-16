function partsAt(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(value);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

export function dateAtTimezone(value: Date, timeZone: string) {
  const p = partsAt(value, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

export function dateTimeInputValue(value: string, timeZone: string) {
  const p = partsAt(new Date(value), timeZone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function dateTimeInTimezoneToISO(value: string, timeZone: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Enter a valid date and time.");
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText), hour = Number(hourText), minute = Number(minuteText);
  const wanted = Date.UTC(year, month - 1, day, hour, minute);
  let candidate = wanted;
  for (let i = 0; i < 4; i++) {
    const p = partsAt(new Date(candidate), timeZone);
    const observed = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
    candidate += wanted - observed;
  }
  const finalParts = partsAt(new Date(candidate), timeZone);
  if (Number(finalParts.year) !== year || Number(finalParts.month) !== month || Number(finalParts.day) !== day ||
      Number(finalParts.hour) !== hour || Number(finalParts.minute) !== minute) {
    throw new Error("That local time does not exist because of a daylight saving time change.");
  }
  return new Date(candidate).toISOString();
}

export function addCalendarDays(date: string, days: number) {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function addCalendarMonths(date: string, months: number) {
  const original = new Date(`${date}T00:00:00Z`);
  const day = original.getUTCDate();
  original.setUTCDate(1);
  original.setUTCMonth(original.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(original.getUTCFullYear(), original.getUTCMonth() + 1, 0)).getUTCDate();
  original.setUTCDate(Math.min(day, lastDay));
  return original.toISOString().slice(0, 10);
}

export function firstDayOfMonth(date: string) { return `${date.slice(0, 7)}-01`; }
export function nextMonthFirstDay(date: string) {
  const result = new Date(`${firstDayOfMonth(date)}T00:00:00Z`);
  result.setUTCMonth(result.getUTCMonth() + 1);
  return result.toISOString().slice(0, 10);
}

export function localDateTimeStartToISO(date: string, timeZone: string) {
  return dateTimeInTimezoneToISO(`${date}T00:00`, timeZone);
}
