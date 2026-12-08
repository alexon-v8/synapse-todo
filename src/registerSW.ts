/**
 * Service Worker Registration and Offline Caching Engine for Synapse PWA
 */

export interface SWRegistrationOptions {
  onNeedRefresh?: () => void;
  onOfflineReady?: () => void;
  onRegistered?: (registration: ServiceWorkerRegistration) => void;
}

export function registerServiceWorker(options: SWRegistrationOptions = {}): () => void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return () => {};
  }

  // Handle offline / online connectivity events
  window.addEventListener('online', () => {
    console.log('[Synapse PWA] Device is back online. Syncing CRDT data...');
  });

  window.addEventListener('offline', () => {
    console.log('[Synapse PWA] Device is offline. Operating in local-first IndexedDB cache mode.');
  });

  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) {
      refreshing = true;
      window.location.reload();
    }
  });

  const swUrl = '/sw.js';

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(swUrl)
      .then((registration) => {
        console.log('[Synapse PWA] Service Worker registered successfully with scope:', registration.scope);
        options.onRegistered?.(registration);

        if (registration.waiting) {
          options.onNeedRefresh?.();
        }

        registration.addEventListener('updatefound', () => {
          const installingWorker = registration.installing;
          if (!installingWorker) return;

          installingWorker.addEventListener('statechange', () => {
            if (installingWorker.state === 'installed') {
              if (navigator.serviceWorker.controller) {
                // New content is available
                console.log('[Synapse PWA] New version ready to update.');
                options.onNeedRefresh?.();
              } else {
                // Content is cached for offline use
                console.log('[Synapse PWA] Content cached offline.');
                options.onOfflineReady?.();
              }
            }
          });
        });
      })
      .catch((error) => {
        // In local Vite dev mode without sw.js build, this is expected
        console.debug('[Synapse PWA] Service Worker registration status:', error?.message || error);
      });
  });

  return () => {
    // Cleanup if needed
  };
}
