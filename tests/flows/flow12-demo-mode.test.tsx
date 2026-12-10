import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../../App';
import { MockApiService } from '../../services/MockApiService';

describe('Flow 12: Demo mode (no Convex/Clerk keys)', () => {
  it('boots with the demo banner and mock landlords, without Clerk', async () => {
    render(<App api={new MockApiService()} authMode="demo" />);
    expect(await screen.findByText(/demo mode/i)).toBeInTheDocument();
    expect(await screen.findByText('Demo: John Peterson')).toBeInTheDocument();
  });

  it('shows that sign-in is unavailable on /login', async () => {
    window.history.pushState({}, '', '/login');
    render(<App api={new MockApiService()} authMode="demo" />);
    expect(await screen.findByText(/sign-in is not available in demo mode/i)).toBeInTheDocument();
    window.history.pushState({}, '', '/');
  });
});
