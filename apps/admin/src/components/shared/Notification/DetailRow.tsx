interface DetailRowProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}

export function DetailRow({ icon, label, value }: DetailRowProps) {
  return (
    <div className="flex items-center gap-3 py-2 border-b border-outline-variant">
      <div className="flex-shrink-0">{icon}</div>
      <div>
        <p className="text-xs text-outline">{label}</p>
        <p className="text-sm font-medium text-on-surface">{value}</p>
      </div>
    </div>
  );
}
