import { Suspense } from "react";
import { Users } from "lucide-react";
import { SubpageShell } from "@/components/app/subpage-shell";
import { RoleForm } from "@/components/auth/role-form";
import { listAccountsForAdmin, requireAdmin } from "@/lib/auth/session";

async function AdminScreen() {
  const admin = await requireAdmin();
  const { users, error } = await listAccountsForAdmin();

  return (
    <SubpageShell
      account={admin}
      title="Admin tools"
      description={`Signed in as ${admin.email}. Role changes are checked again in the server action and by the database policy. A normal user who opens this URL is sent back to the dashboard.`}
    >
      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-sm leading-6 text-[#DC2626]"
        >
          {error}
        </p>
      ) : (
        <section className="rounded-3xl border border-slate-200/80 bg-white/75 p-4 shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-5">
          <div className="mb-4 flex items-center gap-2 px-1">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Users className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">People</h2>
              <p className="text-xs text-slate-500">
                {users.length} {users.length === 1 ? "account" : "accounts"} found
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                </tr>
              </thead>
              <tbody>
                {users.length ? (
                  users.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60"
                    >
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {user.fullName || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{user.email || "—"}</td>
                      <td className="px-4 py-3">
                        <RoleForm
                          userId={user.id}
                          role={user.role}
                          isSelf={user.id === admin.id}
                        />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-sm text-slate-500">
                      No accounts to show yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </SubpageShell>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4">
          <p className="rounded-full border border-slate-200 bg-white/75 px-4 py-2 text-sm text-slate-500 backdrop-blur-md">
            Loading admin tools…
          </p>
        </main>
      }
    >
      <AdminScreen />
    </Suspense>
  );
}
