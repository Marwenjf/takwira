import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from './ui/shared.module';
import { ScheduleComponent } from './schedule';
import { RosterComponent } from './ui/roster.component';

@NgModule({
  imports: [
    SharedModule,
    RouterModule.forChild([{ path: '', component: ScheduleComponent }]),
  ],
  declarations: [ScheduleComponent, RosterComponent],
})
export class ScheduleModule {}
