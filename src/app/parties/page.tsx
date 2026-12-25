import { redirect } from "next/navigation";
import { Database } from "lucide-react";
import { getCurrentUser } from "@/core/auth/session";
import { PartiesDirectory } from "@/modules/kernel/components/PartiesDirectory";
import { getPartiesSummary, listParties } from "@/modules/kernel/parties.repo";

export const dynamic = "force-dynamic";

export default async function PartiesPage() {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#faf8f3] px-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-xs">
          <Database className="mx-auto h-9 w-9 text-red-500" />
          <h1 className="mt-3 text-lg font-semibold text-stone-900">
            PostgreSQL Connection Required
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Unable to connect to PostgreSQL. Verify{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs">
              DATABASE_URL
            </code>{" "}
            in{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs">
              .env.local
            </code>
            .
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    redirect("/login");
  }

  const [parties, summary] = await Promise.all([
    listParties(),
    getPartiesSummary(),
  ]);

  return (
    <PartiesDirectory
      user={user}
      initialParties={parties}
      initialSummary={summary}
    />
  );
}
