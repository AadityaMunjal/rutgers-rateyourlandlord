import { describe, it, expect } from 'vitest';
import { transformHtml } from '../../vite/siteConfigPlugin';
import { siteConfig } from '../../siteConfig';

const html = '<html><head><meta charset="UTF-8" /></head><body></body></html>';

describe('siteConfigPlugin.transformHtml', () => {
  it('sets the title from site name and campus', () => {
    expect(transformHtml(html, siteConfig)).toContain(`<title>${siteConfig.site.name} – ${siteConfig.site.campusName}</title>`);
  });

  it('adds the meta description', () => {
    expect(transformHtml(html, siteConfig)).toContain(`<meta name="description" content="${siteConfig.site.description}">`);
  });

  it('injects theme colors as CSS variables', () => {
    const out = transformHtml(html, siteConfig);
    expect(out).toContain(`--primary-300:${siteConfig.theme.primary[2]}`);
    expect(out).toContain(`--highlight-500:${siteConfig.theme.highlight[4]}`);
  });

  it('injects optional neutral colors only when configured', () => {
    const c = structuredClone(siteConfig);
    c.theme.neutral = ['#FFFFFF', '#EEEEEE', '#777777', '#333333', '#000000'];
    expect(transformHtml(html, c)).toContain('--neutral-500:#000000');
    delete c.theme.neutral;
    expect(transformHtml(html, c)).not.toContain('--neutral-');
  });

  it('escapes HTML in config text', () => {
    const c = structuredClone(siteConfig);
    c.site.name = 'A <b> & "B"';
    c.site.campusName = 'U';
    expect(transformHtml(html, c)).toContain('<title>A &lt;b&gt; &amp; &quot;B&quot; – U</title>');
  });
});
