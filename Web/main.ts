import { platformBrowser } from '@angular/platform-browser';
import { AppModule } from './app.module';

platformBrowser()
  .bootstrapModule(AppModule)
  .catch(() => {
    document.querySelector('tk-app')!.textContent = 'Impossible de joindre Takwira. Recharge la page.';
  });
