import { Component, input } from '@angular/core';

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
  standalone: false,
  selector: 'tk-icon',
  template: '<svg aria-hidden="true" viewBox="0 0 24 24"><path [attr.d]="paths[name()]"/></svg>',
})
export class IconComponent {
  readonly paths = paths;
  name = input.required<keyof typeof paths>();
}
