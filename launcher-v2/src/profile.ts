// K.OS Home (Yeni) color profiles. One choice for Home and the Quick Menu,
// saved in the page storage as kos.yeni.profile. The colors live in yeni.css
// ([data-profile="..."]). The K. dot stays logo red in every profile.
// Sahne is the default since round 15: the chosen game's own picture colors
// the whole screen (src/palette.ts). Grafit was the default before.

export type Profile = "mavi" | "kirmizi" | "grafit" | "sade" | "sahne";

// Sade (round 13c) is the flat look from the K.OS Home Lovable concept:
// sharp corners, a white focus frame and logo-red marks instead of glows.
export const PROFILES: { id: Profile; name: string }[] = [
  { id: "mavi", name: "Mavi" },
  { id: "kirmizi", name: "Kırmızı" },
  { id: "grafit", name: "Grafit" },
  { id: "sade", name: "Sade" },
  { id: "sahne", name: "Sahne" },
];

const KEY = "kos.yeni.profile";
// Round 15: a console that already saved a profile shows Sahne once, so
// everyone sees the new look after the update; choosing again in Ayarlar sticks.
const SAHNE_SHOWN = "kos.yeni.sahne-shown";

export function readProfile(): Profile {
  try {
    if (!localStorage.getItem(SAHNE_SHOWN)) {
      localStorage.setItem(SAHNE_SHOWN, "1");
      localStorage.setItem(KEY, JSON.stringify("sahne"));
      return "sahne";
    }
    const value = JSON.parse(localStorage.getItem(KEY) || '"sahne"');
    return PROFILES.some((item) => item.id === value) ? value : "sahne";
  } catch {
    return "sahne";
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
