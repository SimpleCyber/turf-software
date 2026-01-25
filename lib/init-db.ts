// This script initializes the courts in Firestore.
// You can run this once from your browser console or as a temporary useEffect in your app.

import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COURT_IDS } from "@/types/firebase";

export async function initializeCourts() {
  const courts = [
    {
      id: COURT_IDS.GROUND,
      name: "Main Ground",
      type: "GROUND",
      allowedSports: ["FOOTBALL", "CRICKET"],
      isActive: true,
      pricePerHour: 400,
      createdAt: serverTimestamp(),
    },
    {
      id: COURT_IDS.BADMINTON_1,
      name: "Badminton Court 1",
      type: "BADMINTON",
      allowedSports: ["BADMINTON"],
      isActive: true,
      pricePerHour: 300,
      createdAt: serverTimestamp(),
    },
    {
      id: COURT_IDS.BADMINTON_2,
      name: "Badminton Court 2",
      type: "BADMINTON",
      allowedSports: ["BADMINTON"],
      isActive: true,
      pricePerHour: 300,
      createdAt: serverTimestamp(),
    },
  ];

  console.log("Starting court initialization...");

  for (const court of courts) {
    const { id, ...courtData } = court;
    await setDoc(doc(db, "courts", id), courtData);
    console.log(`Initialized court: ${court.name}`);
  }

  console.log("Court initialization complete.");
}
