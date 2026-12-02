// Round 17: the player's own name and photo. The profile button (top right)
// drops down Profil / Ayarlar; Profil opens a dialog to change both. Saved in
// the page storage as kos.yeni.user, so Home keeps them after a restart.
import { useEffect, useState } from "react";
import { FocusButton, Icon } from "./ui";
import { Keyboard, dialogBack } from "./connect";
import { playSound } from "./sound";

export type User = { name: string; avatar: number }; // avatar 0 = the K. mark
const KEY = "kos.yeni.user";
// shortcut: the count of files in public/avatars (01.jpg ...), raise it when photos are added
export const AVATAR_COUNT = 22;
export const NAME_MAX = 20;
// A longer name (Steam's) ends in "…"; letters, not UTF-16 halves, are counted
export const clipName = (name: string) => {
  const letters = Array.from(name);
  return letters.length > NAME_MAX ? letters.slice(0, NAME_MAX - 1).join("") + "…" : name;
};
const avatarSrc = (n: number) => `${import.meta.env.BASE_URL}avatars/${String(n).padStart(2, "0")}.jpg`;

export function readUser(): User {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "{}");
    return {
      name: typeof value.name === "string" ? value.name.slice(0, NAME_MAX) : "",
      avatar: Number.isInteger(value.avatar) && value.avatar >= 0 && value.avatar <= AVATAR_COUNT ? value.avatar : 0,
    };
  } catch {
    return { name: "", avatar: 0 };
  }
}

export function saveUser(user: User) {
  try {
    localStorage.setItem(KEY, JSON.stringify(user));
  } catch {
    // storage unavailable: the choice lasts until the page reloads
  }
}

// The round picture used everywhere the player is shown. key: a new photo fades in.
export function Avatar({ avatar, className = "" }: { avatar: number; className?: string }) {
  return (
    <span className={`profile-avatar ${avatar ? "has-photo" : ""} ${className}`} aria-hidden="true">
      {avatar ? <img key={avatar} src={avatarSrc(avatar)} alt="" /> : "K"}
      <span />
    </span>
  );
}

// Drops down under the profile button. Its own focus scope (dialog-account).
export function AccountMenu({
  user,
  name,
  onProfile,
  onSettings,
  onClose,
}: {
  user: User;
  name: string;
  onProfile: () => void;
  onSettings: () => void;
  onClose: () => void;
}) {
  const anchor = document.getElementById("profile")?.getBoundingClientRect();
  return (
    <div className="account-shade" onClick={onClose}>
      <nav
        className="account-menu"
        data-scope="dialog-account"
        aria-label="Hesap"
        style={anchor ? { top: anchor.bottom + 10, right: window.innerWidth - anchor.right } : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="account-head">
          <Avatar avatar={user.avatar} />
          <span>
            {name}
            <small>K.OS profili</small>
          </span>
        </div>
        <FocusButton id="account-profile" onClick={onProfile}>
          <Icon name="user" />
          <span>
            Profil
            <small>Ad ve fotoğraf</small>
          </span>
          <Icon name="chevron" />
        </FocusButton>
        <FocusButton id="account-settings" onClick={onSettings}>
          <Icon name="settings" />
          <span>
            Ayarlar
            <small>Ses, ekran, kumanda</small>
          </span>
          <Icon name="chevron" />
        </FocusButton>
      </nav>
    </div>
  );
}

// Inside the Profil dialog: the name (controller keyboard) and the photo grid
export function ProfilePanel({
  user,
  name,
  fallbackName,
  onChange,
}: {
  user: User;
  name: string;
  fallbackName: string;
  onChange: (user: User) => void;
}) {
  const [typing, setTyping] = useState(false);
  const focusSoon = (id: string) =>
    requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));
  useEffect(() => {
    dialogBack.current = typing
      ? () => {
          setTyping(false);
          focusSoon("profile-name");
          return true;
        }
      : null;
    return () => {
      dialogBack.current = null;
    };
  }, [typing]);

  if (typing)
    return (
      <Keyboard
        label={`Adın en fazla ${NAME_MAX} harf. Boş bırakırsan ${fallbackName} kullanılır.`}
        busy={false}
        secret={false}
        initial={user.name}
        max={NAME_MAX}
        submitLabel="Kaydet"
        onSubmit={(text) => {
          onChange({ ...user, name: text.trim() });
          setTyping(false);
          playSound("select");
          focusSoon("profile-name");
        }}
      />
    );
  return (
    <div className="profile-panel">
      <div className="profile-hero">
        <Avatar avatar={user.avatar} className="is-large" />
        <FocusButton id="profile-name" className="profile-name" onClick={() => setTyping(true)}>
          <span>
            {name}
            <small>Adını değiştir</small>
          </span>
          <Icon name="chevron" />
        </FocusButton>
      </div>
      <h3 className="settings-subheading">Profil fotoğrafı</h3>
      <div className="avatar-grid" role="group" aria-label="Profil fotoğrafı">
        {Array.from({ length: AVATAR_COUNT + 1 }, (_, n) => (
          <FocusButton
            id={`avatar-${n}`}
            key={n}
            className={`avatar-choice ${user.avatar === n ? "is-chosen" : ""}`}
            aria-pressed={user.avatar === n}
            aria-label={n ? `Fotoğraf ${n}` : "K. işareti"}
            onClick={() => onChange({ ...user, avatar: n })}
          >
            {n ? <img src={avatarSrc(n)} alt="" loading="lazy" /> : <b>K</b>}
            {user.avatar === n && <Icon name="check" />}
          </FocusButton>
        ))}
      </div>
    </div>
  );
}
