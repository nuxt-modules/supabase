# Changelog

## [2.2.4](https://github.com/nuxt-modules/supabase/compare/v2.2.3...v2.2.4) (2026-12-28)

### Bug Fixes

* **redirect:** only keep local paths in the redirect cookie ([#688](https://github.com/nuxt-modules/supabase/issues/688)) ([58060f4](https://github.com/nuxt-modules/supabase/commit/58060f42d134108947aadcb0dc1ab3e46c1e67d4))
* **server:** keep the client of the server helpers per request ([#687](https://github.com/nuxt-modules/supabase/issues/687)) ([f80a586](https://github.com/nuxt-modules/supabase/commit/f80a58603426cbfa35ea75d3cf5231c4e7167952))

## [2.2.3](https://github.com/nuxt-modules/supabase/compare/v2.2.2...v2.2.3) (2026-12-24)

### Bug Fixes

* **auth:** prevent session leak on ISR routes ([bc59e53](https://github.com/nuxt-modules/supabase/commit/bc59e537bc3ba1c97c6545004802f95a7852904a))
* **module:** apply db options on the server and keep the status of auth errors ([#682](https://github.com/nuxt-modules/supabase/issues/682)) ([269946d](https://github.com/nuxt-modules/supabase/commit/269946d96760af3625af4ca0f8321af6b9921ee5))

### Features

* **demo:** rebuild with nuxt 5, nuxt ui v4 and supabase design ([#673](https://github.com/nuxt-modules/supabase/issues/673)) ([fe6dcbb](https://github.com/nuxt-modules/supabase/commit/fe6dcbb3f0be0f30fa7e59da2b68a48b6514ecdc))

## [2.2.2](https://github.com/nuxt-modules/supabase/compare/v2.2.1...v2.2.2) (2026-12-23)

### Bug Fixes

* **server:** accept the event in the nuxt/server adapter's runtime config getter ([#677](https://github.com/nuxt-modules/supabase/issues/677)) ([ed56543](https://github.com/nuxt-modules/supabase/commit/ed56543704d3404f3209e0f2b17b34bebd6dead5))
* **server:** bundle the esm build of `@supabase/ssr` on nitro v3 ([#676](https://github.com/nuxt-modules/supabase/issues/676)) ([5180b8f](https://github.com/nuxt-modules/supabase/commit/5180b8ffb46a16c7216be917551249d9888af12e))
* **server:** support nitro v3 without nitroLegacy ([#674](https://github.com/nuxt-modules/supabase/issues/674)) ([f001321](https://github.com/nuxt-modules/supabase/commit/f0013213bdfc47d4a62e829511076553f7215c9e))

## [2.2.1](https://github.com/nuxt-modules/supabase/compare/v2.2.0...v2.2.1) (2026-12-21)

### Bug Fixes

* **auth:** keep the client plugin working when auth reads reject ([#670](https://github.com/nuxt-modules/supabase/issues/670)) ([9f2cb3e](https://github.com/nuxt-modules/supabase/commit/9f2cb3ea712bd5104f1067d302ddb6c9814f0a46))

# [2.2.0](https://github.com/nuxt-modules/supabase/compare/v2.1.0...v2.2.0) (2026-12-18)

### Bug Fixes

* **auth:** drop a cookie session with unverified claims on the server ([#668](https://github.com/nuxt-modules/supabase/issues/668)) ([c1beb65](https://github.com/nuxt-modules/supabase/commit/c1beb651515abea5a664af71f5f39bc4d31ca702))
* **auth:** match `include` patterns like the router ([#667](https://github.com/nuxt-modules/supabase/issues/667)) ([4df94cc](https://github.com/nuxt-modules/supabase/commit/4df94cc8ce6043e02b77a32317c8bb3baaacb915))
* **client:** read claims from the auth event's session ([#663](https://github.com/nuxt-modules/supabase/issues/663)) ([86ba55a](https://github.com/nuxt-modules/supabase/commit/86ba55a05b680afdc1cbe5627479f4c69cad2f8a))
* **deps:** declare h3 as a runtime dependency ([#654](https://github.com/nuxt-modules/supabase/issues/654)) ([1798f27](https://github.com/nuxt-modules/supabase/commit/1798f275f50887c50a4e272f2ad6321ebe7a01a1))
* **fetch-retry:** only retry GET, HEAD and OPTIONS so a write is never sent twice ([#662](https://github.com/nuxt-modules/supabase/issues/662)) ([56cb833](https://github.com/nuxt-modules/supabase/commit/56cb833bcf4783b60cb1fad3e7d04cc5d2e588cc))
* **types:** keep database types of server clients in API route responses ([#665](https://github.com/nuxt-modules/supabase/issues/665)) ([81c2b61](https://github.com/nuxt-modules/supabase/commit/81c2b613813ab24a6d0ddbbbb650abbed77a93dc))

### Features

* **auth:** add `redirectOnSignOut` to redirect an open page when the session ends ([#656](https://github.com/nuxt-modules/supabase/issues/656)) ([96b9ca3](https://github.com/nuxt-modules/supabase/commit/96b9ca3d2920ae59bf578b5c7f3de18d995a488a))
* **auth:** add MFA enforcement to the auth middleware ([#661](https://github.com/nuxt-modules/supabase/issues/661)) ([54c8aeb](https://github.com/nuxt-modules/supabase/commit/54c8aeb19ec4c5680830d6d0e1041840120a376e))

# [2.1.0](https://github.com/nuxt-modules/supabase/compare/v2.0.10...v2.1.0) (2026-10-15)

### Bug Fixes

* **fetch-retry:** don't log request body on final failure ([#647](https://github.com/nuxt-modules/supabase/issues/647)) ([367dd40](https://github.com/nuxt-modules/supabase/commit/367dd40ec549a95035a9f75c27d05961986848aa))

### Features

* **client:** add `timezone` option to send PostgREST's `Prefer: timezone` ([#644](https://github.com/nuxt-modules/supabase/issues/644)) ([cd0aa41](https://github.com/nuxt-modules/supabase/commit/cd0aa4136b43d74f338db8028acd0932487bc882))

## [2.0.10](https://github.com/nuxt-modules/supabase/compare/v2.0.9...v2.0.10) (2026-08-10)

## [2.0.9](https://github.com/nuxt-modules/supabase/compare/v2.0.8...v2.0.9) (2026-05-21)


### Bug Fixes

* **spa:** populate user state when not already hydrated ([#619](https://github.com/nuxt-modules/supabase/issues/619)) ([0e1d03d](https://github.com/nuxt-modules/supabase/commit/0e1d03d227453aefd5489c6ff7d3f0f1feb71326))

## [2.0.8](https://github.com/nuxt-modules/supabase/compare/v2.0.7...v2.0.8) (2026-05-13)


### Bug Fixes

* **module:** chained optimize deps ([7bc3a03](https://github.com/nuxt-modules/supabase/commit/7bc3a03ed3b96614cabf855fef4288d880a69187))


### Reverts

* Revert "fix(module): optimize cookie deps" ([153e8c1](https://github.com/nuxt-modules/supabase/commit/153e8c1c37b56013bf2074c7d97c7596b43a4927))

## [2.0.7](https://github.com/nuxt-modules/supabase/compare/v2.0.6...v2.0.7) (2026-05-12)


### Bug Fixes

* **module:** optimize cookie deps ([f71ae8e](https://github.com/nuxt-modules/supabase/commit/f71ae8e1f758c3460f24fca4c9b0484abee8d7bb))
* **spa:** populate user claims alongside session ([#594](https://github.com/nuxt-modules/supabase/issues/594)) ([4ad80bd](https://github.com/nuxt-modules/supabase/commit/4ad80bd391c259206ead287a4bb37a872c589bf8))

## [2.0.6](https://github.com/nuxt-modules/supabase/compare/v2.0.5...v2.0.6) (2026-04-23)


### Bug Fixes

* **security:** remove headers from logs ([#599](https://github.com/nuxt-modules/supabase/issues/599)) ([57eb9c1](https://github.com/nuxt-modules/supabase/commit/57eb9c1421339286f8dd698085b5b7850ec7b5c7))

## [2.0.5](https://github.com/nuxt-modules/supabase/compare/v2.0.4...v2.0.5) (2026-04-07)


### Bug Fixes

* **deps:** minimark resolution ([#580](https://github.com/nuxt-modules/supabase/issues/580)) ([4379ca3](https://github.com/nuxt-modules/supabase/commit/4379ca3b7fc93674cd9af51be41bdbfd9e6c9f49))
* **env:** check NUXT_PUBLIC_SUPABASE_* env ([#587](https://github.com/nuxt-modules/supabase/issues/587)) ([97b4a56](https://github.com/nuxt-modules/supabase/commit/97b4a5683e0d1ec3bba79a31fe71c4c19416e6fa))
* **env:** support runtime nuxt env variables ([#589](https://github.com/nuxt-modules/supabase/issues/589)) ([2bf427f](https://github.com/nuxt-modules/supabase/commit/2bf427f1ebee14f81879996d94de4f7a37eeacad))
* **module:** enhance key and secretKey retrieval logic ([#577](https://github.com/nuxt-modules/supabase/issues/577)) ([8928e50](https://github.com/nuxt-modules/supabase/commit/8928e503b64455e15196477880d8496cc66cd5eb))
* **session:** restore session before auth middleware in SPA mode ([#571](https://github.com/nuxt-modules/supabase/issues/571)) ([06674fd](https://github.com/nuxt-modules/supabase/commit/06674fddb7daeeb88f5cf296da659435f66a01e4))
* **ssr:** apply @supabase/ssr CDN cache prevention ([#592](https://github.com/nuxt-modules/supabase/issues/592)) ([eaee981](https://github.com/nuxt-modules/supabase/commit/eaee9817649c76dfe78b6b2f615a2e30a0d1c8ce))

## [2.0.4](https://github.com/nuxt-modules/supabase/compare/v2.0.3...v2.0.4) (2026-02-13)


### Bug Fixes

* **module:** external module warnings ([1a60379](https://github.com/nuxt-modules/supabase/commit/1a60379f2ed325f23e76ed6b29ddffaa75dc4ca1))
* **module:** optimize cookie dep ([#576](https://github.com/nuxt-modules/supabase/issues/576)) ([1726ab7](https://github.com/nuxt-modules/supabase/commit/1726ab7931be884847e91cbbb0576d9506b6bcf1))

## [2.0.3](/compare/v2.0.2...v2.0.3) (2025-12-05)


### Bug Fixes

* **module:** optimize supabase-js in dev 0830cfc

## [2.0.2](/compare/v2.0.1...v2.0.2) (2025-12-03)


### Bug Fixes

* **demo:** use sub instead of id c55a8f1
* **module:** bundle supabase-js into nitro build 13c6e48

## [2.0.1](https://github.com/nuxt-modules/supabase/compare/v2.0.0...v2.0.1) (2025-10-08)


### Features

* **dx:** improve error handling and add fetch retry backoff ([#534](https://github.com/nuxt-modules/supabase/issues/534)) ([87b6c84](https://github.com/nuxt-modules/supabase/commit/87b6c8455ed6eba6157aba6ea119d0b17acfcbaf))

# [2.0.0](https://github.com/nuxt-modules/supabase/compare/v1.6.2...v2.0.0) (2025-09-29)


### Features

* **auth:** jwt signing keys ([#531](https://github.com/nuxt-modules/supabase/issues/531)) ([82cf862](https://github.com/nuxt-modules/supabase/commit/82cf86220c88a68a0c0ca4e2baf2582767b1fac6))

## [1.6.2](https://github.com/nuxt-modules/supabase/compare/v1.6.1...v1.6.2) (2025-09-09)


### Bug Fixes

* **cookies:** guard writes when response headers already sent ([#525](https://github.com/nuxt-modules/supabase/issues/525)) ([2338991](https://github.com/nuxt-modules/supabase/commit/2338991fc17a7956b789da7bd90b88a51ca92cb6))

## [1.6.1](https://github.com/nuxt-modules/supabase/compare/v1.6.0...v1.6.1) (2025-08-22)


### Bug Fixes

* **demo:** database types ([8da11e6](https://github.com/nuxt-modules/supabase/commit/8da11e65b97ba56ff4efd378c40f62c6c0c18f4a))
* **demo:** link module ([25cae97](https://github.com/nuxt-modules/supabase/commit/25cae97ad3dfce26a2b9cb7f60bb91a770567742))
* **playground:** database types ([58549ab](https://github.com/nuxt-modules/supabase/commit/58549ab1f4571ac82ba4d9e70d60d5ab1e06f8d8))
* **types:** use "unjs/pathe" to make the exported type use relative path ([#516](https://github.com/nuxt-modules/supabase/issues/516)) ([28d04b0](https://github.com/nuxt-modules/supabase/commit/28d04b0e6e3c6084b2e855bd99e605438e979e4d))

# [1.6.0](https://github.com/nuxt-modules/supabase/compare/v1.5.3...v1.6.0) (2025-07-22)

## [1.5.3](https://github.com/nuxt-modules/supabase/compare/v1.5.2...v1.5.3) (2025-06-27)


### Bug Fixes

* **ci:** pnpm version ([1acc409](https://github.com/nuxt-modules/supabase/commit/1acc409f225bf11fbcffb9c2f286c0b3a9f954cb))
* **config:** logo paths ([891d3c8](https://github.com/nuxt-modules/supabase/commit/891d3c899d2481b7058356f004105aaad73cbed0))

## [1.5.2](https://github.com/nuxt-modules/supabase/compare/v1.5.1...v1.5.2) (2025-06-12)


### Bug Fixes

* **demo:** login screen height ([09f697b](https://github.com/nuxt-modules/supabase/commit/09f697b31abcc57a3bd00cf2fa70716694eeab67))
* **demo:** redirect github provider ([be12884](https://github.com/nuxt-modules/supabase/commit/be12884fd2756d58b6321e8253141f64035b8da4))
* **demo:** redirect url for github provider ([1fd67f8](https://github.com/nuxt-modules/supabase/commit/1fd67f8cd90cb38b180714ad37f5bea875edc73a))
* **demo:** remove toggle ([e741537](https://github.com/nuxt-modules/supabase/commit/e74153749e71522cb7f10510d4308fc536282efa))
* **demo:** use head ([65832ba](https://github.com/nuxt-modules/supabase/commit/65832ba113af0d5ea8035b42fc6b7748b39fec4d))

## [1.5.1](https://github.com/nuxt-modules/supabase/compare/v1.5.0...v1.5.1) (2025-05-13)


### Bug Fixes

* **plugins:** do not set states on client ([#490](https://github.com/nuxt-modules/supabase/issues/490)) ([6152a64](https://github.com/nuxt-modules/supabase/commit/6152a6435421d5e111a57e46ddf71279a45286ba))
* **serverSupabaseClient:** pass H3Event into useRuntimeConfig ([#491](https://github.com/nuxt-modules/supabase/issues/491)) ([548e21e](https://github.com/nuxt-modules/supabase/commit/548e21e3756b01e31f1c531bc66008f0a072b799))

# [1.5.0](https://github.com/nuxt-modules/supabase/compare/v1.4.6...v1.5.0) (2025-03-04)


### Bug Fixes

* **docs:** prerendering ([2fb91f3](https://github.com/nuxt-modules/supabase/commit/2fb91f37a549148b2cecefe625a12ed57e1bf66a))


### Features

* **auth:** improve client flexibility & allow overriding cookie options ([#463](https://github.com/nuxt-modules/supabase/issues/463)) ([254cbdb](https://github.com/nuxt-modules/supabase/commit/254cbdb1a44f9cb40f9057d03ef93bd73020009d))

## [1.4.6](https://github.com/nuxt-community/supabase-module/compare/v1.4.5...v1.4.6) (2025-01-20)


### Bug Fixes

* **serverSupabaseServiceRole:** Pass H3Event into useRuntimeConfig ([#450](https://github.com/nuxt-community/supabase-module/issues/450)) ([2de1c08](https://github.com/nuxt-community/supabase-module/commit/2de1c081e414c8b1b47fe5075ae3be6fbb585080))

## [1.4.5](https://github.com/nuxt-community/supabase-module/compare/v1.4.4...v1.4.5) (2024-12-18)

## [1.4.4](https://github.com/nuxt-community/supabase-module/compare/v1.4.3...v1.4.4) (2024-12-10)

## [1.4.3](https://github.com/nuxt-community/supabase-module/compare/v1.4.2...v1.4.3) (2024-11-20)

## [1.4.2](https://github.com/nuxt-community/supabase-module/compare/v1.4.1...v1.4.2) (2024-11-07)


### Bug Fixes

* **lint:** nuxt config key order ([cc2f45e](https://github.com/nuxt-community/supabase-module/commit/cc2f45eb868b7056565b9c74dbaffef98cd1a1ba))

## [1.4.1](https://github.com/nuxt-community/supabase-module/compare/v1.4.0...v1.4.1) (2024-10-11)


### Bug Fixes

* **session:** ssr getSession warning ([#418](https://github.com/nuxt-community/supabase-module/issues/418)) ([95d905b](https://github.com/nuxt-community/supabase-module/commit/95d905b9b1f54a3aa15b3e4e583151cfcf00878f))
* **types:** added explicit types annotations for `serverSupabaseClient` and `serverSupabaseServiceRole` ([#411](https://github.com/nuxt-community/supabase-module/issues/411)) ([3f98640](https://github.com/nuxt-community/supabase-module/commit/3f9864069b758bd945b30c1eebaba618b4bfd95e))

# [1.4.0](https://github.com/nuxt-community/supabase-module/compare/v1.3.5...v1.4.0) (2024-08-30)


### Bug Fixes

* **types:** add explicit type annotations for plugins ([#408](https://github.com/nuxt-community/supabase-module/issues/408)) ([09bff84](https://github.com/nuxt-community/supabase-module/commit/09bff844d29cfb788cb334860202e2e14a5da2a9))
* **types:** add explicit types for composables & remove `baseUrl` from tsconfig ([#404](https://github.com/nuxt-community/supabase-module/issues/404)) ([596ece2](https://github.com/nuxt-community/supabase-module/commit/596ece2460e7b4d08bcb2ac2322c10912e0a5977))
* **types:** nullable composable types ([#407](https://github.com/nuxt-community/supabase-module/issues/407)) ([cbbfd86](https://github.com/nuxt-community/supabase-module/commit/cbbfd86150bba779743dd7c02341b97484d4cc49))


### Features

* **client:** add retries to fetch ([#382](https://github.com/nuxt-community/supabase-module/issues/382)) ([98ca959](https://github.com/nuxt-community/supabase-module/commit/98ca959c8d3f502dab78439709422e83d539b70d))

## [1.3.5](https://github.com/nuxt-community/supabase-module/compare/v1.3.4...v1.3.5) (2024-07-15)


### Bug Fixes

* **types:** generate ([671295a](https://github.com/nuxt-community/supabase-module/commit/671295a3f8e1743384913f2940975c2e4217ff2e))

## [1.3.4](https://github.com/nuxt-community/supabase-module/compare/v1.3.3...v1.3.4) (2024-07-10)

## [1.3.3](https://github.com/nuxt-community/supabase-module/compare/v1.3.2...v1.3.3) (2024-07-10)


### Bug Fixes

* **vite:** optimize order ([663bd73](https://github.com/nuxt-community/supabase-module/commit/663bd73ebb146ecde1abe5f29b52326e6dc2b6cd))

## [1.3.2](https://github.com/nuxt-community/supabase-module/compare/v1.3.1...v1.3.2) (2024-07-05)


### Bug Fixes

* **vite:** optimize postgrest ([2a6d91a](https://github.com/nuxt-community/supabase-module/commit/2a6d91a3ee83aa65cc5741afea907ca474e61d64))


### Features

* **ci:** nightly ([298e608](https://github.com/nuxt-community/supabase-module/commit/298e608442ac5e8c15aa61c01411585e57732f4a))

## [1.3.1](https://github.com/nuxt-community/supabase-module/compare/v1.3.0...v1.3.1) (2024-07-05)


### Features

* **types:** automatically pass database typings to clients ([#366](https://github.com/nuxt-community/supabase-module/issues/366)) ([132307a](https://github.com/nuxt-community/supabase-module/commit/132307a5267d477300a05f733d645eececae1549))

# [1.3.0](https://github.com/nuxt-community/supabase-module/compare/v1.2.2...v1.3.0) (2024-07-05)


### Bug Fixes

* **ci:** docs build ([a11654d](https://github.com/nuxt-community/supabase-module/commit/a11654df11e785de7bd701452b5dfec7ed44734a))
* **lint:** end of file ([00560f8](https://github.com/nuxt-community/supabase-module/commit/00560f87cb6bfdb2005e3d5562487e1f83e9fd18))


### Features

* **app:** migrate to `@supabase/ssr` ([#357](https://github.com/nuxt-community/supabase-module/issues/357)) ([56dc39e](https://github.com/nuxt-community/supabase-module/commit/56dc39e7ae2acdcfab065d52a8040aa122e7626b))

## [1.2.2](https://github.com/nuxt-community/supabase-module/compare/v1.2.1...v1.2.2) (2024-05-02)


### Bug Fixes

* **serverSupabaseSession:** export service ([9cfeb87](https://github.com/nuxt-community/supabase-module/commit/9cfeb8726d562c5aac6fe1efa7dd1664bc39ed66))

## [1.2.1](https://github.com/nuxt-community/supabase-module/compare/v1.2.0...v1.2.1) (2024-04-18)

# [1.2.0](https://github.com/nuxt-community/supabase-module/compare/v1.1.7...v1.2.0) (2024-03-29)


### Bug Fixes

* **session:** server sync ([9dee37e](https://github.com/nuxt-community/supabase-module/commit/9dee37ee030506fc7888dfbb6cc1f29b9126a728))


### Features

* **session:** add support for retrieving user session ([#338](https://github.com/nuxt-community/supabase-module/issues/338)) ([07eb081](https://github.com/nuxt-community/supabase-module/commit/07eb081d532510da4152554c7010c79ed6008559))

## [1.1.7](https://github.com/nuxt-community/supabase-module/compare/v1.1.6...v1.1.7) (2024-03-07)


### Features

* **auth-middleware:** add `include` to `RedirectOptions` ([#336](https://github.com/nuxt-community/supabase-module/issues/336)) ([f9aad55](https://github.com/nuxt-community/supabase-module/commit/f9aad558da8171af1c442a60915c979eb10b8fab)), closes [#268](https://github.com/nuxt-community/supabase-module/issues/268)

## [1.1.6](https://github.com/nuxt-community/supabase-module/compare/v1.1.5...v1.1.6) (2024-01-26)


### Bug Fixes

* **deps:** set resolution ([db8c102](https://github.com/nuxt-community/supabase-module/commit/db8c102fb9d69395528eece3e1e0552a16e673da))
* **playgorund:** watch on confirm page ([0caf5c1](https://github.com/nuxt-community/supabase-module/commit/0caf5c11d632df6b7e74e5e8973ee56a38b1c968))


### Features

* **app:** added redirect path cookie for use after signin ([#327](https://github.com/nuxt-community/supabase-module/issues/327)) ([1b78a05](https://github.com/nuxt-community/supabase-module/commit/1b78a050fdc6da155434e261823b029f9dce2d40))

## [1.1.5](https://github.com/nuxt-community/supabase-module/compare/v1.1.4...v1.1.5) (2023-12-28)


### Bug Fixes

* **readme:** typo in #dev section ([#311](https://github.com/nuxt-community/supabase-module/issues/311)) ([c77b04b](https://github.com/nuxt-community/supabase-module/commit/c77b04b9513425bd20b20d1296ccb942445c8f7e))
* **server:** fetch user from session ([7a3b73c](https://github.com/nuxt-community/supabase-module/commit/7a3b73c36cc9aea10100a0ff37b0e0e7ecefe2a8))
* **socials:** update cover ([730d5f6](https://github.com/nuxt-community/supabase-module/commit/730d5f671386aeffc15cf80dd2fd965440b156e1))

## [1.1.4](https://github.com/nuxt-community/supabase-module/compare/v1.1.3...v1.1.4) (2023-11-17)


### Bug Fixes

* **client:** prevent useCookie usage outside of effect scope ([#309](https://github.com/nuxt-community/supabase-module/issues/309)) ([bb55bed](https://github.com/nuxt-community/supabase-module/commit/bb55bed870efb68c39f255ddbcbe0b5446965399))

## [1.1.3](https://github.com/nuxt-community/supabase-module/compare/v1.1.2...v1.1.3) (2023-10-06)


### Bug Fixes

* **client:** clientOptions merge[#275](https://github.com/nuxt-community/supabase-module/issues/275) ([#277](https://github.com/nuxt-community/supabase-module/issues/277)) ([c0097a3](https://github.com/nuxt-community/supabase-module/commit/c0097a355b859cb6a2d97884a7648284128acca2))
* **module:** do not warn when using runtimeConfig to set url and key ([#281](https://github.com/nuxt-community/supabase-module/issues/281)) ([8c15173](https://github.com/nuxt-community/supabase-module/commit/8c151737b55738c68fc24b5e4db2517c4e866693))

## [1.1.2](https://github.com/nuxt-community/supabase-module/compare/v1.1.1...v1.1.2) (2023-09-22)


### Bug Fixes

* **composables:** add back missing imports ([8ca7198](https://github.com/nuxt-community/supabase-module/commit/8ca71980160e39456ddef11adc7e3ea5253b5d2e))

## [1.1.1](https://github.com/nuxt-community/supabase-module/compare/v1.1.0...v1.1.1) (2023-09-22)

# [1.1.0](https://github.com/nuxt-community/supabase-module/compare/v1.0.2...v1.1.0) (2023-09-06)


### Bug Fixes

* **module:** priority of redirect options made by defu ([#256](https://github.com/nuxt-community/supabase-module/issues/256)) ([c4e30bf](https://github.com/nuxt-community/supabase-module/commit/c4e30bf50eb7816fee3a2e46b404df5ce9f7cf4d))
* **plugin:** retrieve user for client only page ([4a35428](https://github.com/nuxt-community/supabase-module/commit/4a35428e26542bf22b3288db6e9a9309f1310705))
* **useSupabaseUser:** add explicit user type ([#254](https://github.com/nuxt-community/supabase-module/issues/254)) ([60d8551](https://github.com/nuxt-community/supabase-module/commit/60d8551ee83a9c64a962b9f76b881b17d7384736))
