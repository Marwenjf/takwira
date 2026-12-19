import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Api } from './api.service';
import { Session, Slot } from './models';

@Injectable({ providedIn: 'root' })
export class SessionStore {
  private api = inject(Api);
  private router = inject(Router);
  readonly state = signal<Session | null>(null);
  readonly user = computed(() => this.state()?.me);
  readonly admin = computed(() => this.user()?.role === 'admin');
  readonly player = computed(() => !this.user() || this.user()?.role === 'player');
  readonly accountPanel = signal<'login' | 'register' | 'profile' | null>(null);
  readonly error = signal('');
  readonly notice = signal('');
  private timer?: ReturnType<typeof setTimeout>;
  private resume?: () => void;

  async load() {
    this.state.set(await this.api.session());
  }

  defaultSlot(): Slot {
    const now = this.state()!.now;
    const tomorrow = new Date(Date.parse(now.day) + 86400000).toISOString().slice(0, 10);
    return { day: now.minutes < 1080 ? now.day : tomorrow, start: 1080, duration: 60 };
  }

  requirePlayer(action: () => void) {
    if (this.user()) action();
    else {
      this.resume = action;
      this.accountPanel.set('login');
    }
  }

  closePanel() {
    this.resume = undefined;
    this.accountPanel.set(null);
    this.error.set('');
  }

  async changed() {
    clearTimeout(this.timer);
    this.notice.set('');
    await this.load();
    const next = this.resume;
    this.closePanel();
    if (next && this.user()?.role === 'player') next();
    else
      await this.router.navigateByUrl(this.player() ? '/' : '/terrains', {
        onSameUrlNavigation: 'reload',
      });
  }

  notify(message: string) {
    clearTimeout(this.timer);
    this.notice.set(message);
    this.timer = setTimeout(() => this.notice.set(''), 3600);
  }

  async run(task: () => Promise<unknown>) {
    this.error.set('');
    try {
      await task();
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 401 && this.user()) {
        await this.changed();
        this.accountPanel.set('login');
      }
      const message =
        err instanceof HttpErrorResponse
          ? err.error?.error ||
            (err.status === 429
              ? 'Réessaie dans une minute.'
              : 'Requête impossible. Vérifie les données.')
          : err instanceof Error
            ? err.message
            : 'Une erreur est survenue.';
      if (document.querySelector('dialog[open]') || this.accountPanel()) this.error.set(message);
      else this.notify(message);
    }
  }
}
