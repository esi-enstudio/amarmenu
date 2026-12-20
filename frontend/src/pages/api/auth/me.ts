import type { APIRoute } from 'astro';
import { apiFetch, jsonResponse } from '../../../lib/api';

export const GET: APIRoute = async ({ cookies }) => {
  const { status, body } = await apiFetch(cookies, '/auth/me');
  return jsonResponse(body, status);
};
