// @ts-nocheck

import React from '@vitejs/plugin-react';
import * as path from 'path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { ViteEjsPlugin } from 'vite-plugin-ejs';

const renderChunks = (deps: Record<string, string>) => {
  const chunks: any = {};
  Object.keys(deps).forEach((key) => {
    if (['react', 'react-router-dom', 'react-dom', 'stream-browserify'].includes(key)) return;
    chunks[key] = [key];
  });
  return chunks;
};

// https://vitejs.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      routes: path.resolve('./src/routes'),
      store: path.resolve('./src/store'),
      constant: path.resolve('./src/constant'),
      utils: path.resolve('./src/utils'),
      components: path.resolve('./src/components'),
      hooks: path.resolve('./src/hooks'),
      pages: path.resolve('./src/pages'),
      resources: path.resolve('./src/resources'),
      services: path.resolve('./src/services'),
      connectors: path.resolve('./src/connectors'),
      i18n: path.resolve('./src/i18n'),
      hoc: path.resolve('./src/hoc'),
      context: path.resolve('./src/context'),
      schema: path.resolve('./src/schema'),
      factory: path.resolve('./src/factory'),
      modules: path.resolve('./src/modules'),
      layout: path.resolve('./src/layout'),
      schemas: path.resolve('./src/schemas'),

      //Fix build dependencies
      process: 'process/browser',
      'readable-stream': 'vite-compatible-readable-stream',
      zlib: 'browserify-zlib',
      util: 'util',
    },
  },
  plugins: [
    ViteEjsPlugin((viteConfig) => ({
      env: viteConfig.env,
    })),
    tailwindcss(),
    React(),
  ],
  server: {
    port: 3000,
    allowedHosts: true,
  },
  css: {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: ['import'],
      },
    },
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
  },
  build: {
    manifest: true,
    sourcemap: false,
    outDir: path.join(__dirname, 'build'),
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;

          if (id.includes('react-router-dom') || id.includes('@remix-run') || id.includes('react-router')) {
            return 'router-vendor';
          }

          if (
            id.includes('/antd/') ||
            id.includes('/@ant-design/') ||
            id.includes('/@rc-component/') ||
            id.includes('/rc-')
          ) {
            return 'antd-vendor';
          }

          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
            return 'react-vendor';
          }

          if (id.includes('/@tanstack/')) {
            return 'query-vendor';
          }

          return undefined;
        },
      },
    },
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },
});
