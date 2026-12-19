import { Component, inject } from '@angular/core';
import { SessionStore } from './session.service';

@Component({
  standalone: false,
  selector: 'tk-app',
  templateUrl: './app.component.html',
})
export class AppComponent {
  readonly store = inject(SessionStore);
}
