import { describe, it, expect } from 'vitest';
import raw from '../../site.config.json';
import { validateSiteConfig } from '../../siteConfig';

const fixture = () => structuredClone(raw) as any;

describe('validateSiteConfig', () => {
  it('returns a valid config unchanged', () => {
    expect(validateSiteConfig(fixture())).toEqual(raw);
  });

  it('names a missing site.name', () => {
    const c = fixture();
    delete c.site.name;
    expect(() => validateSiteConfig(c)).toThrow(/site\.config\.json: site\.name/);
  });

  it('rejects a non-hex theme color with its index', () => {
    const c = fixture();
    c.theme.primary[2] = 'purple';
    expect(() => validateSiteConfig(c)).toThrow(/theme\.primary\[2\]/);
  });

  it('rejects a theme scale that is not 5 colors', () => {
    const c = fixture();
    c.theme.primary = c.theme.primary.slice(0, 4);
    expect(() => validateSiteConfig(c)).toThrow(/theme\.primary/);
  });

  it('rejects an email domain containing @', () => {
    const c = fixture();
    c.students.emailDomains = ['@x.edu'];
    expect(() => validateSiteConfig(c)).toThrow(/students\.emailDomains\[0\]/);
  });

  it('allows students.badgeLabel to be left out, but not blank', () => {
    const c = fixture();
    delete c.students.badgeLabel;
    expect(() => validateSiteConfig(c)).not.toThrow();
    c.students.badgeLabel = '  ';
    expect(() => validateSiteConfig(c)).toThrow(/students\.badgeLabel/);
  });

  it('allows about.email to be left out, but not a non-email', () => {
    const c = fixture();
    delete c.about.email;
    expect(() => validateSiteConfig(c)).not.toThrow();
    c.about.email = 'nope';
    expect(() => validateSiteConfig(c)).toThrow(/about\.email/);
  });

  it('rejects a resource link without https://', () => {
    const c = fixture();
    c.resources[0].links[0].url = 'resource.com';
    expect(() => validateSiteConfig(c)).toThrow(/must start with https:\/\//);
  });
});
