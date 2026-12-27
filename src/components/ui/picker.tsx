"use client";

import { Check, ChevronDown } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { cn } from "@/lib/cn";

export type Option = { value: string; label: string; icon?: React.ReactNode };

/** One dropdown for every choice in the app. Type a letter to jump to an option. */
export function Picker(props: {
  /** Says what is being chosen, for screen readers. */
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  /** "field" looks like a form input, "inline" like plain text until hovered. */
  look?: "field" | "inline";
  /** Leave the icon out of the closed control. */
  hideIcon?: boolean;
  className?: string;
}) {
  const { look = "field", value } = props;
  const selected = props.options.find((o) => o.value === value);
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={`${props.label}: ${selected?.label ?? props.placeholder ?? "none"}`}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex min-w-0 items-center gap-1.5 rounded-md text-left text-sm",
          look === "field" && "h-9 w-full border border-line-strong bg-surface px-3 hover:border-[#a89fd0]",
          look === "inline" && "-mx-1.5 max-w-full px-1.5 py-1 hover:bg-line/70 data-[state=open]:bg-line/70",
          props.className,
        )}
      >
        {!props.hideIcon && selected?.icon}
        <span className={cn("truncate", !selected && "text-muted")}>{selected?.label ?? props.placeholder}</span>
        {look === "field" && <ChevronDown size={14} className="ml-auto shrink-0 text-muted" />}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={4}
          onClick={(e) => e.stopPropagation()}
          className="z-[60] max-h-80 min-w-[max(11rem,var(--radix-dropdown-menu-trigger-width))] overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-lg"
        >
          <DropdownMenu.RadioGroup value={value} onValueChange={(v) => v !== value && props.onChange(v)}>
            {props.options.map((o) => (
              <DropdownMenu.RadioItem
                key={o.value}
                value={o.value}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-hover"
              >
                {o.icon}
                <span className="flex-1">{o.label}</span>
                <DropdownMenu.ItemIndicator>
                  <Check size={14} />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
