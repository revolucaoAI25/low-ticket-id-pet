/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    // As imagens enviadas pelo painel têm nome único: podem ficar no cache da Vercel por 31 dias.
    minimumCacheTTL: 2678400,
    remotePatterns: [{ protocol: 'https', hostname: '**.supabase.co' }],
  },
};
export default nextConfig;
