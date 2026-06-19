"use client";

import { useCallback, useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth-guard";
import { Nav } from "@/components/nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, type Booking } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.myBookings();
      setBookings(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bookings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCancel(id: number) {
    setCancelling(id);
    try {
      await api.cancelBooking(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancel failed");
    } finally {
      setCancelling(null);
    }
  }

  const statusLabel: Record<string, string> = {
    active: "Активна",
    cancelled: "Отменена",
    completed: "Завершена",
  };

  return (
    <AuthGuard>
      <div className="min-h-screen bg-gray-50">
        <Nav />
        <div className="mx-auto max-w-5xl p-4">
          <h1 className="mb-4 text-xl font-bold text-gray-900">Мои бронирования</h1>

          {error && (
            <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>
          )}

          {loading ? (
            <p className="text-gray-500">Загрузка...</p>
          ) : bookings.length === 0 ? (
            <p className="text-gray-500">У вас пока нет бронирований</p>
          ) : (
            <div className="rounded-lg border border-gray-200 bg-white">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ресурс</TableHead>
                    <TableHead>Дата и время</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead className="text-right">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bookings.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium">
                        {b.resource_title || `#${b.slot_id}`}
                      </TableCell>
                      <TableCell>
                        {b.slot_start && b.slot_end
                          ? `${formatDateTime(b.slot_start)} – ${formatDateTime(b.slot_end)}`
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            (b.status === "active"
                              ? "active"
                              : b.status === "cancelled"
                                ? "cancelled"
                                : "completed") as "active" | "cancelled" | "completed"
                          }
                        >
                          {statusLabel[b.status] || b.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {b.status === "active" && (
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={cancelling === b.id}
                            onClick={() => handleCancel(b.id)}
                          >
                            Отменить
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
