import type {
  Category,
  PaymentAddressConfig,
  Subcategory,
  SupportedNetwork,
  SupportedToken,
  WebsiteSettings,
} from '../types';

export const ADMIN_BOOTSTRAP_EMAIL = 'ashwani9988@gmail.com';

export const OFFICIAL_CONTRACTS = {
  solana: {
    mainnetMint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    devnetMint: 'Gh9ZwEmdLJ8DscKNTkTqPbNwLNNBjuSzaG9Vp2KGtKJr',
  },
  tron: {
    mainnetContract: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
  },
};

export function getInitialMinPrice(rankNumber: number): number {
  if (rankNumber < 1) return 100;
  return Math.max(1, 101 - rankNumber);
}

export const INITIAL_CATEGORIES: Category[] = [
  {
    id: 'crypto',
    name: 'Crypto',
    slug: 'crypto',
    description: 'Cryptocurrency projects, meme coins, Layer-1 ecosystems, DeFi protocols, Web3 apps, and NFT collections.',
    sortOrder: 1,
    enabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'business',
    name: 'Business',
    slug: 'business',
    description: 'Global enterprises, high-growth startups, small businesses, agencies, and e-commerce brands.',
    sortOrder: 2,
    enabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'stock_market',
    name: 'Stock Market',
    slug: 'stock-market',
    description: 'Publicly traded corporations across Indian, US, and international equity exchanges.',
    sortOrder: 3,
    enabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'products',
    name: 'Products',
    slug: 'products',
    description: 'Consumer electronics, smartphones, computing hardware, fashion, beauty, and digital products.',
    sortOrder: 4,
    enabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'social_media',
    name: 'Social Media',
    slug: 'social-media',
    description: 'TikTok, YouTube, X, Instagram, Facebook, Telegram, LinkedIn, Snapchat, and Pinterest channels.',
    sortOrder: 5,
    enabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'websites_apps',
    name: 'Websites & Apps',
    slug: 'websites-and-apps',
    description: 'Independent websites, mobile applications, SaaS platforms, online utilities, and software suites.',
    sortOrder: 6,
    enabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'influencers',
    name: 'Influencers',
    slug: 'influencers',
    description: 'Crypto thought leaders, business voices, creators, and public personal brands worldwide.',
    sortOrder: 7,
    enabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const SUBCATEGORY_SPECS: Array<{ id: string; categoryId: string; name: string }> = [
  // CRYPTO
  { id: 'crypto_projects', categoryId: 'crypto', name: 'Crypto Projects' },
  { id: 'meme_coins', categoryId: 'crypto', name: 'Meme Coins' },
  { id: 'solana_tokens', categoryId: 'crypto', name: 'Solana Tokens' },
  { id: 'ethereum_tokens', categoryId: 'crypto', name: 'Ethereum Tokens' },
  { id: 'bnb_tokens', categoryId: 'crypto', name: 'BNB Tokens' },
  { id: 'defi_projects', categoryId: 'crypto', name: 'DeFi Projects' },
  { id: 'web3_projects', categoryId: 'crypto', name: 'Web3 Projects' },
  { id: 'nft_projects', categoryId: 'crypto', name: 'NFT Projects' },
  { id: 'blockchain_platforms', categoryId: 'crypto', name: 'Blockchain Platforms' },
  // BUSINESS
  { id: 'global_companies', categoryId: 'business', name: 'Global Companies' },
  { id: 'startups', categoryId: 'business', name: 'Startups' },
  { id: 'small_businesses', categoryId: 'business', name: 'Small Businesses' },
  { id: 'online_businesses', categoryId: 'business', name: 'Online Businesses' },
  { id: 'brands', categoryId: 'business', name: 'Brands' },
  { id: 'agencies', categoryId: 'business', name: 'Agencies' },
  { id: 'ecommerce_businesses', categoryId: 'business', name: 'E-commerce Businesses' },
  // STOCK MARKET
  { id: 'indian_stocks', categoryId: 'stock_market', name: 'Indian Stocks' },
  { id: 'us_stocks', categoryId: 'stock_market', name: 'US Stocks' },
  { id: 'global_stocks', categoryId: 'stock_market', name: 'Global Stocks' },
  { id: 'public_companies', categoryId: 'stock_market', name: 'Public Companies' },
  { id: 'stock_market_companies', categoryId: 'stock_market', name: 'Stock Market Companies' },
  // PRODUCTS
  { id: 'electronics', categoryId: 'products', name: 'Electronics' },
  { id: 'mobile_phones', categoryId: 'products', name: 'Mobile Phones' },
  { id: 'computers', categoryId: 'products', name: 'Computers' },
  { id: 'gadgets', categoryId: 'products', name: 'Gadgets' },
  { id: 'fashion', categoryId: 'products', name: 'Fashion' },
  { id: 'beauty_products', categoryId: 'products', name: 'Beauty Products' },
  { id: 'digital_products', categoryId: 'products', name: 'Digital Products' },
  { id: 'other_products', categoryId: 'products', name: 'Other Products' },
  // SOCIAL MEDIA
  { id: 'tiktok_accounts', categoryId: 'social_media', name: 'TikTok Accounts' },
  { id: 'youtube_channels', categoryId: 'social_media', name: 'YouTube Channels' },
  { id: 'x_accounts', categoryId: 'social_media', name: 'X Accounts' },
  { id: 'instagram_accounts', categoryId: 'social_media', name: 'Instagram Accounts' },
  { id: 'facebook_pages', categoryId: 'social_media', name: 'Facebook Pages' },
  { id: 'telegram_channels', categoryId: 'social_media', name: 'Telegram Channels' },
  { id: 'linkedin_profiles', categoryId: 'social_media', name: 'LinkedIn Profiles' },
  { id: 'snapchat_accounts', categoryId: 'social_media', name: 'Snapchat Accounts' },
  { id: 'pinterest_accounts', categoryId: 'social_media', name: 'Pinterest Accounts' },
  { id: 'other_social_media_accounts', categoryId: 'social_media', name: 'Other Social Media Accounts' },
  // WEBSITES AND APPS
  { id: 'websites', categoryId: 'websites_apps', name: 'Websites' },
  { id: 'mobile_applications', categoryId: 'websites_apps', name: 'Mobile Applications' },
  { id: 'saas_platforms', categoryId: 'websites_apps', name: 'SaaS Platforms' },
  { id: 'online_tools', categoryId: 'websites_apps', name: 'Online Tools' },
  { id: 'software_products', categoryId: 'websites_apps', name: 'Software Products' },
  // INFLUENCERS
  { id: 'crypto_influencers', categoryId: 'influencers', name: 'Crypto Influencers' },
  { id: 'business_influencers', categoryId: 'influencers', name: 'Business Influencers' },
  { id: 'social_media_influencers', categoryId: 'influencers', name: 'Social Media Influencers' },
  { id: 'content_creators', categoryId: 'influencers', name: 'Content Creators' },
  { id: 'public_personal_brands', categoryId: 'influencers', name: 'Public Personal Brands' },
];

export const INITIAL_SUBCATEGORIES: Subcategory[] = SUBCATEGORY_SPECS.map((s) => ({
  id: s.id,
  categoryId: s.categoryId,
  name: s.name,
  slug: s.id.replace(/_/g, '-'),
  description: `Independent 1,000-slot global ranking leaderboard for ${s.name}.`,
  activeCount: 0,
  enabled: true,
  createdAt: '2026-01-01T00:00:00.000Z',
}));

export const DEFAULT_PAYMENT_ADDRESSES: PaymentAddressConfig[] = [
  {
    networkId: 'solana',
    networkName: 'Solana Mainnet (SPL USDT)',
    address: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin',
    tokenSymbol: 'USDT',
    tokenContract: OFFICIAL_CONTRACTS.solana.mainnetMint,
    enabled: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    networkId: 'tron',
    networkName: 'TRON Mainnet (TRC20 USDT)',
    address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
    tokenSymbol: 'USDT',
    tokenContract: OFFICIAL_CONTRACTS.tron.mainnetContract,
    enabled: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export const DEFAULT_SUPPORTED_NETWORKS: SupportedNetwork[] = [
  {
    id: 'solana',
    name: 'Solana Mainnet',
    chainType: 'solana',
    rpcLabel: 'Finalized Commitment RPC',
    minConfirmations: 32,
    enabled: true,
  },
  {
    id: 'tron',
    name: 'TRON Mainnet (TRC20)',
    chainType: 'tron',
    rpcLabel: 'TronGrid Mainnet Event Indexer',
    minConfirmations: 20,
    enabled: true,
  },
];

export const DEFAULT_SUPPORTED_TOKENS: SupportedToken[] = [
  {
    id: 'usdt_solana',
    symbol: 'USDT',
    networkId: 'solana',
    contractAddress: OFFICIAL_CONTRACTS.solana.mainnetMint,
    decimals: 6,
    enabled: true,
  },
  {
    id: 'usdt_tron',
    symbol: 'USDT',
    networkId: 'tron',
    contractAddress: OFFICIAL_CONTRACTS.tron.mainnetContract,
    decimals: 6,
    enabled: true,
  },
];

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettings = {
  id: 'global',
  demoModeEnabled: true,
  maintenanceMode: false,
  orderExpiryMinutes: 20,
  requireAdmin2FA: true,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export const COUNTRIES = [
  'Global',
  'United States',
  'India',
  'United Kingdom',
  'Singapore',
  'United Arab Emirates',
  'Germany',
  'Japan',
  'South Korea',
  'Canada',
  'Switzerland',
  'Australia',
  'France',
  'Brazil',
  'Nigeria',
  'Indonesia',
  'Vietnam',
  'Turkey',
  'Netherlands',
  'Other',
];
