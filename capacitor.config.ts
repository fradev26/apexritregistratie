import type { CapacitorConfig } from '@capacitor/cli';

// Bundled build: the app loads dist/ from the device (no server.url live updates).
const config: CapacitorConfig = {
  appId: 'be.apextracker.driver',
  appName: 'APEX Driver',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#0a0a0a',
      showSpinner: false
    },
    StatusBar: {
      style: 'dark',
      backgroundColor: '#0a0a0a'
    }
  },
  ios: {
    // Safe areas are handled in CSS (env(safe-area-inset-*) + viewport-fit=cover);
    // 'never' avoids double padding from the native scroll-view inset.
    contentInset: 'never'
  }
};

export default config;
