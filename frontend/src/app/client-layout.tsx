"use client";

import { AuthProvider } from "@/lib/auth";
import AuthLayout from "./auth-layout";

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AuthLayout>{children}</AuthLayout>
    </AuthProvider>
  );
}
