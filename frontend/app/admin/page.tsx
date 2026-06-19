"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth-guard";
import { Nav } from "@/components/nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, type Booking, type Resource } from "@/lib/api";
import type { UserProfile } from "@/lib/auth";
import { formatDateTime, todayISO } from "@/lib/utils";

export default function AdminPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [newResource, setNewResource] = useState({
    title: "",
    description: "",
    capacity: 1,
    location: "",
  });
  const [dialogOpen, setDialogOpen] = useState(false);

  const [slotGen, setSlotGen] = useState({
    resource_id: "",
    start_date: todayISO(),
    end_date: todayISO(),
    slot_duration_minutes: 60,
    start_hour: 9,
    end_hour: 18,
  });

  const loadAll = useCallback(async () => {
    try {
      const [res, bk, us] = await Promise.all([
        api.resources(),
        api.adminBookings(),
        api.adminUsers(),
      ]);
      setResources(res);
      setBookings(bk);
      setUsers(us);
      if (res.length > 0 && !slotGen.resource_id) {
        setSlotGen((s) => ({ ...s, resource_id: String(res[0].id) }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data");
    }
  }, [slotGen.resource_id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateResource(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.createResource({
        title: newResource.title,
        description: newResource.description || undefined,
        capacity: newResource.capacity,
        location: newResource.location || undefined,
      });
      setMessage("Ресурс создан");
      setDialogOpen(false);
      setNewResource({ title: "", description: "", capacity: 1, location: "" });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    }
  }

  async function handleDeactivate(id: number) {
    if (!confirm("Деактивировать ресурс?")) return;
    try {
      await api.deactivateResource(id);
      setMessage("Ресурс деактивирован");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deactivate failed");
    }
  }

  async function handleGenerateSlots(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const result = await api.generateSlots(Number(slotGen.resource_id), {
        start_date: slotGen.start_date,
        end_date: slotGen.end_date,
        slot_duration_minutes: slotGen.slot_duration_minutes,
        start_hour: slotGen.start_hour,
        end_hour: slotGen.end_hour,
      });
      setMessage(`Создано слотов: ${result.created}`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generate failed");
    }
  }

  async function handleSearchBookings(e: FormEvent) {
    e.preventDefault();
    try {
      const data = await api.adminBookings(search || undefined);
      setBookings(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    }
  }

  async function handleRoleChange(userId: number, role: string) {
    try {
      await api.updateUserRole(userId, role);
      setMessage("Роль обновлена");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Role update failed");
    }
  }

  return (
    <AuthGuard adminOnly>
      <div className="min-h-screen bg-gray-50">
        <Nav />
        <div className="mx-auto max-w-6xl p-4">
          <h1 className="mb-4 text-xl font-bold text-gray-900">Панель администратора</h1>

          {error && (
            <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>
          )}
          {message && (
            <div className="mb-4 rounded-md bg-green-50 p-3 text-sm text-green-700">{message}</div>
          )}

          <Tabs defaultValue="resources">
            <TabsList>
              <TabsTrigger value="resources">Ресурсы</TabsTrigger>
              <TabsTrigger value="slots">Генерация слотов</TabsTrigger>
              <TabsTrigger value="bookings">Все брони</TabsTrigger>
              <TabsTrigger value="users">Пользователи</TabsTrigger>
            </TabsList>

            <TabsContent value="resources">
              <div className="mb-4 flex justify-end">
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                  <DialogTrigger asChild>
                    <Button>Создать ресурс</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Новый ресурс</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateResource} className="space-y-4">
                      <div className="space-y-2">
                        <Label>Название</Label>
                        <Input
                          value={newResource.title}
                          onChange={(e) =>
                            setNewResource({ ...newResource, title: e.target.value })
                          }
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Описание</Label>
                        <Input
                          value={newResource.description}
                          onChange={(e) =>
                            setNewResource({ ...newResource, description: e.target.value })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Вместимость</Label>
                        <Input
                          type="number"
                          min={1}
                          value={newResource.capacity}
                          onChange={(e) =>
                            setNewResource({
                              ...newResource,
                              capacity: Number(e.target.value),
                            })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Локация</Label>
                        <Input
                          value={newResource.location}
                          onChange={(e) =>
                            setNewResource({ ...newResource, location: e.target.value })
                          }
                        />
                      </div>
                      <Button type="submit" className="w-full">
                        Создать
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
              <div className="rounded-lg border border-gray-200 bg-white">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Название</TableHead>
                      <TableHead>Категория</TableHead>
                      <TableHead>Вместимость</TableHead>
                      <TableHead>Локация</TableHead>
                      <TableHead>Статус</TableHead>
                      <TableHead className="text-right">Действия</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {resources.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.title}</TableCell>
                        <TableCell>{r.category_name || "—"}</TableCell>
                        <TableCell>{r.capacity}</TableCell>
                        <TableCell>{r.location || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={r.status === "active" ? "active" : "cancelled"}>
                            {r.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {r.status === "active" && (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleDeactivate(r.id)}
                            >
                              Деактивировать
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="slots">
              <form
                onSubmit={handleGenerateSlots}
                className="max-w-md space-y-4 rounded-lg border border-gray-200 bg-white p-6"
              >
                <div className="space-y-2">
                  <Label>Ресурс</Label>
                  <select
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    value={slotGen.resource_id}
                    onChange={(e) =>
                      setSlotGen({ ...slotGen, resource_id: e.target.value })
                    }
                    required
                  >
                    {resources.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Начало</Label>
                    <Input
                      type="date"
                      value={slotGen.start_date}
                      onChange={(e) =>
                        setSlotGen({ ...slotGen, start_date: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Конец</Label>
                    <Input
                      type="date"
                      value={slotGen.end_date}
                      onChange={(e) =>
                        setSlotGen({ ...slotGen, end_date: e.target.value })
                      }
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Длит. (мин)</Label>
                    <Input
                      type="number"
                      value={slotGen.slot_duration_minutes}
                      onChange={(e) =>
                        setSlotGen({
                          ...slotGen,
                          slot_duration_minutes: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Начало (ч)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={23}
                      value={slotGen.start_hour}
                      onChange={(e) =>
                        setSlotGen({ ...slotGen, start_hour: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Конец (ч)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={24}
                      value={slotGen.end_hour}
                      onChange={(e) =>
                        setSlotGen({ ...slotGen, end_hour: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>
                <Button type="submit">Сгенерировать</Button>
              </form>
            </TabsContent>

            <TabsContent value="bookings">
              <form onSubmit={handleSearchBookings} className="mb-4 flex gap-2">
                <Input
                  placeholder="Поиск по email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="max-w-xs"
                />
                <Button type="submit" variant="outline">
                  Найти
                </Button>
              </form>
              <div className="rounded-lg border border-gray-200 bg-white">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Пользователь</TableHead>
                      <TableHead>Ресурс</TableHead>
                      <TableHead>Время</TableHead>
                      <TableHead>Статус</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bookings.map((b) => (
                      <TableRow key={b.id}>
                        <TableCell>{b.id}</TableCell>
                        <TableCell>{b.user_email || b.user_id}</TableCell>
                        <TableCell>{b.resource_title || "—"}</TableCell>
                        <TableCell>
                          {b.slot_start ? formatDateTime(b.slot_start) : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={b.status === "active" ? "active" : "cancelled"}>
                            {b.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="users">
              <div className="rounded-lg border border-gray-200 bg-white">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Имя</TableHead>
                      <TableHead>Роль</TableHead>
                      <TableHead className="text-right">Действия</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>{u.email}</TableCell>
                        <TableCell>{u.full_name || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={u.role === "admin" ? "active" : "default"}>
                            {u.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <select
                            className="rounded-md border border-gray-300 px-2 py-1 text-sm"
                            value={u.role}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          >
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </AuthGuard>
  );
}
