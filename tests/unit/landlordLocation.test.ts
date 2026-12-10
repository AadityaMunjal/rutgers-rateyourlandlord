import { describe, it, expect } from 'vitest';
import { getDisplayLandlordCity, formatLandlordAddress } from '../../utils/landlordLocation';
import { siteConfig } from '../../siteConfig';

describe('landlordLocation uses the configured city', () => {
  it('config city is the template default', () => {
    expect(siteConfig.location.city).toBe('Your City');
  });

  it('hides the configured city, case-insensitively', () => {
    expect(getDisplayLandlordCity('your city')).toBeUndefined();
  });

  it('shows other cities', () => {
    expect(getDisplayLandlordCity('Elsewhere')).toBe('Elsewhere');
  });

  it('strips the configured city from an address', () => {
    expect(formatLandlordAddress('1 Main St, Your City, ST 00000')).toBe('1 Main St');
  });
});
