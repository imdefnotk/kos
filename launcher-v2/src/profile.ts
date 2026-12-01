// K.OS Home (Yeni) color profiles. One choice for Home and the Quick Menu,
// saved in the page storage as kos.yeni.profile. The colors live in yeni.css
// ([data-profile="..."]). The K. dot stays logo red in every profile.
// Grafit is the default since round 13b (matches the logo and the black case).

export type Profile = "mavi" | "kirmizi" | "grafit" | "sade";

// Sade (round 13c) is the flat look from the K.OS Home Lovable concept:
// sharp corners, a white focus frame and logo-red marks instead of glows.
export const PROFILES: { id: Profile; name: string }[] = [
  { id: "mavi", name: "Mavi" },
  { id: "kirmizi", name: "Kırmızı" },
  { id: "grafit", name: "Grafit" },
  { id: "sade", name: "Sade" },
];

const KEY = "kos.yeni.profile";

export function readProfile(): Profile {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '"grafit"');
    return PROFILES.some((item) => item.id === value) ? value : "grafit";
  } catch {
    return "grafit";
  }
}

export function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // storage unavailable: the choice lasts until the page reloads
  }
}

export function nextProfile(profile: Profile): Profile {
  const index = PROFILES.findIndex((item) => item.id === profile);
  return PROFILES[(index + 1) % PROFILES.length].id;
}
