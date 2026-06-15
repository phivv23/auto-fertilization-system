import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Droplets,
  FlaskConical,
  Gauge,
  History,
  LayoutDashboard,
  Leaf,
  Play,
  Power,
  Settings,
  Square,
  Thermometer,
  Waves
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { getDashboard, postControl, updatePlantType, updateZone } from './api';
import type { ActivityLog, DashboardData, PlantType, SensorHistory, Zone } from './types';

type Page = 'dashboard' | 'control' | 'config' | 'charts' | 'history';

const pages: Array<{ id: Page; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'control', label: 'Điều khiển', icon: Power },
  { id: 'config', label: 'Cấu hình', icon: Settings },
  { id: 'charts', label: 'Biểu đồ', icon: Activity },
  { id: 'history', label: 'Lịch sử', icon: History }
];

function formatNumber(value: number | null | undefined, digits = 0) {
  if (!Number.isFinite(value)) return '--';
  return Number(value).toFixed(digits);
}

function formatTime(value: string | null | undefined) {
  if (!value) return '--';
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(new Date(value));
}

function statusTone(label: string) {
  if (label.includes('nghiem') || label.includes('Thiếu')) return 'bg-red-100 text-red-700 border-red-200';
  if (label.includes('Cần')) return 'bg-amber-100 text-amber-800 border-amber-200';
  if (label.includes('Đang') || label.includes('Dang')) return 'bg-sky-100 text-sky-700 border-sky-200';
  return 'bg-emerald-100 text-emerald-700 border-emerald-200';
}

function MetricCard({
  title,
  value,
  unit,
  icon: Icon,
  tone
}: {
  title: string;
  value: string;
  unit?: string;
  icon: typeof Thermometer;
  tone: string;
}) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-slate-500">{title}</span>
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${tone}`}>
          <Icon size={20} />
        </span>
      </div>
      <div className="mt-5 flex items-end gap-2">
        <strong className="text-4xl font-black leading-none text-slate-900">{value}</strong>
        {unit ? <span className="pb-1 text-sm font-bold text-slate-500">{unit}</span> : null}
      </div>
    </article>
  );
}

function ZoneCard({ zone }: { zone: Zone }) {
  const needsWater = zone.soilMoisture < zone.plantType.minSoilMoisture;
  const isWatering = zone.valveStatus;

  return (
    <article
      className={`rounded-lg border bg-white p-5 shadow-sm ${isWatering ? 'watering-zone border-sky-300' : 'border-slate-200'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-slate-900">{zone.name}</h3>
          <p className="mt-1 text-sm font-semibold text-slate-500">{zone.plantType.name}</p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-black ${
            isWatering
              ? 'border-sky-200 bg-sky-100 text-sky-700'
              : needsWater
                ? 'border-amber-200 bg-amber-100 text-amber-800'
                : 'border-emerald-200 bg-emerald-100 text-emerald-700'
          }`}
        >
          {isWatering ? 'Đang tưới' : needsWater ? 'Cần tưới' : 'Ổn định'}
        </span>
      </div>
      <div className="mt-5">
        <div className="flex items-end justify-between gap-3">
          <strong className="text-4xl font-black text-slate-900">{formatNumber(zone.soilMoisture)}%</strong>
          <span className="text-sm font-bold text-slate-500">
            {zone.plantType.minSoilMoisture}% - {zone.plantType.maxSoilMoisture}%
          </span>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full ${needsWater ? 'bg-amber-500' : 'bg-emerald-500'}`}
            style={{ width: `${Math.max(3, Math.min(100, zone.soilMoisture))}%` }}
          />
        </div>
      </div>
    </article>
  );
}

function DashboardPage({ data }: { data: DashboardData }) {
  const system = data.system;

  return (
    <div className="grid gap-5">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <MetricCard title="Nhiệt độ" value={formatNumber(system.temperature, 1)} unit="°C" icon={Thermometer} tone="bg-orange-100 text-orange-700" />
        <MetricCard title="Độ ẩm không khí" value={formatNumber(system.airHumidity)} unit="%" icon={Droplets} tone="bg-sky-100 text-sky-700" />
        <MetricCard title="Mực nước bồn" value={formatNumber(system.waterLevel)} unit="%" icon={Waves} tone="bg-cyan-100 text-cyan-700" />
        <MetricCard title="EC/TDS" value={formatNumber(system.ecValue, 1)} unit="mS/cm" icon={FlaskConical} tone="bg-violet-100 text-violet-700" />
        <MetricCard title="Máy bơm" value={system.pumpStatus ? 'Bật' : 'Tắt'} icon={Gauge} tone={system.pumpStatus ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'} />
        <MetricCard title="Hệ thống" value={data.statusLabel} icon={Bell} tone={statusTone(data.statusLabel)} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        {data.zones.map((zone) => (
          <ZoneCard key={zone.id} zone={zone} />
        ))}
      </section>
    </div>
  );
}

function ControlPage({ data, onAction }: { data: DashboardData; onAction: (action: Promise<DashboardData>) => void }) {
  const buttonBase =
    'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-black text-white shadow-sm transition hover:brightness-95 disabled:cursor-not-allowed disabled:bg-slate-400';

  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-slate-900">Điều khiển nhanh</h2>
            <p className="mt-1 text-sm font-semibold text-slate-500">Cập nhật lệnh cho ESP32 qua REST API</p>
          </div>
          <span className={`rounded-full border px-3 py-1 text-xs font-black ${data.system.autoMode ? 'border-emerald-200 bg-emerald-100 text-emerald-700' : 'border-slate-200 bg-slate-100 text-slate-600'}`}>
            {data.system.autoMode ? 'Tự động' : 'Thủ công'}
          </span>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button className={`${buttonBase} bg-emerald-600`} type="button" onClick={() => onAction(postControl('/api/control/auto', { enabled: !data.system.autoMode }))}>
            <Power size={18} />
            {data.system.autoMode ? 'Tắt tự động' : 'Bật tự động'}
          </button>
          <button className={`${buttonBase} bg-red-600`} type="button" onClick={() => onAction(postControl('/api/control/stop-all'))}>
            <Square size={18} />
            Dừng toàn bộ
          </button>
          <button className={`${buttonBase} bg-sky-600`} type="button" onClick={() => onAction(postControl('/api/control/water/1'))}>
            <Droplets size={18} />
            Tưới Khu A
          </button>
          <button className={`${buttonBase} bg-teal-600`} type="button" onClick={() => onAction(postControl('/api/control/water/2'))}>
            <Droplets size={18} />
            Tưới Khu B
          </button>
          <button className={`${buttonBase} bg-blue-600`} type="button" onClick={() => onAction(postControl('/api/control/refill-water'))}>
            <Waves size={18} />
            Đổ đầy bồn
          </button>
          <button className={`${buttonBase} bg-violet-600`} type="button" onClick={() => onAction(postControl('/api/control/add-nutrient'))}>
            <FlaskConical size={18} />
            Bổ sung dinh dưỡng
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-black text-slate-900">Trạng thái lệnh ESP32</h2>
        <div className="mt-5 grid gap-3">
          <CommandRow label="Máy bơm" active={data.commands.pump} />
          <CommandRow label="Van tưới Khu A" active={data.commands.valveA} />
          <CommandRow label="Van tưới Khu B" active={data.commands.valveB} />
        </div>
        <p className="mt-5 text-sm font-semibold text-slate-500">Cập nhật lúc {formatTime(data.commands.updatedAt)}</p>
      </div>
    </section>
  );
}

function CommandRow({ label, active }: { label: string; active: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <span className="font-bold text-slate-700">{label}</span>
      <span className={`rounded-full px-3 py-1 text-xs font-black ${active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
        {active ? 'Bật' : 'Tắt'}
      </span>
    </div>
  );
}

function ConfigPage({ data, onRefresh }: { data: DashboardData; onRefresh: (data: DashboardData) => void }) {
  return (
    <section className="grid gap-4 xl:grid-cols-[420px_1fr]">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-black text-slate-900">Khu vực trồng</h2>
        <div className="mt-5 grid gap-4">
          {data.zones.map((zone) => (
            <label key={zone.id} className="grid gap-2">
              <span className="text-sm font-bold text-slate-600">{zone.name}</span>
              <select
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800"
                value={zone.plantTypeId}
                onChange={async (event) => onRefresh(await updateZone(zone.id, { plantTypeId: Number(event.target.value) }))}
              >
                {data.plantTypes.map((plantType) => (
                  <option key={plantType.id} value={plantType.id}>
                    {plantType.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {data.plantTypes.map((plantType) => (
          <PlantTypeEditor key={plantType.id} plantType={plantType} onSaved={onRefresh} />
        ))}
      </div>
    </section>
  );
}

function PlantTypeEditor({ plantType, onSaved }: { plantType: PlantType; onSaved: (data: DashboardData) => void }) {
  const [draft, setDraft] = useState(plantType);

  useEffect(() => {
    setDraft(plantType);
  }, [plantType]);

  async function save() {
    await updatePlantType(plantType.id, draft);
    onSaved(await getDashboard());
  }

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-lg font-black text-slate-900">{plantType.name}</h3>
      <div className="mt-4 grid gap-3">
        <NumberInput label="Ẩm tối thiểu (%)" value={draft.minSoilMoisture} onChange={(value) => setDraft({ ...draft, minSoilMoisture: value })} />
        <NumberInput label="Ẩm tối đa (%)" value={draft.maxSoilMoisture} onChange={(value) => setDraft({ ...draft, maxSoilMoisture: value })} />
        <NumberInput label="Dinh dưỡng (ml/lít)" value={draft.nutrientDose} onChange={(value) => setDraft({ ...draft, nutrientDose: value })} />
      </div>
      <button className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-black text-white" type="button" onClick={save}>
        <Settings size={17} />
        Lưu cấu hình
      </button>
    </article>
  );
}

function NumberInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="grid gap-1">
      <span className="text-sm font-bold text-slate-600">{label}</span>
      <input
        className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold text-slate-800"
        type="number"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function ChartsPage({ history }: { history: SensorHistory[] }) {
  const chartData = useMemo(
    () =>
      history.map((item) => ({
        ...item,
        time: formatTime(item.createdAt),
        soilA: item.zoneId === 1 ? item.soilMoisture : null,
        soilB: item.zoneId === 2 ? item.soilMoisture : null
      })),
    [history]
  );

  return (
    <section className="grid gap-4 xl:grid-cols-2">
      <ChartPanel title="Độ ẩm đất theo thời gian">
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="time" />
          <YAxis domain={[0, 100]} />
          <Tooltip />
          <Legend />
          <Line type="monotone" dataKey="soilA" name="Khu A" stroke="#168c92" connectNulls strokeWidth={2} />
          <Line type="monotone" dataKey="soilB" name="Khu B" stroke="#2f80ed" connectNulls strokeWidth={2} />
        </LineChart>
      </ChartPanel>
      <SimpleLineChart title="Nhiệt độ" data={chartData} dataKey="temperature" unit="°C" color="#d9822b" />
      <SimpleLineChart title="Độ ẩm không khí" data={chartData} dataKey="airHumidity" unit="%" color="#2774c7" />
      <SimpleLineChart title="Mực nước" data={chartData} dataKey="waterLevel" unit="%" color="#0ea5e9" />
      <SimpleLineChart title="EC/TDS" data={chartData} dataKey="ecValue" unit="mS/cm" color="#7c3aed" />
    </section>
  );
}

function ChartPanel({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-black text-slate-900">{title}</h2>
      <div className="mt-4 h-72">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function SimpleLineChart({
  title,
  data,
  dataKey,
  unit,
  color
}: {
  title: string;
  data: Array<SensorHistory & { time: string }>;
  dataKey: keyof SensorHistory;
  unit: string;
  color: string;
}) {
  return (
    <ChartPanel title={title}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="time" />
        <YAxis />
        <Tooltip formatter={(value) => [`${value} ${unit}`, title]} />
        <Line type="monotone" dataKey={dataKey as string} name={title} stroke={color} dot={false} strokeWidth={2} />
      </LineChart>
    </ChartPanel>
  );
}

function HistoryPage({ logs }: { logs: ActivityLog[] }) {
  const [filter, setFilter] = useState('all');
  const filteredLogs = filter === 'all' ? logs : logs.filter((log) => log.action === filter);
  const actions = Array.from(new Set(logs.map((log) => log.action)));

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-black text-slate-900">Lịch sử hoạt động</h2>
        <select className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 font-semibold" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="all">Tất cả</option>
          {actions.map((action) => (
            <option key={action} value={action}>
              {action}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-3 pr-4 font-black">Thời gian</th>
              <th className="py-3 pr-4 font-black">Hành động</th>
              <th className="py-3 pr-4 font-black">Khu</th>
              <th className="py-3 pr-4 font-black">Chế độ</th>
              <th className="py-3 pr-4 font-black">Trạng thái</th>
              <th className="py-3 pr-4 font-black">Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            {filteredLogs.map((log) => (
              <tr key={log.id} className="border-b border-slate-100">
                <td className="py-3 pr-4 font-semibold text-slate-600">{formatDateTime(log.createdAt)}</td>
                <td className="py-3 pr-4 font-bold text-slate-900">{log.action}</td>
                <td className="py-3 pr-4 text-slate-600">{log.zoneId ? `Khu ${log.zoneId === 1 ? 'A' : 'B'}` : '--'}</td>
                <td className="py-3 pr-4 text-slate-600">{log.mode}</td>
                <td className="py-3 pr-4 text-slate-600">{log.status}</td>
                <td className="py-3 pr-4 text-slate-600">{log.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>('dashboard');
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    try {
      const nextData = await getDashboard();
      setData(nextData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không kết nối được backend');
    } finally {
      setLoading(false);
    }
  }

  function handleAction(action: Promise<DashboardData>) {
    action
      .then((nextData) => {
        setData(nextData);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Thao tác thất bại'));
  }

  useEffect(() => {
    refresh();
    const interval = window.setInterval(refresh, 3000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-5 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-black text-emerald-700">
            <Leaf size={16} />
            Hệ thống chăm bón cây tự động
          </div>
          <h1 className="mt-4 text-3xl font-black leading-tight text-slate-950 sm:text-5xl">Vườn rau sạch thông minh</h1>
          <p className="mt-3 text-base font-semibold text-slate-500">ESP32 Wokwi, Node.js REST API, SQLite và React Dashboard</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pages.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-black transition ${
                  page === item.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                }`}
                type="button"
                onClick={() => setPage(item.id)}
              >
                <Icon size={17} />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {error ? <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 font-bold text-red-700">{error}</div> : null}
      {loading ? <div className="mt-10 rounded-lg border border-slate-200 bg-white p-6 font-bold text-slate-600">Đang tải dữ liệu...</div> : null}

      {data ? (
        <div className="mt-6">
          {page === 'dashboard' ? <DashboardPage data={data} /> : null}
          {page === 'control' ? <ControlPage data={data} onAction={handleAction} /> : null}
          {page === 'config' ? <ConfigPage data={data} onRefresh={setData} /> : null}
          {page === 'charts' ? <ChartsPage history={data.history} /> : null}
          {page === 'history' ? <HistoryPage logs={data.logs} /> : null}
        </div>
      ) : null}
    </main>
  );
}
