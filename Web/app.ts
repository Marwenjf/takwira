import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionStore } from './session.service';
import { AccountPanel } from './account';
import { MatchInbox } from './match-inbox.service';
import { Icon } from './shared';

@Component({
  selector: 'tk-app',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AccountPanel, Icon],
  templateUrl: './app.html',
})
export class App {
  readonly inbox = inject(MatchInbox);
  readonly store = inject(SessionStore);
  readonly router = inject(Router);

  go(path: string) {
    const navigate = () => void this.router.navigateByUrl(path);
    if (this.store.user()) navigate();
    else this.store.requirePlayer(navigate);
  }
}
