import { describe, it, expect } from 'vitest';
import { transformHtml } from '../../vite/siteConfigPlugin';
import { siteConfig } from '../../siteConfig';

const html = '<html><head><meta charset="UTF-8" /></head><body></body></html>';

describe('siteConfigPlugin.transformHtml', () => {
  it('sets the title from site name and campus', () => {
    expect(transformHtml(html, siteConfig)).toContain('<title>Rate Your Landlord – Your University</title>');
  });

  it('adds the meta description', () => {
    expect(transformHtml(html, siteConfig)).toContain(`<meta name="description" content="${siteConfig.site.description}">`);
  });

  it('injects theme colors as CSS variables', () => {
    const out = transformHtml(html, siteConfig);
    expect(out).toContain('--primary-300:#9470FF');
    expect(out).toContain('--highlight-500:#528200');
  });

  it('escapes HTML in config text', () => {
    const c = structuredClone(siteConfig);
    c.site.name = 'A <b> & "B"';
    expect(transformHtml(html, c)).toContain('<title>A &lt;b&gt; &amp; &quot;B&quot; – Your University</title>');
  });
});
