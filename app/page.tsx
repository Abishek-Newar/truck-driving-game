import Link from 'next/link';

export default function LandingPage() {
  return (
    <main className="relative flex min-h-full flex-col items-center justify-center overflow-hidden px-6">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,#3b2a1a_0%,#0a0a0a_60%)]" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-[repeating-linear-gradient(90deg,transparent_0_46%,#f5c84222_46%_54%,transparent_54%_100%)] [mask-image:linear-gradient(to_top,black,transparent)] bg-size-[160px_100%] opacity-60" />

      <p className="mb-3 text-xs tracking-[0.35em] text-amber-300/80 uppercase">
        Open-world trucking
      </p>
      <h1 className="text-center text-6xl font-black tracking-tight sm:text-7xl">
        Open <span className="text-amber-400">Haul</span>
      </h1>
      <p className="mt-4 max-w-md text-center text-neutral-400">
        Drive heavy trucks across an open map and take on delivery jobs, right in your browser.
      </p>

      <div className="mt-10 flex w-full max-w-xs flex-col gap-3">
        <Link
          href="/play"
          className="rounded-lg bg-amber-400 px-6 py-3 text-center font-semibold text-neutral-950 transition hover:bg-amber-300 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-none"
        >
          Play as Guest
        </Link>
        <button
          type="button"
          disabled
          className="cursor-not-allowed rounded-lg border border-neutral-700 px-6 py-3 font-semibold text-neutral-500"
          title="Accounts are coming in a later update"
        >
          Login <span className="text-xs font-normal">(coming soon)</span>
        </button>
      </div>

      <p className="mt-8 text-xs text-neutral-500">
        No account needed to play. Best on desktop with keyboard or gamepad.
      </p>
    </main>
  );
}
