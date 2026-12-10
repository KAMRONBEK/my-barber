import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@my-barber/types', '@my-barber/config'],
  output: 'export',
  // Static export: images are served as they are (already resized webp files).
  images: { unoptimized: true },
  experimental: {
    // Each language has its own root layout, so the 404 page needs its own document.
    globalNotFound: true,
  },
};

export default nextConfig;
