import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../api.service';
import { Offer, Query } from '../models';

@Injectable({ providedIn: 'root' })
export class DiscoveryApi {
  private readonly client = inject(ApiClient);

  search = (query: Query) => this.client.send<Offer[]>('POST', 'pitches/search', query);
  favorite = (id: number, on: boolean) =>
    this.client.send<void>('PUT', 'pitches/' + id + '/favorite', { on });
}
