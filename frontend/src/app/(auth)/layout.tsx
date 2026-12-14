import { AuthArt } from "@/components/auth/AuthArt";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-3 sm:p-6">
      <div className="grid w-full max-w-5xl gap-3 rounded-[32px] bg-surface p-3 shadow-card sm:p-4 md:grid-cols-2">
        <AuthArt />
        <div className="flex items-center justify-center px-4 py-10 sm:px-10">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </div>
    </div>
  );
}
