export function getSafeReturnUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  try {
    const url = new URL(value, "https://krishihaat.local");
    if (url.origin !== "https://krishihaat.local") return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export function getRoleLandingUrl(role: unknown): "/dashboard/admin" | "/dashboard/operator" | "/" {
  if (role === "admin") return "/dashboard/admin";
  if (role === "operator") return "/dashboard/operator";
  return "/";
}
