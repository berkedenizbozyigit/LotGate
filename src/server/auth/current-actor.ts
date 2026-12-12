import "server-only";
import { z } from "zod";
import { ACTOR_ROLES, type ActorRole } from "../../domain/workflow";
import { createSessionClient } from "../supabase/session";

export type CurrentActor = { id: string; role: ActorRole; displayName: string };

const actorRoleSchema = z.enum(ACTOR_ROLES);

// Who is signed in, from the verified session token and their profile row.
// Returns null when there is no valid session or no usable profile.
export async function getCurrentActor(): Promise<CurrentActor | null> {
  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, display_name")
    .eq("id", userId)
    .single();
  const role = actorRoleSchema.safeParse(profile?.role);
  if (!profile || !role.success) return null;

  return { id: userId, role: role.data, displayName: profile.display_name };
}
