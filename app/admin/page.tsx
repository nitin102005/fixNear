import { Suspense } from "react";
import { RoleForm } from "@/components/auth/role-form";
import { listAccountsForAdmin, requireAdmin } from "@/lib/auth/session";

async function AdminScreen() {
  const admin = await requireAdmin();
  const { users, error } = await listAccountsForAdmin();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-12">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Signed in as {admin.email}. Role changes are checked again in the server action and by
          the database policy. A normal user who opens this URL is sent back to the dashboard.
        </p>
      </div>
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
          {error}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b border-zinc-100 dark:border-zinc-900">
                  <td className="px-4 py-3">{user.fullName || "—"}</td>
                  <td className="px-4 py-3">{user.email || "—"}</td>
                  <td className="px-4 py-3">
                    <RoleForm userId={user.id} role={user.role} isSelf={user.id === admin.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="px-6 py-12 text-sm text-zinc-500">Loading admin tools…</p>}>
      <AdminScreen />
    </Suspense>
  );
}
