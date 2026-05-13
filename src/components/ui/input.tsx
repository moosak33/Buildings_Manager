import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-[14px] border border-slate-200 bg-white px-4 py-2 text-sm text-slate-800",
          "shadow-[0_4px_12px_rgba(15,23,42,0.04)] placeholder:text-slate-400",
          "transition-all duration-150",
          "focus-visible:outline-none focus-visible:border-sky-400 focus-visible:shadow-[0_0_0_4px_rgba(56,189,248,0.16)]",
          "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
