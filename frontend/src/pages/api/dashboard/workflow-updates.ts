import type { APIRoute } from 'astro';
import { apiFetch, type ApiEnvelope } from '../../../lib/api';
import {
  workflowBillSnapshot,
  workflowOrderSnapshot,
  workflowTableSnapshot,
} from '../../../lib/order-workflow-data';
import type {
  Order,
  FinancialReportSummary,
  RestaurantTable,
  TableBillEligibleOrder,
  TableBillSummary,
} from '../../../lib/types';

const restaurantIdPattern = /^[A-Za-z0-9-]{1,64}$/;
const orderStatuses = new Set([
  'placed',
  'confirmed',
  'preparing',
  'ready',
  'served',
  'completed',
  'rejected',
  'cancelled',
]);

function jsonNoStore(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function apiFailure<T>(status: number, body: ApiEnvelope<T>, fallback: string): Response {
  return jsonNoStore(
    { message: body.errors?.[0]?.message || fallback },
    status >= 400 ? status : 502,
  );
}

function paginationParams(url: URL, cursorKey = 'cursor'): URLSearchParams | null {
  const rawPerPage = url.searchParams.get('per_page');
  const parsedPerPage = rawPerPage === null ? 20 : Number(rawPerPage);
  if (!Number.isInteger(parsedPerPage) || parsedPerPage < 1) return null;

  const params = new URLSearchParams({ per_page: String(Math.min(parsedPerPage, 100)) });
  const cursor = url.searchParams.get(cursorKey)?.trim() ?? '';
  if (cursor.length > 1024) return null;
  if (cursor) params.set('cursor', cursor);

  return params;
}

export const GET: APIRoute = async ({ cookies, url }) => {
  const restaurantId = url.searchParams.get('restaurant')?.trim() ?? '';
  const resource = url.searchParams.get('resource')?.trim() ?? '';
  if (!restaurantId || !restaurantIdPattern.test(restaurantId)) {
    return jsonNoStore({ message: 'A valid restaurant is required.' }, 400);
  }

  const pagination = paginationParams(url);
  if (!pagination) return jsonNoStore({ message: 'Invalid pagination request.' }, 400);

  try {
    if (resource === 'reports') {
      const requestedRange = url.searchParams.get('range_days') ?? '7';
      if (!['7', '30', '90'].includes(requestedRange)) {
        return jsonNoStore({ message: 'Invalid report range.' }, 400);
      }

      const { status, body } = await apiFetch<FinancialReportSummary>(
        cookies,
        `/restaurants/${encodeURIComponent(restaurantId)}/reports/financial-summary?range_days=${requestedRange}`,
      );
      if (status < 200 || status >= 300 || !body.data) {
        return apiFailure(status, body, 'Could not refresh financial report.');
      }

      return jsonNoStore({
        snapshot: JSON.stringify(body.data),
        orders: [],
      });
    }

    if (resource === 'tables') {
      const { status, body } = await apiFetch<RestaurantTable[]>(
        cookies,
        `/restaurants/${encodeURIComponent(restaurantId)}/tables?${pagination.toString()}`,
      );
      if (status < 200 || status >= 300 || !Array.isArray(body.data)) {
        return apiFailure(status, body, 'Could not refresh table status.');
      }

      return jsonNoStore({
        snapshot: workflowTableSnapshot(body.data),
        orders: [],
      });
    }

    if (resource === 'bills') {
      const tableId = url.searchParams.get('table_id')?.trim() ?? '';
      if (tableId && !restaurantIdPattern.test(tableId)) {
        return jsonNoStore({ message: 'A valid table is required.' }, 400);
      }

      const params = new URLSearchParams(pagination);
      if (tableId) params.set('table_id', tableId);
      const { status, body } = await apiFetch<TableBillSummary[]>(
        cookies,
        `/restaurants/${encodeURIComponent(restaurantId)}/table-bills?${params.toString()}`,
      );
      if (status < 200 || status >= 300 || !Array.isArray(body.data)) {
        return apiFailure(status, body, 'Could not refresh bills.');
      }

      let eligibleOrders: TableBillEligibleOrder[] = [];
      if (tableId) {
        const eligiblePagination = paginationParams(url, 'orders_cursor');
        if (!eligiblePagination) {
          return jsonNoStore({ message: 'Invalid eligible-order pagination request.' }, 400);
        }
        eligiblePagination.set('table_id', tableId);
        const eligibleResult = await apiFetch<TableBillEligibleOrder[]>(
          cookies,
          `/restaurants/${encodeURIComponent(restaurantId)}/table-bills/eligible-orders?${eligiblePagination.toString()}`,
        );
        if (
          eligibleResult.status < 200
          || eligibleResult.status >= 300
          || !Array.isArray(eligibleResult.body.data)
        ) {
          return apiFailure(eligibleResult.status, eligibleResult.body, 'Could not refresh eligible orders.');
        }
        eligibleOrders = eligibleResult.body.data;
      }

      return jsonNoStore({
        snapshot: workflowBillSnapshot(body.data, eligibleOrders),
        orders: [],
      });
    }

    if (resource === 'order') {
      const orderId = url.searchParams.get('order')?.trim() ?? '';
      if (!orderId || !restaurantIdPattern.test(orderId)) {
        return jsonNoStore({ message: 'A valid order is required.' }, 400);
      }
      const { status, body } = await apiFetch<Order>(
        cookies,
        `/restaurants/${encodeURIComponent(restaurantId)}/orders/${encodeURIComponent(orderId)}`,
      );
      if (status < 200 || status >= 300 || !body.data) {
        return apiFailure(status, body, 'Could not refresh order status.');
      }

      return jsonNoStore({
        snapshot: workflowOrderSnapshot([body.data]),
        orders: [{ id: body.data.id, status: body.data.status }],
      });
    }

    if (resource !== 'orders') {
      return jsonNoStore({ message: 'Invalid workflow view.' }, 400);
    }

    const statusFilter = url.searchParams.get('status')?.trim() ?? '';
    if (statusFilter && !orderStatuses.has(statusFilter)) {
      return jsonNoStore({ message: 'Invalid order status filter.' }, 400);
    }
    const typeFilter = url.searchParams.get('type')?.trim() ?? '';
    if (typeFilter && typeFilter !== 'dine_in' && typeFilter !== 'takeaway') {
      return jsonNoStore({ message: 'Invalid order type filter.' }, 400);
    }

    const params = new URLSearchParams(pagination);
    if (statusFilter) params.set('status', statusFilter);
    if (typeFilter) params.set('type', typeFilter);
    const search = url.searchParams.get('q')?.trim().slice(0, 100) ?? '';
    if (search) params.set('q', search);
    const { status, body } = await apiFetch<Order[]>(
      cookies,
      `/restaurants/${encodeURIComponent(restaurantId)}/orders?${params.toString()}`,
    );
    if (status < 200 || status >= 300 || !Array.isArray(body.data)) {
      return apiFailure(status, body, 'Could not refresh orders.');
    }

    return jsonNoStore({
      snapshot: workflowOrderSnapshot(body.data),
      orders: body.data.map((order) => ({ id: order.id, status: order.status })),
    });
  } catch {
    return jsonNoStore({ message: 'Could not refresh order workflow.' }, 502);
  }
};
