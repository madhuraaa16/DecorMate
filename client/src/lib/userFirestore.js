import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { compressImageSrcToDataUrl } from "./imageForFirestore";

export function wishlistItemId(item) {
  const key = `${item.link || ""}|${item.title || ""}|${item.category || ""}`;
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  }
  return `w_${Math.abs(h).toString(36)}`;
}

export async function addWishlistItem(uid, item) {
  const id = wishlistItemId(item);
  await setDoc(doc(db, "users", uid, "wishlist", id), {
    title: item.title ?? "",
    price: item.price ?? "",
    source: item.source ?? "",
    link: item.link ?? "",
    thumbnail: item.thumbnail ?? "",
    storeColor: item.storeColor ?? "",
    storeLogo: item.storeLogo ?? "",
    rating: item.rating ?? null,
    reviews: item.reviews ?? null,
    category: item.category ?? "",
    addedAt: serverTimestamp(),
  });
  return id;
}

export async function removeWishlistItemById(uid, itemId) {
  await deleteDoc(doc(db, "users", uid, "wishlist", itemId));
}

export function subscribeWishlist(uid, onData, onError) {
  const q = query(
    collection(db, "users", uid, "wishlist"),
    orderBy("addedAt", "desc"),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onData(rows);
    },
    (err) => {
      if (onError) onError(err);
      else console.error("Wishlist listener:", err);
    },
  );
}

export async function saveUserCreation(uid, { beforeSrc, afterSrc, selectedStyle, roomType, budget }) {
  const creationId = crypto.randomUUID();
  const [beforeData, afterData] = await Promise.all([
    compressImageSrcToDataUrl(beforeSrc),
    compressImageSrcToDataUrl(afterSrc),
  ]);

  await setDoc(doc(db, "users", uid, "creations", creationId), {
    selectedStyle: selectedStyle || null,
    roomType: roomType || null,
    budget: typeof budget === "number" ? budget : null,
    createdAt: serverTimestamp(),
    imageFormat: "firestore-parts",
  });

  await setDoc(doc(db, "users", uid, "creations", creationId, "parts", "before"), {
    imageData: beforeData,
  });
  await setDoc(doc(db, "users", uid, "creations", creationId, "parts", "after"), {
    imageData: afterData,
  });

  return creationId;
}

async function mergeCreationImages(uid, docSnap) {
  const data = docSnap.data();
  const base = { id: docSnap.id, ...data };
  if (data.imageFormat !== "firestore-parts") {
    return base;
  }
  const [bSnap, aSnap] = await Promise.all([
    getDoc(doc(db, "users", uid, "creations", docSnap.id, "parts", "before")),
    getDoc(doc(db, "users", uid, "creations", docSnap.id, "parts", "after")),
  ]);
  return {
    ...base,
    beforeUrl: bSnap.exists() ? bSnap.data().imageData : base.beforeUrl || null,
    afterUrl: aSnap.exists() ? aSnap.data().imageData : base.afterUrl || null,
  };
}

export function subscribeCreations(uid, onData, onError) {
  const q = query(
    collection(db, "users", uid, "creations"),
    orderBy("createdAt", "desc"),
  );
  let gen = 0;
  return onSnapshot(
    q,
    async (snap) => {
      const myGen = ++gen;
      try {
        const rows = await Promise.all(
          snap.docs.map((d) => mergeCreationImages(uid, d)),
        );
        if (myGen === gen) onData(rows);
      } catch (e) {
        if (onError) onError(e);
        else console.error("Creations merge:", e);
      }
    },
    (err) => {
      if (onError) onError(err);
      else console.error("Creations listener:", err);
    },
  );
}
