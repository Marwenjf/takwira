export type Role = 'owner' | 'player' | 'admin';
export interface Account {
  id: number;
  name: string;
  email: string;
  home: string;
  role: Role;
  active: boolean;
}
export interface Session {
  me: Account | null;
  demo: boolean;
  areas: string[];
  now: { day: string; maxDay: string; minutes: number };
}
export interface Coordinates {
  lat: number;
  lon: number;
}
export interface LocationInfo extends Coordinates {
  name: string;
  address: string;
  area: string;
}
export interface Pitch extends LocationInfo {
  id: number;
  price: number;
  opens: number;
  closes: number;
  size: number;
  photo: string;
  approved: boolean;
  visible: boolean;
  active: boolean;
  manager: string;
}
export interface Slot {
  day: string;
  start: number;
  duration: number;
}
export interface Query {
  area: string;
  gps: Coordinates | null;
  radius: number;
  slot: Slot;
}
export interface Offer {
  pitch: Pitch;
  total: number;
  favorite: boolean;
  distance: number | null;
}
export interface Receipt {
  id: number;
  total: number;
}
export interface Booking extends LocationInfo, Receipt {
  day: string;
  start: number;
  end: number;
  canceled: boolean;
  player: number | null;
  customer: string | null;
  contact: string | null;
}
