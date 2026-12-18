export function validateRenderEnv(config) {
  if (config.NODE_ENV !== 'production' || !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(config.RENDER_EXTERNAL_URL)) {
    throw new Error('Expected a production Render web service');
  }
  const access = config.JWT_ACCESS_SECRET?.trim();
  const refresh = config.JWT_REFRESH_SECRET?.trim();
  if (!access || !refresh || access.length < 32 || refresh.length < 32 || access === refresh) {
    throw new Error('Production requires two distinct generated JWT secrets');
  }

  const connections = ['DATABASE_URL', 'DATABASE_URL_UNPOOLED'].map((key) => {
    let url;
    try {
      url = new URL(config[key]);
    } catch {
      throw new Error('Invalid ' + key);
    }
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech')
      || !['require', 'verify-full'].includes(url.searchParams.get('sslmode')) || url.pathname.length < 2) {
      throw new Error('Expected a TLS-enabled Neon connection for ' + key);
    }
    return url;
  });
  const [pooled, direct] = connections;
  if (direct.hostname.includes('-pooler.') || pooled.hostname.replace('-pooler.', '.') !== direct.hostname
    || pooled.pathname !== direct.pathname) {
    throw new Error('The app and migrations must use the same Neon database and a direct migration endpoint');
  }
}
