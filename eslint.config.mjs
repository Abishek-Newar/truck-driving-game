import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    // Game code runs only in the browser: keep server-only modules out of it.
    files: ['game/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'server-only', message: 'game/ is client-only.' },
            { name: 'next/server', message: 'game/ is client-only.' },
            { name: 'next/headers', message: 'game/ is client-only.' },
          ],
          patterns: [
            {
              group: ['@prisma/*', '@/app/*', '@/lib/server/*'],
              message: 'game/ must not import server code.',
            },
          ],
        },
      ],
    },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
]);
