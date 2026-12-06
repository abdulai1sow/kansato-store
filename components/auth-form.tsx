"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  signInWithEmailAndPassword,
  signUpWithEmailAndPassword,
} from "@/lib/firebase/client";

type Mode = "sign-in" | "sign-up";

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/";

  const [mode, setMode] = useState<Mode>("sign-in");
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setPending(true);

    try {
      if (mode === "sign-up") {
        const parsedAge = Number(age);
        if (!Number.isInteger(parsedAge) || parsedAge < 13 || parsedAge > 120) {
          setPending(false);
          setError("Enter an age between 13 and 120.");
          return;
        }

        if (!fullName.trim()) {
          setPending(false);
          setError("Please enter your full name.");
          return;
        }

        await signUpWithEmailAndPassword({
          email,
          password,
          fullName: fullName.trim(),
          age: parsedAge,
          phone: phone.trim(),
        });

        setPending(false);
        setMode("sign-in");
        setFullName("");
        setAge("");
        setPhone("");
        setPassword("");
        setNotice("Account created successfully. You can sign in now.");
        return;
      }

      await signInWithEmailAndPassword(email, password);
      setPending(false);
      router.push(next);
      router.refresh();
    } catch (err) {
      setPending(false);
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      setError(
        message.includes("Missing Firebase config")
          ? "Firebase is not configured yet. Add your Firebase project values to .env.local."
          : message,
      );
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-5 py-16">
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-forest">
        Kansato
      </p>
      <h1 className="mt-2 font-display text-4xl tracking-tight text-ink">
        {mode === "sign-in" ? "Welcome back" : "Create an account"}
      </h1>
      <p className="mt-2 text-sm leading-6 text-ink/55">
        {mode === "sign-in"
          ? "Sign in to check out and view your orders."
          : "Sign up to start checking out securely."}
      </p>

      <div className="mt-8 flex rounded-full bg-mist p-1">
        <button
          type="button"
          onClick={() => {
            setMode("sign-in");
            setError(null);
            setNotice(null);
          }}
          aria-pressed={mode === "sign-in"}
          className={`h-10 flex-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.14em] transition ${
            mode === "sign-in"
              ? "bg-ink text-paper"
              : "text-ink/60 hover:text-ink"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("sign-up");
            setError(null);
            setNotice(null);
          }}
          aria-pressed={mode === "sign-up"}
          className={`h-10 flex-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.14em] transition ${
            mode === "sign-up"
              ? "bg-ink text-paper"
              : "text-ink/60 hover:text-ink"
          }`}
        >
          Sign up
        </button>
      </div>

      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        {mode === "sign-up" && (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/50">
                Full name
              </span>
              <input
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="h-12 rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none transition focus:ring-2 focus:ring-forest"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/50">
                Age
              </span>
              <input
                type="number"
                required
                min={13}
                max={120}
                value={age}
                onChange={(event) => setAge(event.target.value)}
                className="h-12 rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none transition focus:ring-2 focus:ring-forest"
              />
            </label>
          </>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/50">
            Email
          </span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-12 rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none transition focus:ring-2 focus:ring-forest"
          />
        </label>

        {mode === "sign-up" && (
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/50">
              Phone
            </span>
            <input
              type="tel"
              required
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="h-12 rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none transition focus:ring-2 focus:ring-forest"
            />
          </label>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/50">
            Password
          </span>
          <input
            type="password"
            required
            minLength={6}
            autoComplete={
              mode === "sign-in" ? "current-password" : "new-password"
            }
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-12 rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none transition focus:ring-2 focus:ring-forest"
          />
        </label>

        {error && (
          <p className="rounded-xl bg-coral/10 px-3 py-2 text-sm text-coral-dark">
            {error}
          </p>
        )}

        {notice && (
          <p className="rounded-xl bg-forest/10 px-3 py-2 text-sm text-forest-dark">
            {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-2 h-12 rounded-full bg-forest px-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-paper transition hover:bg-forest-dark disabled:opacity-60"
        >
          {pending
            ? "Please wait…"
            : mode === "sign-in"
              ? "Sign in"
              : "Create account"}
        </button>
      </form>
    </div>
  );
}
