export const SITE_NAME = 'Noor Banu';

// The shop's public address, for search engines and shared links. Without NEXT_PUBLIC_SITE_URL it is
// the domain Vercel serves the project on.
export const SITE_URL = (
    process.env.NEXT_PUBLIC_SITE_URL
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
).replace(/\/+$/, '');
