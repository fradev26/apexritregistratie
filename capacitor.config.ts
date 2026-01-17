import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.lovable.83ce461e58034b2991c887e5704a3311',
  appName: 'APEX Driver',
  webDir: 'dist',
  server: {
    // Hot-reload vanuit Lovable sandbox tijdens development
    url: 'https://83ce461e-5803-4b29-91c8-87e5704a3311.lovableproject.com/?app=driver&forceHideBadge=true',
    cleartext: true
  },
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
    contentInset: 'automatic'
  },
  android: {
    allowMixedContent: true
  }
};

export default config;
