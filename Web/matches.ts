import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from './api.service';
import { SessionStore } from './session.service';
import { MatchInbox } from './match-inbox.service';
import { Invitation, Preferences } from './models';
import { Address, Icon, Modal, time, date, sizes } from './shared';

@Component({
  selector: 'tk-matches',
  templateUrl: './matches.html',
  imports: [Address, Icon, Modal, FormsModule],
})
export class Matches {
  private readonly api = inject(Api);
  readonly inbox = inject(MatchInbox);
  readonly store = inject(SessionStore);
  readonly prefs = signal<Preferences | null>(null);
  readonly selected = signal<Invitation | null>(null);
  readonly busy = signal(false);
  readonly date = date;
  readonly time = time;
  readonly sizes = sizes;
  readonly reasons: Record<string, string> = {
    favorite: 'Terrain favori',
    pitch: 'Tu as déjà joué ici',
    home: 'Dans ta délégation',
    area: 'Tu as déjà joué dans cette zone',
    team: 'Ancien coéquipier',
    format: 'Format préféré',
    history: 'Format déjà joué',
  };

  constructor() {
    void this.inbox.refresh();
  }

  settings() {
    return this.store.run(async () => this.prefs.set(await this.api.preferences()));
  }

  save(options: Preferences) {
    return this.store.run(async () => {
      await this.api.configure(options);
      this.prefs.set(null);
      this.store.notify('Préférences enregistrées');
    });
  }

  read(m: Invitation) {
    return this.store.run(async () => {
      await this.api.read(m.booking);
      await this.inbox.refresh();
    });
  }

  async confirm(m: Invitation) {
    if (this.busy()) return;
    this.busy.set(true);
    await this.store.run(async () => {
      await this.api.participate(m.booking, !m.joined);
      this.selected.set(null);
      this.store.notify(m.joined ? 'Tu as quitté le match' : 'Ta place est confirmée');
    });
    await this.inbox.refresh();
    this.busy.set(false);
  }
}
