import type { Metadata } from "next";
import { Switcher } from "./Switcher";

// PROTOTYPE: frames or live 3D for /the-car, side by side for a decision. Not for search.
export const metadata: Metadata = {
  title: "The car (prototype)",
  robots: { index: false, follow: false },
};

export default function ProtoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Switcher />
    </>
  );
}
