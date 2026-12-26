export function StatCard({ label, value, hint, icon: Icon, valueColor = "text-slate-900" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        {Icon && (
          <div className="rounded-lg bg-slate-50 p-2 text-slate-500 border border-slate-100">
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <p className={`mt-3 text-2xl font-semibold tracking-tight tabular-nums ${valueColor}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
