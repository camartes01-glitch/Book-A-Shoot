/**
 * Feedback and problem reports. They are support tickets on our server: the team reads and
 * answers them in the admin panel, and the customer gets a notification for every reply.
 */
import { camartesFetch } from "./camartesClient";

export type SupportTicket = {
  ticket_id: string;
  category: string;
  subject: string;
  description: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type SupportMessage = {
  message_id: string;
  sender_type: "admin" | "user";
  message: string;
  created_at: string;
};

export async function createSupportTicket(input: { category: string; message: string }): Promise<void> {
  const message = input.message.trim();
  if (!message) throw new Error("Please write your message before sending.");
  const firstLine = message.replace(/\s+/g, " ");
  await camartesFetch(
    "/api/support/tickets",
    {
      method: "POST",
      body: JSON.stringify({
        category: input.category,
        subject: firstLine.length > 70 ? `${firstLine.slice(0, 67)}...` : firstLine,
        description: message,
        source: "book_a_shoot",
      }),
    },
    { requireAuth: true },
  );
}

export async function listSupportTickets(): Promise<SupportTicket[]> {
  const tickets = await camartesFetch<SupportTicket[]>("/api/support/tickets", {}, { requireAuth: true });
  return Array.isArray(tickets) ? tickets : [];
}

export async function getSupportTicket(ticketId: string): Promise<{ ticket: SupportTicket; messages: SupportMessage[] }> {
  return camartesFetch(`/api/support/tickets/${encodeURIComponent(ticketId)}`, {}, { requireAuth: true });
}

export async function sendSupportMessage(ticketId: string, message: string): Promise<void> {
  await camartesFetch(
    `/api/support/tickets/${encodeURIComponent(ticketId)}/messages`,
    { method: "POST", body: JSON.stringify({ message: message.trim() }) },
    { requireAuth: true },
  );
}
