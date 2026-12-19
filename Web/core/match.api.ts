import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../api.service';
import { Invitation, Preferences } from '../models';

@Injectable({ providedIn: 'root' })
export class MatchApi {
  private readonly client = inject(ApiClient);

  invitations = () => this.client.send<Invitation[]>('GET', 'matches');
  preferences = () => this.client.send<Preferences>('GET', 'matches/preferences');
  configure = (prefs: Preferences) => this.client.send<void>('PUT', 'matches/preferences', prefs);
  read = (id: number) => this.client.send<void>('PUT', 'matches/' + id + '/read');
  recruit = (id: number, needed: number) =>
    this.client.send<number>('POST', 'matches/' + id + '/request', { needed });
  closeRequest = (id: number) => this.client.send<void>('DELETE', 'matches/' + id + '/request');
  participate = (id: number, on: boolean) =>
    this.client.send<void>('PUT', 'matches/' + id + '/participation', { on });
}
