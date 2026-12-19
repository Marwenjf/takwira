import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from './ui/shared.module';
import { MatchesComponent } from './matches';

@NgModule({
  imports: [
    SharedModule,
    FormsModule,
    RouterModule.forChild([{ path: '', component: MatchesComponent }]),
  ],
  declarations: [MatchesComponent],
})
export class MatchesModule {}
