import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { aboutEmail, siteConfig } from '../../siteConfig';
import AboutPage from '../../pages/AboutPage';
import ContactPage from '../../pages/ContactPage';
import ResourcesPage from '../../pages/ResourcesPage';
import TermsAndConditionsPage from '../../pages/TermsAndConditionsPage';
import PrivacyPolicyPage from '../../pages/PrivacyPolicyPage';
import Header from '../../components/Header';
import { renderPage } from '../utils/renderWithProviders';

const inRouter = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);
const mailto = `mailto:${siteConfig.contact.email}`;

describe('content pages read from site.config.json', () => {
  it('About shows the mission and its email (about.email, else contact.email)', () => {
    const { container } = inRouter(<AboutPage />);
    expect(screen.getByText(siteConfig.about.mission)).toBeInTheDocument();
    expect(aboutEmail).toBe(siteConfig.about.email ?? siteConfig.contact.email);
    expect(container.querySelector(`a[href="mailto:${aboutEmail}"]`)).not.toBeNull();
  });

  it('Contact links to the configured email', () => {
    const { container } = inRouter(<ContactPage />);
    expect(container.querySelector(`a[href="${mailto}"]`)).not.toBeNull();
  });

  it('Resources renders every configured link', () => {
    const { container } = inRouter(<ResourcesPage />);
    const urls = siteConfig.resources.flatMap(s => s.links.map(l => l.url));
    for (const url of urls) expect(container.querySelector(`a[href="${url}"]`)).not.toBeNull();
    expect(container.querySelectorAll('a.resources-link')).toHaveLength(urls.length);
  });

  it.each([
    ['Terms', TermsAndConditionsPage],
    ['Privacy', PrivacyPolicyPage],
  ])('%s names the organization and has no [insert] placeholders', (_name, Page) => {
    const { container } = inRouter(<Page />);
    expect(container.textContent).toContain(siteConfig.legal.organizationName);
    expect(container.textContent).not.toMatch(/\[insert/i);
  });

  it('Header logo is labelled with the site and campus name', async () => {
    renderPage(<Header />);
    expect(await screen.findByRole('img', { name: `${siteConfig.site.name} – ${siteConfig.site.campusName}` })).toBeInTheDocument();
  });
});
