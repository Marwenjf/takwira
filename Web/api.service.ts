import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Account, Booking, Invitation, Preferences, Offer, Pitch, Query, Receipt, Session, Slot } from './models';

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  private send<T>(method: string, path: string, body?: unknown) {
    return firstValueFrom(
      this.http.request<T>(method, '/api/' + path, {
        body,
        headers: { 'X-Takwira': 'web' },
      }),
    );
  }

  session = () => this.send<Session>('GET', 'session');
  authenticate = (path: string, body?: unknown) => this.send<Account>('POST', 'auth/' + path, body);
  logout = () => this.send<void>('POST', 'auth/logout');
  home = (home: string) => this.send<void>('PUT', 'me/home', { home });
  users = () => this.send<Account[]>('GET', 'users');
  access = (id: number, on: boolean) => this.send<void>('PUT', 'users/' + id + '/access', { on });
  search = (query: Query) => this.send<Offer[]>('POST', 'pitches/search', query);
  pitches = () => this.send<Pitch[]>('GET', 'pitches');
  save = (pitch: Partial<Pitch>) =>
    pitch.id
      ? this.send<number>('PUT', 'pitches/' + pitch.id, pitch)
      : this.send<number>('POST', 'pitches', pitch);
  toggle = (id: number, key: 'favorite' | 'approval' | 'visibility', on: boolean) =>
    this.send<void>('PUT', 'pitches/' + id + '/' + key, { on });
  bookings = () => this.send<Booking[]>('GET', 'bookings');
  reserve = (pitchId: number, slot: Slot, total: number, block = false, size?: number) =>
    this.send<Receipt>('POST', block ? 'bookings/blocks' : 'bookings', { pitchId, slot, total, size });
  cancel = (id: number) => this.send<void>('DELETE', 'bookings/' + id);
  invitations = () => this.send<Invitation[]>('GET', 'matches');
  preferences = () => this.send<Preferences>('GET', 'matches/preferences');
  configure = (prefs: Preferences) => this.send<void>('PUT', 'matches/preferences', prefs);
  read = (id: number) => this.send<void>('PUT', 'matches/' + id + '/read');
  recruit = (id: number, needed: number) =>
    this.send<number>('POST', 'matches/' + id + '/request', { needed });
  closeRequest = (id: number) => this.send<void>('DELETE', 'matches/' + id + '/request');
  participate = (id: number, on: boolean) =>
    this.send<void>('PUT', 'matches/' + id + '/participation', { on });
}
