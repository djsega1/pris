"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout, getStoredUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const user = getStoredUser();

  const linkClass = (path: string) =>
    pathname === path
      ? "text-blue-600 font-medium"
      : "text-gray-600 hover:text-gray-900";

  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/slots" className="text-lg font-bold text-gray-900">
            Smart Booking
          </Link>
          <nav className="flex gap-4 text-sm">
            <Link href="/slots" className={linkClass("/slots")}>
              Слоты
            </Link>
            <Link href="/bookings" className={linkClass("/bookings")}>
              Мои брони
            </Link>
            {user?.role === "admin" && (
              <Link href="/admin" className={linkClass("/admin")}>
                Админ
              </Link>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-gray-500">{user?.email}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              logout();
              router.push("/login");
            }}
          >
            Выйти
          </Button>
        </div>
      </div>
    </header>
  );
}
