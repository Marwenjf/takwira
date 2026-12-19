import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Offer } from '../models';

@Component({
  standalone: false,
  selector: 'tk-offer-card',
  templateUrl: './offer-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OfferCardComponent {
  readonly offer = input.required<Offer>();
  readonly size = input.required<number>();
  readonly duration = input.required<number>();
  readonly favorite = output<Offer>();
  readonly reserve = output<Offer>();
}
