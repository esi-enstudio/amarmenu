import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import {
  isPusherSocketId,
  isSameOriginRequest,
  isStaffPrivateChannel,
  realtimeAuthResponse,
} from '../../../lib/realtime-auth';

declare const process: { env: Record<string, string | undefined> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const POST: APIRoute = async ({ request, cookies, url }) => {
  if (!isSameOriginRequest(request, url, process.env.APP_ORIGIN)) {
    return realtimeAuthResponse({
      data: null,
      meta: null,
      errors: [{ code: 'forbidden', message: 'A same-origin request is required.' }],
    }, 403);
  }

  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return realtimeAuthResponse({
      data: null,
      meta: null,
      errors: [{ code: 'unsupported_media_type', message: 'A JSON request is required.' }],
    }, 415);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      return realtimeAuthResponse({
        data: null,
        meta: null,
        errors: [{ code: 'invalid_request', message: 'The authentication request is invalid.' }],
      }, 400);
    }
    throw error;
  }

  if (
    !isRecord(payload)
    || Object.keys(payload).length !== 2
    || !isPusherSocketId(payload.socket_id)
    || !isStaffPrivateChannel(payload.channel_name)
  ) {
    return realtimeAuthResponse({
      data: null,
      meta: null,
      errors: [{ code: 'invalid_request', message: 'The authentication request is invalid.' }],
    }, 400);
  }

  try {
    const { status, body } = await apiFetch<unknown>(cookies, '/broadcasting/auth', {
      method: 'POST',
      body: JSON.stringify({
        socket_id: payload.socket_id,
        channel_name: payload.channel_name,
      }),
    });

    return realtimeAuthResponse(body, status);
  } catch (error) {
    if (error instanceof TypeError) {
      return realtimeAuthResponse({
        data: null,
        meta: null,
        errors: [{ code: 'upstream_unavailable', message: 'Realtime authorization is unavailable.' }],
      }, 502);
    }

    throw error;
  }
};
