import { Component, inject, signal } from '@angular/core';
import { Api } from './api.service';
import { Account } from './models';
import { SessionStore } from './session.service';
import { Modal, roles } from './shared';

@Component({
  selector: 'tk-users',
  imports: [Modal],
  templateUrl: './users.html',
})
export class Users {
  private api = inject(Api);
  readonly store = inject(SessionStore);
  readonly roles = roles;
  readonly list = signal<Account[]>([]);
  readonly selected = signal<Account | null>(null);

  constructor() {
    void this.store.run(() => this.refresh());
  }

  private async refresh() {
    this.list.set(await this.api.users());
  }

  toggle(user: Account) {
    return this.store.run(async () => {
      await this.api.access(user.id, !user.active);
      this.selected.set(null);
      await this.refresh();
    });
  }
}
