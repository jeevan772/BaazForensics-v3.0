import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.punjab.baazforensics',
  appName: 'BaazForensics',
  webDir: 'out',
  server: {
    url: 'https://baazforensics-v30.vercel.app',
    androidScheme: 'https',
  },
};

export default config;
