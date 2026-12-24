export type WorkflowPollScheduler = (
  callback: () => void,
  delayMs: number,
) => () => void;

export type WorkflowPollerOptions = {
  intervalMs?: number;
  maxIntervalMs?: number;
  isVisible?: () => boolean;
  onError?: (error: unknown, retryDelayMs: number) => void;
  schedule?: WorkflowPollScheduler;
};

const soundPreferenceKey = 'amarmenu-order-sound-alerts';

function scheduleTimeout(callback: () => void, delayMs: number): () => void {
  const timeout = setTimeout(callback, delayMs);
  return () => clearTimeout(timeout);
}

export function workflowRetryDelay(
  intervalMs: number,
  maxIntervalMs: number,
  failures: number,
): number {
  const interval = Math.max(1, intervalMs);
  const maximum = Math.max(interval, maxIntervalMs);
  if (failures <= 0) return interval;

  return Math.min(interval * 2 ** failures, maximum);
}

export function createWorkflowPoller<T>(
  fetcher: () => Promise<T>,
  onData: (data: T) => void,
  options: WorkflowPollerOptions = {},
): {
  start: () => void;
  stop: () => void;
  pollNow: () => Promise<void>;
} {
  const intervalMs = Math.max(1, options.intervalMs ?? 5_000);
  const maxIntervalMs = Math.max(intervalMs, options.maxIntervalMs ?? 30_000);
  const isVisible = options.isVisible ?? (() => typeof document === 'undefined' || !document.hidden);
  const schedule = options.schedule ?? scheduleTimeout;
  let active = false;
  let failures = 0;
  let cancelScheduledPoll: (() => void) | null = null;
  let inFlight: Promise<void> | null = null;

  const scheduleNext = (delayMs: number): void => {
    cancelScheduledPoll?.();
    cancelScheduledPoll = schedule(() => {
      cancelScheduledPoll = null;
      void pollNow();
    }, delayMs);
  };

  const pollNow = (): Promise<void> => {
    if (inFlight) return inFlight;

    let nextDelayMs = intervalMs;
    const request = (async (): Promise<void> => {
      try {
        if (isVisible()) {
          const data = await fetcher();
          failures = 0;
          onData(data);
        }
      } catch (error) {
        failures += 1;
        nextDelayMs = workflowRetryDelay(intervalMs, maxIntervalMs, failures);
        options.onError?.(error, nextDelayMs);
      } finally {
        inFlight = null;
        if (active) scheduleNext(nextDelayMs);
      }
    })();

    inFlight = request;
    return request;
  };

  return {
    start(): void {
      if (active) return;
      active = true;
      scheduleNext(0);
    },
    stop(): void {
      active = false;
      cancelScheduledPoll?.();
      cancelScheduledPoll = null;
    },
    pollNow,
  };
}

export function createEventDeduper(
  initialIds: readonly string[] = [],
  maxEntries: number | null = 256,
): { remember: (eventId: string) => boolean } {
  const seenIds = new Set(initialIds.filter(Boolean));
  const limit = maxEntries === null ? null : Math.max(1, maxEntries);

  return {
    remember(eventId: string): boolean {
      if (!eventId || seenIds.has(eventId)) return false;
      seenIds.add(eventId);
      if (limit !== null && seenIds.size > limit) {
        const oldestId = seenIds.values().next().value;
        if (oldestId !== undefined) seenIds.delete(oldestId);
      }

      return true;
    },
  };
}

export function shouldPlayWorkflowAlert(
  enabled: boolean,
  eventId: string,
  deduper: { remember: (id: string) => boolean },
): boolean {
  const isNewEvent = deduper.remember(eventId);
  return enabled && isNewEvent;
}

export function readSoundAlertsEnabled(storage: Pick<Storage, 'getItem'>): boolean {
  return storage.getItem(soundPreferenceKey) === 'enabled';
}

export function writeSoundAlertsEnabled(
  storage: Pick<Storage, 'setItem'>,
  enabled: boolean,
): void {
  storage.setItem(soundPreferenceKey, enabled ? 'enabled' : 'disabled');
}
