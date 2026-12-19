import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { SessionStore } from './session.service';

const guard =
  (access: (store: SessionStore) => boolean): CanActivateFn =>
  () => {
    const store = inject(SessionStore);
    return access(store) || inject(Router).parseUrl(store.player() ? '/' : '/terrains');
  };

const explore = () => import('./explore').then((m) => m.Explore);

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [guard((s) => s.player())], loadComponent: explore },
  { path: 'favoris', canActivate: [guard((s) => s.user()?.role === 'player')], loadComponent: explore },
  {
    path: 'matchs',
    canActivate: [guard((s) => s.user()?.role === 'player')],
    loadComponent: () => import('./matches').then((m) => m.Matches),
  },
  {
    path: 'reservations',
    canActivate: [guard((s) => !!s.user())],
    loadComponent: () => import('./schedule').then((m) => m.Schedule),
  },
  {
    path: 'terrains',
    canActivate: [guard((s) => !s.player())],
    loadComponent: () => import('./pitches').then((m) => m.Pitches),
  },
  {
    path: 'utilisateurs',
    canActivate: [guard((s) => s.admin())],
    loadComponent: () => import('./users').then((m) => m.Users),
  },
  { path: '**', redirectTo: '' },
];
