import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signInAction } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage() {
  if (await getCurrentUser()) redirect("/projects");
  return (
    <div className="mx-auto max-w-sm">
      <div className="card p-6">
        <h1 className="mb-6 text-2xl font-bold">Sign in</h1>
        <AuthForm mode="sign-in" action={signInAction} />
      </div>
    </div>
  );
}
