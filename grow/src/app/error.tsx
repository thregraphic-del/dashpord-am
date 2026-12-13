"use client";
import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const ar = typeof document !== "undefined" ? document.documentElement.lang !== "en" : true;
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-2xl font-black text-brand-900">{ar ? "حدث خطأ غير متوقع" : "Something went wrong"}</p>
      {error.digest && <p className="ltr text-xs text-slate-400">ref: {error.digest}</p>}
      <button onClick={reset} className="btn-primary">{ar ? "إعادة المحاولة" : "Try again"}</button>
    </div>
  );
}
