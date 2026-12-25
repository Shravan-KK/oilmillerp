import { NextRequest, NextResponse } from "next/server";
import { verifyPassword } from "@/core/auth/password";
import { setSessionCookie } from "@/core/auth/session";
import { findUserByPhone } from "@/modules/kernel/users.repo";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      phone?: unknown;
      password?: unknown;
    } | null;

    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!phone || !password) {
      return NextResponse.json(
        { error: "Phone number and password are required." },
        { status: 400 }
      );
    }

    const user = await findUserByPhone(phone);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid phone number or password." },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: "This user account is inactive. Contact the mill owner." },
        { status: 403 }
      );
    }

    const isValid = await verifyPassword(password, user.password_hash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid phone number or password." },
        { status: 401 }
      );
    }

    const publicUser = {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      is_active: user.is_active,
      created_at: user.created_at,
    };

    await setSessionCookie(publicUser);

    return NextResponse.json({ user: publicUser }, { status: 200 });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now. Check PostgreSQL connection." },
      { status: 503 }
    );
  }
}
