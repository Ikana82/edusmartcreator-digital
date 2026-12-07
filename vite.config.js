import { defineConfig, loadEnv } from 'vite';

function rewriteStorePath(req, _res, next) {
  if (req.url) {
    const [pathname, search = ''] = req.url.split('?');
    if (/^\/store\/[^/]+\/?$/.test(pathname) && !pathname.includes('.')) {
      req.url = `/store.html${search ? `?${search}` : ''}`;
    }
  }
  next();
}

const storeSlugRewritePlugin = {
  name: 'store-slug-rewrite',
  configureServer(server) {
    server.middlewares.use(rewriteStorePath);
  },
  configurePreviewServer(server) {
    server.middlewares.use(rewriteStorePath);
  }
};

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  const env = { ...fileEnv, ...process.env };

  const supabaseUrl = (
    env.VITE_SUPABASE_URL ||
    env.NEXT_PUBLIC_SUPABASE_URL ||
    env.SUPABASE_URL ||
    ''
  ).trim();

  const supabasePublishableKey = (
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    env.SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    env.SUPABASE_ANON_KEY ||
    ''
  ).trim();

  return {
    plugins: [storeSlugRewritePlugin],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(supabasePublishableKey)
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      strictPort: true
    },
    build: {
      target: 'es2022',
      rollupOptions: {
        input: {
          main: 'index.html',
          register: 'register.html',
          store: 'store.html',
          dashboard: 'dashboard/index.html',
          settings: 'dashboard/settings.html',
          products: 'dashboard/products.html',
          categories: 'dashboard/categories.html',
          websites: 'dashboard/websites.html',
          about: 'dashboard/about.html'
        }
      }
    }
  };
});
