import type { RepairRecord, SessionUser } from "./types";

export const DEFAULT_DANGER_WARNING =
  "Danger stop: this repair is marked high-risk. Do not attempt without training. Call the authorised contact below.";

export type SafeUserContext = Pick<SessionUser, "userId" | "role">;

export function canAccessFullRepair(
  user: SafeUserContext,
  repair: Pick<RepairRecord, "is_dangerous" | "trained_user_ids">
): boolean {
  if (!repair.is_dangerous) return true;
  if (user.role === "owner" || user.role === "technician") return true;
  return (
    Array.isArray(repair.trained_user_ids) &&
    repair.trained_user_ids.includes(user.userId)
  );
}

export function getDangerContactName(
  repair: Pick<RepairRecord, "danger_contact_name" | "technician_name">
): string {
  return (
    repair.danger_contact_name?.trim() ||
    repair.technician_name?.trim() ||
    "Workshop Owner / Senior Technician"
  );
}

export function getDangerWarning(
  repair: Pick<RepairRecord, "danger_warning">
): string {
  return repair.danger_warning?.trim() || DEFAULT_DANGER_WARNING;
}

export function sanitizeRepairForUser(
  user: SafeUserContext,
  repair: RepairRecord
): RepairRecord & { danger_blocked?: boolean } {
  if (canAccessFullRepair(user, repair)) {
    return repair;
  }

  return {
    ...repair,
    symptom: null,
    cause: null,
    fix: null,
    parts: [],
    downtime_minutes: null,
    transcript: "",
    audio_path: null,
    audio_mime: null,
    sound_audio_path: null,
    sound_audio_mime: null,
    review_note: null,
    noticed_first: null,
    ruled_out: null,
    beginner_pitfall: null,
    is_dangerous: true,
    danger_blocked: true,
    danger_warning: getDangerWarning(repair),
    danger_contact_name: getDangerContactName(repair),
    danger_contact_phone: repair.danger_contact_phone?.trim() || null,
    trained_user_ids: [],
  };
}
