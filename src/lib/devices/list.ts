import type { Prisma } from "@prisma/client";

/**
 * Campos que a lista de dispositivos realmente usa (inventário, tabela, filtros, ordenação,
 * mapa de ligações, Wake-on-LAN e identificação em massa). Os demais (os, loggedUser,
 * openPorts, uplinkId, datas de criação) só aparecem na página do dispositivo, que tem a
 * própria rota /api/devices/[id].
 */
export const DEVICE_LIST_SELECT = {
  id: true,
  ip: true,
  ipv6: true,
  mac: true,
  hostname: true,
  alias: true,
  vendor: true,
  type: true,
  typeLocked: true,
  status: true,
  notes: true,
  lastSeenAt: true,
} satisfies Prisma.DeviceSelect;

export type DeviceListItem = Prisma.DeviceGetPayload<{ select: typeof DEVICE_LIST_SELECT }>;

/** Mais recente primeiro; o id desempata para que skip/take não repita nem pule linhas. */
export const DEVICE_LIST_ORDER = [{ lastSeenAt: "desc" }, { id: "asc" }] satisfies Prisma.DeviceOrderByWithRelationInput[];

export const DEFAULT_DEVICE_PAGE_SIZE = 50;
export const MAX_DEVICE_PAGE_SIZE = 200;

export type DevicePagination = { page: number; pageSize: number };

export type DevicePageResponse = {
  items: DeviceListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

/**
 * Lê `page` e `pageSize` da query string.
 * - Nenhum dos dois → `null`: modo legado, a rota devolve o array completo (o inventário
 *   filtra, ordena e pagina no navegador e precisa da lista toda).
 * - Algum presente → paginação no servidor; valores inválidos viram erro 400.
 */
export function parseDevicePagination(params: URLSearchParams): DevicePagination | null | { error: string } {
  const rawPage = params.get("page");
  const rawSize = params.get("pageSize");
  if (rawPage === null && rawSize === null) return null;

  const page = rawPage === null ? 1 : Number(rawPage);
  const pageSize = rawSize === null ? DEFAULT_DEVICE_PAGE_SIZE : Number(rawSize);

  if (!Number.isInteger(page) || page < 1) return { error: "page deve ser um inteiro maior ou igual a 1" };
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_DEVICE_PAGE_SIZE) {
    return { error: `pageSize deve ser um inteiro entre 1 e ${MAX_DEVICE_PAGE_SIZE}` };
  }
  return { page, pageSize };
}
