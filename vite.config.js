import { defineConfig } from 'vite';

export default defineConfig({
  // './' makes every asset path relative, so the built site works on
  // GitHub Pages under /<repo-name>/ as well as on a custom domain.
  base: './',
});
