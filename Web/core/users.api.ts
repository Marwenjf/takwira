import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../api.service';
import { Account } from '../models';

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly client = inject(ApiClient);

  users = () => this.client.send<Account[]>('GET', 'users');
  access = (id: number, on: boolean) => this.client.send<void>('PUT', 'users/' + id + '/access', { on });
}
