import { NextResponse, after } from "next/server";
import { z } from "zod";
import { processAiEvalQueue } from "@/lib/ai/eval-queue";
import {
  distanceKm,
  POST_CATEGORIES,
  POST_STATUSES,
  type PostCategory,
  type PostStatus,
} from "@/lib/data/posts";
import {
  isMissingReportFeatureColumnError,
  isMissingSchemaError,
  SCHEMA_SETUP_MESSAGE,
} from "@/lib/data/reports";
import { REPORT_TRUST_COLUMNS } from "@/lib/data/report-trust";
import { nearestCity } from "@/lib/data/locations";
import { createClient } from "@/utils/server";

const MIN_PHOTOS = 1;
const MAX_PHOTOS = 2;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_GPS_ACCURACY_M = 100;

const createPostSchema = z.object({
  title: z.string().trim().min(4).max(120),
  description: z.string().trim().min(10).max(2000),
  category: z.enum(POST_CATEGORIES),
  urgent: z.boolean().default(false),
  area: z.string().trim().min(1).max(120),
  locationName: z.string().trim().min(1).max(160),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(MAX_GPS_ACCURACY_M),
});

function photoExtension(file: File) {
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/png") return "png";
  if (file.type === "image/gif") return "gif";
  const fromName = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (/^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  return "jpg";
}

function parseFiniteNumber(raw: string | null) {
  if (raw === null || raw.trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const category = url.searchParams.get("category");
  const status = url.searchParams.get("status");
  const isCriticalParam = url.searchParams.get("is_critical");
  const lat = parseFiniteNumber(url.searchParams.get("lat"));
  const lng = parseFiniteNumber(url.searchParams.get("lng"));
  const radius = parseFiniteNumber(url.searchParams.get("radius"));

  const supabase = await createClient();
  const queryPosts = (columns: string) => {
    let query = supabase
      .from("reports")
      .select(columns)
      .order("created_at", { ascending: false });

    if (category && (POST_CATEGORIES as readonly string[]).includes(category)) {
      query = query.eq("category", category as PostCategory);
    }
    if (status && (POST_STATUSES as readonly string[]).includes(status)) {
      query = query.eq("status", status as PostStatus);
    }
    if (isCriticalParam === "true") {
      query = query.eq("is_critical", true);
    } else if (isCriticalParam === "false") {
      query = query.eq("is_critical", false);
    }
    return query;
  };

  let result = await queryPosts(
    `id, author_id, title, description, category, urgent,
     created_at, resolved_at, state, city, area, location_name, latitude, longitude,
     comments_count,
     ${REPORT_TRUST_COLUMNS},
     report_images ( id, url, position )`,
  );

  if (
    result.error &&
    isMissingReportFeatureColumnError(result.error) &&
    !isCriticalParam
  ) {
    result = (await queryPosts(
      `id, author_id, title, description, category, status, urgent, verified,
       created_at, resolved_at, state, city, area, location_name, latitude, longitude,
       upvotes_count, confirmations_count, comments_count,
       report_images ( id, url, position )`,
    )) as unknown as typeof result;
  }

  const { data, error } = result;

  if (error) {
    return NextResponse.json(
      {
        ok: false,
        message: isMissingSchemaError(error)
          ? SCHEMA_SETUP_MESSAGE
          : "Reports could not be loaded.",
      },
      { status: 500 },
    );
  }

  const hasGeoFilter = lat !== null && lng !== null && radius !== null && radius > 0;
  type ReportApiImage = { id: string; url: string; position: number };
  type ReportApiRow = {
    latitude: number | null;
    longitude: number | null;
    report_images?: ReportApiImage[] | null;
    [key: string]: unknown;
  };
  const rows = ((data ?? []) as unknown as ReportApiRow[]).flatMap((row) => {
    const rowLat = typeof row.latitude === "number" ? row.latitude : null;
    const rowLng = typeof row.longitude === "number" ? row.longitude : null;
    const dist =
      lat !== null && lng !== null && rowLat !== null && rowLng !== null
        ? distanceKm(lat, lng, rowLat, rowLng)
        : null;

    if (hasGeoFilter && (dist === null || dist > radius)) {
      return [];
    }

    const images = [...(row.report_images ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((img) => ({ id: img.id, url: img.url, position: img.position }));

    return [
      {
        ...row,
        distance_km: dist !== null ? Number(dist.toFixed(2)) : null,
        report_images: images,
      },
    ];
  });

  return NextResponse.json({
    ok: true,
    count: rows.length,
    posts: rows,
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ ok: false, message: "Not authenticated." }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  let parsedInput: z.infer<typeof createPostSchema>;
  let photos: File[] = [];

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const parsed = createPostSchema.safeParse({
      title: String(formData.get("title") ?? ""),
      description: String(formData.get("description") ?? ""),
      category: String(formData.get("category") ?? ""),
      urgent: formData.get("urgent") === "true" || formData.get("urgent") === "on",
      area: String(formData.get("area") ?? ""),
      locationName: String(formData.get("locationName") ?? ""),
      latitude: Number(formData.get("latitude")),
      longitude: Number(formData.get("longitude")),
      accuracy: Number(formData.get("accuracy")),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "Check the submitted report fields.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    parsedInput = parsed.data;
    photos = formData
      .getAll("photos")
      .filter((item): item is File => item instanceof File && item.size > 0);
  } else {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ ok: false, message: "Invalid JSON payload." }, { status: 400 });
    }
    const parsed = createPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "Check the submitted report fields.", issues: parsed.error.issues },
        { status: 400 },
      );
    }
    parsedInput = parsed.data;
  }

  if (parsedInput.latitude === 0 && parsedInput.longitude === 0) {
    return NextResponse.json(
      { ok: false, message: "Live GPS coordinates are required." },
      { status: 400 },
    );
  }

  if (contentType.includes("multipart/form-data")) {
    if (photos.length < MIN_PHOTOS || photos.length > MAX_PHOTOS) {
      return NextResponse.json(
        { ok: false, message: `Capture between ${MIN_PHOTOS} and ${MAX_PHOTOS} photos.` },
        { status: 400 },
      );
    }
    for (const photo of photos) {
      if (!photo.type.startsWith("image/") || photo.size > MAX_PHOTO_BYTES) {
        return NextResponse.json(
          { ok: false, message: "Each photo must be a valid image under 5 MB." },
          { status: 400 },
        );
      }
    }
  }

  const uploaded: { url: string; path: string }[] = [];
  for (const photo of photos) {
    const path = `${user.id}/${crypto.randomUUID()}.${photoExtension(photo)}`;
    const { error: uploadError } = await supabase.storage
      .from("report-images")
      .upload(path, photo, { contentType: photo.type, upsert: false });

    if (uploadError) {
      if (uploaded.length) {
        await supabase.storage
          .from("report-images")
          .remove(uploaded.map((item) => item.path));
      }
      return NextResponse.json(
        { ok: false, message: "Photos could not be uploaded." },
        { status: 500 },
      );
    }

    const { data: publicUrl } = supabase.storage.from("report-images").getPublicUrl(path);
    uploaded.push({ url: publicUrl.publicUrl, path });
  }

  const detectedLocation = nearestCity(parsedInput.latitude, parsedInput.longitude);
  const reportInsert = {
    author_id: user.id,
    title: parsedInput.title,
    description: parsedInput.description,
    category: parsedInput.category,
    urgent: parsedInput.urgent,
    status: "open",
    verified: false,
    state: detectedLocation.state,
    city: detectedLocation.city,
    area: parsedInput.area,
    location_name: parsedInput.locationName,
    latitude: parsedInput.latitude,
    longitude: parsedInput.longitude,
    ai_eval_status: "pending",
  };

  let { data: created, error: insertError } = await supabase
    .from("reports")
    .insert(reportInsert)
    .select("id, title")
    .single();

  if (insertError && isMissingReportFeatureColumnError(insertError)) {
    const { ai_eval_status: _pendingStatus, ...legacyInsert } = reportInsert;
    void _pendingStatus;
    ({ data: created, error: insertError } = await supabase
      .from("reports")
      .insert(legacyInsert)
      .select("id, title")
      .single());
  }

  if (insertError || !created) {
    if (uploaded.length) {
      await supabase.storage
        .from("report-images")
        .remove(uploaded.map((item) => item.path));
    }
    return NextResponse.json(
      {
        ok: false,
        message: isMissingSchemaError(insertError ?? {})
          ? SCHEMA_SETUP_MESSAGE
          : "Report could not be saved.",
      },
      { status: 500 },
    );
  }

  if (uploaded.length) {
    await supabase.from("report_images").insert(
      uploaded.map((item, index) => ({
        report_id: created.id,
        url: item.url,
        storage_path: item.path,
        position: index,
      })),
    );
  }

  // Enqueue AI evaluation asynchronously — do not fail post creation if queue insert errors.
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

  return NextResponse.json(
    {
      ok: true,
      reportId: created.id,
      title: created.title,
      queued: true,
    },
    { status: 201 },
  );
}
