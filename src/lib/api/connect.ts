import "server-only";
import type { Ask, Connection, ConnectSettings } from "../connect";
import { ApiError, callBackend } from "./backend";
import { getSession } from "./queries";
import { getVisitor } from "./visitor";

export const getConnections = async (): Promise<Connection[]> => callBackend("/connect", { session: await getSession() });
export const getConnectSettings = async (): Promise<ConnectSettings> => callBackend("/admin/settings/connect", { session: await getSession() });

/** 是谁想连上。号码不对、放得太久的，返回 null。没登录也能看，但看不到电脑的名字和地址。 */
export async function getAsk(ask: string): Promise<Ask | null> {
  const [session, visitor] = await Promise.all([getSession(), getVisitor()]);
  try {
    return await callBackend<Ask>(`/connect/ask/${encodeURIComponent(ask)}`, { session, visitor });
  } catch (error) {
    if (error instanceof ApiError && error.code) return null;
    throw error;
  }
}
