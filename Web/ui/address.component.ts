import { Component, input } from '@angular/core';
import { LocationInfo } from '../models';

@Component({
  standalone: false,
  selector: 'tk-address',
  template: `<a
    target="_blank"
    rel="noopener"
    [href]="'https://www.google.com/maps/search/?api=1&query=' + place().lat + ',' + place().lon"
  >
    <tk-icon name="pin" />{{ place().address }}, {{ place().area }}</a
  >`,
})
export class AddressComponent {
  place = input.required<LocationInfo>();
}
