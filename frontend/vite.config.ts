import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  const backendUrl = process.env.VITE_BACKEND_URL || fileEnv.VITE_BACKEND_URL || 'http://localhost:8082';
  const devPort = Number(process.env.VITE_DEV_PORT || fileEnv.VITE_DEV_PORT || 5174);

  return {
    plugins: [react()],
    server: {
      port: devPort,
      proxy: {
        '/api': {
          target: backendUrl,
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            'mui-vendor': ['@mui/material', '@mui/icons-material', '@emotion/react', '@emotion/styled'],
            'charts-vendor': ['recharts'],
          },
        },
      },
    },
  };
});
