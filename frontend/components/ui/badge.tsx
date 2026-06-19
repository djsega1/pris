import { cn } from "@/lib/utils";

const variants: Record<string, string> = {
  default: "bg-gray-100 text-gray-800",
  free: "bg-green-100 text-green-800",
  hold: "bg-yellow-100 text-yellow-800",
  booked: "bg-red-100 text-red-800",
  active: "bg-blue-100 text-blue-800",
  cancelled: "bg-gray-100 text-gray-600",
  completed: "bg-purple-100 text-purple-800",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof variants }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        variants[variant] || variants.default,
        className,
      )}
      {...props}
    />
  );
}
