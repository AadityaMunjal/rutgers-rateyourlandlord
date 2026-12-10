import { describe, it, expect } from 'vitest';
import { getDisplayLandlordCity, formatLandlordAddress } from '../../utils/landlordLocation';
import { siteConfig } from '../../siteConfig';

describe('landlordLocation uses the configured city', () => {
  it('hides the configured city, case-insensitively', () => {
    expect(getDisplayLandlordCity(siteConfig.location.city.toLowerCase())).toBeUndefined();
  });

  it('shows other cities', () => {
    expect(getDisplayLandlordCity('Elsewhere')).toBe('Elsewhere');
  });

  it('strips the configured city from an address', () => {
    expect(formatLandlordAddress(`1 Main St, ${siteConfig.location.city}, ${siteConfig.location.state} 00000`)).toBe('1 Main St');
  });
});
