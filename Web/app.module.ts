import { inject, NgModule, provideAppInitializer, provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { SessionStore } from './session.service';
import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { AccountComponent } from './account';
import { HeaderComponent } from './app';
import { SharedModule } from './ui/shared.module';

@NgModule({
  imports: [BrowserModule, FormsModule, AppRoutingModule, SharedModule],
  declarations: [AppComponent, HeaderComponent, AccountComponent],
  providers: [
    provideZonelessChangeDetection(),
    provideHttpClient(),
    provideAppInitializer(() => inject(SessionStore).load()),
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
