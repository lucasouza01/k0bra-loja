import "server-only";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";

/** Editable site content (key/value), e.g. the hero image URL. */
export async function getSettings(): Promise<Record<string, string>> {
  try {
    await ensureSchema();
    const rows = await prisma.setting.findMany();
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    return {}; // tolerate a not-yet-migrated DB
  }
}

export async function getSetting(key: string): Promise<string | null> {
  const all = await getSettings();
  return all[key] ?? null;
}

/** Upsert several settings. An empty string clears (deletes) that key. */
export async function setSettings(entries: Record<string, string>): Promise<void> {
  await ensureSchema();
  for (const [key, value] of Object.entries(entries)) {
    if (value.trim() === "") {
      await prisma.setting.deleteMany({ where: { key } });
    } else {
      await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
    }
  }
}
