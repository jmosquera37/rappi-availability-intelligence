/** @type {import('next').NextConfig} */
const nextConfig = {
  // Ensure the CSV is traced into serverless deployments (Vercel) when read from filesystem.
  experimental: {
    outputFileTracingIncludes: {
      "/**/*": ["./data/availability_clean.csv"],
    },
  },
};

export default nextConfig;
