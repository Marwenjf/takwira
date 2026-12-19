import { BookingApi } from './core/booking.api';
import { GeolocationService } from './core/geolocation.service';
import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PitchApi } from './core/pitch.api';
import { SessionStore } from './session.service';
import { time, hours, durations, sizes } from './shared';
import { Pitch } from './models';

@Component({
  selector: 'tk-pitches',
  standalone: false,
  templateUrl: './pitches.html',
})
export class PitchesComponent {
  private api = inject(PitchApi);
  private router = inject(Router);
  private readonly geo = inject(GeolocationService);
  private readonly booking = inject(BookingApi);
  readonly store = inject(SessionStore);
  readonly list = signal<Pitch[]>([]);
  readonly draft = signal<Partial<Pitch> | null>(null);
  readonly blocked = signal<Pitch | null>(null);
  readonly busy = signal(false);
  readonly time = time;
  readonly hours = hours;
  readonly sizes = sizes;
  readonly durations = durations;
  slot = this.store.defaultSlot();

  constructor() {
    void this.store.run(() => this.refresh());
  }

  private async refresh() {
    this.list.set(await this.api.pitches());
  }

  edit(pitch?: Pitch) {
    this.store.error.set('');
    this.draft.set(
      pitch ? { ...pitch } : { size: 5, formats: [5], price: 80, opens: 480, closes: 1380, photo: 'sea' },
    );
  }

  toggleFormat(form: Partial<Pitch>, n: number) {
    const current = form.formats ?? [];
    form.formats = current.includes(n) ? current.filter((s) => s !== n) : [...current, n];
    this.draft.set({ ...form });
  }

  gps() {
    return this.store.run(async () => {
      const point = await this.geo.locate();
      if (this.draft()) this.draft.update((p) => ({ ...p, ...point }));
    });
  }

  async save(pitch: Partial<Pitch>) {
    if (this.busy()) return;
    this.busy.set(true);
    await this.store.run(async () => {
      await this.api.save(pitch);
      this.draft.set(null);
      await this.store.load();
      await this.refresh();
      this.store.notify('Terrain enregistré');
    });
    this.busy.set(false);
  }

  toggle(pitch: Pitch) {
    return this.store.run(async () => {
      if (this.store.admin()) await this.api.toggle(pitch.id, 'approval', !pitch.approved);
      else await this.api.toggle(pitch.id, 'visibility', !pitch.visible);
      await this.refresh();
    });
  }

  block(pitch: Pitch) {
    this.store.error.set('');
    this.slot = this.store.defaultSlot();
    this.slot.start = Math.max(pitch.opens, Math.min(this.slot.start, pitch.closes - 60));
    this.blocked.set(pitch);
  }

  hold(pitch: Pitch) {
    return this.store.run(async () => {
      await this.booking.block(pitch.id, this.slot);
      this.blocked.set(null);
      await this.router.navigateByUrl('/reservations');
    });
  }
}
