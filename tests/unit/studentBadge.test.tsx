import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { StaticAuthProvider } from '../../context/AuthContext';
import { TEST_REVIEW } from '../utils/createMockServices';
import { siteConfig, studentBadgeLabel } from '../../siteConfig';

vi.mock('../../context/DataContext', () => ({
  useData: () => ({ deleteReview: vi.fn(), restoreReview: vi.fn() }),
}));

import ReviewCard from '../../components/ReviewCard';

const renderCard = (created_by_student: boolean) =>
  render(
    <StaticAuthProvider>
      <MemoryRouter>
        <ReviewCard review={{ ...TEST_REVIEW, created_by_student }} />
      </MemoryRouter>
    </StaticAuthProvider>
  );

describe('student badge', () => {
  it('uses the label from site.config.json', () => {
    expect(studentBadgeLabel).toBe(siteConfig.students.badgeLabel ?? 'Verified Student');
  });

  it('shows on reviews written with a verified student email', () => {
    renderCard(true);
    expect(screen.getByText(studentBadgeLabel)).toBeInTheDocument();
    for (const domain of siteConfig.students.emailDomains) {
      expect(screen.getByText(new RegExp(`@${domain.replace(/\./g, '\\.')}`))).toBeInTheDocument();
    }
  });

  it('does not show on other reviews', () => {
    renderCard(false);
    expect(screen.queryByText(studentBadgeLabel)).not.toBeInTheDocument();
  });
});
