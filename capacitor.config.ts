import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.punjab.baazforensics',
  appName: 'BaazForensics',
  webDir: 'out',
  backgroundColor: '#020617',
  server: {
    url: 'https://baazforensics-v30.vercel.app',
    androidScheme: 'https',
  },
};

export default config;
