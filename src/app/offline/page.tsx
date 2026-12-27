export const metadata = { title: "Offline" };

export default function Offline() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-3xl font-bold">You&apos;re offline</h1>
      <p className="mt-2 text-muted">Planora syncs with the cloud, so it needs a connection. Unsaved journal writing stays on this device and syncs when you&apos;re back.</p>
    </main>
  );
}
