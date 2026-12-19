import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../api.service';
import { Account, Session } from '../models';

@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly client = inject(ApiClient);

  session = () => this.client.send<Session>('GET', 'session');
  login = (email: string, password: string) =>
    this.client.send<Account>('POST', 'auth/login', { email, password });
  register = (data: Pick<Account, 'name' | 'home' | 'email'> & { role: 'player' | 'owner'; password: string }) =>
    this.client.send<Account>('POST', 'auth/register', data);
  demo = (profile: string) => this.client.send<Account>('POST', 'auth/demo/' + profile);
  logout = () => this.client.send<void>('POST', 'auth/logout');
  home = (home: string) => this.client.send<void>('PUT', 'me/home', { home });
}
