import { Loader2 } from "lucide-react";

export function LoadingState({ label = "Loading..." }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-brand-600" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
