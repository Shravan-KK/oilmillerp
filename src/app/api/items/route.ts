import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { isPgUniqueViolation } from "@/core/db/client";
import {
  createItem,
  getItemsSummary,
  listItems,
} from "@/modules/kernel/items.repo";
import { validateItemPayload } from "@/modules/kernel/items.validation";
import type { ItemType } from "@/modules/kernel/types";

const VALID_TYPES = new Set<string>([
  "ALL",
  "RAW_SEED",
  "ADDITIVE",
  "BULK_OIL",
  "OIL_CAKE",
  "SLUDGE",
  "PACKAGING",
  "FINISHED_SKU",
]);

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;
    const search = searchParams.get("search") ?? "";
    const rawType = searchParams.get("type") ?? "ALL";
    const rawStatus = searchParams.get("status") ?? "ALL";

    const type = (VALID_TYPES.has(rawType) ? rawType : "ALL") as ItemType | "ALL";
    const status =
      rawStatus === "ACTIVE" || rawStatus === "INACTIVE" ? rawStatus : "ALL";

    const [items, summary] = await Promise.all([
      listItems({ search, type, status }),
      getItemsSummary(),
    ]);

    return NextResponse.json({ items, summary }, { status: 200 });
  } catch (err) {
    console.error("Items fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load items from PostgreSQL." },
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
    const validation = validateItemPayload(body, { requireSku: false });
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const item = await createItem(validation.data);
    const [items, summary] = await Promise.all([listItems(), getItemsSummary()]);

    return NextResponse.json({ item, items, summary }, { status: 201 });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return NextResponse.json(
        { error: "An item with this SKU already exists." },
        { status: 409 }
      );
    }
    console.error("Item create error:", err);
    return NextResponse.json(
      { error: "Failed to create item in PostgreSQL." },
      { status: 503 }
    );
  }
}
