import { AfterViewInit, Component, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { SessionStore } from '../session.service';

@Component({
  standalone: false,
  selector: 'tk-modal',
  template: `<dialog #box aria-labelledby="modal-title" (cancel)="dismiss.emit()">
    <div class="row">
      <h2 id="modal-title">{{ heading() }}</h2>
      <button
        type="button"
        aria-label="Fermer"
        class="round"
        data-action="close"
        (click)="dismiss.emit()"
      >
        <tk-icon name="close" />
      </button>
    </div>
    <div class="stack"><ng-content /></div>
    <div class="error" role="alert">{{ store.error() }}</div>
  </dialog>`,
})
export class ModalComponent implements AfterViewInit {
  readonly store = inject(SessionStore);
  heading = input.required<string>();
  dismiss = output<void>();
  private box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  ngAfterViewInit() {
    this.box().nativeElement.showModal();
  }
}
