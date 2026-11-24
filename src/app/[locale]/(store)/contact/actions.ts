"use server";

import { createContactMessage } from "@/lib/contact";

/** Store a contact-form submission (read later in Admin → Customer Service). */
export async function submitContactAction(input: {
  name: string;
  email: string;
  phone?: string;
  message: string;
}): Promise<{ ok: boolean }> {
  return createContactMessage(input);
}
