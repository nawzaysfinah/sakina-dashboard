import Icon from './icons';

export default function ActivityCard({ icon, label, color, lines, onClick, action, narrow, meter, actionText = 'text-card-sleep' }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl ${color}`}>
      <Icon name={icon} strokeWidth={1.2} className={`pointer-events-none absolute ${narrow ? '-bottom-7 -left-9 h-24 w-24 opacity-20' : '-bottom-5 -left-5 h-28 w-28 opacity-30'}`} />
      <button onClick={onClick} className="relative block min-h-[6.5rem] w-full px-3 py-4 text-center active:bg-black/10">
        <span className="block text-xl font-bold">{label}</span>
        {lines.filter(Boolean).map(line => (
          <span key={line} className="mt-1 block text-sm font-medium">{line}</span>
        ))}
        {meter && (
          <span className="mx-auto mt-3 block max-w-[16rem]">
            <span role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(meter.value * 100)} aria-valuetext={meter.text}
              className="block h-2 overflow-hidden rounded-full bg-black/25">
              <span className="block h-full rounded-full bg-on-card" style={{ width: `${Math.max(4, meter.value * 100)}%` }} />
            </span>
            <span className="mt-1 block text-xs opacity-90">{meter.label}</span>
          </span>
        )}
      </button>
      {action && (
        <button onClick={action.onClick} disabled={action.busy}
          className={`relative mx-4 mb-4 block w-[calc(100%-2rem)] rounded-xl bg-on-card py-3 font-bold ${actionText} disabled:opacity-60`}>
          {action.label}
        </button>
      )}
    </div>
  );
}
