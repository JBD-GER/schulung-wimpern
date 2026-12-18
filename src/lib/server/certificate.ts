import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  certificateNameLayout,
  regularFontPath,
  headingFontPath,
} from "./certificate-name";

import fontkit from "@pdf-lib/fontkit";
import { drawCertificateFrame, ink, brass } from "./certificate-frame";
import { PDFDocument, rgb, setCharacterSpacing } from "pdf-lib";
import QRCode from "qrcode";

import { getSiteUrl, optionalEnv, requireEnv } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

import { sendCertificateReadyEmail, sendCourseCompletedEmail } from "./email";
import { certificateVerificationProof } from "./certificate-verification";
import { HttpError } from "./http";

interface CertificateClaim {
  id: string;
  certificate_number: string;
  participant_name: string;
  file_key: string;
  issued_at: string;
  status: string;
  updated_at: string;
  file_sha256: string;
  completion_snapshot_id: string | null;
}

export interface CourseCompletionFinalization {
  state:
    | "not_eligible"
    | "confirmation_required"
    | "history_blocked"
    | "generating"
    | "valid";
  certificateId: string | null;
  completionEmailSent: boolean;
  certificateEmailSent: boolean;
}

interface CompletionContext {
  course: { id: string; title: string; version: string };
  profile: {
    first_name: string;
    last_name: string;
    certificate_name: string | null;
    email: string;
  };
  eligible: boolean;
  evidenceCourseVersion: string;
  completionSnapshot: { id: string; course_version: string } | null;
}

interface IssuanceConfirmation {
  id: string;
  participant_name: string;
  completion_snapshot_id: string;
}

function certificateNumber(): string {
  return `SWV-${new Date().getUTCFullYear()}-${randomBytes(4).toString("hex").toUpperCase().slice(0, 6)}`;
}

function safeFilename(name: string): string {
  const normalized = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `zertifikat-wimpernverlaengerung-${normalized || "teilnehmerin"}.pdf`;
}

function certificateVerificationUrl(certificateNumber: string): string {
  const search = new URLSearchParams({
    nummer: certificateNumber,
    proof: certificateVerificationProof(certificateNumber),
  });
  return `${getSiteUrl()}/zertifikat/pruefen?${search.toString()}`;
}

export { fitCertificateName } from "./certificate-name";

export async function buildCertificatePdf(input: {
  participantName: string;
  certificateNumber: string;
  issuedAt: Date;
  courseVersion: string;
  issuerName: string;
  signatoryName: string;
  verificationUrl: string;
  signaturePath?: string;
  specimen?: boolean;
}): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  document.setTitle(`Zertifikat ${input.certificateNumber}`);
  document.setAuthor(input.issuerName);
  document.setSubject(
    "Abschlusszertifikat Online-Schulung Professionelle 1:1 Wimpernverlängerung",
  );
  document.setCreator("schulung-wimpernverlaengerung.de");
  document.setCreationDate(input.issuedAt);
  const page = document.addPage([841.89, 595.28]);
  const { width, height } = page.getSize();
  const font = async (path: string) =>
    document.embedFont(new Uint8Array(await readFile(path)), {
      subset: true,
      features: { lnum: true },
    });
  const [sans, serif, layout] = await Promise.all([
    font(regularFontPath),
    font(headingFontPath),
    certificateNameLayout(input.participantName),
  ]);
  const nameFace = await document.embedFont(layout.bytes, { subset: true });
  const muted = rgb(0.28, 0.316, 0.352);
  const goldLight = rgb(0.94, 0.82, 0.59);
  const { line } = drawCertificateFrame(page);
  const center = width / 2;
  const text = (
    value: string,
    top: number,
    size: number,
    font = sans,
    color = ink,
    tracking = 0,
    x = center,
    maxWidth = width - 138,
    alignLeft = false,
  ) => {
    if (!value) return;
    const gaps = Math.max(Array.from(value).length - 1, 0) * tracking;
    const fitted = Math.min(
      size,
      (maxWidth - gaps) / font.widthOfTextAtSize(value, 1),
    );
    const length = font.widthOfTextAtSize(value, fitted) + gaps;
    if (tracking) page.pushOperators(setCharacterSpacing(tracking));
    page.drawText(value, {
      x: alignLeft ? x : x - length / 2,
      y: height - top,
      size: fitted,
      color,
      font,
    });
    if (tracking) page.pushOperators(setCharacterSpacing(0));
  };

  text("SCHULUNG WIMPERNVERLÄNGERUNG", 91, 8.4, sans, brass, 2.1);
  text("ZERTIFIKAT", 150, 54, serif, ink, 3.8);
  text("Verliehen an", 183, 11.3, sans, muted);
  for (const { text: value, baseline } of layout.lines)
    text(value, baseline, layout.size, nameFace);

  text(
    "für den erfolgreichen Abschluss der Online-Schulung",
    290,
    11.3,
    sans,
    muted,
  );
  text("Professionelle 1:1 Wimpernverlängerung", 324, 26, serif);
  text(
    "Rechtliche Absicherung und Datenschutz   ·   Grundlagen der 1:1-Wimpernverlängerung",
    353,
    9.3,
    sans,
    muted,
  );
  text(
    "Pflege vor und nach dem Styling   ·   Materialien und Produkte   ·   Wimpernkleber und Remover",
    369,
    9.3,
    sans,
    muted,
  );
  text(
    "Kundengewinnung   ·   Praktische Visualisierung und Anwendung",
    385,
    9.3,
    sans,
    muted,
  );

  const sealCaption = "ZERTIFIKAT";
  text(sealCaption, 489, 5.6, sans, goldLight, 0.81);
  const issuedDate = new Intl.DateTimeFormat("de-DE", {
    dateStyle: "long",
    timeZone: "Europe/Berlin",
  }).format(input.issuedAt);
  const qr = QRCode.create(input.verificationUrl, {
    errorCorrectionLevel: "M",
  }).modules;
  const unit = 68 / (qr.size + 8);
  const qrPath = [];
  for (let row = 0; row < qr.size; row++) {
    for (let col = 0; col < qr.size; col++) {
      if (!qr.get(row, col)) continue;
      const start = col;
      while (col + 1 < qr.size && qr.get(row, col + 1)) col++;
      qrPath.push(
        `M${start + 4} ${row + 4}H${col + 5}V${row + 5}H${start + 4}Z`,
      );
    }
  }
  page.drawRectangle({
    x: 99,
    y: height - 506,
    width: 68,
    height: 68,
    color: rgb(1, 1, 1),
  });
  page.drawSvgPath(qrPath.join(" "), {
    x: 99,
    y: height - 438,
    scale: unit,
    color: ink,
  });
  text("ZERTIFIKATSNUMMER", 450, 7.2, sans, brass, 1.25, 180, 167, true);
  text(input.certificateNumber, 468, 14, serif, ink, 0.18, 180, 167, true);
  text(
    `Ausgestellt am ${issuedDate}`,
    486,
    8.6,
    sans,
    muted,
    0,
    180,
    167,
    true,
  );
  text(
    `Ca. 7 Stunden   ·   Kursversion ${input.courseVersion}`,
    501,
    8.2,
    sans,
    muted,
    0,
    180,
    167,
    true,
  );

  const signatureX = 636;
  let signed = false;
  if (input.signaturePath && !input.specimen) {
    try {
      const bytes = await readFile(input.signaturePath);
      const image = input.signaturePath.toLowerCase().endsWith(".png")
        ? await document.embedPng(new Uint8Array(bytes))
        : await document.embedJpg(new Uint8Array(bytes));
      const size = image.scaleToFit(155, 43);
      page.drawImage(image, {
        x: signatureX - size.width / 2,
        y: height - 457,
        ...size,
      });
      signed = true;
    } catch {
      // The configured signatory and issuer remain visible without an image.
    }
  }
  if (input.specimen) text("MUSTER", 453, 18, serif, brass, 2, signatureX);
  else if (!signed)
    text("AUSGESTELLT VON", 451, 7.8, sans, brass, 1.3, signatureX);
  line(signatureX - 100, 465, signatureX + 100, 465, 0.65);
  text(input.signatoryName, 485, 11, sans, ink, 0, signatureX, 220);
  text(input.issuerName, 501, 8.5, sans, muted, 0, signatureX, 220);

  const verificationLabel = `Verifikation: ${input.verificationUrl}`;
  text(verificationLabel, 544, 6.6, sans, muted, 0, center, width - 212);

  return document.save();
}

async function loadCompletionContext(
  userId: string,
  courseId: string,
  evidenceCourseVersion?: string,
): Promise<CompletionContext> {
  const admin = getSupabaseAdmin();
  let snapshotQuery = admin
    .from("course_completion_snapshots")
    .select("id,course_version")
    .eq("user_id", userId)
    .eq("course_id", courseId);
  snapshotQuery = evidenceCourseVersion
    ? snapshotQuery.eq("course_version", evidenceCourseVersion)
    : snapshotQuery.order("completed_at", { ascending: false });
  const [courseResult, profileResult, snapshotsResult] = await Promise.all([
    admin
      .from("courses")
      .select("id,title,version")
      .eq("id", courseId)
      .single(),
    admin
      .from("profiles")
      .select("first_name,last_name,certificate_name,email")
      .eq("auth_user_id", userId)
      .single(),
    snapshotQuery.limit(1),
  ]);
  if (courseResult.error)
    throw new Error("Certificate course could not be loaded.");
  if (profileResult.error)
    throw new Error("Certificate profile could not be loaded.");
  if (snapshotsResult.error)
    throw new Error("Certificate completion snapshots could not be loaded.");
  if (!courseResult.data || !profileResult.data)
    throw new Error("Certificate completion context is incomplete.");

  const completionSnapshot = snapshotsResult.data?.[0] ?? null;
  const requiredVersion =
    completionSnapshot?.course_version ??
    evidenceCourseVersion ??
    courseResult.data.version;
  return {
    course: courseResult.data,
    profile: profileResult.data,
    eligible: completionSnapshot !== null,
    evidenceCourseVersion: requiredVersion,
    completionSnapshot,
  };
}

async function claimCertificate(
  userId: string,
  courseId: string,
  courseVersion: string,
  completionSnapshotId: string,
  issuanceConfirmationId: string,
  participantName: string,
  allowHistoricalReissue = false,
): Promise<{
  certificate: CertificateClaim;
  claimed: boolean;
  reusedFailedRow: boolean;
} | null> {
  const admin = getSupabaseAdmin();
  const selection =
    "id,certificate_number,participant_name,file_key,file_sha256,issued_at,status,updated_at,completion_snapshot_id";
  const loadExisting = () =>
    admin
      .from("certificates")
      .select(selection)
      .eq("issuance_confirmation_id", issuanceConfirmationId)
      .maybeSingle();
  const existingResult = await loadExisting();
  let existing = existingResult.data;
  if (existingResult.error)
    throw new Error("Existing certificate state could not be verified.");
  if (existing?.status === "valid")
    return {
      certificate: existing as CertificateClaim,
      claimed: false,
      reusedFailedRow: false,
    };

  const { count: finalizedCertificateCount, error: historyError } = await admin
    .from("certificates")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .in("status", ["valid", "revoked", "archived"]);
  if (historyError)
    throw new Error("Certificate history could not be verified.");
  if (!allowHistoricalReissue && (finalizedCertificateCount ?? 0) > 0)
    return null;

  for (let retry = 0; retry < 4; retry += 1) {
    if (retry > 0) {
      const reloaded = await loadExisting();
      if (reloaded.error)
        throw new Error("Concurrent certificate state could not be verified.");
      existing = reloaded.data;
    }

    if (existing?.status === "valid") {
      return {
        certificate: existing as CertificateClaim,
        claimed: false,
        reusedFailedRow: false,
      };
    }
    if (existing?.status === "revoked" || existing?.status === "archived") {
      return null;
    }
    if (existing?.status === "generating") {
      const stale =
        Date.now() - new Date(existing.updated_at).getTime() > 15 * 60 * 1000;
      if (!stale) {
        return {
          certificate: existing as CertificateClaim,
          claimed: false,
          reusedFailedRow: false,
        };
      }
      const { data: released, error: staleUpdateError } = await admin
        .from("certificates")
        .update({ status: "failed" })
        .eq("id", existing.id)
        .eq("status", "generating")
        .eq("issuance_confirmation_id", issuanceConfirmationId)
        .select(selection)
        .maybeSingle();
      if (staleUpdateError)
        throw new Error("Stale certificate claim could not be released.");
      if (!released) continue;
      existing = released;
    }
    if (existing?.status === "failed") {
      // Compare-and-set keeps retries on the one row authorized by the
      // confirmation. A concurrent retry either wins this update or observes
      // the resulting generating/valid row on the next loop iteration.
      const { data: reclaimed, error: reclaimError } = await admin
        .from("certificates")
        .update({ status: "generating", file_sha256: "0".repeat(64) })
        .eq("id", existing.id)
        .eq("status", "failed")
        .eq("issuance_confirmation_id", issuanceConfirmationId)
        .select(selection)
        .maybeSingle();
      if (reclaimError)
        throw new Error("Failed certificate claim could not be retried.");
      if (!reclaimed) continue;
      return {
        certificate: reclaimed as CertificateClaim,
        claimed: true,
        reusedFailedRow: true,
      };
    }
    if (existing) {
      throw new Error("Certificate claim has an unsupported state.");
    }

    const number = certificateNumber();
    const fileKey = `${userId}/${courseId}/${number}.pdf`;
    const { data, error } = await admin
      .from("certificates")
      .insert({
        user_id: userId,
        course_id: courseId,
        certificate_number: number,
        course_version: courseVersion,
        completion_snapshot_id: completionSnapshotId,
        issuance_confirmation_id: issuanceConfirmationId,
        participant_name: participantName,
        file_key: fileKey,
        file_sha256: "0".repeat(64),
        status: "generating",
      })
      .select(selection)
      .single();
    if (!error && data)
      return {
        certificate: data as CertificateClaim,
        claimed: true,
        reusedFailedRow: false,
      };
    if (!error) throw new Error("Certificate claim did not return a record.");
    if (error.code !== "23505")
      throw new Error("Certificate claim could not be created.");
  }
  throw new Error("Certificate claim could not be created after retrying.");
}

async function loadIssuanceConfirmation(
  userId: string,
  courseId: string,
  completionSnapshotId: string,
): Promise<IssuanceConfirmation | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("certificate_issuance_confirmations")
    .select("id,participant_name,completion_snapshot_id")
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .eq("completion_snapshot_id", completionSnapshotId)
    .maybeSingle();
  if (error)
    throw new Error("Certificate issuance confirmation could not be loaded.");
  return data as IssuanceConfirmation | null;
}

export async function confirmCertificateIssuance(
  userId: string,
  courseId: string,
  participantName: string,
): Promise<CourseCompletionFinalization> {
  const context = await loadCompletionContext(userId, courseId);
  if (!context.eligible || !context.completionSnapshot) {
    return {
      state: "not_eligible",
      certificateId: null,
      completionEmailSent: false,
      certificateEmailSent: false,
    };
  }

  const { data, error } = await getSupabaseAdmin().rpc(
    "confirm_certificate_issuance",
    {
      confirming_user_id: userId,
      target_completion_snapshot_id: context.completionSnapshot.id,
      confirmed_participant_name: participantName,
    },
  );
  if (error) {
    if (error.code === "23514") {
      throw new HttpError(
        409,
        "Der Zertifikatsname wurde bereits verbindlich bestätigt oder ein Zertifikat wurde schon ausgestellt.",
        "certificate_confirmation_immutable",
      );
    }
    if (error.code === "22023") {
      throw new HttpError(
        400,
        "Bitte bestätige einen vollständigen Vor- und Nachnamen.",
        "invalid_certificate_name",
      );
    }
    if (error.code === "P0002") {
      throw new HttpError(
        409,
        "Der belegte Kursabschluss konnte nicht bestätigt werden.",
        "certificate_not_eligible",
      );
    }
    throw new HttpError(
      503,
      "Die Zertifikatsbestätigung konnte gerade nicht sicher gespeichert werden.",
    );
  }
  if (typeof data !== "string") {
    throw new HttpError(
      503,
      "Die Zertifikatsbestätigung wurde nicht vollständig gespeichert.",
    );
  }

  return finalizeCourseCompletion(userId, courseId);
}

export async function finalizeCourseCompletion(
  userId: string,
  courseId: string,
): Promise<CourseCompletionFinalization> {
  const admin = getSupabaseAdmin();
  const { profile, eligible, evidenceCourseVersion, completionSnapshot } =
    await loadCompletionContext(userId, courseId);
  if (!eligible) {
    return {
      state: "not_eligible",
      certificateId: null,
      completionEmailSent: false,
      certificateEmailSent: false,
    };
  }
  const completionEmailSent = await sendCourseCompletedEmail({
    userId,
    courseId,
    firstName: profile.first_name,
    email: profile.email,
  });
  const confirmation = await loadIssuanceConfirmation(
    userId,
    courseId,
    completionSnapshot!.id,
  );
  if (!confirmation) {
    return {
      state: "confirmation_required",
      certificateId: null,
      completionEmailSent,
      certificateEmailSent: false,
    };
  }
  const participantName = confirmation.participant_name;
  const claim = await claimCertificate(
    userId,
    courseId,
    evidenceCourseVersion,
    completionSnapshot!.id,
    confirmation.id,
    participantName,
  );
  if (!claim) {
    return {
      state: "history_blocked",
      certificateId: null,
      completionEmailSent,
      certificateEmailSent: false,
    };
  }
  if (!claim.claimed) {
    if (claim.certificate.status === "valid") {
      const { data, error: downloadError } = await admin.storage
        .from(optionalEnv("CERTIFICATE_STORAGE_BUCKET") ?? "certificates")
        .download(claim.certificate.file_key);
      if (downloadError || !data)
        throw new Error("Existing certificate PDF could not be loaded.");
      const pdf = new Uint8Array(await data.arrayBuffer());
      if (
        createHash("sha256").update(pdf).digest("hex") !==
        claim.certificate.file_sha256
      ) {
        throw new Error("Existing certificate PDF failed its integrity check.");
      }
      const certificateEmailSent = await sendCertificateReadyEmail({
        userId,
        certificateId: claim.certificate.id,
        firstName: profile.first_name,
        email: profile.email,
        certificateNumber: claim.certificate.certificate_number,
        issuedDate: new Intl.DateTimeFormat("de-DE", {
          dateStyle: "long",
          timeZone: "Europe/Berlin",
        }).format(new Date(claim.certificate.issued_at)),
        pdf,
        filename: safeFilename(participantName),
      });
      return {
        state: "valid",
        certificateId: claim.certificate.id,
        completionEmailSent,
        certificateEmailSent,
      };
    }
    return {
      state: "generating",
      certificateId: claim.certificate.id,
      completionEmailSent,
      certificateEmailSent: false,
    };
  }

  let pdf: Uint8Array;
  let issuedAt: Date;
  try {
    issuedAt = new Date(claim.certificate.issued_at);
    pdf = await buildCertificatePdf({
      participantName,
      certificateNumber: claim.certificate.certificate_number,
      issuedAt,
      courseVersion: evidenceCourseVersion,
      issuerName: requireEnv("CERTIFICATE_ISSUER_NAME"),
      signatoryName: requireEnv("CERTIFICATE_SIGNATORY_NAME"),
      verificationUrl: certificateVerificationUrl(
        claim.certificate.certificate_number,
      ),
      signaturePath: optionalEnv("CERTIFICATE_SIGNATURE_FILE"),
    });
    const hash = createHash("sha256").update(pdf).digest("hex");
    const storageBucket =
      optionalEnv("CERTIFICATE_STORAGE_BUCKET") ?? "certificates";
    const { error: uploadError } = await admin.storage
      .from(storageBucket)
      .upload(claim.certificate.file_key, pdf, {
        contentType: "application/pdf",
        // A failed activation can leave the object behind. Only a row won by
        // the atomic failed -> generating retry may replace that unfinalized
        // object; a valid certificate is never returned as a writable claim.
        upsert: claim.reusedFailedRow,
      });
    if (uploadError) throw new Error("Certificate upload failed");
    const { data: updatedCertificate, error: updateError } = await admin
      .from("certificates")
      .update({ file_sha256: hash, status: "valid" })
      .eq("id", claim.certificate.id)
      .eq("status", "generating")
      .select("id")
      .maybeSingle();
    if (updateError || !updatedCertificate)
      throw new Error("Certificate record update failed");
  } catch (error) {
    const { error: failureUpdateError } = await admin
      .from("certificates")
      .update({ status: "failed" })
      .eq("id", claim.certificate.id)
      .eq("status", "generating");
    if (failureUpdateError)
      throw new Error(
        "Certificate generation and failure persistence both failed.",
        { cause: error },
      );
    throw error;
  }

  const certificateEmailSent = await sendCertificateReadyEmail({
    userId,
    certificateId: claim.certificate.id,
    firstName: profile.first_name,
    email: profile.email,
    certificateNumber: claim.certificate.certificate_number,
    issuedDate: new Intl.DateTimeFormat("de-DE", {
      dateStyle: "long",
      timeZone: "Europe/Berlin",
    }).format(issuedAt),
    pdf,
    filename: safeFilename(participantName),
  });
  return {
    state: "valid",
    certificateId: claim.certificate.id,
    completionEmailSent,
    certificateEmailSent,
  };
}

export async function reissueCertificate(input: {
  actorId: string;
  certificateId: string;
  participantName?: string;
}): Promise<{ certificate: CertificateClaim; certificateEmailSent: boolean }> {
  const admin = getSupabaseAdmin();
  const { data: original, error: originalError } = await admin
    .from("certificates")
    .select(
      "id,user_id,course_id,course_version,completion_snapshot_id,participant_name,status,updated_at",
    )
    .eq("id", input.certificateId)
    .maybeSingle();
  if (originalError)
    throw new HttpError(
      503,
      "Das ursprüngliche Zertifikat kann gerade nicht geladen werden.",
    );
  if (!original)
    throw new HttpError(
      404,
      "Das ursprüngliche Zertifikat wurde nicht gefunden.",
    );

  const { data: existingReplacement, error: replacementLookupError } =
    await admin
      .from("certificates")
      .select(
        "id,certificate_number,participant_name,file_key,file_sha256,issued_at,status,updated_at,completion_snapshot_id",
      )
      .eq("replaces_certificate_id", original.id)
      .in("status", ["replacing", "valid"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
  if (replacementLookupError)
    throw new HttpError(
      503,
      "Der Neuausstellungsstatus kann gerade nicht geladen werden.",
    );
  if (existingReplacement?.status === "valid") {
    return {
      certificate: existingReplacement as CertificateClaim,
      certificateEmailSent: true,
    };
  }
  if (existingReplacement?.status === "replacing") {
    const stale =
      Date.now() - new Date(existingReplacement.updated_at).getTime() >
      15 * 60 * 1000;
    if (!stale)
      throw new HttpError(409, "Die Neuausstellung wird bereits vorbereitet.");
    const { error: staleError } = await admin
      .from("certificates")
      .update({ status: "failed" })
      .eq("id", existingReplacement.id)
      .eq("status", "replacing");
    if (staleError)
      throw new HttpError(
        503,
        "Eine veraltete Neuausstellung kann gerade nicht freigegeben werden.",
      );
  }
  if (original.status === "generating") {
    const stale =
      Date.now() - new Date(original.updated_at).getTime() > 15 * 60 * 1000;
    if (!stale) throw new HttpError(409, "Das Zertifikat wird noch erstellt.");
    const { data: released, error: releaseError } = await admin
      .from("certificates")
      .update({ status: "failed" })
      .eq("id", original.id)
      .eq("status", "generating")
      .select("id")
      .maybeSingle();
    if (releaseError)
      throw new HttpError(
        503,
        "Die veraltete Zertifikatserstellung kann gerade nicht freigegeben werden.",
      );
    if (!released)
      throw new HttpError(
        409,
        "Der Zertifikatsstatus wurde zwischenzeitlich geändert.",
      );
    original.status = "failed";
  }
  if (!["valid", "revoked", "failed"].includes(original.status)) {
    throw new HttpError(
      409,
      "Dieses Zertifikat kann nicht erneut ausgestellt werden.",
    );
  }

  const context = await loadCompletionContext(
    original.user_id,
    original.course_id,
    original.course_version,
  );
  if (!context.eligible) {
    throw new HttpError(
      409,
      "Für die Neuausstellung fehlen nachweisbare bestandene Versuche in allen sieben Lektionen.",
    );
  }
  if (
    !original.completion_snapshot_id ||
    context.completionSnapshot?.id !== original.completion_snapshot_id
  ) {
    throw new HttpError(
      409,
      "Das Zertifikat ist nicht an den belegten Kursabschluss gebunden.",
    );
  }
  const participantName = (
    input.participantName ?? original.participant_name
  ).trim();
  if (participantName.length < 2 || participantName.length > 160) {
    throw new HttpError(
      400,
      "Der Zertifikatsname muss zwischen 2 und 160 Zeichen lang sein.",
    );
  }

  let replacement: CertificateClaim | null = null;
  for (let retry = 0; retry < 4 && !replacement; retry += 1) {
    const number = certificateNumber();
    const { data, error } = await admin
      .from("certificates")
      .insert({
        user_id: original.user_id,
        course_id: original.course_id,
        certificate_number: number,
        course_version: original.course_version,
        completion_snapshot_id: original.completion_snapshot_id,
        participant_name: participantName,
        file_key: `${original.user_id}/${original.course_id}/${number}.pdf`,
        file_sha256: "0".repeat(64),
        replaces_certificate_id: original.id,
        status: "replacing",
      })
      .select(
        "id,certificate_number,participant_name,file_key,file_sha256,issued_at,status,updated_at,completion_snapshot_id",
      )
      .single();
    if (!error && data) replacement = data as CertificateClaim;
    else if (!error || error.code !== "23505") {
      throw new HttpError(
        503,
        "Die Neuausstellung konnte nicht beansprucht werden.",
      );
    }
  }
  if (!replacement)
    throw new HttpError(
      503,
      "Für die Neuausstellung konnte keine eindeutige Nummer erzeugt werden.",
    );

  let pdf: Uint8Array;
  try {
    const issuedAt = new Date(replacement.issued_at);
    pdf = await buildCertificatePdf({
      participantName,
      certificateNumber: replacement.certificate_number,
      issuedAt,
      courseVersion: original.course_version,
      issuerName: requireEnv("CERTIFICATE_ISSUER_NAME"),
      signatoryName: requireEnv("CERTIFICATE_SIGNATORY_NAME"),
      verificationUrl: certificateVerificationUrl(
        replacement.certificate_number,
      ),
      signaturePath: optionalEnv("CERTIFICATE_SIGNATURE_FILE"),
    });
    const hash = createHash("sha256").update(pdf).digest("hex");
    const { error: uploadError } = await admin.storage
      .from(optionalEnv("CERTIFICATE_STORAGE_BUCKET") ?? "certificates")
      .upload(replacement.file_key, pdf, {
        contentType: "application/pdf",
        upsert: false,
      });
    if (uploadError) throw new Error("Replacement certificate upload failed.");
    const { data: activatedId, error: activationError } = await admin.rpc(
      "activate_certificate_reissue",
      {
        editing_admin_id: input.actorId,
        original_certificate_id: original.id,
        replacement_certificate_id: replacement.id,
        replacement_hash: hash,
        replacement_participant_name: participantName,
      },
    );
    if (activationError || activatedId !== replacement.id) {
      throw new Error("Replacement certificate activation failed.");
    }
    replacement = {
      ...replacement,
      file_sha256: hash,
      participant_name: participantName,
      status: "valid",
    };
  } catch (error) {
    const { error: failureError } = await admin
      .from("certificates")
      .update({ status: "failed" })
      .eq("id", replacement.id)
      .eq("status", "replacing");
    if (failureError)
      throw new Error(
        "Certificate reissue and failure persistence both failed.",
        { cause: error },
      );
    throw error;
  }

  const certificateEmailSent = await sendCertificateReadyEmail({
    userId: original.user_id,
    certificateId: replacement.id,
    firstName: context.profile.first_name,
    email: context.profile.email,
    certificateNumber: replacement.certificate_number,
    issuedDate: new Intl.DateTimeFormat("de-DE", {
      dateStyle: "long",
      timeZone: "Europe/Berlin",
    }).format(new Date(replacement.issued_at)),
    pdf,
    filename: safeFilename(participantName),
  });
  return { certificate: replacement, certificateEmailSent };
}

export async function reissueVerifiedLegacyCertificate(input: {
  actorId: string;
  reviewId: string;
  participantName?: string;
}): Promise<{ certificate: CertificateClaim; certificateEmailSent: boolean }> {
  const admin = getSupabaseAdmin();
  const { data: review, error: reviewError } = await admin
    .from("legacy_certificate_reviews")
    .select(
      "id,user_id,course_id,reported_status,reported_course_version,review_status,mapped_certificate_id",
    )
    .eq("id", input.reviewId)
    .maybeSingle();
  if (reviewError) {
    throw new HttpError(
      503,
      "Der historische Zertifikatsnachweis kann gerade nicht geladen werden.",
    );
  }
  if (!review)
    throw new HttpError(
      404,
      "Der historische Zertifikatsnachweis wurde nicht gefunden.",
    );
  if (
    review.review_status !== "verified" ||
    review.reported_status !== "valid"
  ) {
    throw new HttpError(
      409,
      "Eine Neuausstellung ist erst nach Prüfung eines als gültig gemeldeten Nachweises möglich.",
    );
  }
  if (review.mapped_certificate_id) {
    throw new HttpError(
      409,
      "Der historische Nachweis ist bereits einem Zertifikat zugeordnet.",
    );
  }
  if (!review.reported_course_version) {
    throw new HttpError(
      409,
      "Für die kontrollierte Neuausstellung fehlt eine nachgewiesene historische Kursversion.",
    );
  }

  const [courseResult, profileResult, replacementResult] = await Promise.all([
    admin.from("courses").select("id").eq("id", review.course_id).single(),
    admin
      .from("profiles")
      .select("first_name,last_name,certificate_name,email")
      .eq("auth_user_id", review.user_id)
      .single(),
    admin
      .from("certificates")
      .select(
        "id,certificate_number,participant_name,file_key,file_sha256,issued_at,status,updated_at,completion_snapshot_id",
      )
      .eq("legacy_review_id", review.id)
      .in("status", ["replacing", "valid"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (courseResult.error || profileResult.error || replacementResult.error) {
    throw new HttpError(
      503,
      "Die Neuausstellung kann gerade nicht vorbereitet werden.",
    );
  }
  if (!courseResult.data || !profileResult.data) {
    throw new HttpError(
      409,
      "Kurs oder Profil des historischen Nachweises ist nicht mehr verfügbar.",
    );
  }
  if (replacementResult.data?.status === "valid") {
    return {
      certificate: replacementResult.data as CertificateClaim,
      certificateEmailSent: true,
    };
  }
  if (replacementResult.data?.status === "replacing") {
    const stale =
      Date.now() - new Date(replacementResult.data.updated_at).getTime() >
      15 * 60 * 1000;
    if (!stale)
      throw new HttpError(
        409,
        "Die kontrollierte Neuausstellung wird bereits vorbereitet.",
      );
    const { data: released, error: releaseError } = await admin
      .from("certificates")
      .update({ status: "failed" })
      .eq("id", replacementResult.data.id)
      .eq("status", "replacing")
      .select("id")
      .maybeSingle();
    if (releaseError || !released) {
      throw new HttpError(
        409,
        "Der Neuausstellungsstatus wurde zwischenzeitlich geändert.",
      );
    }
  }

  const profile = profileResult.data;
  const participantName = (
    input.participantName ??
    profile.certificate_name ??
    `${profile.first_name} ${profile.last_name}`
  ).trim();
  if (participantName.length < 2 || participantName.length > 160) {
    throw new HttpError(
      400,
      "Der Zertifikatsname muss zwischen 2 und 160 Zeichen lang sein.",
    );
  }

  let replacement: CertificateClaim | null = null;
  for (let retry = 0; retry < 4 && !replacement; retry += 1) {
    const number = certificateNumber();
    const { data, error } = await admin
      .from("certificates")
      .insert({
        user_id: review.user_id,
        course_id: review.course_id,
        certificate_number: number,
        course_version: review.reported_course_version,
        participant_name: participantName,
        file_key: `${review.user_id}/${review.course_id}/${number}.pdf`,
        file_sha256: "0".repeat(64),
        legacy_review_id: review.id,
        status: "replacing",
      })
      .select(
        "id,certificate_number,participant_name,file_key,file_sha256,issued_at,status,updated_at,completion_snapshot_id",
      )
      .single();
    if (!error && data) replacement = data as CertificateClaim;
    else if (!error || error.code !== "23505") {
      throw new HttpError(
        503,
        "Die kontrollierte Neuausstellung konnte nicht beansprucht werden.",
      );
    }
  }
  if (!replacement) {
    throw new HttpError(
      503,
      "Für die kontrollierte Neuausstellung konnte keine eindeutige Nummer erzeugt werden.",
    );
  }

  let pdf: Uint8Array;
  try {
    const issuedAt = new Date(replacement.issued_at);
    pdf = await buildCertificatePdf({
      participantName,
      certificateNumber: replacement.certificate_number,
      issuedAt,
      courseVersion: review.reported_course_version,
      issuerName: requireEnv("CERTIFICATE_ISSUER_NAME"),
      signatoryName: requireEnv("CERTIFICATE_SIGNATORY_NAME"),
      verificationUrl: certificateVerificationUrl(
        replacement.certificate_number,
      ),
      signaturePath: optionalEnv("CERTIFICATE_SIGNATURE_FILE"),
    });
    const hash = createHash("sha256").update(pdf).digest("hex");
    const { error: uploadError } = await admin.storage
      .from(optionalEnv("CERTIFICATE_STORAGE_BUCKET") ?? "certificates")
      .upload(replacement.file_key, pdf, {
        contentType: "application/pdf",
        upsert: false,
      });
    if (uploadError)
      throw new Error("Legacy certificate replacement upload failed.");
    const { data: activatedId, error: activationError } = await admin.rpc(
      "activate_legacy_certificate_reissue",
      {
        editing_admin_id: input.actorId,
        target_review_id: review.id,
        replacement_certificate_id: replacement.id,
        replacement_hash: hash,
        replacement_participant_name: participantName,
      },
    );
    if (activationError || activatedId !== replacement.id) {
      throw new Error("Legacy certificate replacement activation failed.");
    }
    replacement = {
      ...replacement,
      file_sha256: hash,
      participant_name: participantName,
      status: "valid",
    };
  } catch (error) {
    const { error: failureError } = await admin
      .from("certificates")
      .update({ status: "failed" })
      .eq("id", replacement.id)
      .eq("status", "replacing");
    if (failureError) {
      throw new Error(
        "Legacy certificate reissue and failure persistence both failed.",
        { cause: error },
      );
    }
    throw error;
  }

  const certificateEmailSent = await sendCertificateReadyEmail({
    userId: review.user_id,
    certificateId: replacement.id,
    firstName: profile.first_name,
    email: profile.email,
    certificateNumber: replacement.certificate_number,
    issuedDate: new Intl.DateTimeFormat("de-DE", {
      dateStyle: "long",
      timeZone: "Europe/Berlin",
    }).format(new Date(replacement.issued_at)),
    pdf,
    filename: safeFilename(participantName),
  });
  return { certificate: replacement, certificateEmailSent };
}
