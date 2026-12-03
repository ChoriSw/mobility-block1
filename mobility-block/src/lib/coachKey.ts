const STORAGE = "mobilityblock.coachKey";

function generate() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The coach key is a private random token kept in this browser. Plans are tied to it,
 * so it works like a password: whoever holds it can edit the coach's plans.
 * Opening the app with ?key=... (the "use on another device" link) adopts that key.
 */
export function getCoachKey(): string {
  const url = new URL(window.location.href);
  const fromUrl = url.searchParams.get("key");
  if (fromUrl && /^[a-f0-9]{24,128}$/.test(fromUrl)) {
    localStorage.setItem(STORAGE, fromUrl);
    url.searchParams.delete("key");
    window.history.replaceState({}, "", url.pathname + url.search);
  }
  let key = localStorage.getItem(STORAGE);
  if (!key) {
    key = generate();
    localStorage.setItem(STORAGE, key);
  }
  return key;
}

export function deviceLink() {
  return `${window.location.origin}/?key=${getCoachKey()}`;
}

/** Replace this browser's key, e.g. with the owner key returned by coach sign-in. */
export function setCoachKey(key: string) {
  localStorage.setItem(STORAGE, key);
}

/** Sign out: forget the coach key. The next request gets a fresh random (visitor) key. */
export function clearCoachKey() {
  localStorage.removeItem(STORAGE);
}

const VISITOR = "mobilityblock.visitor";

/** Anonymous id for counting unique visitors on the client page. Not tied to anything else. */
export function visitorId(): string {
  let id = localStorage.getItem(VISITOR);
  if (!id || !/^[a-z0-9]{8,40}$/.test(id)) {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(VISITOR, id);
  }
  return id;
}
