"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isValidLang, type LangCode } from "@/lib/languages";
import type { SessionUser } from "@/lib/types";

export function useSessionLang(options?: { redirectIfMissing?: boolean }) {
  const router = useRouter();
  const redirectIfMissing = options?.redirectIfMissing ?? true;
  const [user, setUser] = useState<SessionUser | null>(null);
  const [lang, setLang] = useState<LangCode>("ta-IN");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const savedLang =
      typeof window !== "undefined" ? localStorage.getItem("aasaan_lang") : null;

    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user: SessionUser | null }) => {
        if (!active) return;
        if (!data.user) {
          if (redirectIfMissing) router.replace("/login");
          setLoading(false);
          return;
        }
        setUser(data.user);
        if (isValidLang(savedLang)) {
          setLang(savedLang);
        } else if (isValidLang(data.user.preferredLang)) {
          setLang(data.user.preferredLang);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router, redirectIfMissing]);

  return { user, lang, setLang, loading };
}
