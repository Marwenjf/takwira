import { RefreshService } from './core/refresh.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { groupBookings } from './core/schedule-groups';
import { MatchApi } from './core/match.api';
import { Component, inject, signal } from '@angular/core';
import { Booking } from './models';
import { BookingApi } from './core/booking.api';
import { SessionStore } from './session.service';
import { time, date } from './shared';

@Component({
  selector: 'tk-schedule',
  standalone: false,
  templateUrl: './schedule.html',
})
export class ScheduleComponent {
  private api = inject(BookingApi);
  private readonly match = inject(MatchApi);
  readonly store = inject(SessionStore);
  readonly request = signal<Booking | null>(null);
  readonly busy = signal(false);
  readonly needed = signal(1);
  options: number[] = [];
  private revision = 0;
  readonly selected = signal<Booking | null>(null);
  readonly groups = signal<{ future: boolean; entries: Booking[] }[]>([]);
  readonly time = time;
  readonly date = date;

  constructor() {
    void this.store.run(() => this.refresh());
    if (this.store.player()) {
      const refresh = inject(RefreshService);
      refresh.ticks.pipe(takeUntilDestroyed()).subscribe(() => {
        if (!refresh.dialogOpen) void this.store.run(() => this.refresh());
      });
    }
  }

  async refresh() {
    const revision = ++this.revision;
    const [items, now] = await Promise.all([this.api.bookings(), this.store.currentTime()]);
    if (revision !== this.revision) return;
    this.groups.set(groupBookings(items, now));
  }

  manage(b: Booking) {
    this.store.error.set('');
    this.options = Array.from({ length: b.size - 1 }, (_, i) => i + 1);
    this.needed.set(1);
    this.request.set(b);
  }

  async publish(b: Booking) {
    if (this.busy()) return;
    this.busy.set(true);
    await this.store.run(async () => {
      if (b.needed) {
        await this.match.closeRequest(b.id);
        this.store.notify('Recherche terminée');
      } else {
        const count = await this.match.recruit(b.id, this.needed());
        this.store.notify(count + (count === 1 ? ' joueur averti' : ' joueurs avertis'));
      }
      this.request.set(null);
      await this.refresh();
    });
    this.busy.set(false);
  }

  cancel(b: Booking) {
    return this.store.run(async () => {
      await this.api.cancel(b.id);
      this.selected.set(null);
      await this.refresh();
    });
  }
}
