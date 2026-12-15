"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { mergeGuestRecentTurfsToFirestore } from "@/lib/recentTurfs";
import {
  apiGet,
  apiPost,
  getE2ETestUser,
  isE2ETestModeEnabled,
  type E2ETestUserOverride,
} from "@/services/apiClient";
import type {
  SubAdminPermissions,
  SubscriptionStatus,
  TenantRole,
  TurfStatus,
  User,
} from "@/types/firebase";

export interface AdminTurfAccess {
  turfId: string;
  turfName: string;
  slug: string;
  turfStatus: TurfStatus;
  subscriptionStatus: SubscriptionStatus;
  role: TenantRole;
  isActive: boolean;
  permissions: SubAdminPermissions;
  updatedAt?: number;
}

export interface AuthContextType {
  user: FirebaseUser | null;
  userData: User | null;
  loading: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isNewUser: boolean;
  adminTurfs: AdminTurfAccess[];
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAuthData: () => Promise<void>;
  clearNewUserFlag: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

function sanitizeHttpsPhotoUrl(url: string | null | undefined): string {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  return trimmed.startsWith("https://") ? trimmed : "";
}

function buildE2EFirebaseUser(e2e: E2ETestUserOverride): FirebaseUser {
  const token = e2e.token ?? `e2e-token-${e2e.uid}`;
  return {
    uid: e2e.uid,
    email: e2e.email,
    emailVerified: e2e.emailVerified ?? true,
    displayName: e2e.displayName ?? e2e.email.split("@")[0] ?? "E2E User",
    phoneNumber: e2e.phone ?? null,
    photoURL: sanitizeHttpsPhotoUrl(e2e.photoURL) || null,
    getIdToken: async () => token,
  } as unknown as FirebaseUser;
}

function buildE2EUserData(e2e: E2ETestUserOverride): User {
  const now = Timestamp.now();
  return {
    id: e2e.uid,
    name: e2e.displayName ?? e2e.email.split("@")[0] ?? "E2E User",
    email: e2e.email.trim().toLowerCase(),
    phone: e2e.phone ?? "",
    photoURL: sanitizeHttpsPhotoUrl(e2e.photoURL),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Ensures the signed-in user's `users/{uid}` profile exists with strictly safe fields
 * (never writing privilege fields like `role` or `isBlocked`, and never storing base64 photos).
 */
async function ensureSafeUserDocument(
  firebaseUser: FirebaseUser,
): Promise<boolean> {
  const userRef = doc(db, "users", firebaseUser.uid);
  const snap = await getDoc(userRef);
  if (snap.exists()) return false;

  const email = (firebaseUser.email ?? "").trim().toLowerCase();
  const safePhoto = sanitizeHttpsPhotoUrl(firebaseUser.photoURL);

  await setDoc(userRef, {
    id: firebaseUser.uid,
    name: firebaseUser.displayName || email.split("@")[0] || "Turf Player",
    email,
    phone: firebaseUser.phoneNumber || "",
    photoURL: safePhoto,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return true;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userData, setUserData] = useState<User | null>(null);
  const [adminTurfs, setAdminTurfs] = useState<AdminTurfAccess[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [isNewUser, setIsNewUser] = useState(false);
  const [loading, setLoading] = useState(true);

  const claimedUidRef = useRef<string | null>(null);

  const loadServerRoles = useCallback(
    async (
      firebaseUser: FirebaseUser,
      options: {
        claimInvites?: boolean;
        e2eOverride?: E2ETestUserOverride | null;
      } = {},
    ) => {
      const token = await firebaseUser.getIdToken();
      if (!token) {
        setAdminTurfs([]);
        setIsSuperAdmin(false);
        return;
      }

      // 1. Claim pending sub-admin invites once per verified sign-in session.
      if (
        options.claimInvites !== false &&
        firebaseUser.emailVerified &&
        claimedUidRef.current !== firebaseUser.uid
      ) {
        claimedUidRef.current = firebaseUser.uid;
        try {
          await apiPost<{ claimedTurfIds: string[] }>(
            "/api/auth/claim-invites",
            undefined,
            { token },
          );
        } catch {
          // Non-fatal: continue loading current memberships
        }
      }

      // 2. Load tenant memberships from server-verified endpoint.
      if (options.e2eOverride?.adminTurfs !== undefined) {
        setAdminTurfs(options.e2eOverride.adminTurfs);
      } else {
        try {
          const data = await apiGet<{ turfs: AdminTurfAccess[] }>(
            "/api/users/me/admin-turfs",
            { token },
          );
          setAdminTurfs(Array.isArray(data?.turfs) ? data.turfs : []);
        } catch {
          setAdminTurfs([]);
        }
      }

      // 3. Verify Super Admin purely server-side (never via NEXT_PUBLIC_SUPER_ADMIN_EMAILS).
      if (options.e2eOverride?.isSuperAdmin !== undefined) {
        setIsSuperAdmin(Boolean(options.e2eOverride.isSuperAdmin));
      } else {
        try {
          await apiGet("/api/super-admin/summary", { token });
          setIsSuperAdmin(true);
        } catch {
          setIsSuperAdmin(false);
        }
      }
    },
    [],
  );

  const refreshAuthData = useCallback(async () => {
    const e2eUser = getE2ETestUser();
    if (e2eUser) {
      const mockUser = buildE2EFirebaseUser(e2eUser);
      setUser(mockUser);
      setUserData(buildE2EUserData(e2eUser));
      await loadServerRoles(mockUser, {
        claimInvites: true,
        e2eOverride: e2eUser,
      });
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setAdminTurfs([]);
      setIsSuperAdmin(false);
      setIsNewUser(false);
      return;
    }

    try {
      const userSnap = await getDoc(doc(db, "users", currentUser.uid));
      if (userSnap.exists()) {
        setUserData({ id: userSnap.id, ...userSnap.data() } as User);
      }
    } catch {
      // ignore transient Firestore read errors
    }

    await loadServerRoles(currentUser, { claimInvites: false });
  }, [loadServerRoles]);

  useEffect(() => {
    // Strictly non-production E2E test-auth hook (`NODE_ENV !== "production" && NEXT_PUBLIC_E2E_TEST_MODE === "true"`).
    if (isE2ETestModeEnabled()) {
      const applyE2EUser = async () => {
        const e2eUser = getE2ETestUser();
        if (!e2eUser) {
          setUser(null);
          setUserData(null);
          setAdminTurfs([]);
          setIsSuperAdmin(false);
          claimedUidRef.current = null;
          setLoading(false);
          return;
        }

        setLoading(true);
        const mockUser = buildE2EFirebaseUser(e2eUser);
        setUser(mockUser);
        setUserData(buildE2EUserData(e2eUser));
        await loadServerRoles(mockUser, {
          claimInvites: true,
          e2eOverride: e2eUser,
        });
        setLoading(false);
      };

      void applyE2EUser();

      const handleE2EChange = () => {
        void applyE2EUser();
      };
      window.addEventListener("turf:e2e-auth-change", handleE2EChange);
      return () => {
        window.removeEventListener("turf:e2e-auth-change", handleE2EChange);
      };
    }

    let unsubUser: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (unsubUser) {
        unsubUser();
        unsubUser = null;
      }

      setUser(firebaseUser);

      if (!firebaseUser) {
        claimedUidRef.current = null;
        setUserData(null);
        setAdminTurfs([]);
        setIsSuperAdmin(false);
        setIsNewUser(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      let userLoaded = false;
      let rolesLoaded = false;
      const finishIfReady = () => {
        if (userLoaded && rolesLoaded) {
          setLoading(false);
        }
      };

      void ensureSafeUserDocument(firebaseUser)
        .then((created) => {
          if (created) setIsNewUser(true);
        })
        .catch(() => undefined);
      void mergeGuestRecentTurfsToFirestore(firebaseUser.uid).catch(
        () => undefined,
      );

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
          console.error("Error subscribing to user profile:", err);
          userLoaded = true;
          finishIfReady();
        },
      );

      void loadServerRoles(firebaseUser, { claimInvites: true }).finally(() => {
        rolesLoaded = true;
        finishIfReady();
      });
    });

    return () => {
      if (unsubUser) unsubUser();
      unsubscribe();
    };
  }, [loadServerRoles]);

  const loginWithGoogle = useCallback(async () => {
    const e2eUser = getE2ETestUser();
    if (e2eUser) {
      const mockUser = buildE2EFirebaseUser(e2eUser);
      setUser(mockUser);
      setUserData(buildE2EUserData(e2eUser));
      await loadServerRoles(mockUser, {
        claimInvites: true,
        e2eOverride: e2eUser,
      });
      return;
    }

    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const created = await ensureSafeUserDocument(result.user);
      if (created) setIsNewUser(true);
      await mergeGuestRecentTurfsToFirestore(result.user.uid);
      await loadServerRoles(result.user, { claimInvites: true });
    } catch (error) {
      console.error("Error logging in with Google:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [loadServerRoles]);

  const logout = useCallback(async () => {
    if (isE2ETestModeEnabled() && typeof window !== "undefined") {
      window.__TURF_E2E_USER__ = null;
      claimedUidRef.current = null;
      setUser(null);
      setUserData(null);
      setAdminTurfs([]);
      setIsSuperAdmin(false);
      setIsNewUser(false);
      return;
    }

    try {
      await signOut(auth);
      claimedUidRef.current = null;
      setUser(null);
      setUserData(null);
      setAdminTurfs([]);
      setIsSuperAdmin(false);
      setIsNewUser(false);
    } catch (error) {
      console.error("Error logging out:", error);
    }
  }, []);

  const clearNewUserFlag = useCallback(() => {
    setIsNewUser(false);
  }, []);

  const isAdmin = adminTurfs.some((turf) => turf.isActive !== false);

  return (
    <AuthContext.Provider
      value={{
        user,
        userData,
        loading,
        isAdmin,
        isSuperAdmin,
        isNewUser,
        adminTurfs,
        loginWithGoogle,
        logout,
        refreshAuthData,
        clearNewUserFlag,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
