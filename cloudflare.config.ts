import { defineConfig } from 'cf/config';

export default defineConfig(() => ({
  worker: {
    name: 'zora-web',
    compatibilityDate: '2026-12-04',
  },
}));
