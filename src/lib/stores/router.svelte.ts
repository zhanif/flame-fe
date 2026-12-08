export type GuildPage = 'dashboard' | 'settings' | 'audit' | 'slash';

const GUILD_PAGES: GuildPage[] = ['dashboard', 'settings', 'audit', 'slash'];

export type LegalPage = 'privacy' | 'terms';

/** The owner's panel, apart from the Discord dashboard: `#/dev/<page>`. */
export type DevPage = 'login' | 'dashboard' | 'guilds' | 'audit';

const DEV_PAGES: DevPage[] = ['login', 'dashboard', 'guilds', 'audit'];

interface Route {
  /** A public legal page: `#/privacy`, `#/terms`. Shown with or without a session. */
  legal: LegalPage | null;
  /** The dev portal page when the address is `#/dev/...`, otherwise null. */
  dev: DevPage | null;
  guildId: string | null;
  page: GuildPage;
  /** Set on a module's own page: `#/guild/<id>/m/<moduleId>`. */
  moduleId: string | null;
  /** `?key=value` after the path: where a page is inside itself (the open item, the page number, a filter). */
  query: URLSearchParams;
}

// Hash routing: `#/` is the server list, `#/guild/<id>/<page>` a server page,
// `#/guild/<id>/m/<moduleId>` the page of an installed module, `#/dev/<page>` the dev portal.
// A page keeps its own state in `?key=value` after the path, so a link opens exactly where it was copied
// and Back goes one step, not to the start.
function parse(): Route {
  const [path, search = ''] = window.location.hash.replace(/^#/, '').split('?');
  const query = new URLSearchParams(search);
  // `#/<root>/<second>/<third>/<fourth>`: a dev page is the second segment, while a guild page keeps its id
  // in the second and its page in the third.
  const [, root, second, third, fourth] = path.split('/');
  if (root === 'privacy' || root === 'terms') return { legal: root, dev: null, guildId: null, page: 'dashboard', moduleId: null, query };
  if (root === 'dev')
    return {
      legal: null,
      dev: DEV_PAGES.includes(second as DevPage) ? (second as DevPage) : 'dashboard',
      guildId: null,
      page: 'dashboard',
      moduleId: null,
      query,
    };
  if (root === 'guild' && second) {
    if (third === 'm' && fourth) return { legal: null, dev: null, guildId: second, page: 'dashboard', moduleId: fourth, query };
    return {
      legal: null,
      dev: null,
      guildId: second,
      page: GUILD_PAGES.includes(third as GuildPage) ? (third as GuildPage) : 'dashboard',
      moduleId: null,
      query,
    };
  }
  return { legal: null, dev: null, guildId: null, page: 'dashboard', moduleId: null, query };
}

let _route: Route = $state(parse());
window.addEventListener('hashchange', () => (_route = parse()));

export const router = {
  get legal() {
    return _route.legal;
  },
  get dev() {
    return _route.dev;
  },
  get guildId() {
    return _route.guildId;
  },
  get page() {
    return _route.page;
  },
  get moduleId() {
    return _route.moduleId;
  },
  get query() {
    return _route.query;
  },
  /** Changes some `?key=value` of the current page (`null` removes one) as a new history step. */
  setQuery(patch: Record<string, string | null>) {
    const next = new URLSearchParams(_route.query);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
    }
    const path = window.location.hash.replace(/^#/, '').split('?')[0];
    const search = next.toString();
    window.location.hash = `#${path}${search ? `?${search}` : ''}`;
    // The address changed, but `hashchange` arrives a moment later: read it now, so what follows sees the new state.
    _route = parse();
  },
  home() {
    window.location.hash = '#/';
  },
  legalPage(page: LegalPage) {
    window.location.hash = `#/${page}`;
    window.scrollTo(0, 0);
  },
  /** A dev portal page (`#/dev/dashboard`). */
  devPage(page: DevPage = 'dashboard') {
    window.location.hash = `#/dev/${page}`;
    window.scrollTo(0, 0);
  },
  /** A server page, optionally opened with a filter already set (`router.guild(id, 'slash', { module: 'booster' })`). */
  guild(guildId: string, page: GuildPage = 'dashboard', query: Record<string, string> = {}) {
    const search = new URLSearchParams(query).toString();
    window.location.hash = `#/guild/${guildId}/${page}${search ? `?${search}` : ''}`;
  },
  module(guildId: string, moduleId: string) {
    window.location.hash = `#/guild/${guildId}/m/${moduleId}`;
  },
};
