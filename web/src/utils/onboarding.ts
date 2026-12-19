import type { OnboardingProfile } from "../types/user";

export function getOnboardingProfile(): OnboardingProfile | null {
  try {
    const raw = localStorage.getItem("onboardingProfile");

    if (!raw) return null;

    const profile = JSON.parse(raw) as Partial<OnboardingProfile> | null;

    if (
      !profile ||
      typeof profile.name !== "string" ||
      !profile.name.trim() ||
      (profile.role !== "freshman" && profile.role !== "student")
    ) {
      return null;
    }

    return {
      name: profile.name.trim(),
      role: profile.role,
      character: profile.character === "cat" ? "cat" : "rabbit",
    };
  } catch {
    return null;
  }
}
