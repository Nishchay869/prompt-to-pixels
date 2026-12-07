import { requireOwner } from "@/lib/auth";
import { HttpError, jsonError } from "@/lib/guest";
import { BUILTIN_SKILLS, validateSkill } from "@/lib/skills";
import { db } from "@/lib/supabase";

/** GET /api/skills: the owner's saved skills, then the built-in ones. */
export async function GET() {
  try {
    const owner = await requireOwner();
    const mine = await db().listSkills(owner);
    return Response.json({ skills: [...mine, ...BUILTIN_SKILLS] });
  } catch (err) {
    return jsonError(err);
  }
}

/** POST /api/skills: save a new skill. */
export async function POST(req: Request) {
  try {
    const owner = await requireOwner();
    const v = validateSkill(await req.json().catch(() => null));
    if (!v.ok) throw new HttpError(400, v.error);
    if ((await db().listSkills(owner)).length >= 100) {
      throw new HttpError(400, "You can save up to 100 skills.");
    }
    const skill = await db().createSkill(owner, v.value);
    return Response.json({ skill }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
