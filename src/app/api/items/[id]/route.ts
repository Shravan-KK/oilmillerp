import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { isPgUniqueViolation } from "@/core/db/client";
import {
  getItemsSummary,
  listItems,
  setItemActive,
  updateItem,
} from "@/modules/kernel/items.repo";
import {
  isValidUuid,
  validateItemPayload,
} from "@/modules/kernel/items.validation";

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
      return NextResponse.json({ error: "Invalid item ID." }, { status: 400 });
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

    // Quick active/inactive toggle when only `is_active` is supplied
    const keys = Object.keys(body);
    if (
      keys.length === 1 &&
      keys[0] === "is_active" &&
      typeof body.is_active === "boolean"
    ) {
      updated = await setItemActive(id, body.is_active);
    } else {
      const validation = validateItemPayload(body);
      if (!validation.ok) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
      }
      updated = await updateItem(id, validation.data);
    }

    if (!updated) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    const [items, summary] = await Promise.all([listItems(), getItemsSummary()]);
    return NextResponse.json({ item: updated, items, summary }, { status: 200 });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return NextResponse.json(
        { error: "Another item with this SKU already exists." },
        { status: 409 }
      );
    }
    console.error("Item update error:", err);
    return NextResponse.json(
      { error: "Failed to update item in PostgreSQL." },
      { status: 503 }
    );
  }
}
