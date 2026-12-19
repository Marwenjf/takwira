import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from './ui/shared.module';
import { ExploreComponent } from './explore';
import { OfferCardComponent } from './ui/offer-card.component';

@NgModule({
  imports: [
    SharedModule,
    FormsModule,
    RouterModule.forChild([{ path: '', component: ExploreComponent }]),
  ],
  declarations: [ExploreComponent, OfferCardComponent],
})
export class ExploreModule {}
