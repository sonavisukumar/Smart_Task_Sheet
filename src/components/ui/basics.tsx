import { cn } from "@/lib/cn";

type ButtonProps = React.ComponentProps<"button"> & { variant?: "primary" | "secondary" | "ghost" | "danger" };

export function Button({ variant = "secondary", className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium disabled:opacity-50",
        variant === "primary" && "bg-brand text-white hover:bg-brand-dark",
        variant === "secondary" && "border border-line-strong bg-surface hover:bg-hover",
        variant === "ghost" && "text-muted hover:bg-hover hover:text-ink",
        variant === "danger" && "bg-danger text-white hover:bg-[#9d1c22]",
        className,
      )}
      {...props}
    />
  );
}

const field =
  "w-full rounded-md border border-line-strong bg-surface px-3 text-sm placeholder:text-[#7d78a0] hover:border-[#a89fd0]";

export const Input = ({ className, ...props }: React.ComponentProps<"input">) => (
  <input className={cn(field, "h-9", className)} {...props} />
);
export const Textarea = ({ className, ...props }: React.ComponentProps<"textarea">) => (
  <textarea className={cn(field, "field-sizing-content min-h-20 py-2 leading-relaxed", className)} {...props} />
);

export function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

export const Card = ({ className, ...props }: React.ComponentProps<"section">) => (
  <section className={cn("rounded-lg border border-line bg-surface", className)} {...props} />
);

export function PageHeader({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-2.5 text-2xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-sm text-muted">{sub}</p>}
      </div>
      <div className="flex gap-2">{children}</div>
    </header>
  );
}

export const Tag = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded bg-line px-1.5 py-0.5 text-xs font-medium text-muted">{children}</span>
);

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-6 py-10 text-center">
      <p className="text-sm font-medium">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}
