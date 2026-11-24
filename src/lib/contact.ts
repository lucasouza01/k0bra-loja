import "server-only";
import type { ContactMessage } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";

const clip = (v: string, n: number) => v.trim().slice(0, n);

/** Save a contact-form submission. Lightly validated; returns ok/invalid. */
export async function createContactMessage(input: {
  name: string;
  email: string;
  phone?: string | null;
  message: string;
}): Promise<{ ok: boolean }> {
  await ensureSchema();
  const name = clip(input.name ?? "", 120);
  const email = clip(input.email ?? "", 160).toLowerCase();
  const phone = input.phone ? clip(input.phone, 40) : null;
  const message = clip(input.message ?? "", 4000);
  if (!email.includes("@") || !message) return { ok: false };
  await prisma.contactMessage.create({ data: { name: name || "—", email, phone, message } });
  return { ok: true };
}

export async function listContactMessages(): Promise<ContactMessage[]> {
  await ensureSchema();
  return prisma.contactMessage.findMany({ orderBy: [{ handled: "asc" }, { createdAt: "desc" }], take: 200 });
}

export async function countUnhandledMessages(): Promise<number> {
  await ensureSchema();
  try {
    return await prisma.contactMessage.count({ where: { handled: false } });
  } catch {
    return 0;
  }
}

export async function setMessageHandled(id: string, handled: boolean) {
  await ensureSchema();
  return prisma.contactMessage.update({ where: { id }, data: { handled } });
}

export async function deleteContactMessage(id: string) {
  await ensureSchema();
  return prisma.contactMessage.delete({ where: { id } });
}
