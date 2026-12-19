import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { SessionStore } from './session.service';

const guard =
  (access: (store: SessionStore) => boolean): CanActivateFn =>
  () => {
    const store = inject(SessionStore);
    return access(store) || inject(Router).parseUrl(store.player() ? '/' : '/terrains');
  };

const explore = () => import('./explore.module').then((m) => m.ExploreModule);

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [guard((s) => s.player())], loadChildren: explore },
  { path: 'favoris', data: { favorites: true }, canActivate: [guard((s) => s.user()?.role === 'player')], loadChildren: explore },
  {
    path: 'matchs',
    canActivate: [guard((s) => s.user()?.role === 'player')],
    loadChildren: () => import('./matches.module').then((m) => m.MatchesModule),
  },
  {
    path: 'reservations',
    canActivate: [guard((s) => !!s.user())],
    loadChildren: () => import('./schedule.module').then((m) => m.ScheduleModule),
  },
  {
    path: 'terrains',
    canActivate: [guard((s) => !s.player())],
    loadChildren: () => import('./pitches.module').then((m) => m.PitchesModule),
  },
  {
    path: 'utilisateurs',
    canActivate: [guard((s) => s.admin())],
    loadChildren: () => import('./users.module').then((m) => m.UsersModule),
  },
  { path: '**', redirectTo: '' },
];
