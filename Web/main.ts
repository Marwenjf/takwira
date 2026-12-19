import { inject, provideAppInitializer, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from './app';
import { routes } from './routes';
import { SessionStore } from './session.service';

bootstrapApplication(App, {
  providers: [
    provideZonelessChangeDetection(),
    provideHttpClient(),
    provideRouter(routes),
    provideAppInitializer(() => inject(SessionStore).load()),
  ],
}).catch(() => {
  document.querySelector('tk-app')!.textContent = 'Impossible de joindre Takwira. Recharge la page.';
});
