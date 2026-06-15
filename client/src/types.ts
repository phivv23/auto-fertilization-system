export interface PlantType {
  id: number;
  name: string;
  minSoilMoisture: number;
  maxSoilMoisture: number;
  nutrientDose: number;
}

export interface Zone {
  id: number;
  name: string;
  plantTypeId: number;
  soilMoisture: number;
  valveStatus: boolean;
  irrigationStatus: 'idle' | 'auto' | 'manual' | string;
  plantType: PlantType;
}

export interface SystemStatus {
  temperature: number;
  airHumidity: number;
  waterLevel: number;
  phValue: number;
  ecValue: number;
  pumpStatus: boolean;
  autoMode: boolean;
  updatedAt: string;
}

export interface Commands {
  pump: boolean;
  valveA: boolean;
  valveB: boolean;
  updatedAt: string;
}

export interface SensorHistory {
  id: number;
  zoneId: number;
  soilMoisture: number;
  temperature: number;
  airHumidity: number;
  waterLevel: number;
  ecValue: number;
  createdAt: string;
}

export interface ActivityLog {
  id: number;
  zoneId: number | null;
  action: string;
  mode: string;
  status: string;
  note: string;
  createdAt: string;
}

export interface DashboardData {
  system: SystemStatus;
  commands: Commands;
  zones: Zone[];
  plantTypes: PlantType[];
  latestSensor: SensorHistory | null;
  history: SensorHistory[];
  logs: ActivityLog[];
  statusLabel: string;
}
