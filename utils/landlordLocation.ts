import { siteConfig } from '../siteConfig';

const DEFAULT_LANDLORD_CITY = siteConfig.location.city.trim().toLowerCase();

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const CITY_SUFFIX = new RegExp(`,\\s*${escapeRegExp(siteConfig.location.city.trim())}\\b.*$`, 'i');

/** Hide the city when it's the site's own city (every landlord is there). */
export function getDisplayLandlordCity(city: string): string | undefined {
  const trimmedCity = city.trim();
  return trimmedCity && trimmedCity.toLowerCase() !== DEFAULT_LANDLORD_CITY
    ? trimmedCity
    : undefined;
}

/** Strip ", <site city>, ST 00000" from a full address. */
export function formatLandlordAddress(address: string): string {
  return address.replace(CITY_SUFFIX, '').trim();
}
