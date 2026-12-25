import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import {
  createParty,
  getPartiesSummary,
  listParties,
} from "@/modules/kernel/parties.repo";
import { validatePartyPayload } from "@/modules/kernel/parties.validation";
import type { PartyRoleFilter } from "@/modules/kernel/types";

const VALID_ROLES = new Set<string>(["ALL", "SUPPLIER", "CUSTOMER", "JOB_WORK"]);

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;
    const search = searchParams.get("search") ?? "";
    const rawRole = searchParams.get("role") ?? "ALL";
    const rawStatus = searchParams.get("status") ?? "ALL";

    const role = (VALID_ROLES.has(rawRole) ? rawRole : "ALL") as PartyRoleFilter;
    const status =
      rawStatus === "ACTIVE" || rawStatus === "INACTIVE" ? rawStatus : "ALL";

    const [parties, summary] = await Promise.all([
      listParties({ search, role, status }),
      getPartiesSummary(),
    ]);

    return NextResponse.json({ parties, summary }, { status: 200 });
  } catch (err) {
    console.error("Parties fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load parties from PostgreSQL." },
      { status: 503 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const validation = validatePartyPayload(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const party = await createParty(validation.data);
    const [parties, summary] = await Promise.all([
      listParties(),
      getPartiesSummary(),
    ]);

    return NextResponse.json({ party, parties, summary }, { status: 201 });
  } catch (err) {
    console.error("Party create error:", err);
    return NextResponse.json(
      { error: "Failed to create party in PostgreSQL." },
      { status: 503 }
    );
  }
}
