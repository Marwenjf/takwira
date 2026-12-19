export const roles = { owner: 'Propriétaire', player: 'Joueur', admin: 'Administrateur' };
export const sizes = [5, 6, 7, 8, 11];
export const hours = Array.from({ length: 49 }, (_, i) => i * 30);
export const durations = [60, 90, 120];
export function time(value: number) {
  return String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0');
}
export function date(day: string) {
  return new Date(day + 'T12:00:00').toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
