import { NgModule } from '@angular/core';
import { IconComponent } from './icon.component';
import { AddressComponent } from './address.component';
import { ModalComponent } from './modal.component';

@NgModule({
  declarations: [IconComponent, AddressComponent, ModalComponent],
  exports: [IconComponent, AddressComponent, ModalComponent],
})
export class SharedModule {}
