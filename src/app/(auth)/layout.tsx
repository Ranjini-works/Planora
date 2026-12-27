import { BloomMark } from "@/components/shell/bloom-mark";
import { branding } from "@/config/branding";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-text lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <BloomMark className="h-10 w-10" />
          <span className="text-xl font-bold">{branding.name}</span>
        </div>
        <div className="relative z-10 max-w-md">
          <p className="text-[42px] leading-[1.08] font-bold tracking-tight">
            A calm home for <span className="text-[#d9bfd2]">your whole life.</span>
          </p>
          <p className="mt-4 text-sidebar-muted">Plans, habits, college, health, money, memories and your diary, in one private place.</p>
        </div>
        <div className="grid grid-cols-4 gap-3">
          {[
            ["Events", "bg-peach"],
            ["To-dos", "bg-sage"],
            ["Habits", "bg-lavender"],
            ["Bills", "bg-butter"],
          ].map(([label, bg]) => (
            <div key={label} className={`${bg} rounded-2xl p-3 text-ink`}>
              <p className="eyebrow !text-[9.5px]">{label}</p>
              <div className="mt-2 h-2 w-8 rounded-full bg-black/10" />
            </div>
          ))}
        </div>
      </aside>
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <BloomMark className="h-10 w-10" />
            <span className="text-xl font-bold">{branding.name}</span>
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
