import { Check } from "lucide-react";

/** The green check that pops in when something gets finished. */
export const DoneMark = () => (
  <span aria-hidden className="pop grid size-5 place-items-center rounded-full bg-[#1c8a53] text-white">
    <Check size={13} strokeWidth={3.5} />
  </span>
);
