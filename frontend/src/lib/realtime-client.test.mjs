import assert from 'node:assert/strict';
import test from 'node:test';

const realtime = await import('./realtime-client.ts').catch(() => null);

function uuid(index) {
  return `00000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;
}

function createEchoDouble() {
  const channelHandlers = new Map();
  const channelErrorHandlers = new Map();
  const connectionHandlers = new Map();
  const userHandlers = new Map();
  const leftChannels = [];
  const joinedChannels = [];
  const subscriptionOrder = [];
  let channelName = null;
  let eventName = null;
  let disconnectCount = 0;

  const echo = {
    private(name) {
      channelName = name;
      subscriptionOrder.push(`private:${name}`);
      return {
        listen(name, callback) {
          eventName = name;
          channelHandlers.set(name, callback);
          return this;
        },
        error(callback) {
          channelErrorHandlers.set(channelName, callback);
          return this;
        },
      };
    },
    join(name) {
      joinedChannels.push(name);
      subscriptionOrder.push(`join:${name}`);
      return {
        here(callback) {
          subscriptionOrder.push(`here:${name}`);
          callback([]);
          return this;
        },
        error(callback) {
          channelErrorHandlers.set(name, callback);
          return this;
        },
      };
    },
    leave(name) {
      leftChannels.push(name);
    },
    disconnect() {
      disconnectCount += 1;
    },
    connector: {
      pusher: {
        connection: {
          bind(name, callback) {
            connectionHandlers.set(name, callback);
          },
        },
        user: {
          bind(name, callback) {
            userHandlers.set(name, callback);
          },
        },
      },
    },
  };

  return {
    echo,
    channelHandlers,
    channelErrorHandlers,
    connectionHandlers,
    userHandlers,
    leftChannels,
    joinedChannels,
    subscriptionOrder,
    get channelName() {
      return channelName;
    },
    get eventName() {
      return eventName;
    },
    get disconnectCount() {
      return disconnectCount;
    },
  };
}

test('only accepts generic schema-version-one realtime hint envelopes', () => {
  assert.ok(realtime, 'realtime client module is missing');

  assert.deepEqual(
    realtime.parseRealtimeHintEvent({ event_id: uuid(1), schema_version: 1 }),
    { event_id: uuid(1), schema_version: 1 },
  );
  assert.equal(realtime.parseRealtimeHintEvent({ event_id: 'not-a-uuid', schema_version: 1 }), null);
  assert.equal(realtime.parseRealtimeHintEvent({ event_id: uuid(1), schema_version: 2 }), null);
  assert.equal(
    realtime.parseRealtimeHintEvent({ event_id: uuid(1), schema_version: 1, total: '651.00' }),
    null,
  );
});

test('staff subscriptions deduplicate hints, use the authorized channel, and disconnect cleanly', async () => {
  assert.ok(realtime, 'realtime client module is missing');
  const echoDouble = createEchoDouble();
  const received = [];
  const statuses = [];
  const client = realtime.createRealtimeClient({
    enabled: true,
    userId: uuid(99),
    config: {
      key: 'public-key',
      host: 'localhost',
      wsPort: 8080,
      wssPort: 8443,
      forceTLS: false,
    },
    loadEcho: async () => () => echoDouble.echo,
    onStatus: (status) => statuses.push(status),
  });

  await client.subscribe(uuid(10), 'orders', (event) => received.push(event));

  assert.equal(echoDouble.channelName, `restaurants.${uuid(10)}.orders`);
  assert.equal(echoDouble.eventName, '.realtime.hint');
  echoDouble.connectionHandlers.get('state_change')({ previous: 'initialized', current: 'connecting' });
  echoDouble.connectionHandlers.get('state_change')({ previous: 'connecting', current: 'connected' });
  echoDouble.connectionHandlers.get('state_change')({ previous: 'connected', current: 'disconnected' });
  echoDouble.connectionHandlers.get('state_change')({ previous: 'disconnected', current: 'connected' });
  echoDouble.channelHandlers.get('.realtime.hint')({ event_id: uuid(12), schema_version: 1 });
  echoDouble.channelHandlers.get('.realtime.hint')({ event_id: uuid(11), schema_version: 1 });
  echoDouble.channelHandlers.get('.realtime.hint')({ event_id: uuid(12), schema_version: 1 });
  echoDouble.channelHandlers.get('.realtime.hint')({
    event_id: uuid(12),
    schema_version: 1,
    status: 'completed',
  });

  assert.deepEqual(received, [
    { event_id: uuid(12), schema_version: 1 },
    { event_id: uuid(11), schema_version: 1 },
  ]);
  assert.ok(statuses.includes('connecting'));
  assert.ok(statuses.includes('unavailable'));
  assert.equal(statuses.at(-1), 'connected');

  client.disconnect();

  assert.deepEqual(echoDouble.leftChannels, [
    `staff-sockets.${uuid(99)}`,
    `restaurants.${uuid(10)}.orders`,
  ]);
  assert.equal(echoDouble.disconnectCount, 1);
});

test('staff sockets join their own presence channel before restaurant subscriptions', async () => {
  assert.ok(realtime, 'realtime client module is missing');
  const userId = uuid(99);
  const echoDouble = createEchoDouble();
  const client = realtime.createRealtimeClient({
    enabled: true,
    userId,
    config: { key: 'public-key', host: 'localhost', wsPort: 8080, wssPort: 8443, forceTLS: false },
    loadEcho: async () => () => echoDouble.echo,
  });
  await client.subscribe(uuid(15), 'bills', () => {});

  assert.deepEqual(echoDouble.joinedChannels, [`staff-sockets.${userId}`]);
  assert.deepEqual(echoDouble.subscriptionOrder, [
    `join:staff-sockets.${userId}`,
    `here:staff-sockets.${userId}`,
    `private:restaurants.${uuid(15)}.bills`,
  ]);

  client.disconnect();
  assert.deepEqual(echoDouble.leftChannels, [
    `staff-sockets.${userId}`,
    `restaurants.${uuid(15)}.bills`,
  ]);
});

test('a Pusher protocol error disconnects the staff socket and reports authorization failure', async () => {
  assert.ok(realtime, 'realtime client module is missing');
  const echoDouble = createEchoDouble();
  const statuses = [];
  const client = realtime.createRealtimeClient({
    enabled: true,
    userId: uuid(99),
    config: { key: 'public-key', host: 'localhost', wsPort: 8080, wssPort: 8443, forceTLS: false },
    loadEcho: async () => () => echoDouble.echo,
    onStatus: (status) => statuses.push(status),
  });
  await client.subscribe(uuid(17), 'kitchen', () => {});

  echoDouble.connectionHandlers.get('message')?.({ event: 'pusher:error', data: { code: 4200 } });

  assert.equal(echoDouble.disconnectCount, 1);
  assert.ok(statuses.includes('authorization_failed'));
});

test('presence and staff channel signing use the fixed same-origin BFF endpoint', async () => {
  assert.ok(realtime, 'realtime client module is missing');
  const echoDouble = createEchoDouble();
  const requests = [];
  let echoOptions;
  const client = realtime.createRealtimeClient({
    enabled: true,
    userId: uuid(16),
    config: { key: 'public-key', host: 'localhost', wsPort: 8080, wssPort: 8443, forceTLS: false },
    fetcher: async (input, init) => {
      requests.push([input, init]);
      return new Response(JSON.stringify({ auth: 'public-key:channel-signature' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
    loadEcho: async () => (options) => {
      echoOptions = options;
      return echoDouble.echo;
    },
  });
  await client.subscribe(uuid(16), 'orders', () => {});

  const presenceResult = await new Promise((resolve) => {
    echoOptions.channelAuthorization.customHandler(
      { socketId: '123.456', channelName: `presence-staff-sockets.${uuid(16)}` },
      (error, data) => resolve({ error, data }),
    );
  });
  const channelResult = await new Promise((resolve) => {
    echoOptions.channelAuthorization.customHandler(
      { socketId: '123.456', channelName: `private-restaurants.${uuid(16)}.orders` },
      (error, data) => resolve({ error, data }),
    );
  });

  assert.equal(echoOptions.userAuthentication, undefined);
  assert.deepEqual(presenceResult, { error: null, data: { auth: 'public-key:channel-signature' } });
  assert.deepEqual(channelResult, { error: null, data: { auth: 'public-key:channel-signature' } });
  assert.deepEqual(requests.map(([input, init]) => [input, JSON.parse(init.body)]), [
    ['/api/realtime/auth', {
      socket_id: '123.456',
      channel_name: `presence-staff-sockets.${uuid(16)}`,
    }],
    ['/api/realtime/auth', {
      socket_id: '123.456',
      channel_name: `private-restaurants.${uuid(16)}.orders`,
    }],
  ]);
  assert.ok(requests.every(([, init]) => init.credentials === 'same-origin' && init.cache === 'no-store'));
  client.disconnect();
});

test('a failed Echo import leaves the client in polling fallback without throwing', async () => {
  assert.ok(realtime, 'realtime client module is missing');
  const statuses = [];
  const client = realtime.createRealtimeClient({
    enabled: true,
    userId: uuid(99),
    config: { key: 'public-key', host: 'localhost', wsPort: 8080, wssPort: 8443, forceTLS: false },
    loadEcho: async () => {
      throw new TypeError('module unavailable');
    },
    onStatus: (status) => statuses.push(status),
  });

  await client.subscribe(uuid(20), 'kitchen', () => {});

  assert.ok(statuses.includes('unavailable'));
  client.disconnect();
});

test('disabled realtime does not load Echo or create a socket', async () => {
  assert.ok(realtime, 'realtime client module is missing');
  let loadCount = 0;
  const statuses = [];
  const client = realtime.createRealtimeClient({
    enabled: false,
    userId: uuid(99),
    config: { key: '', host: '', wsPort: 0, wssPort: 0, forceTLS: false },
    loadEcho: async () => {
      loadCount += 1;
      throw new Error('must not load when disabled');
    },
    onStatus: (status) => statuses.push(status),
  });

  await client.subscribe(uuid(30), 'tables', () => {});

  assert.equal(loadCount, 0);
  assert.ok(statuses.includes('disabled'));
});

test('switching tenants leaves the old channel and creates only the new subscription', async () => {
  assert.ok(realtime, 'realtime client module is missing');
  const firstEcho = createEchoDouble();
  const secondEcho = createEchoDouble();
  const instances = [firstEcho, secondEcho];
  const client = realtime.createRealtimeClient({
    enabled: true,
    userId: uuid(99),
    config: { key: 'public-key', host: 'localhost', wsPort: 8080, wssPort: 8443, forceTLS: false },
    loadEcho: async () => () => instances.shift().echo,
  });

  await client.subscribe(uuid(50), 'orders', () => {});
  await client.subscribe(uuid(51), 'orders', () => {});

  assert.deepEqual(firstEcho.leftChannels, [
    `staff-sockets.${uuid(99)}`,
    `restaurants.${uuid(50)}.orders`,
  ]);
  assert.equal(firstEcho.disconnectCount, 1);
  assert.equal(secondEcho.channelName, `restaurants.${uuid(51)}.orders`);
  client.disconnect();
});

test('a replay after the bounded event history evicts its oldest ID may trigger another read', async () => {
  assert.ok(realtime, 'realtime client module is missing');
  const echoDouble = createEchoDouble();
  const received = [];
  const client = realtime.createRealtimeClient({
    enabled: true,
    userId: uuid(99),
    config: { key: 'public-key', host: 'localhost', wsPort: 8080, wssPort: 8443, forceTLS: false },
    loadEcho: async () => () => echoDouble.echo,
  });
  await client.subscribe(uuid(40), 'orders', (event) => received.push(event));

  const emit = echoDouble.channelHandlers.get('.realtime.hint');
  for (let index = 0; index < 257; index += 1) {
    emit({ event_id: uuid(index + 100), schema_version: 1 });
  }
  emit({ event_id: uuid(100), schema_version: 1 });

  assert.equal(received.length, 258);
  client.disconnect();
});
