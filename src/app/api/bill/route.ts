import { PDFDocument } from "pdf-lib";
import { hasKey } from "@/lib/sarvam/client";
import { startExtract } from "@/lib/sarvam/docai";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import { seal } from "@/lib/server/token";

export const maxDuration = 30;

const MAX_FILE = 4 * 1024 * 1024;
const MAX_PAGES = 3;

/** Trust the bytes, not the name or the declared type. */
function sniff(b: Buffer): "application/pdf" | "image/jpeg" | "image/png" | null {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}

/** The file goes straight to Sarvam and is never written to disk here. */
export async function POST(req: Request) {
  if (limited(req, "bill", 4, 20)) return fail("rate_limited");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE + 64 * 1024) return fail("too_large");
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof Blob)) return fail("bad_request");
  if (file.size > MAX_FILE) return fail("too_large");
  let data: Buffer = Buffer.from(await file.arrayBuffer());
  const type = sniff(data);
  if (!type) return fail("bad_file");
  if (type === "application/pdf") {
    try {
      const src = await PDFDocument.load(data);
      if (src.getPageCount() > MAX_PAGES) {
        const cut = await PDFDocument.create();
        for (const page of await cut.copyPages(src, [...Array(MAX_PAGES).keys()])) cut.addPage(page);
        data = Buffer.from(await cut.save());
      }
    } catch {
      return fail("bad_file");
    }
  }
  if (!hasKey()) return fail("not_configured");
  try {
    const ext = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }[type];
    return Response.json({ job: seal("bill", await startExtract(data, `bill.${ext}`, type), 10 * 60) });
  } catch (e) {
    return fail(sarvamFailure("bill", e));
  }
}
