import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, Loader2, LogOut, MapPin } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { initials, profileQuery } from "@/lib/auth";
import { kes, shortDate } from "@/lib/format";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/profile")({
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery(context.user.id)),
  head: () => ({
    meta: [
      { title: "Your profile — Kepredikt" },
      { name: "description", content: "Update your Kepredikt name, username, photo and bio." },
      { property: "og:title", content: "Your profile — Kepredikt" },
      { property: "og:description", content: "Update your Kepredikt name, username, photo and bio." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,20}$/, "3–20 letters, numbers or _")
    .or(z.literal("")),
  location: z.string().trim().max(60),
  bio: z.string().trim().max(280),
});

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQuery(user.id));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    full_name: profile?.full_name ?? "",
    username: profile?.username ?? "",
    location: profile?.location ?? "",
    bio: profile?.bio ?? "",
  });
  type FieldKey = "full_name" | "username" | "location" | "bio";
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});

  const save = useMutation({
    mutationFn: async () => {
      const parsed = schema.safeParse(form);
      if (!parsed.success) {
        const errs: Partial<Record<FieldKey, string>> = {};
        parsed.error.issues.forEach((i) => (errs[i.path[0] as FieldKey] = i.message));
        setErrors(errs);
        throw new Error("Please fix the highlighted fields");
      }
      setErrors({});
      const v = parsed.data;
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: v.full_name, username: v.username || null, location: v.location || null, bio: v.bio || null })
        .eq("id", user.id);
      if (error) {
        if (error.code === "23505") {
          setErrors({ username: "That username is taken" });
          throw new Error("That username is taken");
        }
        throw new Error("Couldn't save your profile");
      }
    },
    onSuccess: () => {
      toast.success("Profile saved");
      qc.invalidateQueries({ queryKey: ["profile", user.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!file.type.startsWith("image/")) throw new Error("Please choose an image");
      if (file.size > 5 * 1024 * 1024) throw new Error("Photo must be under 5MB");
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw new Error("Upload failed");
      const { data: signed, error: sErr } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (sErr || !signed) throw new Error("Upload failed");
      const { error } = await supabase.from("profiles").update({ avatar_url: signed.signedUrl }).eq("id", user.id);
      if (error) throw new Error("Couldn't save your photo");
    },
    onSuccess: () => {
      toast.success("Photo updated");
      qc.invalidateQueries({ queryKey: ["profile", user.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="mx-auto max-w-xl px-4 pt-6">
      <section className="animate-rise relative overflow-hidden rounded-3xl border border-border bg-card-gradient p-5 shadow-card">
        <div className="kenya-stripe absolute inset-x-0 top-0 h-1" />
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative shrink-0 rounded-full"
            aria-label="Change profile photo"
          >
            <Avatar className="size-20 ring-2 ring-gold/60">
              <AvatarImage src={profile?.avatar_url ?? undefined} alt="" className="object-cover" />
              <AvatarFallback className="bg-surface text-xl">{initials(profile?.full_name)}</AvatarFallback>
            </Avatar>
            <span className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full bg-gold text-gold-foreground shadow-glow transition group-hover:scale-110">
              {upload.isPending ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload.mutate(f);
              e.target.value = "";
            }}
          />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold">{profile?.full_name || "Your profile"}</h1>
            {profile?.username && <p className="text-sm text-gold">@{profile.username}</p>}
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              {profile?.location && (<><MapPin className="size-3" /> {profile.location} · </>)}
              Joined {profile ? shortDate(profile.created_at) : ""}
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-background/60 px-4 py-3">
          <span className="text-sm text-muted-foreground">Balance</span>
          <span className="num font-semibold text-gold">{kes(profile?.balance ?? 0)}</span>
        </div>
      </section>

      <form
        className="mt-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Full name" error={errors.full_name}>
          <Input value={form.full_name} onChange={set("full_name")} placeholder="Wanjiku Kamau" className="h-11 rounded-xl bg-card" maxLength={80} />
        </Field>
        <Field label="Username" error={errors.username}>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
            <Input value={form.username} onChange={set("username")} placeholder="wanjiku_k" className="h-11 rounded-xl bg-card pl-7" maxLength={20} />
          </div>
        </Field>
        <Field label="Location" error={errors.location}>
          <Input value={form.location} onChange={set("location")} placeholder="Nairobi" className="h-11 rounded-xl bg-card" maxLength={60} />
        </Field>
        <Field label="Bio" error={errors.bio}>
          <Textarea value={form.bio} onChange={set("bio")} placeholder="Tell people what you follow — politics, NSE, tech…" className="min-h-24 rounded-xl bg-card" maxLength={280} />
        </Field>
        <p className="text-xs text-muted-foreground">Signed in as {user.email}</p>
        <Button type="submit" variant="hero" size="xl" className="w-full" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />} Save profile
        </Button>
      </form>

      <Button variant="ghost" className="mt-6 w-full text-muted-foreground" onClick={signOut}>
        <LogOut /> Sign out
      </Button>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string | undefined; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
