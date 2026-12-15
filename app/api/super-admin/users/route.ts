import { NextResponse } from "next/server";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { toErrorResponse } from "@/lib/server/errors";
import { requireSuperAdmin } from "@/lib/server/rbac";
import {
  clampPageSize,
  DEFAULT_ADMIN_PAGE_SIZE,
  timestampToMillis,
} from "@/lib/server/turf-queries";
import type { SuperAdminUserSummary, User } from "@/types/firebase";

function methodNotAllowed() {
  return NextResponse.json(
    {
      error: "Method not allowed. Super Admin is strictly read-only.",
      code: "METHOD_NOT_ALLOWED",
    },
    { status: 405, headers: { Allow: "GET" } },
  );
}

/**
 * GET /api/super-admin/users?limit=25&cursor=...
 *
 * Strictly read-only, bounded paginated platform user inspector for Super Admin.
 */
export async function GET(request: Request) {
  try {
    const authUser = await requireAuth(request);
    requireSuperAdmin(authUser);

    const { searchParams } = new URL(request.url);
    const pageSize = clampPageSize(
      searchParams.get("limit"),
      DEFAULT_ADMIN_PAGE_SIZE,
    );
    const cursor = searchParams.get("cursor")?.trim() || null;

    const db = requireAdminDb();
    let query = db
      .collection("users")
      .orderBy("createdAt", "desc")
      .limit(pageSize + 1);

    if (cursor) {
      const cursorSnap = await db.collection("users").doc(cursor).get();
      if (cursorSnap.exists) {
        query = query.startAfter(cursorSnap);
      }
    }

    const snap = await query.get();
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

    const users: SuperAdminUserSummary[] = pageDocs.map((doc) => {
      const data = doc.data() as Partial<User> & { role?: string };
      return {
        uid: doc.id,
        name: data.name ?? "",
        email: data.email ?? "",
        phone: data.phone ?? "",
        ...(data.photoURL ? { photoURL: data.photoURL } : {}),
        role: data.role ?? "user",
        createdAt: timestampToMillis(data.createdAt),
      };
    });

    return NextResponse.json({
      users,
      nextCursor: hasMore ? pageDocs[pageDocs.length - 1].id : null,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST() {
  return methodNotAllowed();
}

export async function PUT() {
  return methodNotAllowed();
}

export async function PATCH() {
  return methodNotAllowed();
}

export async function DELETE() {
  return methodNotAllowed();
}
