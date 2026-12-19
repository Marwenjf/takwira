import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from './ui/shared.module';
import { UsersComponent } from './users';

@NgModule({
  imports: [
    SharedModule,
    RouterModule.forChild([{ path: '', component: UsersComponent }]),
  ],
  declarations: [UsersComponent],
})
export class UsersModule {}
