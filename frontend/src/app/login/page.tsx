"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const { login, register, loginAsDemo } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, password, name);
      }
      router.push("/");
    } catch {
      setError(mode === "login" ? "Invalid credentials" : "Registration failed");
    }
    setLoading(false);
  };

  const handleDemo = async () => {
    setLoading(true);
    try {
      await loginAsDemo();
      router.push("/");
    } catch {
      setError("Demo login failed — is the backend running?");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-black">
      <div className="w-full max-w-md space-y-6 p-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-ink-primary">RAIP</h1>
          <p className="text-ink-secondary mt-2">Re&apos;equil AI Intelligence Platform</p>
        </div>

        <div className="bg-surface border border-border-hairline rounded-lg p-6 space-y-4">
          <div className="flex gap-2">
            <button
              onClick={() => setMode("login")}
              className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${
                mode === "login" ? "bg-brand text-black" : "bg-page text-ink-secondary"
              }`}
            >
              Login
            </button>
            <button
              onClick={() => setMode("register")}
              className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${
                mode === "register" ? "bg-brand text-black" : "bg-page text-ink-secondary"
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "register" && (
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name"
                className="w-full bg-page text-ink-primary border border-border-hairline rounded-md px-4 py-2 text-sm"
              />
            )}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              required
              className="w-full bg-page text-ink-primary border border-border-hairline rounded-md px-4 py-2 text-sm"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
              className="w-full bg-page text-ink-primary border border-border-hairline rounded-md px-4 py-2 text-sm"
            />
            {error && <p className="text-red-400 text-sm">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand hover:opacity-90 disabled:bg-surface disabled:text-ink-muted text-black py-2 rounded-md text-sm font-medium transition-colors"
            >
              {loading ? "Loading..." : mode === "login" ? "Login" : "Register"}
            </button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border-hairline" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-surface px-2 text-ink-muted">or</span>
            </div>
          </div>

          <button
            onClick={handleDemo}
            disabled={loading}
            className="w-full bg-status-good hover:opacity-90 disabled:bg-surface disabled:text-ink-muted text-black py-2 rounded-md text-sm font-medium transition-colors"
          >
            Enter Demo Mode
          </button>
        </div>
      </div>
    </div>
  );
}
