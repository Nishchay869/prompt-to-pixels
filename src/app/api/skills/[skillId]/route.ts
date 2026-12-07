import { requireOwner } from "@/lib/auth";
import { HttpError, jsonError } from "@/lib/guest";
import { validateSkill } from "@/lib/skills";
import { db } from "@/lib/supabase";

type Ctx = { params: Promise<{ skillId: string }> };

/** PATCH /api/skills/:id: edit a saved skill. */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const owner = await requireOwner();
    const { skillId } = await params;
    if (skillId.startsWith("builtin:")) throw new HttpError(400, "Built-in skills can't be edited. Duplicate it instead.");
    const v = validateSkill(await req.json().catch(() => null));
    if (!v.ok) throw new HttpError(400, v.error);
    const skill = await db().updateSkill(owner, skillId, v.value);
    if (!skill) throw new HttpError(404, "Skill not found.");
    return Response.json({ skill });
  } catch (err) {
    return jsonError(err);
  }
}

/** DELETE /api/skills/:id */
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const owner = await requireOwner();
    const { skillId } = await params;
    if (skillId.startsWith("builtin:")) throw new HttpError(400, "Built-in skills can't be deleted.");
    await db().deleteSkill(owner, skillId);
    return Response.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
