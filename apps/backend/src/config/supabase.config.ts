export const SUPABASE_CONFIG = {
  url: process.env.SUPABASE_URL || '',
  anonKey: process.env.SUPABASE_ANON_KEY || '',
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  buckets: {
    bouquets: 'bouquets',
    categories: 'categories',
    products: 'products',
  },
  maxFileSize: 5 * 1024 * 1024, // 5MB
  allowedMimeTypes: [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
  ],
};

export const getPublicUrl = (bucket: string, path: string): string => {
  return `${SUPABASE_CONFIG.url}/storage/v1/object/public/${bucket}/${path}`;
};