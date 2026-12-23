/**
 * Safety tools for user-generated content (App Store guideline 1.2).
 *
 * Reporting: POST /api/reports files a ticket the team reads in the admin panel.
 * Blocking:
 *   - takes effect on this phone at once (the chat disappears and cannot be used), so it never waits on the network;
 *   - is saved on our server (POST /api/blocks), which also tells the team, and from then on the server stops
 *     delivering messages between the two people and hides the conversation;
 *   - is copied back from the server when the customer opens Messages, so a new phone shows the same blocks.
 * If the server cannot be reached, the block stays on the phone marked "not synced" and is sent again later.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { camartesFetch } from "@/src/services/camartesClient";

/** What the customer picks, and the reason code our server expects */
export type ReportReason = string;

export const REPORT_REASONS: { label: ReportReason; code: string }[] = [
  { label: "Abusive or threatening", code: "harassment" },
  { label: "Harassment or inappropriate behaviour", code: "harassment" },
  { label: "Spam or scam", code: "spam" },
  { label: "Offensive or inappropriate content", code: "offensive" },
  { label: "Other", code: "other" },
];

export type BlockedUser = { userId: string; name: string; blockedAt: string; synced?: boolean };

const BLOCKED_KEY = "bookashoot:blocked-users:v2";
const REMOVALS_KEY = "bookashoot:unblock-pending:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeBlocked(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify() {
  listeners.forEach((l) => {
    try {
      l();
    } catch {
      // ignore listener errors
    }
  });
}

const same = (a: string, b: string) => String(a).toLowerCase() === String(b).toLowerCase();

export async function getBlockedUsers(): Promise<BlockedUser[]> {
  try {
    const raw = await AsyncStorage.getItem(BLOCKED_KEY);
    const parsed = raw ? (JSON.parse(raw) as BlockedUser[]) : [];
    return Array.isArray(parsed) ? parsed.filter((b) => b && b.userId) : [];
  } catch {
    return [];
  }
}

export async function getBlockedIds(): Promise<Set<string>> {
  const list = await getBlockedUsers();
  return new Set(list.map((b) => String(b.userId).toLowerCase()));
}

export async function isUserBlocked(userId: string): Promise<boolean> {
  if (!userId) return false;
  return (await getBlockedIds()).has(String(userId).toLowerCase());
}

async function save(list: BlockedUser[]): Promise<void> {
  try {
    await AsyncStorage.setItem(BLOCKED_KEY, JSON.stringify(list));
  } catch {
    // storage failure: nothing more we can do on this phone
  }
}

async function getPendingRemovals(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(REMOVALS_KEY);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function setPendingRemovals(list: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(REMOVALS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

/** Sends a report to the team. Throws a readable message if it could not be sent. */
export async function reportContent(input: {
  userId: string;
  name?: string;
  reason: ReportReason;
  /** The message being reported, if it is a single message */
  message?: { id?: string | number; text: string };
  note?: string;
}): Promise<void> {
  const code = REPORT_REASONS.find((r) => r.label === input.reason)?.code ?? "other";
  const messageId = typeof input.message?.id === "string" && input.message.id.startsWith("msg_") ? input.message.id : "";
  // A message that is saved on our server is reported by its id, so we read what was really said.
  // Anything else is reported as the member, with the words attached.
  const details =
    [
      input.reason,
      input.message && !messageId ? `Message: "${input.message.text.slice(0, 500)}"` : "",
      input.note?.trim() ?? "",
    ]
      .filter(Boolean)
      .join(". ")
      .slice(0, 1000) || "Reported from chat";
  await camartesFetch(
    "/api/reports",
    {
      method: "POST",
      body: JSON.stringify(
        messageId
          ? { target_type: "message", content_id: messageId, reason: code, reported_user_id: input.userId, details }
          : { target_type: "member", reason: code, reported_user_id: input.userId, details },
      ),
    },
    { requireAuth: true },
  );
}

/**
 * Blocks a user on this phone at once, then saves the block on our server, which tells the team.
 * Never throws: the block stands even when the network does not.
 */
export async function blockUser(target: { userId: string; name?: string; reason?: ReportReason }): Promise<void> {
  const list = await getBlockedUsers();
  if (!list.some((b) => same(b.userId, target.userId))) {
    list.push({
      userId: String(target.userId),
      name: target.name || "User",
      blockedAt: new Date().toISOString(),
      synced: false,
    });
    await save(list);
  }
  await setPendingRemovals((await getPendingRemovals()).filter((id) => !same(id, target.userId)));
  notify();
  await pushBlock(target.userId, target.name, target.reason).catch(() => undefined);
}

async function pushBlock(userId: string, name?: string, reason?: string): Promise<void> {
  await camartesFetch(
    "/api/blocks",
    { method: "POST", body: JSON.stringify({ blocked_user_id: userId, blocked_name: name, reason }) },
    { requireAuth: true },
  );
  const list = await getBlockedUsers();
  await save(list.map((b) => (same(b.userId, userId) ? { ...b, synced: true } : b)));
}

export async function unblockUser(userId: string): Promise<void> {
  const list = (await getBlockedUsers()).filter((b) => !same(b.userId, userId));
  await save(list);
  notify();
  try {
    await camartesFetch(`/api/blocks/${encodeURIComponent(userId)}`, { method: "DELETE" }, { requireAuth: true });
  } catch {
    const pending = await getPendingRemovals();
    if (!pending.some((id) => same(id, userId))) await setPendingRemovals([...pending, userId]);
  }
}

/**
 * Brings the phone and the server back in step: sends blocks and unblocks that did not get through,
 * and copies the server's blocks onto this phone. Safe to call often; it quietly does nothing offline.
 */
export async function syncBlocks(): Promise<void> {
  try {
    // Unblocks that did not reach the server. Whatever the server lists below, these stay unblocked.
    const pendingRemovals = await getPendingRemovals();
    for (const id of pendingRemovals) {
      try {
        await camartesFetch(`/api/blocks/${encodeURIComponent(id)}`, { method: "DELETE" }, { requireAuth: true });
        await setPendingRemovals((await getPendingRemovals()).filter((x) => !same(x, id)));
      } catch {
        // try again next time
      }
    }
    for (const b of (await getBlockedUsers()).filter((x) => !x.synced)) {
      await pushBlock(b.userId, b.name).catch(() => undefined);
    }
    const remote = await camartesFetch<{ user_id: string; name?: string; blocked_at?: string }[]>(
      "/api/blocks",
      {},
      { requireAuth: true },
    );
    if (!Array.isArray(remote)) return;
    const local = await getBlockedUsers();
    let changed = false;
    for (const r of remote) {
      if (!r?.user_id || pendingRemovals.some((id) => same(id, r.user_id))) continue;
      if (!local.some((b) => same(b.userId, r.user_id))) {
        local.push({
          userId: String(r.user_id),
          name: r.name || "User",
          blockedAt: r.blocked_at || new Date().toISOString(),
          synced: true,
        });
        changed = true;
      }
    }
    // A block removed on another phone is removed here too (only blocks that had reached the server)
    const kept = local.filter(
      (b) => !b.synced || remote.some((r) => r?.user_id && same(r.user_id, b.userId)),
    );
    if (kept.length !== local.length) changed = true;
    if (changed) {
      await save(kept);
      notify();
    }
  } catch {
    // offline or signed out: nothing to sync right now
  }
}
