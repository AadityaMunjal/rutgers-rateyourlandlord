import '@testing-library/jest-dom/vitest';

import { vi } from 'vitest';
import React from 'react';

// Mapbox's web components crash in jsdom; render the wrapped input directly.
vi.mock('@mapbox/search-js-react', () => ({
  AddressAutofill: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
}));
