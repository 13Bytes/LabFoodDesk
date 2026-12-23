/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation.
 * This is especially useful for Docker builds.
 */
!process.env.SKIP_ENV_VALIDATION && (await import("./src/env.mjs"));

/** @type {import("next").NextConfig} */
const config = {
  reactStrictMode: true,
  output: 'standalone',
  // new value on every build - sessions of older builds are rejected (src/server/sessionBuild.ts)
  env: {
    SESSION_BUILD_ID: String(Date.now()),
  },
  // old addresses of pages that are tabs of the account page now
  redirects: () =>
    Promise.resolve([
      { source: "/me", destination: "/account/statistik", permanent: false },
      { source: "/all-users", destination: "/account/kontostaende", permanent: false },
    ]),
  /**
   * If you have the "experimental: { appDir: true }" setting enabled, then you
   * must comment the below `i18n` config out.
   *
   * @see https://github.com/vercel/next.js/issues/41980
   */
  i18n: {
    locales: ["de"],
    defaultLocale: "de",
  },
};

export default config;
