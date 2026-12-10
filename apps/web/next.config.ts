import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@my-barber/types', '@my-barber/config'],
  output: 'export',
  experimental: {
    // Each language has its own root layout, so the 404 page needs its own document.
    globalNotFound: true,
  },
};

export default nextConfig;
