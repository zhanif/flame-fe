import { api, type DevSessionInfo, type DevUser } from '$lib/api/endpoints';

let _user: DevUser | null = $state(null);
let _session: DevSessionInfo | null = $state(null);
let _loading = $state(true);

/** The owner's account in the dev portal: its own login and cookie, never a Discord session. */
export const devSession = {
  get user() {
    return _user;
  },
  get session() {
    return _session;
  },
  get loading() {
    return _loading;
  },

  /** Reads the dev cookie, if any. A missing or expired one simply means "not signed in". */
  async check(): Promise<void> {
    _loading = true;
    try {
      const res = await api.dev.me();
      _user = res.user;
      _session = res.session;
    } catch {
      _user = null;
      _session = null;
    } finally {
      _loading = false;
    }
  },

  async login(username: string, password: string): Promise<void> {
    const res = await api.dev.login(username, password);
    _user = res.user;
    _session = null;
    _loading = false;
  },

  async logout(): Promise<void> {
    await api.dev.logout().catch(() => {});
    _user = null;
    _session = null;
  },
};
