import { DOCUMENT, inject, Injectable } from '@angular/core';
import { filter, fromEvent, interval, merge } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class RefreshService {
  private readonly document = inject(DOCUMENT);
  readonly ticks = merge(interval(12_000), fromEvent(this.document, 'visibilitychange')).pipe(
    filter(() => !this.document.hidden),
  );

  get dialogOpen() {
    return !!this.document.querySelector('dialog[open]');
  }
}
