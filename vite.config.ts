import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // слушать на всех сетевых интерфейсах, не только localhost
    port: 5173,
  },
  preview: {
    host: true,
    port: 5173,
  },
});
