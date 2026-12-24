/* ===================================================================
   Offline / Disconnected Stub — Replaces all external Supabase APIs
   Returns empty offline responses without making any network requests.
   =================================================================== */

const OFFLINE_ERROR = { message: 'Offline mode: all external APIs are disconnected' };

export interface OfflineQueryResult<T = any> {
  data: T;
  error: { message: string } | null;
  count: number;
}

type ChainMethod<R> = (..._args: any[]) => R;

export interface OfflineSingleBuilder extends PromiseLike<OfflineQueryResult<any | null>> {
  select: ChainMethod<OfflineSingleBuilder>;
  eq: ChainMethod<OfflineSingleBuilder>;
  neq: ChainMethod<OfflineSingleBuilder>;
  gt: ChainMethod<OfflineSingleBuilder>;
  gte: ChainMethod<OfflineSingleBuilder>;
  lt: ChainMethod<OfflineSingleBuilder>;
  lte: ChainMethod<OfflineSingleBuilder>;
  ilike: ChainMethod<OfflineSingleBuilder>;
  like: ChainMethod<OfflineSingleBuilder>;
  in: ChainMethod<OfflineSingleBuilder>;
  is: ChainMethod<OfflineSingleBuilder>;
  or: ChainMethod<OfflineSingleBuilder>;
  order: ChainMethod<OfflineSingleBuilder>;
  limit: ChainMethod<OfflineSingleBuilder>;
  range: ChainMethod<OfflineSingleBuilder>;
}

export interface OfflineQueryBuilder extends PromiseLike<OfflineQueryResult<any[]>> {
  select: ChainMethod<OfflineQueryBuilder>;
  insert: ChainMethod<OfflineQueryBuilder>;
  update: ChainMethod<OfflineQueryBuilder>;
  upsert: ChainMethod<OfflineQueryBuilder>;
  delete: ChainMethod<OfflineQueryBuilder>;
  eq: ChainMethod<OfflineQueryBuilder>;
  neq: ChainMethod<OfflineQueryBuilder>;
  gt: ChainMethod<OfflineQueryBuilder>;
  gte: ChainMethod<OfflineQueryBuilder>;
  lt: ChainMethod<OfflineQueryBuilder>;
  lte: ChainMethod<OfflineQueryBuilder>;
  ilike: ChainMethod<OfflineQueryBuilder>;
  like: ChainMethod<OfflineQueryBuilder>;
  in: ChainMethod<OfflineQueryBuilder>;
  is: ChainMethod<OfflineQueryBuilder>;
  or: ChainMethod<OfflineQueryBuilder>;
  order: ChainMethod<OfflineQueryBuilder>;
  limit: ChainMethod<OfflineQueryBuilder>;
  range: ChainMethod<OfflineQueryBuilder>;
  single: () => OfflineSingleBuilder;
  maybeSingle: () => OfflineSingleBuilder;
}

function createOfflineQueryBuilder(single = false): any {
  const result = {
    data: single ? null : [],
    error: OFFLINE_ERROR,
    count: 0,
  };

  const handler: ProxyHandler<any> = {
    get(_target, prop) {
      if (prop === 'then') {
        return (onFulfilled: (value: any) => any, onRejected?: (reason: any) => any) =>
          Promise.resolve(result).then(onFulfilled, onRejected);
      }
      if (prop === 'single' || prop === 'maybeSingle') {
        return () => createOfflineQueryBuilder(true);
      }
      return () => createOfflineQueryBuilder(single);
    },
  };

  return new Proxy({}, handler);
}

export interface OfflineClient {
  from: (_table: string) => OfflineQueryBuilder;
  rpc: (_fn: string, _params?: Record<string, any>) => Promise<OfflineQueryResult<null>>;
  storage: {
    from: (_bucket: string) => {
      upload: (..._args: any[]) => Promise<OfflineQueryResult<null>>;
      remove: (..._args: any[]) => Promise<OfflineQueryResult<null>>;
      getPublicUrl: (_path: string) => { data: { publicUrl: string } };
    };
  };
  auth: {
    getSession: () => Promise<{ data: { session: any | null }; error: null }>;
    getUser: () => Promise<{ data: { user: any | null }; error: null }>;
    signInWithPassword: (..._args: any[]) => Promise<{ data: { session: null; user: null }; error: { message: string } }>;
    signOut: () => Promise<{ error: null }>;
    onAuthStateChange: (
      _callback: (event: string, session: any | null) => void
    ) => { data: { subscription: { unsubscribe: () => void } } };
  };
}

export function createOfflineClient(): OfflineClient {
  return {
    from: () => createOfflineQueryBuilder(false),
    rpc: async () => ({ data: null, error: OFFLINE_ERROR, count: 0 }),
    storage: {
      from: () => ({
        upload: async () => ({ data: null, error: OFFLINE_ERROR, count: 0 }),
        remove: async () => ({ data: null, error: OFFLINE_ERROR, count: 0 }),
        getPublicUrl: () => ({ data: { publicUrl: '' } }),
      }),
    },
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: null }, error: null }),
      signInWithPassword: async () => ({ data: { session: null, user: null }, error: OFFLINE_ERROR }),
      signOut: async () => ({ error: null }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } },
      }),
    },
  };
}
