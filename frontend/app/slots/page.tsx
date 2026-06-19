"use client";

import { useCallback, useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth-guard";
import { Nav } from "@/components/nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, type Resource, type Slot } from "@/lib/api";
import { formatTime, todayISO } from "@/lib/utils";

function Countdown({ expiresAt, onExpire }: { expiresAt: string; onExpire: () => void }) {
  const [seconds, setSeconds] = useState(() =>
    Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)),
  );

  useEffect(() => {
    const interval = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000),
      );
      setSeconds(remaining);
      if (remaining <= 0) {
        onExpire();
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, onExpire]);

  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return (
    <span className="text-sm font-mono text-yellow-700">
      {m}:{s.toString().padStart(2, "0")}
    </span>
  );
}

export default function SlotsPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedResource, setSelectedResource] = useState<number | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [date, setDate] = useState(todayISO());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [heldSlot, setHeldSlot] = useState<{ slotId: number; expiresAt: string } | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const categories = Array.from(
    new Set(resources.map((r) => r.category_name).filter(Boolean)),
  ) as string[];

  const filteredResources =
    categoryFilter === "all"
      ? resources
      : resources.filter((r) => r.category_name === categoryFilter);

  const loadResources = useCallback(async () => {
    try {
      const data = await api.resources();
      setResources(data);
      if (data.length > 0 && selectedResource === null) {
        setSelectedResource(data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load resources");
    }
  }, [selectedResource]);

  const loadSlots = useCallback(async () => {
    if (!selectedResource) return;
    setLoading(true);
    setError("");
    try {
      const data = await api.slots({
        resource_id: selectedResource,
        date,
        page,
        page_size: 20,
      });
      setSlots(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load slots");
    } finally {
      setLoading(false);
    }
  }, [selectedResource, date, page]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  async function handleHold(slotId: number) {
    setActionLoading(slotId);
    setError("");
    try {
      const result = await api.hold(slotId);
      setHeldSlot({ slotId: result.slot_id, expiresAt: result.expires_at });
      await loadSlots();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hold failed");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleConfirm() {
    if (!heldSlot) return;
    setActionLoading(heldSlot.slotId);
    setError("");
    try {
      await api.confirm(heldSlot.slotId);
      setHeldSlot(null);
      await loadSlots();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Confirm failed");
    } finally {
      setActionLoading(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 20));

  const statusVariant = (status: string) => {
    if (status === "free") return "free";
    if (status === "hold") return "hold";
    if (status === "booked") return "booked";
    return "default";
  };

  return (
    <AuthGuard>
      <div className="min-h-screen bg-gray-50">
        <Nav />
        {heldSlot && (
          <div className="sticky top-0 z-10 flex items-center justify-between bg-yellow-100 border-b border-yellow-300 px-6 py-3 shadow">
            <span className="text-sm font-medium text-yellow-800">
              Слот зарезервирован — подтвердите бронирование:&nbsp;
              <Countdown expiresAt={heldSlot.expiresAt} onExpire={() => { setHeldSlot(null); loadSlots(); }} />
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={handleConfirm}
                disabled={actionLoading !== null}
              >
                Подтвердить
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setHeldSlot(null)}
                disabled={actionLoading !== null}
              >
                Отмена
              </Button>
            </div>
          </div>
        )}
        <div className="mx-auto flex max-w-7xl gap-6 p-4">
          <aside className="w-64 shrink-0 space-y-4">
            <div>
              <h2 className="mb-2 text-sm font-semibold text-gray-700">Категория</h2>
              <select
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">Все</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-semibold text-gray-700">Ресурсы</h2>
              <ul className="space-y-1">
                {filteredResources.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedResource(r.id);
                        setPage(1);
                        setHeldSlot(null);
                      }}
                      className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                        selectedResource === r.id
                          ? "bg-blue-100 text-blue-800 font-medium"
                          : "hover:bg-gray-100 text-gray-700"
                      }`}
                    >
                      <div>{r.title}</div>
                      <div className="text-xs text-gray-500">
                        {r.category_name} · {r.capacity} мест
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <main className="flex-1">
            <div className="mb-4 flex items-center justify-between">
              <h1 className="text-xl font-bold text-gray-900">Доступные слоты</h1>
              <Input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setPage(1);
                  setHeldSlot(null);
                }}
                className="w-auto"
              />
            </div>

            {error && (
              <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>
            )}

            {heldSlot && (
              <div className="mb-4 flex items-center justify-between rounded-md border border-yellow-200 bg-yellow-50 p-4">
                <div>
                  <p className="font-medium text-yellow-900">Слот зарезервирован</p>
                  <p className="text-sm text-yellow-700">
                    Подтвердите бронирование в течение{" "}
                    <Countdown
                      expiresAt={heldSlot.expiresAt}
                      onExpire={() => {
                        setHeldSlot(null);
                        loadSlots();
                      }}
                    />
                  </p>
                </div>
                <Button onClick={handleConfirm} disabled={actionLoading !== null}>
                  Подтвердить
                </Button>
              </div>
            )}

            {loading ? (
              <p className="text-gray-500">Загрузка...</p>
            ) : slots.length === 0 ? (
              <p className="text-gray-500">Нет слотов на выбранную дату</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-4 shadow-sm"
                  >
                    <div>
                      <p className="font-medium text-gray-900">
                        {formatTime(slot.start_time)} – {formatTime(slot.end_time)}
                      </p>
                      <Badge variant={statusVariant(slot.status) as "free" | "hold" | "booked"}>
                        {slot.status === "free"
                          ? "Свободен"
                          : slot.status === "hold"
                            ? "Резерв"
                            : "Занят"}
                      </Badge>
                    </div>
                    {slot.status === "free" && (
                      <Button
                        size="sm"
                        onClick={() => handleHold(slot.id)}
                        disabled={actionLoading === slot.id || heldSlot !== null}
                      >
                        Забронировать
                      </Button>
                    )}
                    {slot.status === "hold" && heldSlot?.slotId === slot.id && (
                      <Button size="sm" onClick={handleConfirm} disabled={actionLoading !== null}>
                        Подтвердить
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Назад
                </Button>
                <span className="text-sm text-gray-600">
                  {page} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Вперёд
                </Button>
              </div>
            )}
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
