import "server-only";
import { API_BASE } from "./backend";
import { limitTime } from "./time-limit";

type Operation = { summary: string; "x-scope"?: string };
export type Endpoint = { method: string; path: string; summary: string; scope: string | null };

/** 开放接口的清单，从后端的 OpenAPI 描述里来，页面不用另外抄一份。取不到时是空的。 */
export async function getEndpoints(): Promise<Endpoint[]> {
  const limit = limitTime(10_000);
  try {
    const response = await fetch(`${API_BASE}/open/v1/openapi.json`, { next: { revalidate: 300 }, signal: limit.signal });
    if (!response.ok) return [];
    const { paths } = (await response.json()) as { paths: Record<string, Record<string, Operation>> };
    return Object.entries(paths).flatMap(([path, operations]) => Object.entries(operations)
      .filter(([method]) => ["get", "post", "put", "delete"].includes(method))
      .map(([method, operation]) => ({ method: method.toUpperCase(), path, summary: operation.summary, scope: operation["x-scope"] ?? null })));
  } catch (error) {
    if (error instanceof Error && "digest" in error) throw error;
    return [];
  } finally {
    limit.done();
  }
}
