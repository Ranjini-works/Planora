import "server-only";

import { sendNotification, WebPushError } from "web-push";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";

export interface PushPayload {
  title: string;
  body?: string | null;
  url?: string | null;
  tag?: string;
}

export function webPushConfigured(): boolean {
  return !!(publicEnv.vapidPublicKey && serverEnv.vapidPrivateKey && serverEnv.vapidSubject);
}

/** Sends one Web Push message. Returns the HTTP status (410/404 mean the subscription is gone). */
export async function sendWebPush(sub: { endpoint: string; p256dh: string; auth: string }, payload: PushPayload): Promise<{ ok: boolean; status: number }> {
  try {
    const res = await sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      {
        TTL: 60 * 60 * 6,
        urgency: "normal",
        vapidDetails: { subject: serverEnv.vapidSubject, publicKey: publicEnv.vapidPublicKey, privateKey: serverEnv.vapidPrivateKey },
      },
    );
    return { ok: true, status: res.statusCode };
  } catch (err) {
    if (err instanceof WebPushError) return { ok: false, status: err.statusCode };
    return { ok: false, status: 0 };
  }
}

/** Sends to the Expo push service (native iOS app). Tokens look like ExponentPushToken[...]. */
export async function sendExpoPush(tokens: string[], payload: PushPayload): Promise<{ token: string; ok: boolean; gone: boolean }[]> {
  if (!tokens.length) return [];
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(tokens.map((to) => ({ to, title: payload.title, body: payload.body ?? undefined, data: { url: payload.url ?? "/" }, sound: "default" }))),
  });
  if (!res.ok) return tokens.map((token) => ({ token, ok: false, gone: false }));
  const json = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
  return tokens.map((token, i) => {
    const r = json.data?.[i];
    return { token, ok: r?.status === "ok", gone: r?.details?.error === "DeviceNotRegistered" };
  });
}
