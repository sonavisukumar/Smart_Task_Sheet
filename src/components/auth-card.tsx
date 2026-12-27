import { Brand } from "./brand";

export const AuthCard = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <main className="grid min-h-screen place-items-center bg-brand-soft p-6">
    <div className="w-full max-w-sm rounded-xl bg-surface p-8 shadow-lg">
      <div className="mb-8"><Brand /></div>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  </main>
);
