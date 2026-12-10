import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { validateSiteConfig, type SiteConfig } from '../siteConfig';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Write the page title, description and theme colors from site.config.json into index.html. */
export function transformHtml(html: string, config: SiteConfig): string {
  const steps = ['100', '200', '300', '400', '500'];
  const vars = (['primary', 'secondary', 'highlight', 'neutral'] as const)
    .flatMap(scale => (config.theme[scale] ?? []).map((color, i) => `--${scale}-${steps[i]}:${color}`))
    .join(';');
  const head = [
    `<title>${escapeHtml(config.site.name)} – ${escapeHtml(config.site.campusName)}</title>`,
    `<meta name="description" content="${escapeHtml(config.site.description)}">`,
    // :root:root outranks the neutral defaults in styles.css, which load after this tag.
    `<style>:root:root{${vars}}</style>`,
  ].join('\n    ');
  return html.replace(/<title>[\s\S]*?<\/title>\s*/i, '').replace('</head>', `    ${head}\n  </head>`);
}

export function siteConfigPlugin(root: string): Plugin {
  const file = path.resolve(root, 'site.config.json');
  return {
    name: 'site-config',
    transformIndexHtml(html) {
      // Re-read on every request so edits show up in dev without a restart.
      const config = validateSiteConfig(JSON.parse(fs.readFileSync(file, 'utf8')));
      return transformHtml(html, config);
    },
  };
}
