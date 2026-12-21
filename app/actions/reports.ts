"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAccount } from "@/lib/auth/session";
import { createClient } from "@/utils/server";
import { processAiEvalQueue } from "@/lib/ai/eval-queue";
import {
  isMissingReportFeatureColumnError,
  isMissingSchemaError,
  isUuid,
  SCHEMA_SETUP_MESSAGE,
} from "@/lib/data/reports";
import {
  authorFromProfile,
  POST_CATEGORIES,
  type ReportComment,
} from "@/lib/data/posts";
import { nearestCity } from "@/lib/data/locations";

const MIN_PHOTOS = 1;
const MAX_PHOTOS = 2;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_GPS_ACCURACY_M = 100;

const reportSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, "Title must be at least 4 characters.")
    .max(120, "Title must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(10, "Describe the issue in at least 10 characters.")
    .max(2000, "Description must be 2000 characters or fewer."),
  category: z.enum(POST_CATEGORIES, { error: "Choose a valid category." }),
  urgent: z.boolean(),
  area: z.string().trim().min(1, "Enter the area or neighbourhood.").max(120),
  locationName: z.string().trim().min(1, "Enter a landmark or street name.").max(160),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z
    .number()
    .min(0, "Live GPS accuracy is required.")
    .max(
      MAX_GPS_ACCURACY_M,
      `Live GPS accuracy must be within ${MAX_GPS_ACCURACY_M} m. Move to an open area and retry.`,
    ),
});

const commentSchema = z
  .string()
  .trim()
  .min(1, "Write a comment first.")
  .max(2000, "Comment must be 2000 characters or fewer.");

export type ReportFormResult =
  | { ok: true; reportId: string; title: string }
  | {
      ok: false;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export type ActionState =
  | {
      ok: true;
      active?: boolean;
      count?: number;
      verified?: boolean;
      status?: string;
      comment?: ReportComment;
    }
  | { ok: false; message: string };

function formText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function formNumber(formData: FormData, key: string) {
  const value = Number(formText(formData, key));
  return Number.isFinite(value) ? value : NaN;
}

function fieldErrorsFrom(error: z.ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}

function friendlyError(
  error: { code?: string; message?: string; details?: string | null },
  fallback: string,
) {
  if (isMissingSchemaError(error)) return SCHEMA_SETUP_MESSAGE;
  return fallback;
}

function photoExtension(file: File) {
  const fromName = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (/^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/gif") return "gif";
  return "jpg";
}

function revalidateReportViews(reportId?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/nearby-map");
  revalidatePath("/activity");
  if (reportId) revalidatePath(`/post/${reportId}`);
}

export async function createReportAction(
  formData: FormData,
): Promise<ReportFormResult> {
  const account = await requireAccount("/report");
  const supabase = await createClient();

  const parsed = reportSchema.safeParse({
    title: formText(formData, "title"),
    description: formText(formData, "description"),
    category: formText(formData, "category"),
    urgent: formData.get("urgent") === "on" || formData.get("urgent") === "true",
    area: formText(formData, "area"),
    locationName: formText(formData, "locationName"),
    latitude: formNumber(formData, "latitude"),
    longitude: formNumber(formData, "longitude"),
    accuracy: formNumber(formData, "accuracy"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  if (parsed.data.latitude === 0 && parsed.data.longitude === 0) {
    return {
      ok: false,
      message: "Wait for a live GPS location before submitting.",
      fieldErrors: { latitude: "Live GPS coordinates are required." },
    };
  }

  const incomingPhotos = formData
    .getAll("photos")
    .filter((item): item is File => item instanceof File && item.size > 0);

  if (incomingPhotos.length < MIN_PHOTOS) {
    return {
      ok: false,
      message: "Capture at least 1 live photo using your camera.",
      fieldErrors: { photos: "Capture at least 1 live photo using your camera." },
    };
  }

  if (incomingPhotos.length > MAX_PHOTOS) {
    return {
      ok: false,
      message: `You can add up to ${MAX_PHOTOS} photos.`,
      fieldErrors: { photos: `You can add up to ${MAX_PHOTOS} photos.` },
    };
  }

  for (const photo of incomingPhotos) {
    if (!photo.type.startsWith("image/")) {
      return {
        ok: false,
        message: "Only image files can be added as photos.",
        fieldErrors: { photos: "Only image files can be added as photos." },
      };
    }
    if (photo.size > MAX_PHOTO_BYTES) {
      return {
        ok: false,
        message: "Each photo must be 5 MB or smaller.",
        fieldErrors: { photos: "Each photo must be 5 MB or smaller." },
      };
    }
  }

  const uploaded: { url: string; path: string }[] = [];
  for (const photo of incomingPhotos) {
    const path = `${account.id}/${crypto.randomUUID()}.${photoExtension(photo)}`;
    const { error: uploadError } = await supabase.storage
      .from("report-images")
      .upload(path, photo, { contentType: photo.type, upsert: false });

    if (uploadError) {
      if (uploaded.length) {
        await supabase.storage
          .from("report-images")
          .remove(uploaded.map((item) => item.path));
      }
      return {
        ok: false,
        message:
          "Photos could not be uploaded. Make sure the report-images bucket exists (run the latest Supabase migration) and try again.",
        fieldErrors: { photos: "Photo upload failed." },
      };
    }

    const { data: publicUrl } = supabase.storage
      .from("report-images")
      .getPublicUrl(path);
    uploaded.push({ url: publicUrl.publicUrl, path });
  }

  const detectedLocation = nearestCity(parsed.data.latitude, parsed.data.longitude);
  const reportInsert = {
    author_id: account.id,
    title: parsed.data.title,
    description: parsed.data.description,
    category: parsed.data.category,
    urgent: parsed.data.urgent,
    status: "open",
    verified: false,
    state: detectedLocation.state,
    city: detectedLocation.city,
    area: parsed.data.area,
    location_name: parsed.data.locationName,
    latitude: parsed.data.latitude,
    longitude: parsed.data.longitude,
    ai_eval_status: "pending",
  };

  let { data: created, error: insertError } = await supabase
    .from("reports")
    .insert(reportInsert)
    .select("id")
    .single();

  if (insertError && isMissingReportFeatureColumnError(insertError)) {
    const { ai_eval_status: _pendingStatus, ...legacyInsert } = reportInsert;
    void _pendingStatus;
    ({ data: created, error: insertError } = await supabase
      .from("reports")
      .insert(legacyInsert)
      .select("id")
      .single());
  }

  if (insertError || !created) {
    if (uploaded.length) {
      await supabase.storage
        .from("report-images")
        .remove(uploaded.map((item) => item.path));
    }
    return {
      ok: false,
      message: friendlyError(
        insertError ?? {},
        "Your report could not be saved. Try again.",
      ),
    };
  }

  if (uploaded.length) {
    const { error: imageError } = await supabase.from("report_images").insert(
      uploaded.map((item, index) => ({
        report_id: created.id,
        url: item.url,
        storage_path: item.path,
        position: index,
      })),
    );

    if (imageError) {
      // Keep the report even if image rows fail; surface a soft warning via title.
      revalidateReportViews(created.id);
      return {
        ok: true,
        reportId: created.id,
        title: parsed.data.title,
      };
    }
  }

  // Enqueue AI evaluation asynchronously without blocking report creation.
  const { error: queueError } = await supabase.from("ai_eval_queue").insert({
    report_id: created.id,
    status: "pending",
  });

  if (!queueError) {
    after(async () => {
      try {
        await processAiEvalQueue({ limit: 1, reportIds: [created.id] });
      } catch (error) {
        console.error(
          "[ai-eval] background evaluation could not start:",
          error instanceof Error ? error.message : "Unknown error",
        );
      }
    });
  }

  revalidateReportViews(created.id);
  return { ok: true, reportId: created.id, title: parsed.data.title };
}

export async function toggleUpvoteAction(reportId: string): Promise<ActionState> {
  const account = await requireAccount("/dashboard");
  if (!isUuid(reportId)) return { ok: false, message: "Report not found." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("toggle_report_upvote", {
    p_report_id: reportId,
  });

  if (error) {
    return {
      ok: false,
      message: friendlyError(error, "Your upvote could not be saved."),
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | { active: boolean; upvotes_count: number }
    | undefined;

  void account;
  revalidateReportViews(reportId);
  return {
    ok: true,
    active: row?.active,
    count: row?.upvotes_count,
  };
}

export async function toggleConfirmAction(reportId: string): Promise<ActionState> {
  await requireAccount("/dashboard");
  if (!isUuid(reportId)) return { ok: false, message: "Report not found." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("toggle_report_confirmation", {
    p_report_id: reportId,
  });

  if (error) {
    return {
      ok: false,
      message: friendlyError(error, "Your confirmation could not be saved."),
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        active: boolean;
        confirmations_count: number;
        verified: boolean;
        status: string;
      }
    | undefined;

  revalidateReportViews(reportId);
  return {
    ok: true,
    active: row?.active,
    count: row?.confirmations_count,
    verified: row?.verified,
    status: row?.status,
  };
}

export async function markResolvedAction(reportId: string): Promise<ActionState> {
  await requireAccount("/dashboard");
  if (!isUuid(reportId)) return { ok: false, message: "Report not found." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("toggle_report_fixed_vote", {
    p_report_id: reportId,
  });

  if (error) {
    return {
      ok: false,
      message: friendlyError(error, "This report could not be marked fixed."),
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | { active: boolean; fixed_votes_count: number; fixed: boolean; status: string }
    | undefined;

  revalidateReportViews(reportId);
  return {
    ok: true,
    active: row?.active,
    count: row?.fixed_votes_count,
    status: row?.status ?? "open",
  };
}

export async function addCommentAction(
  reportId: string,
  body: string,
): Promise<ActionState> {
  const account = await requireAccount(`/post/${reportId}`);
  if (!isUuid(reportId)) return { ok: false, message: "Report not found." };

  const parsed = commentSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Write a comment first.",
    };
  }

  const supabase = await createClient();
  const { data: inserted, error } = await supabase
    .from("report_comments")
    .insert({
      report_id: reportId,
      author_id: account.id,
      body: parsed.data,
    })
    .select("id, body, created_at")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message: friendlyError(error ?? {}, "Your comment could not be posted."),
    };
  }

  const { data: profile } = await supabase
    .from("public_profiles")
    .select("full_name, username")
    .eq("id", account.id)
    .maybeSingle();

  const comment: ReportComment = {
    id: inserted.id,
    body: inserted.body,
    createdAt: inserted.created_at,
    timeAgo: "just now",
    author: authorFromProfile(
      profile ?? { full_name: account.fullName, username: null },
      account.id,
      account.email,
    ),
  };

  return { ok: true, comment };
}
