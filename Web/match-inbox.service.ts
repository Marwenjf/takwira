import { RefreshService } from './core/refresh.service';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { MatchApi } from './core/match.api';
import { Invitation } from './models';
import { SessionStore } from './session.service';

@Injectable({ providedIn: 'root' })
export class MatchInbox {
  private readonly refreshService = inject(RefreshService);
  private readonly api = inject(MatchApi);
  private readonly store = inject(SessionStore);
  readonly items = signal<Invitation[]>([]);
  readonly unavailable = signal(false);
  readonly unread = computed(() => this.items().filter((m) => m.unread).length);
  private revision = 0;

  constructor() {
    effect((cleanup) => {
      const user = this.store.user();
      this.items.set([]);
      this.unavailable.set(false);
      ++this.revision;
      if (user?.role !== 'player') return;
      untracked(() => void this.refresh());
      const subscription = this.refreshService.ticks.subscribe(() => void this.refresh());
      cleanup(() => subscription.unsubscribe());
    });
  }

  async refresh() {
    const revision = ++this.revision;
    try {
      const items = await this.api.invitations();
      if (revision !== this.revision) return;
      const before = this.unread();
      this.items.set(items);
      this.unavailable.set(false);
      if (this.unread() > before && !this.refreshService.dialogOpen) {
        this.store.notify(items.some(i => i.canceled && i.unread) ? 'Match annulé' : 'Nouvelle invitation à jouer');
      }
    } catch {
      if (revision === this.revision) this.unavailable.set(true);
    }
  }
}
