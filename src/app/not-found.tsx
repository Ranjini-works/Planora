import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 text-3xl font-bold">This page wandered off</h1>
      <p className="mt-2 text-muted">The link may be old, or the item was deleted.</p>
      <Link href="/today" className="mt-6 rounded-xl bg-sidebar px-4 py-2.5 font-semibold text-white">
        Back to Today
      </Link>
    </main>
  );
}
