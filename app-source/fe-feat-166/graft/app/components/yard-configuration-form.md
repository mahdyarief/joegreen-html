# app/components/yard-configuration-form.tsx

- Mode · type · L19-L19 — type Mode = "create" | "edit";
- FormValues · type · L20-L20 — type FormValues = { YardCandidateId: string; name: string; status: "ACTIVE" | "INACTIVE" };
- validCapacity · function · L21-L23 — validCapacity = (value: number | null | undefined)
- displayMeters · function · L24-L24 — displayMeters = (value: number | null)
- ApiError · type · L31-L31 — type ApiError = { response?: { status?: number; data?: { message?: string } }; message?: string };
- YardConfigurationForm · function · L33-L36 — function YardConfigurationForm({ mode }: { mode: Mode })
- YardForm · function · L38-L262 — function YardForm({ mode }: { mode: Mode })
