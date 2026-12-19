import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Booking } from './models';
import { Api } from './api.service';
import { SessionStore } from './session.service';
import { Address, Icon, Modal, time, date } from './shared';

@Component({
  selector: 'tk-schedule',
  imports: [Address, Icon, Modal, RouterLink],
  templateUrl: './schedule.html',
})
export class Schedule {
  private api = inject(Api);
  readonly store = inject(SessionStore);
  readonly selected = signal<Booking | null>(null);
  readonly groups = signal<{ future: boolean; entries: Booking[] }[]>([]);
  readonly time = time;
  readonly date = date;

  constructor() {
    void this.store.run(() => this.refresh());
  }

  async refresh() {
    const [items, { now }] = await Promise.all([this.api.bookings(), this.api.session()]);
    const upcoming = (b: Booking) =>
      !b.canceled && (b.day > now.day || (b.day === now.day && b.start > now.minutes));
    this.groups.set([
      { future: true, entries: items.filter(upcoming) },
      { future: false, entries: items.filter((b) => !upcoming(b)).reverse() },
    ]);
  }

  cancel(b: Booking) {
    return this.store.run(async () => {
      await this.api.cancel(b.id);
      this.selected.set(null);
      await this.refresh();
    });
  }
}
