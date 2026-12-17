import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";
import "./workbench.css";
export function Tool({
  icon: Icon,
  label,
  ...props
}: ComponentProps<"button"> & { icon: LucideIcon; label: string }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}>
      <Icon size={16} aria-hidden />
    </button>
  );
}
