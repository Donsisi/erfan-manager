"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const splashScreens = [
  "/Splash01.png",
  "/Splash02.png",
];

export default function Home() {
  const router = useRouter();
  const [screen, setScreen] = useState(0);

  useEffect(() => {
    const storageKey = "erfan-manager-splash-shown";

    try {
      if (sessionStorage.getItem(storageKey) === "1") {
        router.replace("/login");
        return;
      }
    } catch {}

    const secondTimer = setTimeout(() => {
      setScreen(1);
    }, 1500);

    const finishTimer = setTimeout(() => {
      try {
        sessionStorage.setItem(storageKey, "1");
      } catch {}

      router.replace("/login");
    }, 3000);

    return () => {
      clearTimeout(secondTimer);
      clearTimeout(finishTimer);
    };
  }, [router]);

  return (
    <main className="fixed inset-0 flex items-center justify-center overflow-hidden bg-[#081526]">
      <img
        key={screen}
        src={splashScreens[screen]}
        alt="Erfan Manager Splash"
        className="h-full w-full object-contain"
        style={{ animation: "splashFade 500ms ease-in-out" }}
      />

      <style>{`
        @keyframes splashFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </main>
  );
}
