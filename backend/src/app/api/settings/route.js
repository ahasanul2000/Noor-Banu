import { handle, json } from "@/lib/server/http";
import { getPublicSettings } from "@/lib/server/settings";

export const GET = handle(async () => json({ data: await getPublicSettings() }));
