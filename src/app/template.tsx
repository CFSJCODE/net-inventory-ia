export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-[page-fade-in_180ms_ease-out]">{children}</div>
}
