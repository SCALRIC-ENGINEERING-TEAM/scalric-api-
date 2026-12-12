import type { COUNTRY_CODES } from '../leads/leads.schema.js';

export type Market = (typeof COUNTRY_CODES)[number];

/** When demos can be requested. The admin will manage this later; until then change it here. */
export const AVAILABILITY = {
  /** Start times in the market's own clock. Each demo lasts `minutes`. */
  startTimes: ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00'],
  minutes: 30,
  noticeHours: 24,
  /** Days of the year nobody is booked, as month-day. Local public holidays are not covered yet. */
  closedDates: ['01-01', '12-25', '12-26'] as readonly string[],
  workingDays: 15,
  timeZones: {
    us: 'America/New_York',
    uk: 'Europe/London',
    au: 'Australia/Sydney',
    in: 'Asia/Kolkata',
  } satisfies Record<Market, string>,
} as const;

const wallClock = (instant: number, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
};

/** The instant at which a clock in `timeZone` reads this date and time, daylight saving included. */
export function zonedToUtc(date: string, time: string, timeZone: string): number {
  const target = Date.parse(`${date}T${time}:00Z`);
  let instant = target - (wallClock(target, timeZone) - target);
  instant -= wallClock(instant, timeZone) - target;
  return instant;
}

/** Every bookable start time for a market, as ISO instants, earliest first. */
export function offeredSlots(market: Market, now = new Date()): string[] {
  const timeZone = AVAILABILITY.timeZones[market];
  const earliest = now.getTime() + AVAILABILITY.noticeHours * 3_600_000;
  const day = new Date(wallClock(now.getTime(), timeZone));
  day.setUTCHours(0, 0, 0, 0);

  const slots: string[] = [];
  let days = 0;
  while (days < AVAILABILITY.workingDays) {
    const weekday = day.getUTCDay();
    const date = day.toISOString().slice(0, 10);
    if (weekday !== 0 && weekday !== 6 && !AVAILABILITY.closedDates.includes(date.slice(5))) {
      const open = AVAILABILITY.startTimes
        .map((time) => zonedToUtc(date, time, timeZone))
        .filter((instant) => instant >= earliest);
      if (open.length > 0) {
        slots.push(...open.map((instant) => new Date(instant).toISOString()));
        days += 1;
      }
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return slots;
}
