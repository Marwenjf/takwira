import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);

  send<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown) {
    return firstValueFrom(
      this.http.request<T>(method, '/api/' + path, {
        body,
        headers: { 'X-Takwira': 'web' },
      }),
    );
  }
}
