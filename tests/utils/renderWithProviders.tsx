import React, { ReactElement } from 'react';
import { render, RenderResult } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ServicesProvider } from '../../context/ServicesContext';
import { StaticAuthProvider, type AuthState } from '../../context/AuthContext';
import { DataProvider } from '../../context/DataContext';
import type { IApiService } from '../../services/interfaces';
import { createMockApiService } from './createMockServices';

interface RenderOptions {
  api?: IApiService;
  /** Defaults to logged out. Use LOGGED_IN or ADMIN from createMockServices. */
  auth?: Partial<AuthState>;
  initialRoute?: string;
}

interface RenderPageResult extends RenderResult {
  api: IApiService;
}

function Providers({ api, auth, initialRoute, children }: Required<Pick<RenderOptions, 'api' | 'initialRoute'>> & { auth?: Partial<AuthState>; children: React.ReactNode }) {
  return (
    <MemoryRouter initialEntries={[initialRoute]}>
      <ServicesProvider api={api}>
        <StaticAuthProvider value={auth}>
          <DataProvider>{children}</DataProvider>
        </StaticAuthProvider>
      </ServicesProvider>
    </MemoryRouter>
  );
}

export function renderPage(ui: ReactElement, options: RenderOptions = {}): RenderPageResult {
  const api = options.api ?? createMockApiService();
  const result = render(
    <Providers api={api} auth={options.auth} initialRoute={options.initialRoute ?? '/'}>
      {ui}
    </Providers>
  );
  return { ...result, api };
}

interface RouteConfig {
  path: string;
  element: ReactElement;
}

export function renderWithRoutes(routes: RouteConfig[], options: RenderOptions = {}): RenderPageResult {
  const api = options.api ?? createMockApiService();
  const result = render(
    <Providers api={api} auth={options.auth} initialRoute={options.initialRoute ?? '/'}>
      <Routes>
        {routes.map(({ path, element }) => (
          <Route key={path} path={path} element={element} />
        ))}
      </Routes>
    </Providers>
  );
  return { ...result, api };
}
