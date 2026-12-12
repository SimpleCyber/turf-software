import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Court, SportType } from "@/types/firebase";

const COURTS_COLLECTION = "courts";

export async function getAllCourts(): Promise<Court[]> {
  const q = query(
    collection(db, COURTS_COLLECTION),
    orderBy("displayOrder", "asc"),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Court);
}

export function subscribeToCourts(
  onUpdate: (courts: Court[]) => void,
): () => void {
  const q = query(
    collection(db, COURTS_COLLECTION),
    orderBy("displayOrder", "asc"),
  );
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Court);
    onUpdate(list);
  });
}

export interface CreateCourtInput {
  name: string;
  allowedSports: SportType[];
  pricePerHour: number;
  sportPrices?: Partial<Record<SportType, number>>;
  conflictingCourtIds?: string[];
  displayOrder?: number;
}

export async function createCourt(input: CreateCourtInput): Promise<string> {
  const ref = doc(collection(db, COURTS_COLLECTION));
  const type = input.allowedSports.includes("BADMINTON") &&
    input.allowedSports.length === 1
    ? "BADMINTON"
    : "GROUND";

  await setDoc(ref, {
    name: input.name.trim(),
    type,
    allowedSports: input.allowedSports,
    pricePerHour: input.pricePerHour,
    sportPrices: input.sportPrices || {},
    conflictingCourtIds: input.conflictingCourtIds || [],
    displayOrder: input.displayOrder ?? Date.now(),
    isActive: true,
    createdAt: serverTimestamp(),
  });

  // Maintain symmetric conflict links so booking either court blocks the other
  if (input.conflictingCourtIds && input.conflictingCourtIds.length > 0) {
    await syncSymmetricConflicts(ref.id, input.conflictingCourtIds, []);
  }

  return ref.id;
}

/**
 * Batch-creates N numbered courts for a sport (e.g. "Court 1".."Court 4").
 */
export async function createMultipleCourts(
  baseName: string,
  count: number,
  allowedSports: SportType[],
  pricePerHour: number,
  startingIndex: number,
  sportPrices?: Partial<Record<SportType, number>>,
): Promise<void> {
  const batch = writeBatch(db);
  const type =
    allowedSports.includes("BADMINTON") && allowedSports.length === 1
      ? "BADMINTON"
      : "GROUND";

  for (let i = 0; i < count; i++) {
    const ref = doc(collection(db, COURTS_COLLECTION));
    const num = startingIndex + i;
    batch.set(ref, {
      name: count === 1 ? baseName.trim() : `${baseName.trim()} ${num}`,
      type,
      allowedSports,
      pricePerHour,
      sportPrices: sportPrices || {},
      conflictingCourtIds: [],
      displayOrder: Date.now() + i,
      isActive: true,
      createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function updateCourt(
  courtId: string,
  updates: Partial<Omit<Court, "id" | "createdAt">>,
  previousConflicts: string[] = [],
): Promise<void> {
  const ref = doc(db, COURTS_COLLECTION, courtId);
  await updateDoc(ref, updates);

  if (updates.conflictingCourtIds !== undefined) {
    await syncSymmetricConflicts(
      courtId,
      updates.conflictingCourtIds,
      previousConflicts,
    );
  }
}

export async function getActiveTodayBookingsCount(
  courtId: string,
): Promise<number> {
  const now = new Date();
  const todayISO = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;

  const q = query(
    collection(db, "bookings"),
    where("courtId", "==", courtId),
    where("date", "==", todayISO),
    where("status", "in", [
      "HOLDING",
      "PAYMENT_SUBMITTED",
      "CONFIRMED",
      "IN_PROGRESS",
    ]),
  );

  const snap = await getDocs(q);
  return snap.size;
}

export async function deleteCourt(
  courtId: string,
  previousConflicts: string[] = [],
): Promise<void> {
  if (previousConflicts.length > 0) {
    await syncSymmetricConflicts(courtId, [], previousConflicts);
  }
  await deleteDoc(doc(db, COURTS_COLLECTION, courtId));
}

async function syncSymmetricConflicts(
  courtId: string,
  newConflicts: string[],
  oldConflicts: string[],
): Promise<void> {
  const allCourtsSnap = await getDocs(collection(db, COURTS_COLLECTION));
  const courtMap = new Map<string, string[]>();
  allCourtsSnap.forEach((d) => {
    const data = d.data() as Court;
    courtMap.set(d.id, data.conflictingCourtIds || []);
  });

  const added = newConflicts.filter((id) => !oldConflicts.includes(id));
  const removed = oldConflicts.filter((id) => !newConflicts.includes(id));

  const batch = writeBatch(db);
  for (const targetId of added) {
    if (targetId === courtId || !courtMap.has(targetId)) continue;
    const existing = courtMap.get(targetId) || [];
    if (!existing.includes(courtId)) {
      batch.update(doc(db, COURTS_COLLECTION, targetId), {
        conflictingCourtIds: [...existing, courtId],
      });
    }
  }
  for (const targetId of removed) {
    if (!courtMap.has(targetId)) continue;
    const existing = courtMap.get(targetId) || [];
    batch.update(doc(db, COURTS_COLLECTION, targetId), {
      conflictingCourtIds: existing.filter((id) => id !== courtId),
    });
  }
  await batch.commit();
}

export function getCourtsForSport(courts: Court[], sport: string): Court[] {
  const sportUpper = sport.toUpperCase() as SportType;
  return courts.filter(
    (c) => c.isActive && c.allowedSports?.includes(sportUpper),
  );
}

export function getCourtHourlyRate(
  court: Court | undefined,
  sport: string,
  fallbackRates: { cricket: number; football: number; badminton: number },
): number {
  const sportUpper = sport.toUpperCase() as SportType;
  if (court?.sportPrices?.[sportUpper]) {
    return court.sportPrices[sportUpper]!;
  }
  if (court?.pricePerHour) {
    return court.pricePerHour;
  }
  if (sportUpper === "BADMINTON") return fallbackRates.badminton;
  if (sportUpper === "CRICKET") return fallbackRates.cricket;
  return fallbackRates.football;
}
