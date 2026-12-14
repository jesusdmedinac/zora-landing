// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://zora.jesusdmedinac.com',
  integrations: [react()],
  session: {
    driver: 'memory',
  },
  adapter: cloudflare({
    imageService: 'passthrough',
  }),
});
