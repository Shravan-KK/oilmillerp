import { redirect } from "next/navigation";
import { getCurrentUser } from "@/core/auth/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    // If PostgreSQL is unavailable on initial boot, send user to /login cleanly
    user = null;
  }

  if (user) {
    redirect("/dashboard");
  }
  redirect("/login");
}
