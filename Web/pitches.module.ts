import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from './ui/shared.module';
import { PitchesComponent } from './pitches';

@NgModule({
  imports: [
    SharedModule,
    FormsModule,
    RouterModule.forChild([{ path: '', component: PitchesComponent }]),
  ],
  declarations: [PitchesComponent],
})
export class PitchesModule {}
