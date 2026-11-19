import { Capacitor } from '@capacitor/core';

export const NATIVE_API_BASE_URL = 'https://mei-blindado.vercel.app';

export const getApiBaseUrl = () => {
  if (Capacitor.isNativePlatform()) {
    return NATIVE_API_BASE_URL;
  }

  return '';
};

export const getApiEndpoint = (path: string) => {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
};
