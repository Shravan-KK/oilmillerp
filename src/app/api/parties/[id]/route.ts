import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { isValidUuid } from "@/modules/kernel/items.validation";
import {
  getPartiesSummary,
  listParties,
  setPartyActive,
  updateParty,
} from "@/modules/kernel/parties.repo";
import { validatePartyPayload } from "@/modules/kernel/parties.validation";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid party ID." }, { status: 400 });
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    let updated = null;
    const keys = Object.keys(body);
    if (
      keys.length === 1 &&
      keys[0] === "is_active" &&
      typeof body.is_active === "boolean"
    ) {
      updated = await setPartyActive(id, body.is_active);
    } else {
      const validation = validatePartyPayload(body);
      if (!validation.ok) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
      }
      updated = await updateParty(id, validation.data);
    }

    if (!updated) {
      return NextResponse.json({ error: "Party not found." }, { status: 404 });
    }

    const [parties, summary] = await Promise.all([
      listParties(),
      getPartiesSummary(),
    ]);
    return NextResponse.json(
      { party: updated, parties, summary },
      { status: 200 }
    );
  } catch (err) {
    console.error("Party update error:", err);
    return NextResponse.json(
      { error: "Failed to update party in PostgreSQL." },
      { status: 503 }
    );
  }
}
