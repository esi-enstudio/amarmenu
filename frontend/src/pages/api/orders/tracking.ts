import type { APIRoute } from 'astro';
import { publicApiFetch } from '../../../lib/api';
import { workflowPublicOrderSnapshot } from '../../../lib/order-workflow-data';
import { applySensitiveResponseHeaders } from '../../../lib/security-headers';
import type { PublicOrderTracking } from '../../../lib/types';

const orderNumberPattern = /^[A-Za-z0-9-]{1,64}$/;
const trackingTokenPattern = /^[A-Za-z0-9]{64}$/;

function jsonNoStore(data: unknown, status = 200): Response {
  const response = new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
  applySensitiveResponseHeaders(response.headers);

  return response;
}

export const GET: APIRoute = async ({ url }) => {
  const orderNumber = url.searchParams.get('number')?.trim() ?? '';
  const token = url.searchParams.get('token') ?? '';
  if (!orderNumberPattern.test(orderNumber) || !trackingTokenPattern.test(token)) {
    return jsonNoStore({ message: 'A valid order tracking link is required.' }, 400);
  }

  try {
    const { status, body } = await publicApiFetch<PublicOrderTracking>(
      `/public/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`,
    );
    if (status < 200 || status >= 300 || !body.data) {
      return jsonNoStore({ message: 'Could not refresh order tracking.' }, status >= 400 ? status : 502);
    }

    return jsonNoStore({ snapshot: workflowPublicOrderSnapshot(body.data) });
  } catch {
    return jsonNoStore({ message: 'Could not refresh order tracking.' }, 502);
  }
};
