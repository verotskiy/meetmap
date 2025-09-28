// src/lib/profile.ts

export type Profile = {
  email: string;
  avatarDataUrl: string | null; // data:image/...;base64,...
  birthday: string | null;      // YYYY-MM-DD
  agreedBiometric: boolean;
};

const KEYS = {
  avatar: "mm_avatar",
  birthday: "mm_birthday",
  email: "mm_email",
  agreed: "mm_bio_agreed",
  registered: "mm_registered",
} as const;

export function loadProfile(): Profile | null {
  const registered = localStorage.getItem(KEYS.registered) === "1";
  if (!registered) return null;
  return {
    email: localStorage.getItem(KEYS.email) || "",
    avatarDataUrl: localStorage.getItem(KEYS.avatar),
    birthday: localStorage.getItem(KEYS.birthday),
    agreedBiometric: localStorage.getItem(KEYS.agreed) === "1",
  };
}

export function saveProfile(p: Profile) {
  if (p.email) localStorage.setItem(KEYS.email, p.email);
  if (p.avatarDataUrl) localStorage.setItem(KEYS.avatar, p.avatarDataUrl);
  if (p.birthday) localStorage.setItem(KEYS.birthday, p.birthday);
  localStorage.setItem(KEYS.agreed, p.agreedBiometric ? "1" : "0");
  localStorage.setItem(KEYS.registered, "1");
}

export function clearProfile() {
  localStorage.removeItem(KEYS.email);
  localStorage.removeItem(KEYS.avatar);
  localStorage.removeItem(KEYS.birthday);
  localStorage.removeItem(KEYS.agreed);
  localStorage.removeItem(KEYS.registered);
}