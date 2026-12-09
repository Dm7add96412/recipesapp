// Metro config: Expo defaults (monorepo-aware) plus a dev proxy that forwards /api to the Hono server,
// so the app and API share one origin (first-party auth cookies, no CORS).
const { getDefaultConfig } = require('expo/metro-config');
const { createProxyMiddleware } = require('http-proxy-middleware');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const config = getDefaultConfig(__dirname);
const apiProxy = createProxyMiddleware({
  target: `http://localhost:${process.env.API_PORT || 3001}`,
  changeOrigin: false,
  pathFilter: '/api',
});

config.server = {
  ...config.server,
  enhanceMiddleware: (metroMiddleware) => (req, res, next) =>
    req.url && req.url.startsWith('/api') ? apiProxy(req, res, next) : metroMiddleware(req, res, next),
};
const { withNativeWind } = require('nativewind/metro');
module.exports = withNativeWind(config, { input: './src/global.css', inlineRem: 16 });
