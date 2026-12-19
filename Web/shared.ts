import { Component, ElementRef, AfterViewInit, inject, input, output, viewChild } from '@angular/core';
import { Coordinates, LocationInfo } from './models';
import { SessionStore } from './session.service';

export const roles = { owner: 'Propriétaire', player: 'Joueur', admin: 'Administrateur' };
export const sizes = [5, 6, 7, 8, 11];
export const hours = Array.from({ length: 49 }, (_, i) => i * 30);
export const durations = [60, 90, 120];
export function time(value: number) {
  return String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0');
}
export function date(day: string) {
  return new Date(day + 'T12:00:00').toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
export function locate(): Promise<Coordinates> {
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
const paths = {
  bell: 'M5 10a7 7 0 0 1 14 0c0 5 2 6 2 7H3c0-1 2-2 2-7M10 20q2 3 4 0',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  gps: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  calendar: 'M4 5h16q1 0 1 2v13q0 1-1 1H4q-1 0-1-1V7q0-2 1-2M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2',
  time: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
  heart: 'M20 5c-2-2-6-2-8 1C10 3 6 3 4 5c-5 5 0 10 8 16 8-6 13-11 8-16Z',
  filter: 'M3 7h5m4 0h9M3 17h9m4 0h5M8 4h4v6H8zM12 14h4v6h-4z',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  close: 'M6 6l12 12M18 6 6 18',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2',
  pitch: 'M2 5h20v14H2zM12 5v14M2 10h3v4H2m20 0h-3v-4h3M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  duration: 'M9 2h6m-3 0v4m6 2 2-2M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 14l3-3',
  plus: 'M5 12h14m-7-7v14',
  check: 'M5 12l5 5 10-10',
  down: 'M6 9l6 6 6-6',
};

@Component({
  selector: 'tk-icon',
  template: '<svg aria-hidden="true" viewBox="0 0 24 24"><path [attr.d]="paths[name()]"/></svg>',
})
export class Icon {
  readonly paths = paths;
  name = input.required<keyof typeof paths>();
}

@Component({
  selector: 'tk-address',
  imports: [Icon],
  template: `<a
    target="_blank"
    rel="noopener"
    [href]="'https://www.google.com/maps/search/?api=1&query=' + place().lat + ',' + place().lon"
  >
    <tk-icon name="pin" />{{ place().address }}, {{ place().area }}</a
  >`,
})
export class Address {
  place = input.required<LocationInfo>();
}

@Component({
  selector: 'tk-modal',
  imports: [Icon],
  template: `<dialog #box aria-labelledby="modal-title" (cancel)="dismiss.emit()">
    <div class="row">
      <h2 id="modal-title">{{ heading() }}</h2>
      <button
        type="button"
        aria-label="Fermer"
        class="round"
        data-action="close"
        (click)="dismiss.emit()"
      >
        <tk-icon name="close" />
      </button>
    </div>
    <div class="stack"><ng-content /></div>
    <div class="error" role="alert">{{ store.error() }}</div>
  </dialog>`,
})
export class Modal implements AfterViewInit {
  readonly store = inject(SessionStore);
  heading = input.required<string>();
  dismiss = output<void>();
  private box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  ngAfterViewInit() {
    this.box().nativeElement.showModal();
  }
}
