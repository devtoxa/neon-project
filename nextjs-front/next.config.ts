import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      { source: '/', destination: '/user/home', permanent: false },
      { source: '/admin', destination: '/admin/home', permanent: false },
      { source: '/user', destination: '/user/home', permanent: false },
    ];
  },
};

export default nextConfig;
