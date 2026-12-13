export type WorkOrderType = 'PROYEK' | 'MAINTENANCE';
export type WorkLocation = 'WORKSHOP' | 'ON_SITE';
export type WorkOrderStatus = 'BELUM_MULAI' | 'BERJALAN' | 'PENAGIHAN' | 'SELESAI' | 'TERTUNDA';
export type InventoryStatus = 'TERSEDIA' | 'MENIPIS' | 'DIPAKAI' | 'MAINTENANCE';
export type InventoryMovementType = 'MASUK' | 'KELUAR';
export type InvoiceStatus = 'DRAFT' | 'TERKIRIM' | 'LUNAS' | 'JATUH_TEMPO';
export type DocumentCategory = 'SERTIFIKAT_ISO' | 'SBU' | 'KONTRAK' | 'LAINNYA';
export type DocumentStatus = 'VALID' | 'PERLU_PERPANJANGAN' | 'EXPIRED';
export type ClientStatus = 'ACTIVE' | 'INACTIVE';
export type AttendanceStatus = 'HADIR' | 'IZIN' | 'SAKIT';

export type ModuleKey = 'PEKERJAAN' | 'KEUANGAN' | 'SDM' | 'INVENTARIS' | 'DOKUMEN' | 'KLIEN';
export type PermissionLevel = 'NONE' | 'VIEW' | 'FULL';
export type PermissionMap = Record<ModuleKey, PermissionLevel>;

export interface RoleSummary {
  id: string;
  key: string;
  label: string;
  isSuperRole: boolean;
}

export interface RoleWithPermissions extends RoleSummary {
  permissions: { module: ModuleKey; level: PermissionLevel }[];
  _count?: { users: number };
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
  role: RoleSummary;
}

export interface ClientCompany {
  id: string;
  name: string;
  industry?: string | null;
  address?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  status: ClientStatus;
  notes?: string | null;
  _count?: { workOrders: number; invoices: number };
}

export interface ClientContact {
  id: string;
  clientId: string;
  name: string;
  position?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface Employee {
  id: string;
  name: string;
  position: string;
  department?: string | null;
  skills?: string | null;
  k3Certified: boolean;
  k3ExpiryDate?: string | null;
  phone?: string | null;
  active: boolean;
  userId?: string | null;
  assignments?: { workOrder: { id: string; code: string; title: string } }[];
}

export interface Overtime {
  id: string;
  employeeId: string;
  date: string;
  isRestDay: boolean;
  jamMulai: string;
  jamSelesai: string;
  convertedHours: number;
  amount: number;
  notes?: string | null;
  employee?: { id: string; name: string; position: string };
}

export interface Attendance {
  id: string;
  employeeId: string;
  date: string;
  status: AttendanceStatus;
  picName?: string | null;
  jamMulai?: string | null;
  jamSelesai?: string | null;
  pekerjaan?: string | null;
}

export interface WorkOrderTask {
  id: string;
  workOrderId: string;
  description: string;
  done: boolean;
  sortOrder: number;
}

export interface WorkOrderPart {
  id: string;
  workOrderId: string;
  inventoryItemId?: string | null;
  inventoryItem?: InventoryItem | null;
  customName?: string | null;
  unit?: string | null;
  quantityNeeded: number | string;
  consumed: boolean;
}

export interface WorkOrder {
  id: string;
  code: string;
  title: string;
  type: WorkOrderType;
  clientId: string;
  client?: { id: string; name: string };
  location: WorkLocation;
  siteDetail?: string | null;
  description?: string | null;
  startDate: string;
  targetDate?: string | null;
  nextDueDate?: string | null;
  progressPct: number;
  status: WorkOrderStatus;
  contractValue?: number | string | null;
  clientPicName?: string | null;
  sjwPicName?: string | null;
  assignments?: { employee: { id: string; name: string; position: string } }[];
  tasks?: WorkOrderTask[];
  parts?: WorkOrderPart[];
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  brand?: string | null;
  quantity: number | string;
  quantityReserved?: number | string;
  unit: string;
  location?: string | null;
  status: InventoryStatus;
  minThreshold?: number | string | null;
}

export interface InventoryMovement {
  id: string;
  inventoryItemId: string;
  inventoryItem?: { id: string; name: string; unit: string };
  type: InventoryMovementType;
  quantity: number | string;
  quantityBefore: number | string;
  quantityAfter: number | string;
  date: string;
  personName: string;
  pricePerUnit?: number | string | null;
  totalCost?: number | string | null;
  notes?: string | null;
}

export interface Invoice {
  id: string;
  number: string;
  clientId: string;
  client?: { id: string; name: string };
  workOrderId?: string | null;
  workOrder?: { id: string; code: string; title: string } | null;
  issueDate: string;
  dueDate: string;
  amount: number | string;
  ppnAmount?: number | string;
  status: InvoiceStatus;
}

export interface CompanyDocument {
  id: string;
  title: string;
  category: DocumentCategory;
  issuedBy?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  status: DocumentStatus;
  fileUrl?: string | null;
  directusFileId?: string | null;
  notes?: string | null;
}

export interface DashboardSummary {
  activeWorkOrders?: number;
  activeContractValue?: number;
  outstandingInvoiceTotal?: number;
  activeEmployees?: number;
  inventoryLowCount?: number;
  documentsNeedAttention?: { id: string; title: string; status: string; expiryDate: string | null }[];
  documentComplianceScore?: number;
  statusBreakdown?: Record<string, number>;
  typeBreakdown?: Record<string, number>;
  revenueTrend?: { month: string; total: number }[];
}
