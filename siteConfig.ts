/**
 * Loads and checks site.config.json — the one file a campus edits to
 * personalize the site. Everything in it is public (it ships to browsers),
 * so never put keys or passwords there.
 */
import raw from './site.config.json';

export type ColorScale = [string, string, string, string, string];

export interface ResourceLink {
  title: string;
  url: string;
  description: string;
}

export interface SiteConfig {
  site: { name: string; campusName: string; tagline: string; description: string };
  location: {
    city: string;
    state: string;
    country: string;
    addressPlaceholder: string;
    mapboxBbox: [number, number, number, number] | null;
  };
  /** badgeLabel is optional; reviews by verified students show it (default "Verified Student"). */
  students: { emailDomains: string[]; badgeLabel?: string };
  contact: { email: string };
  theme: { primary: ColorScale; secondary: ColorScale; highlight: ColorScale; neutral?: ColorScale };
  logo: {
    headerInitials: string;
    headerSubtitle: string;
    homepageLineOne: string;
    homepageLineTwo: string;
    pennantLabel: string;
    colors: {
      headerText: string;
      headerPennant: string;
      homepageText: string;
      homepagePennant: string;
      pennantStripe: string;
      pennantText: string;
    };
  };
  /** email is optional: the address shown on the About page (defaults to contact.email). */
  about: { mission: string; email?: string };
  resources: { category: string; links: ResourceLink[] }[];
  legal: {
    organizationName: string;
    abbreviation: string;
    websiteUrl: string;
    mailingAddress: string;
    governingLaw: string;
    courtVenue: string;
    lastUpdated: string;
  };
  limits: { reviewsPerDay: number; landlordsPerDay: number };
}

const HEX = /^#[0-9A-Fa-f]{6}$/;

function fail(path: string, problem: string): never {
  throw new Error(`site.config.json: ${path} ${problem}`);
}

function get(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>(
    (o, key) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[key] : undefined),
    obj
  );
}

function text(obj: unknown, path: string): string {
  const v = get(obj, path);
  if (typeof v !== 'string' || v.trim() === '') fail(path, 'must be non-empty text');
  return v;
}

function hex(value: unknown, path: string) {
  if (typeof value !== 'string' || !HEX.test(value)) fail(path, 'must be a six-digit hex color like "#2563EB"');
}

function httpsUrl(value: unknown, path: string) {
  if (typeof value !== 'string' || !value.startsWith('https://')) fail(path, 'must start with https://');
}

function list(obj: unknown, path: string): unknown[] {
  const v = get(obj, path);
  if (!Array.isArray(v)) fail(path, 'must be a list');
  return v;
}

function positiveInt(obj: unknown, path: string) {
  const v = get(obj, path);
  if (!Number.isInteger(v) || (v as number) < 1) fail(path, 'must be a whole number of at least 1');
}

export function validateSiteConfig(input: unknown): SiteConfig {
  for (const p of [
    'site.name', 'site.campusName', 'site.tagline', 'site.description',
    'location.city', 'location.state', 'location.country', 'location.addressPlaceholder',
    'contact.email', 'about.mission',
    'logo.headerInitials', 'logo.headerSubtitle', 'logo.homepageLineOne', 'logo.homepageLineTwo', 'logo.pennantLabel',
    'legal.organizationName', 'legal.abbreviation', 'legal.mailingAddress',
    'legal.governingLaw', 'legal.courtVenue', 'legal.lastUpdated',
  ]) text(input, p);

  if (!text(input, 'contact.email').includes('@')) fail('contact.email', 'must be an email address');
  const aboutEmail = get(input, 'about.email');
  if (aboutEmail !== undefined && (typeof aboutEmail !== 'string' || !aboutEmail.includes('@'))) {
    fail('about.email', 'must be an email address, or left out');
  }
  httpsUrl(get(input, 'legal.websiteUrl'), 'legal.websiteUrl');

  const bbox = get(input, 'location.mapboxBbox');
  if (bbox !== null && !(Array.isArray(bbox) && bbox.length === 4 && bbox.every(n => typeof n === 'number'))) {
    fail('location.mapboxBbox', 'must be null or [minLng, minLat, maxLng, maxLat]');
  }

  const domains = list(input, 'students.emailDomains');
  domains.forEach((d, i) => {
    if (typeof d !== 'string' || d.includes('@') || !d.includes('.')) {
      fail(`students.emailDomains[${i}]`, 'must be a domain like "rutgers.edu" (no @)');
    }
  });
  const badgeLabel = get(input, 'students.badgeLabel');
  if (badgeLabel !== undefined && (typeof badgeLabel !== 'string' || badgeLabel.trim() === '')) {
    fail('students.badgeLabel', 'must be non-empty text, or left out');
  }

  for (const scale of ['primary', 'secondary', 'highlight', 'neutral']) {
    const path = `theme.${scale}`;
    if (scale === 'neutral' && get(input, path) === undefined) continue; // optional: styles.css has defaults
    const colors = list(input, path);
    if (colors.length !== 5) fail(path, 'must list exactly 5 colors, lightest to darkest');
    colors.forEach((c, i) => hex(c, `${path}[${i}]`));
  }

  for (const key of ['headerText', 'headerPennant', 'homepageText', 'homepagePennant', 'pennantStripe', 'pennantText']) {
    hex(get(input, `logo.colors.${key}`), `logo.colors.${key}`);
  }

  list(input, 'resources').forEach((section, i) => {
    const category = get(section, 'category');
    if (typeof category !== 'string' || category.trim() === '') fail(`resources[${i}].category`, 'must be non-empty text');
    const links = (section as { links?: unknown }).links;
    if (!Array.isArray(links)) fail(`resources[${i}].links`, 'must be a list');
    links.forEach((link, j) => {
      const p = `resources[${i}].links[${j}]`;
      for (const k of ['title', 'description']) {
        const v = get(link, k);
        if (typeof v !== 'string' || v.trim() === '') fail(`${p}.${k}`, 'must be non-empty text');
      }
      httpsUrl(get(link, 'url'), `${p}.url`);
    });
  });

  positiveInt(input, 'limits.reviewsPerDay');
  positiveInt(input, 'limits.landlordsPerDay');

  return input as SiteConfig;
}

export const siteConfig: SiteConfig = validateSiteConfig(raw);

/** Label on reviews written by someone with a verified email on a students.emailDomains domain. */
/** The email shown on the About page. */
export const aboutEmail = siteConfig.about.email ?? siteConfig.contact.email;

export const studentBadgeLabel = siteConfig.students.badgeLabel ?? 'Verified Student';

/** Options for Mapbox address suggestions, limited to the configured country (and area, if set). */
export const mapboxOptions = {
  country: siteConfig.location.country,
  language: 'en',
  ...(siteConfig.location.mapboxBbox ? { bbox: siteConfig.location.mapboxBbox } : {}),
};
