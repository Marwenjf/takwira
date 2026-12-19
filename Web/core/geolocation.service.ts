import { Injectable } from '@angular/core';
import { Coordinates } from '../models';

@Injectable({ providedIn: 'root' })
export class GeolocationService {
  locate(): Promise<Coordinates> {
    return new Promise((resolve, reject) => {
      const fail = () =>
        reject(new Error('Position indisponible. Autorise le GPS ou choisis une délégation.'));
      if (!navigator.geolocation) return fail();
      navigator.geolocation.getCurrentPosition(
        (p) =>
          resolve({
            lat: p.coords.latitude,
            lon: p.coords.longitude,
          }),
        fail,
        { timeout: 10000 },
      );
    });
  }
}
