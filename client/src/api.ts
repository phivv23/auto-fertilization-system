import type { DashboardData, PlantType } from './types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errorBody?.error || `API lỗi ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function getDashboard() {
  return request<DashboardData>('/api/dashboard');
}

export function postControl(path: string, body?: unknown) {
  return request<DashboardData>(path, {
    method: 'POST',
    body: body ? JSON.stringify(body) : '{}'
  });
}

export function updateZone(zoneId: number, body: { name?: string; plantTypeId?: number }) {
  return request<DashboardData>(`/api/zones/${zoneId}`, {
    method: 'PUT',
    body: JSON.stringify(body)
  });
}

export function updatePlantType(plantTypeId: number, body: Partial<PlantType>) {
  return request<PlantType>(`/api/plant-types/${plantTypeId}`, {
    method: 'PUT',
    body: JSON.stringify(body)
  });
}
