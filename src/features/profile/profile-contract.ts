export interface ProfileUpdateBody {
  readonly name: string;
  readonly phone?: string;
  readonly district?: string;
  readonly address?: string;
  readonly farmName?: string;
}

export function buildProfileUpdateBody(input: {
  readonly name: string;
  readonly phone: string;
  readonly district: string;
  readonly address: string;
  readonly farmName: string;
  readonly role: "user" | "operator" | "admin";
}): ProfileUpdateBody {
  const body: ProfileUpdateBody = {
    name: input.name.trim(),
    ...(input.phone.trim() ? { phone: input.phone.trim() } : {}),
    ...(input.district.trim() ? { district: input.district.trim() } : {}),
    ...(input.address.trim() ? { address: input.address.trim() } : {}),
  };
  if (input.role === "operator") {
    if (input.farmName.trim().length === 0) {
      throw new Error("Farm or group name is required for operator accounts.");
    }
    return { ...body, farmName: input.farmName.trim() };
  }
  return body;
}

export function profileUpdateChanged(
  original: ProfileUpdateBody,
  draft: ProfileUpdateBody,
): boolean {
  return (
    original.name !== draft.name ||
    (original.phone ?? "") !== (draft.phone ?? "") ||
    (original.district ?? "") !== (draft.district ?? "") ||
    (original.address ?? "") !== (draft.address ?? "") ||
    (original.farmName ?? "") !== (draft.farmName ?? "")
  );
}
