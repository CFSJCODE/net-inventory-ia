import { DeviceInventory } from "@/components/device-inventory";
import { prisma } from "@/lib/prisma";
import { DEVICE_LIST_ORDER, DEVICE_LIST_SELECT } from "@/lib/devices/list";
import { PageHeader } from "@/components/page-header";

export default async function InventoryPage() {
  const initialDevices = await prisma.device.findMany({ select: DEVICE_LIST_SELECT, orderBy: DEVICE_LIST_ORDER });

  return (
    <div className="flex w-full flex-col gap-6 px-3 py-8 lg:px-6">
      <div>
        <PageHeader>
          Dispositivos descobertos automaticamente na sua rede local.
        </PageHeader>
      </div>
      <DeviceInventory initialDevices={initialDevices} />
    </div>
  );
}
