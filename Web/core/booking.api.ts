import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../api.service';
import { Booking, Receipt, Slot } from '../models';

@Injectable({ providedIn: 'root' })
export class BookingApi {
  private readonly client = inject(ApiClient);

  bookings = () => this.client.send<Booking[]>('GET', 'bookings');
  reserve = (pitchId: number, slot: Slot, total: number, size: number) =>
    this.client.send<Receipt>('POST', 'bookings', { pitchId, slot, total, size });
  block = (pitchId: number, slot: Slot) =>
    this.client.send<Receipt>('POST', 'bookings/blocks', { pitchId, slot, total: 0 });
  cancel = (id: number) => this.client.send<void>('DELETE', 'bookings/' + id);
}
