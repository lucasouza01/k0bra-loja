import type { Metadata } from "next";
import type { ReactNode } from "react";

/**
 * The whole admin (login + dashboard) is never translated: no browser
 * auto-translate offer (Google's `notranslate` meta) and `translate="no"`
 * on the subtree for Chrome, Edge and Safari. The admin copy is fixed.
 */
export const metadata: Metadata = {
  other: { google: "notranslate" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <div translate="no" className="notranslate contents">
      {children}
    </div>
  );
}
