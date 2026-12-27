/** Re-mounts on every navigation, giving each page a soft fade-and-rise entrance (disabled for reduced motion). */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-page min-w-0">{children}</div>;
}
