import { Component, inject, signal } from '@angular/core';
import { AccountApi } from './core/account.api';
import { SessionStore } from './session.service';
import { roles } from './shared';

@Component({
  selector: 'tk-account',
  standalone: false,
  templateUrl: './account.html',
})
export class AccountComponent {
  readonly store = inject(SessionStore);
  private readonly api = inject(AccountApi);
  readonly roles = roles;
  readonly busy = signal(false);
  home = this.store.user()?.home ?? '';
  role: 'player' | 'owner' = 'player';
  email = '';
  name = '';
  password = '';
  confirm = '';

  async submit(demo?: string) {
    if (this.busy()) return;
    this.busy.set(true);
    await this.store.run(async () => {
      if (demo) await this.api.demo(demo);
      else if (this.store.accountPanel() === 'profile') await this.api.home(this.home);
      else if (this.store.accountPanel() === 'register') {
        if (this.password !== this.confirm) throw new Error('Les mots de passe ne correspondent pas.');
        await this.api.register({
          name: this.name,
          email: this.email,
          password: this.password,
          role: this.role,
          home: this.home,
        });
      } else await this.api.login(this.email, this.password);
      await this.store.changed();
    });
    this.busy.set(false);
  }

  logout() {
    return this.store.run(async () => {
      await this.api.logout();
      await this.store.changed();
    });
  }
}
