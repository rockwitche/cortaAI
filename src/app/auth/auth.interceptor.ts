import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_BASE, PRODUCTION_API_BASE } from './api-base';
import { getStoredAuthToken } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const backendApiBase = PRODUCTION_API_BASE;
  const usesLocalProxy = inject(API_BASE) === '/api';
  const isBrowser = typeof window !== 'undefined';
  const sameOriginApiBase = isBrowser ? `${window.location.origin}/api` : '';
  const isRelativeApi = req.url.startsWith('/api');
  const isSameOriginApi = Boolean(sameOriginApiBase) && req.url.startsWith(sameOriginApiBase);

  // O proxy de /api existe no ng serve local e nos túneis ngrok. No Cloudflare Pages,
  // uma URL relativa cai no fallback do Angular e devolve index.html. Em
  // produção, direcionamos esses pedidos ao backend do Render.
  let apiUrl = req.url;
  if (!usesLocalProxy && isRelativeApi) {
    apiUrl = `${backendApiBase}${req.url.slice('/api'.length)}`;
  } else if (!usesLocalProxy && isSameOriginApi) {
    apiUrl = `${backendApiBase}${req.url.slice(sameOriginApiBase.length)}`;
  }

  const isBackendApi = isRelativeApi || isSameOriginApi || apiUrl.startsWith(backendApiBase);

  if (isBackendApi) {
    const token = getStoredAuthToken();
    let cloned = req.clone({ url: apiUrl, withCredentials: true });

    if (token && !req.headers.has('Authorization')) {
      cloned = cloned.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      });
    }

    return next(cloned);
  }

  return next(req);
};
