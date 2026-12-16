import { handleRequest } from "../../index";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function handle(req: Request) {
  return handleRequest(req);
}

export const GET = handle;
export const POST = handle;
