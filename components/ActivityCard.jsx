export default function ActivityCard({ icon, label, color, lines, onClick, action }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl ${color} text-slate-900`}>
      <span aria-hidden className="pointer-events-none absolute -bottom-3 -left-2 text-7xl opacity-25">{icon}</span>
      <button onClick={onClick} className="relative block w-full min-h-[6.5rem] px-4 py-4 text-center active:bg-black/10">
        <span className="block text-xl font-bold">{label}</span>
        {lines.filter(Boolean).map(line => (
          <span key={line} className="mt-1 block text-sm font-medium">{line}</span>
        ))}
      </button>
      {action && (
        <button onClick={action.onClick} disabled={action.busy}
          className="relative mx-4 mb-4 block w-[calc(100%-2rem)] rounded-xl bg-slate-900 py-3 font-semibold text-white disabled:opacity-60">
          {action.label}
        </button>
      )}
    </div>
  );
}
