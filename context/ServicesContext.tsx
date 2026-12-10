import React, { createContext, useContext } from 'react';
import type { IApiService } from '../services/interfaces';

interface ServicesContextType {
  api: IApiService;
}

const ServicesContext = createContext<ServicesContextType | undefined>(undefined);

export const ServicesProvider: React.FC<{ api: IApiService; children: React.ReactNode }> = ({ api, children }) => (
  <ServicesContext.Provider value={{ api }}>{children}</ServicesContext.Provider>
);

export const useServices = (): ServicesContextType => {
  const context = useContext(ServicesContext);
  if (!context) throw new Error('useServices must be used within a ServicesProvider');
  return context;
};

export const useApiService = (): IApiService => useServices().api;
