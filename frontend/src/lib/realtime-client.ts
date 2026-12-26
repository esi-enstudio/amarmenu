import type Echo from 'laravel-echo';
import type { EchoOptions } from 'laravel-echo';
import type { ChannelAuthorizationHandler, UserAuthenticationHandler } from 'pusher-js';
import { createEventDeduper } from './workflow-polling.ts';

export type RealtimeAudience = 'orders' | 'kitchen' | 'serving' | 'bills' | 'tables' | 'reports';
export type RealtimeStatus = 'disabled' | 'connecting' | 'connected' | 'unavailable' | 'authorization_failed';

export type RealtimeHintEvent = {
  event_id: string;
  schema_version: 1;
};

export type RealtimeClientConfig = {
  key: string;
  host: string;
  wsPort: number;
  wssPort: number;
  forceTLS: boolean;
};

type EchoInstance = Echo<'reverb'>;
type EchoOptionsForReverb = EchoOptions<'reverb'>;
type EchoFactory = (options: EchoOptionsForReverb) => EchoInstance;

type RealtimeClientOptions = {
  enabled: boolean;
  config: RealtimeClientConfig;
  onStatus?: (status: RealtimeStatus) => void;
  loadEcho?: () => Promise<EchoFactory>;
  fetcher?: typeof fetch;
};

const audiences = new Set<RealtimeAudience>(['orders', 'kitchen', 'serving', 'bills', 'tables', 'reports']);
const eventIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseRealtimeHintEvent(value: unknown): RealtimeHintEvent | null {
  if (
    !isRecord(value)
    || Object.keys(value).length !== 2
    || typeof value.event_id !== 'string'
    || !eventIdPattern.test(value.event_id)
    || value.schema_version !== 1
  ) {
    return null;
  }

  return {
    event_id: value.event_id,
    schema_version: 1,
  };
}

function isChannelAuthData(value: unknown): value is { auth: string } {
  return isRecord(value) && typeof value.auth === 'string';
}

function isUserAuthData(value: unknown): value is { auth: string; user_data: string } {
  return isRecord(value) && typeof value.auth === 'string' && typeof value.user_data === 'string';
}

async function requestAuthorization<T>(
  fetcher: typeof fetch,
  endpoint: string,
  payload: Record<string, string>,
  isValid: (value: unknown) => value is T,
): Promise<T> {
  const response = await fetcher(endpoint, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    credentials: 'same-origin',
    cache: 'no-store',
  });

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error('Realtime authorization failed.');
  }

  if (!response.ok || !isValid(result)) {
    throw new Error('Realtime authorization failed.');
  }

  return result;
}

async function loadDefaultEcho(): Promise<EchoFactory> {
  const [echoModule, pusherModule] = await Promise.all([
    import('laravel-echo'),
    import('pusher-js'),
  ]);
  const EchoConstructor = echoModule.default;
  const PusherConstructor = pusherModule.default;

  return (options) => new EchoConstructor({ ...options, Pusher: PusherConstructor });
}

export function createRealtimeClient(options: RealtimeClientOptions): {
  subscribe: (
    restaurantId: string,
    audience: RealtimeAudience,
    onEvent: (event: RealtimeHintEvent) => void,
  ) => Promise<void>;
  disconnect: () => void;
} {
  const fetcher = options.fetcher ?? fetch;
  const deduper = createEventDeduper();
  let echo: EchoInstance | null = null;
  let channelName: string | null = null;
  let generation = 0;

  const setStatus = (status: RealtimeStatus): void => {
    options.onStatus?.(status);
  };

  const disconnect = (): void => {
    generation += 1;
    if (echo && channelName) {
      echo.leave(channelName);
    }
    echo?.disconnect();
    echo = null;
    channelName = null;
  };

  const requestFailure = (currentGeneration: number): void => {
    if (generation !== currentGeneration) return;
    disconnect();
    setStatus('authorization_failed');
  };

  const subscribe = async (
    restaurantId: string,
    audience: RealtimeAudience,
    onEvent: (event: RealtimeHintEvent) => void,
  ): Promise<void> => {
    disconnect();

    if (!options.enabled) {
      setStatus('disabled');
      return;
    }

    if (
      !eventIdPattern.test(restaurantId)
      || !audiences.has(audience)
      || !options.config.key
      || !options.config.host
      || !Number.isInteger(options.config.wsPort)
      || options.config.wsPort < 1
      || options.config.wsPort > 65_535
      || !Number.isInteger(options.config.wssPort)
      || options.config.wssPort < 1
      || options.config.wssPort > 65_535
    ) {
      setStatus('unavailable');
      return;
    }

    const currentGeneration = generation;
    const channel = `restaurants.${restaurantId}.${audience}`;
    setStatus('connecting');

    const channelAuthorization: ChannelAuthorizationHandler = (params, callback): void => {
      void requestAuthorization(
        fetcher,
        '/api/realtime/auth',
        { socket_id: params.socketId, channel_name: params.channelName },
        isChannelAuthData,
      )
        .then((data) => callback(null, data))
        .catch(() => callback(new Error('Realtime authorization failed.'), null));
    };
    const userAuthentication: UserAuthenticationHandler = (params, callback): void => {
      void requestAuthorization(
        fetcher,
        '/api/realtime/user-auth',
        { socket_id: params.socketId },
        isUserAuthData,
      )
        .then((data) => callback(null, data))
        .catch(() => callback(new Error('Realtime authorization failed.'), null));
    };

    const echoOptions: EchoOptionsForReverb = {
      broadcaster: 'reverb',
      cluster: 'mt1',
      key: options.config.key,
      wsHost: options.config.host,
      wsPort: options.config.wsPort,
      wssPort: options.config.wssPort,
      forceTLS: options.config.forceTLS,
      enabledTransports: ['ws', 'wss'],
      channelAuthorization: { customHandler: channelAuthorization },
      userAuthentication: {
        endpoint: '/api/realtime/user-auth',
        headers: {},
        customHandler: userAuthentication,
      },
    };

    try {
      const factory = await (options.loadEcho ?? loadDefaultEcho)();
      if (generation !== currentGeneration) return;

      const connection = factory(echoOptions);
      echo = connection;
      channelName = channel;

      connection.private(channel)
        .listen('.realtime.hint', (value: unknown) => {
          const event = parseRealtimeHintEvent(value);
          if (event && deduper.remember(event.event_id)) onEvent(event);
        })
        .error(() => requestFailure(currentGeneration));

      connection.connector.pusher.connection.bind('state_change', ({ current }: { current: string }) => {
        if (generation !== currentGeneration) return;
        if (current === 'connected') {
          setStatus('connected');
        } else if (current === 'connecting' || current === 'initialized') {
          setStatus('connecting');
        } else {
          setStatus('unavailable');
        }
      });

      connection.connector.pusher.connection.bind('message', (event: { event: string }) => {
        if (event.event === 'pusher:error') requestFailure(currentGeneration);
      });

      connection.connector.pusher.user.bind('pusher:signin_error', () => {
        requestFailure(currentGeneration);
      });
    } catch {
      if (generation === currentGeneration) {
        disconnect();
        setStatus('unavailable');
      }
    }
  };

  return { subscribe, disconnect };
}
