export const API_ROUTES = {
  HEALTH: {
    BASE: 'health',
    DB: 'db',
  },
  EVENTS: {
    BASE: 'events',
    BY_SLUG: ':slug',
  },
  BOOKINGS: {
    BASE: 'bookings',
    BY_ID: ':id',
    PAY: ':id/pay',
  },
} as const;
