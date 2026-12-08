import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/server";
import { DEVICE_LIST_ORDER, DEVICE_LIST_SELECT, parseDevicePagination, type DevicePageResponse } from "@/lib/devices/list";

/**
 * GET /api/devices            → array com todos os dispositivos (formato antigo, usado pelo inventário).
 * GET /api/devices?page=2&pageSize=50 → { items, total, page, pageSize, totalPages }.
 * Nos dois casos só os campos de DEVICE_LIST_SELECT saem do banco.
 */
export async function GET(request: NextRequest) {
  // O middleware só confere o cookie; usuário desativado ou removido é barrado aqui.
  if (!(await getCurrentUser())) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const pagination = parseDevicePagination(request.nextUrl.searchParams);
  if (pagination === null) {
    const devices = await prisma.device.findMany({ select: DEVICE_LIST_SELECT, orderBy: DEVICE_LIST_ORDER });
    return NextResponse.json(devices);
  }
  if ("error" in pagination) return NextResponse.json({ error: pagination.error }, { status: 400 });

  const { page, pageSize } = pagination;
  const [total, items] = await prisma.$transaction([
    prisma.device.count(),
    prisma.device.findMany({
      select: DEVICE_LIST_SELECT,
      orderBy: DEVICE_LIST_ORDER,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  const body: DevicePageResponse = { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
  return NextResponse.json(body);
}
