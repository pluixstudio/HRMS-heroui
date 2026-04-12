import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getEmployeeDocumentAccessDeniedReason,
  parseStoredDocumentPayload,
} from "@/lib/employee-document-access";

function safeFilename(name: string): string {
  return name.replace(/[^\w.\- ()]+/g, "_").slice(0, 200) || "document";
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const doc = await prisma.employeeDocument.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      employeeId: true,
      name: true,
      mimeType: true,
      fileUrl: true,
    },
  });

  if (!doc) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const deny = await getEmployeeDocumentAccessDeniedReason(
    session.user,
    doc.employeeId
  );
  if (deny) {
    return NextResponse.json({ error: deny }, { status: 403 });
  }

  const parsed = parseStoredDocumentPayload(doc.fileUrl);
  if (!parsed) {
    return NextResponse.json(
      { error: "Stored file could not be decoded" },
      { status: 500 }
    );
  }

  const mime = doc.mimeType?.trim() || parsed.mime;
  const filename = safeFilename(doc.name);

  return new NextResponse(new Uint8Array(parsed.buffer), {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
