import type { Offer } from '../models';

export interface OfferFilters {
  size: number;
  max: number | null;
  price: boolean;
}

export function defaultFilters(): OfferFilters {
  return { size: 0, max: null, price: false };
}

// The API already orders offers by distance. Only price sorting changes that order.
export function selectOffers(offers: readonly Offer[], filter: OfferFilters, favorites: boolean) {
  const results = offers.filter(
    (o) =>
      (!favorites || o.favorite) &&
      (!filter.size || o.pitch.formats.includes(filter.size)) &&
      (filter.max === null || o.total <= filter.max),
  );
  return filter.price ? results.sort((a, b) => a.total - b.total) : results;
}
