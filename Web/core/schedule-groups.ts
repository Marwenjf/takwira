import type { Booking, Session } from '../models';

export function groupBookings(bookings: readonly Booking[], now: Session['now']) {
  const upcoming: Booking[] = [];
  const history: Booking[] = [];
  for (const b of bookings) {
    const future = b.day > now.day || (b.day === now.day && b.start > now.minutes);
    (future && !b.canceled ? upcoming : history).push(b);
  }
  return [
    { future: true, entries: upcoming },
    { future: false, entries: history.reverse() },
  ];
}
