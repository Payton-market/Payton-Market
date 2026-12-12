import { cp, mkdir, rm, access, writeFile } from 'node:fs/promises';

// Build the actual production app from the project root (not the old prototype in /public).
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const path of ['index.html', 'termos.html', 'privacidade.html', 'manifest.json', 'vercel.json', 'css', 'js', 'supabase']) {
  await cp(path, `dist/${path}`, { recursive: true });
}
if (process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY) {
  const config = {
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY
  };
  await writeFile('dist/config.js', `window.PAYTON_CONFIG = ${JSON.stringify(config, null, 2)};\n`);
} else {
  try {
    await access('config.js');
    await cp('config.js', 'dist/config.js');
  } catch {
    await cp('config.example.js', 'dist/config.js');
  }
}
console.log('Payton Market 2.2.0: build de produção concluído em dist/');
