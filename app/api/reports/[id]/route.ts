import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  isMissingSchemaError,
  isUuid,
  SCHEMA_SETUP_MESSAGE,
} from "@/lib/data/reports";
import { createAdminClient } from "@/utils/admin";
import { createClient } from "@/utils/server";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ ok: false, message: "Report not found." }, { status: 404 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ ok: false, message: "Not authenticated." }, { status: 401 });
  }

  const { data: report, error: reportError } = await supabase
    .from("reports")
    .select("id, author_id, report_images ( storage_path )")
    .eq("id", id)
    .maybeSingle();

  if (reportError) {
    return NextResponse.json(
      {
        ok: false,
        message: isMissingSchemaError(reportError)
          ? SCHEMA_SETUP_MESSAGE
          : "This report could not be loaded.",
      },
      { status: 500 },
    );
  }

  if (!report) {
    return NextResponse.json({ ok: false, message: "Report not found." }, { status: 404 });
  }

  const reportRow = report as {
    id: string;
    author_id: string;
    report_images?: { storage_path: string | null }[] | null;
  };

  if (reportRow.author_id !== user.id) {
    return NextResponse.json(
      { ok: false, message: "You can only delete your own reports." },
      { status: 403 },
    );
  }

  const storagePaths = (reportRow.report_images ?? [])
    .map((image) => image.storage_path)
    .filter((path): path is string => Boolean(path));

  // Ownership is verified above with the signed-in user. Use the service-role
  // client when available so owners can also remove their reports after the
  // report has left the "open" state (the RLS migration is still recommended).
  const adminSupabase = createAdminClient();
  const dbClient = adminSupabase ?? supabase;

  const { data: deleted, error: deleteError } = await dbClient
    .from("reports")
    .delete()
    .eq("id", id)
    .eq("author_id", user.id)
    .select("id")
    .maybeSingle();

  if (deleteError) {
    return NextResponse.json(
      {
        ok: false,
        message: isMissingSchemaError(deleteError)
          ? SCHEMA_SETUP_MESSAGE
          : "Your report could not be deleted.",
      },
      { status: 500 },
    );
  }

  if (!deleted) {
    return NextResponse.json(
      { ok: false, message: "Your report could not be deleted. Try again." },
      { status: 500 },
    );
  }

  // Best-effort storage cleanup after the database row is gone.
  if (storagePaths.length) {
    const { error: storageError } = await supabase.storage
      .from("report-images")
      .remove(storagePaths);
    if (storageError) {
      console.error("[reports/delete] storage cleanup failed:", storageError.message);
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/nearby-map");
  revalidatePath("/activity");
  revalidatePath("/admin");
  revalidatePath(`/post/${id}`);

  return NextResponse.json({ ok: true, reportId: id });
}
