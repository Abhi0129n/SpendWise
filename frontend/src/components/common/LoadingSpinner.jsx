export default function LoadingSpinner({ size = "md", label = "Loading..." }) {
  const sizeClasses = {
    sm: "h-4 w-4 border-2",
    md: "h-7 w-7 border-[3px]",
    lg: "h-10 w-10 border-[3px]",
  };

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-6" role="status">
      <div
        className={`animate-spin rounded-full border-slate-200 border-t-slate-900 ${
          sizeClasses[size] || sizeClasses.md
        }`}
      />
      {label ? (
        <span className="text-sm font-medium text-slate-600">{label}</span>
      ) : null}
    </div>
  );
}
