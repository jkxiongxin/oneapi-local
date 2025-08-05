import { build } from 'esbuild';
import { resolve } from 'path';

const buildOptions = {
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'esm',
  outfile: 'dist/index.js',
  sourcemap: true,
  minify: process.env.NODE_ENV === 'production',
  external: [
    'sqlite3',
    'express',
    'cors',
    'helmet',
    'compression',
    'axios',
    'crypto-js',
    'uuid',
    'dotenv'
  ],
  define: {
    'process.env.NODE_ENV': `"${process.env.NODE_ENV || 'development'}"`,
  },
};

const buildCjsOptions = {
  ...buildOptions,
  format: 'cjs',
  outfile: 'dist/index.cjs',
};

async function buildProject(): Promise<void> {
  try {
    console.log('开始构建 ESM 版本...');
    await build(buildOptions);
    console.log('ESM 构建完成！');

    console.log('开始构建 CJS 版本...');
    await build(buildCjsOptions);
    console.log('CJS 构建完成！');

    console.log('所有构建任务完成！');
  } catch (error) {
    console.error('构建失败:', error);
    process.exit(1);
  }
}

buildProject();