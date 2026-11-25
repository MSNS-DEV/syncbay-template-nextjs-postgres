import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signUpAction } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage() {
  if (await getCurrentUser()) redirect("/projects");
  return (
    <div className="mx-auto max-w-sm">
      <div className="card p-6">
        <h1 className="mb-6 text-2xl font-bold">Create an account</h1>
        <AuthForm mode="sign-up" action={signUpAction} />
      </div>
    </div>
  );
}
