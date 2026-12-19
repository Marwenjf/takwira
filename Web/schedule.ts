import { Component, DestroyRef, inject, signal } from '@angular/core';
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
      const timer = setInterval(() => {
        if (!document.hidden && !document.querySelector('dialog[open]')) {
          void this.store.run(() => this.refresh());
        }
      }, 12000);
      inject(DestroyRef).onDestroy(() => clearInterval(timer));
    }
  }

  async refresh() {
    const revision = ++this.revision;
    const [items, { now }] = await Promise.all([this.api.bookings(), this.api.session()]);
    if (revision !== this.revision) return;
    const upcoming = (b: Booking) =>
      !b.canceled && (b.day > now.day || (b.day === now.day && b.start > now.minutes));
    this.groups.set([
      { future: true, entries: items.filter(upcoming) },
      { future: false, entries: items.filter((b) => !upcoming(b)).reverse() },
    ]);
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
        await this.api.closeRequest(b.id);
        this.store.notify('Recherche terminée');
      } else {
        const count = await this.api.recruit(b.id, this.needed());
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
