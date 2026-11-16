"use server";

import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { createUser, authenticate } from "@/lib/users";
import { createUserSession, destroyUserSession } from "@/lib/user-auth";
import { getLocale } from "next-intl/server";
import { onUserSignedUp } from "@/lib/automations";

export type AuthState = { error: string | null };

const MIN_PASSWORD = 8;

export async function signInAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "required" };

  const user = await authenticate(email, password);
  if (!user) return { error: "invalidCredentials" };

  await createUserSession(user);
  redirect("/account");
}

export async function signUpAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!name || !email || !password) return { error: "required" };
  if (!email.includes("@")) return { error: "invalidEmail" };
  if (password.length < MIN_PASSWORD) return { error: "passwordShort" };

  const marketingOptIn = formData.get("marketingOptIn") === "on";
  const locale = await getLocale().catch(() => "en");

  let user;
  try {
    user = await createUser({ name, email, password, marketingOptIn, locale });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "emailExists" };
    }
    return { error: "generic" };
  }

  await createUserSession(user);
  // Welcome email (logged as skipped when no email provider is configured).
  await onUserSignedUp({ id: user.id, email: user.email, name, locale });
  redirect("/account");
}

export async function signOutAction() {
  await destroyUserSession();
  redirect("/account/login");
}
