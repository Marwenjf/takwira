import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../api.service';
import { Pitch } from '../models';

@Injectable({ providedIn: 'root' })
export class PitchApi {
  private readonly client = inject(ApiClient);

  pitches = () => this.client.send<Pitch[]>('GET', 'pitches');
  save = (pitch: Partial<Pitch>) =>
    pitch.id
      ? this.client.send<number>('PUT', 'pitches/' + pitch.id, pitch)
      : this.client.send<number>('POST', 'pitches', pitch);
  toggle = (id: number, key: 'approval' | 'visibility', on: boolean) =>
    this.client.send<void>('PUT', 'pitches/' + id + '/' + key, { on });
}
