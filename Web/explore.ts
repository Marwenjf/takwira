import { Component, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Api } from './api.service';
import { Offer, Query, Receipt } from './models';
import { SessionStore } from './session.service';
import { Address, Icon, Modal, date, durations, hours, locate, sizes, time } from './shared';

@Injectable({ providedIn: 'root' })
class SearchMemory {
  query?: Query;
  user?: number;
  filter = { size: 0, max: null as number | null, price: false };
}

@Component({
  selector: 'tk-explore',
  imports: [FormsModule, RouterLink, Address, Icon, Modal],
  templateUrl: './explore.html',
})
export class Explore {
  readonly store = inject(SessionStore);
  private readonly api = inject(Api);
  private readonly memory = inject(SearchMemory);
  readonly favorites = inject(ActivatedRoute).snapshot.routeConfig?.path === 'favoris';
  readonly time = time;
  readonly date = date;
  readonly hours = hours;
  readonly sizes = sizes;
  readonly durations = durations;
  readonly offers = signal<Offer[]>([]);
  readonly selected = signal<Offer | null>(null);
  readonly receipt = signal<Receipt | null>(null);
  readonly filters = signal(false);
  readonly busy = signal(false);
  readonly dirty = signal(false);
  query!: Query;
  filter = { ...this.memory.filter };
  matchSize = 5;
  radius = 10;
  private revision = 0;

  constructor() {
    effect(() => {
      const user = this.store.user();
      if (!this.store.player()) return;
      untracked(() => {
        const state = this.store.state()!;
        if (this.memory.user !== user?.id && !(user && this.selected())) {
          this.memory.query = undefined;
          this.filter = { size: 0, max: null, price: false };
        }
        this.memory.user = user?.id;
        this.query = structuredClone(
          this.memory.query ?? {
            area: user?.home || (state.demo ? 'La Marsa' : ''),
            slot: this.store.defaultSlot(),
            gps: null,
            radius: 10,
          },
        );
        this.radius = this.query.radius;
        void this.search();
      });
    });
  }

  changed() {
    ++this.revision;
    this.query.slot.start = Math.min(this.query.slot.start, 1440 - this.query.slot.duration);
    this.dirty.set(true);
  }

  search() {
    const rev = ++this.revision;
    const snapshot = structuredClone(this.query);
    this.dirty.set(true);
    return this.store.run(async () => {
      const offers = await this.api.search(snapshot);
      if (rev !== this.revision) return;
      this.memory.query = snapshot;
      this.memory.filter = { ...this.filter };
      this.offers.set(offers);
      this.dirty.set(false);
    });
  }

  visible() {
    const result = this.offers().filter(
      (o) =>
        (!this.favorites || o.favorite) &&
        (!this.filter.size || o.pitch.formats.includes(this.filter.size)) &&
        (!this.filter.max || o.total <= this.filter.max),
    );
    return this.filter.price ? result.sort((a, b) => a.total - b.total) : result;
  }

  gps() {
    return this.store.run(async () => {
      this.query.gps = await locate();
      this.query.area = '';
      await this.search();
    });
  }

  apply() {
    this.query.radius = this.radius;
    this.filters.set(false);
    void this.search();
  }

  memoryFilter() {
    return { ...this.memory.filter };
  }

  reset() {
    this.filter = { size: 0, max: null, price: false };
    this.query.area = '';
    this.query.gps = null;
    this.query.radius = this.radius = 10;
    void this.search();
  }

  favorite(offer: Offer) {
    this.store.requirePlayer(
      () =>
        void this.store.run(async () => {
          await this.api.toggle(offer.pitch.id, 'favorite', !offer.favorite);
          await this.search();
        }),
    );
  }

  reserve(offer: Offer) {
    this.store.requirePlayer(() => {
      this.store.error.set('');
      this.matchSize = this.filter.size || offer.pitch.size;
      this.selected.set(offer);
    });
  }

  async confirm(offer: Offer) {
    if (this.busy()) return;
    this.busy.set(true);
    await this.store.run(async () => {
      const booked = await this.api.reserve(offer.pitch.id, this.query.slot, offer.total, false, this.matchSize);
      this.receipt.set(booked);
      this.offers.update((list) => list.filter((o) => o.pitch.id !== offer.pitch.id));
    });
    this.busy.set(false);
  }

  close() {
    this.selected.set(null);
    this.receipt.set(null);
    this.store.error.set('');
    void this.search();
  }
}
