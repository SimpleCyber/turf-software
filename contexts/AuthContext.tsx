"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import {
  User as FirebaseUser,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { User } from "@/types/firebase";
import { urlToBase64 } from "@/lib/imageUtils";

interface AuthContextType {
  user: FirebaseUser | null;
  userData: User | null;
  loading: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userData, setUserData] = useState<User | null>(null);
  const [isDesignatedAdmin, setIsDesignatedAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubUser: (() => void) | null = null;
    let unsubAdmin: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (unsubUser) {
        unsubUser();
        unsubUser = null;
      }
      if (unsubAdmin) {
        unsubAdmin();
        unsubAdmin = null;
      }

      setUser(firebaseUser);

      if (!firebaseUser) {
        setUserData(null);
        setIsDesignatedAdmin(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      const email = (firebaseUser.email || "").trim().toLowerCase();

      let userLoaded = false;
      let adminLoaded = !email;
      const finishIfReady = () => {
        if (userLoaded && adminLoaded) {
          setLoading(false);
        }
      };

      // Subscribe to user profile document
      const userRef = doc(db, "users", firebaseUser.uid);
      unsubUser = onSnapshot(
        userRef,
        (userDoc) => {
          if (userDoc.exists()) {
            setUserData({ id: userDoc.id, ...userDoc.data() } as User);
          } else {
            setUserData(null);
          }
          userLoaded = true;
          finishIfReady();
        },
        (err) => {
          console.error("Error subscribing to user data:", err);
          userLoaded = true;
          finishIfReady();
        },
      );

      // Strictly check the super-admin-managed `admins/{email}` whitelist
      if (email) {
        const adminRef = doc(db, "admins", email);
        unsubAdmin = onSnapshot(
          adminRef,
          async (adminDoc) => {
            const allowed =
              adminDoc.exists() && adminDoc.data()?.isActive !== false;
            setIsDesignatedAdmin(allowed);

            // Keep users/{uid}.role synced with the whitelist
            try {
              const uSnap = await getDoc(userRef);
              if (uSnap.exists()) {
                const currentRole = uSnap.data()?.role;
                if (allowed && currentRole !== "admin") {
                  await updateDoc(userRef, {
                    role: "admin",
                    updatedAt: serverTimestamp(),
                  });
                } else if (!allowed && currentRole === "admin") {
                  await updateDoc(userRef, {
                    role: "user",
                    updatedAt: serverTimestamp(),
                  });
                }
              }
            } catch {
              // ignore sync errors
            }

            adminLoaded = true;
            finishIfReady();
          },
          (err) => {
            console.error("Error checking admin whitelist:", err);
            setIsDesignatedAdmin(false);
            adminLoaded = true;
            finishIfReady();
          },
        );
      }
    });

    return () => {
      if (unsubUser) unsubUser();
      if (unsubAdmin) unsubAdmin();
      unsubscribe();
    };
  }, []);

  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const firebaseUser = result.user;
      const email = (firebaseUser.email || "").trim().toLowerCase();

      const adminDoc = email
        ? await getDoc(doc(db, "admins", email))
        : null;
      const allowedAdmin = Boolean(
        adminDoc?.exists() && adminDoc.data()?.isActive !== false,
      );
      setIsDesignatedAdmin(allowedAdmin);

      const userRef = doc(db, "users", firebaseUser.uid);
      const userDoc = await getDoc(userRef);

      if (!userDoc.exists()) {
        const base64Photo = firebaseUser.photoURL
          ? await urlToBase64(firebaseUser.photoURL)
          : "";

        const newUserData = {
          name: firebaseUser.displayName || "",
          email: email || firebaseUser.email || "",
          phone: firebaseUser.phoneNumber || "",
          photoURL: base64Photo,
          role: allowedAdmin ? "admin" : "user",
          isBlocked: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newUserData);
        const updatedDoc = await getDoc(userRef);
        setUserData({ id: updatedDoc.id, ...updatedDoc.data() } as User);
      } else {
        const existingRole = userDoc.data()?.role;
        if (allowedAdmin && existingRole !== "admin") {
          await updateDoc(userRef, {
            role: "admin",
            updatedAt: serverTimestamp(),
          });
        } else if (!allowedAdmin && existingRole === "admin") {
          await updateDoc(userRef, {
            role: "user",
            updatedAt: serverTimestamp(),
          });
        }
        const refreshed = await getDoc(userRef);
        setUserData({ id: refreshed.id, ...refreshed.data() } as User);
      }
    } catch (error) {
      console.error("Error logging in with Google:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setUserData(null);
      setIsDesignatedAdmin(false);
    } catch (error) {
      console.error("Error logging out:", error);
    }
  };

  const superAdminEmails = (process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const currentEmail = (user?.email || "").trim().toLowerCase();
  const isSuperAdmin = Boolean(
    currentEmail && superAdminEmails.includes(currentEmail),
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        userData,
        loading,
        isAdmin: isDesignatedAdmin,
        isSuperAdmin,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
