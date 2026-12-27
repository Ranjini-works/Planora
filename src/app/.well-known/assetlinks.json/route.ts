import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env.server";

/** Digital Asset Links for an optional Android TWA. Empty until fingerprints are configured. */
export function GET() {
  const body = serverEnv.androidPackage && serverEnv.androidFingerprints.length
    ? [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: serverEnv.androidPackage, sha256_cert_fingerprints: serverEnv.androidFingerprints } }]
    : [];
  return NextResponse.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
