export default function VsBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={
        "inline-flex items-center justify-center rounded-full ring-1 ring-gray-300 bg-white text-[10px] leading-none w-6 h-6 font-semibold text-gray-600 " +
        className
      }
      aria-label="VS"
      title="VS"
    >
      VS
    </span>
  );
}
