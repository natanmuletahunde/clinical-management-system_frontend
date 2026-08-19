"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { useAuth } from "@/hooks/use-auth";

const schema = z.object({
  username: z.string().min(1, "Clinical ID is required"),
  password: z.string().min(1, "Password is required"),
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const { login, user, loading } = useAuth();
  const router = useRouter();
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { username: "", password: "" } });

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, router, user]);

  return (
    <div className="clinical-bg relative flex min-h-screen flex-col overflow-hidden font-body-md text-on-background">
      <main className="relative z-10 flex flex-grow items-center justify-center p-gutter">
        <div className="w-full max-w-md">
          <div className="mb-8 flex flex-col items-center text-center">
            <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary-container text-on-primary shadow-lg shadow-primary/20">
              <Icon name="medical_services" filled className="text-5xl" />
            </div>
            <h1 className="mb-2 font-display text-4xl tracking-tight text-primary">CMS</h1>
            <p className="font-label-md text-label-md uppercase tracking-[0.2em] text-on-surface-variant">Clinical Admin System</p>
          </div>
          <div className="glass-card rounded-2xl p-10">
            <h2 className="mb-8 text-center font-headline-lg text-headline-lg text-on-surface">Staff Login</h2>
            <form
              className="space-y-6"
              onSubmit={form.handleSubmit(async (values) => {
                try {
                  await login(values.username, values.password);
                  toast.success("Signed in");
                  router.replace("/dashboard");
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Unable to sign in");
                }
              })}
            >
              <div>
                <label className="mb-2 block font-label-md text-label-md text-on-surface" htmlFor="username">Clinical ID / Username</label>
                <input id="username" className="block w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest/80 py-3.5 px-4 font-body-md text-on-surface shadow-sm focus:border-primary focus:ring-2 focus:ring-primary/20" placeholder="Enter your ID" {...form.register("username")} />
                {form.formState.errors.username ? <p className="mt-1 text-body-sm text-error">{form.formState.errors.username.message}</p> : null}
              </div>
              <div>
                <label className="mb-2 block font-label-md text-label-md text-on-surface" htmlFor="password">Password</label>
                <input id="password" type="password" className="block w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest/80 py-3.5 px-4 font-body-md shadow-sm focus:border-primary focus:ring-2 focus:ring-primary/20" placeholder="••••••••" {...form.register("password")} />
                {form.formState.errors.password ? <p className="mt-1 text-body-sm text-error">{form.formState.errors.password.message}</p> : null}
              </div>
              <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-4 text-[13px] font-label-md uppercase tracking-wider text-on-primary shadow-md" type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Signing in..." : "LOGIN"}
              </button>
            </form>
            <p className="mt-6 text-center font-body-sm text-on-surface-variant">
              Backend default:{" "}
              <button type="button" className="text-secondary hover:underline" onClick={() => { form.setValue("username", "admin"); form.setValue("password", "Admin@123"); }}>
                admin / Admin@123
              </button>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
