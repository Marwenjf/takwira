import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Booking } from '../models';

@Component({
  standalone: false,
  selector: 'tk-roster',
  templateUrl: './roster.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RosterComponent {
  readonly booking = input.required<Booking>();
}
