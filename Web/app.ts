import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatchInbox } from './match-inbox.service';
import { SessionStore } from './session.service';

@Component({
  standalone: false,
  selector: 'tk-header',
  templateUrl: './app.html',
})
export class HeaderComponent {
  readonly inbox = inject(MatchInbox);
  readonly store = inject(SessionStore);
  readonly router = inject(Router);

  go(path: string) {
    const navigate = () => void this.router.navigateByUrl(path);
    if (this.store.user()) navigate();
    else this.store.requirePlayer(navigate);
  }
}
