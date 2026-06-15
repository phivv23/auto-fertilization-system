const express = require('express');
const cors = require('cors');
const {
  addLog,
  applySafetyAndAutoMode,
  getCommands,
  getDashboard,
  getHistory,
  getLogs,
  getPlantTypes,
  getSystemStatus,
  getZones,
  initDatabase,
  mapPlantType,
  recordSensorData,
  setAutoMode,
  setEcValue,
  setWaterLevel,
  updateCommands,
  updatePlantType,
  updateZone
} = require('./db');

const PORT = Number(process.env.PORT || 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const db = initDatabase();
const app = express();

app.use(
  cors({
    origin: [CLIENT_ORIGIN, 'http://127.0.0.1:5173'],
    credentials: false
  })
);
app.use(express.json({ limit: '128kb' }));

function sendDashboard(response) {
  response.json(getDashboard(db));
}

function asyncRoute(handler) {
  return (request, response, next) => Promise.resolve(handler(request, response, next)).catch(next);
}

app.get('/health', (request, response) => {
  response.json({ ok: true, service: 'smart-garden-iot-server' });
});

app.get('/api/dashboard', (request, response) => {
  sendDashboard(response);
});

app.post(
  '/api/iot/sensor-data',
  asyncRoute(async (request, response) => {
    recordSensorData(db, request.body || {});
    sendDashboard(response);
  })
);

app.get('/api/iot/commands', (request, response) => {
  response.json(getCommands(db));
});

app.get('/api/zones', (request, response) => {
  response.json(getZones(db));
});

app.put(
  '/api/zones/:id',
  asyncRoute(async (request, response) => {
    const zone = updateZone(db, Number(request.params.id), request.body || {});
    if (!zone) {
      response.status(404).json({ error: 'Không tìm thấy khu vực' });
      return;
    }
    sendDashboard(response);
  })
);

app.get('/api/plant-types', (request, response) => {
  response.json(getPlantTypes(db));
});

app.put(
  '/api/plant-types/:id',
  asyncRoute(async (request, response) => {
    const plantType = updatePlantType(db, Number(request.params.id), request.body || {});
    if (!plantType) {
      response.status(404).json({ error: 'Không tìm thấy loại cây' });
      return;
    }
    response.json(mapPlantType(plantType));
  })
);

app.get('/api/sensors/latest', (request, response) => {
  response.json(getDashboard(db).latestSensor);
});

app.get('/api/sensors/history', (request, response) => {
  const limit = Math.min(500, Math.max(1, Number(request.query.limit || 120)));
  response.json(getHistory(db, limit));
});

app.post('/api/control/auto', (request, response) => {
  const current = getSystemStatus(db);
  const enabled =
    typeof request.body?.enabled === 'boolean'
      ? request.body.enabled
      : typeof request.body?.autoMode === 'boolean'
        ? request.body.autoMode
        : !current.autoMode;

  setAutoMode(db, enabled);
  addLog(db, null, 'auto_mode', 'user', enabled ? 'on' : 'off', enabled ? 'Bật chế độ tự động' : 'Tắt chế độ tự động');
  applySafetyAndAutoMode(db);
  sendDashboard(response);
});

app.post('/api/control/water/:zoneId', (request, response) => {
  const zoneId = Number(request.params.zoneId);
  if (zoneId !== 1 && zoneId !== 2) {
    response.status(400).json({ error: 'Chỉ hỗ trợ khu 1 và khu 2' });
    return;
  }

  const system = getSystemStatus(db);
  if (system.waterLevel < 5) {
    response.status(409).json({ error: 'Mực nước quá thấp, không thể tưới thủ công' });
    return;
  }

  const commands = getCommands(db);
  const key = zoneId === 1 ? 'valveA' : 'valveB';
  const nextValue = typeof request.body?.enabled === 'boolean' ? request.body.enabled : !commands[key];
  const nextCommands = {
    valveA: commands.valveA,
    valveB: commands.valveB,
    [key]: nextValue
  };

  setAutoMode(db, false);
  updateCommands(db, { pump: nextCommands.valveA || nextCommands.valveB, ...nextCommands }, 'manual');
  addLog(
    db,
    zoneId,
    'irrigation',
    'manual',
    nextValue ? 'on' : 'off',
    `${nextValue ? 'Bật' : 'Tắt'} tưới thủ công khu ${zoneId === 1 ? 'A' : 'B'}`
  );
  sendDashboard(response);
});

app.post('/api/control/stop-all', (request, response) => {
  setAutoMode(db, false);
  updateCommands(db, { pump: false, valveA: false, valveB: false }, 'manual');
  addLog(db, null, 'stop_all', 'user', 'success', 'Dừng toàn bộ bơm và van');
  sendDashboard(response);
});

app.post('/api/control/refill-water', (request, response) => {
  setWaterLevel(db, 100);
  addLog(db, null, 'refill_water', 'user', 'success', 'Mô phỏng đổ đầy bồn nước');
  applySafetyAndAutoMode(db);
  sendDashboard(response);
});

app.post('/api/control/add-nutrient', (request, response) => {
  const system = getSystemStatus(db);
  const nextEcValue = Math.min(3, system.ecValue + 0.4);
  setEcValue(db, nextEcValue);
  addLog(db, null, 'add_nutrient', 'user', 'success', `Mô phỏng bổ sung dinh dưỡng, EC ${nextEcValue.toFixed(1)}`);
  sendDashboard(response);
});

app.get('/api/logs', (request, response) => {
  const limit = Math.min(300, Math.max(1, Number(request.query.limit || 100)));
  const action = typeof request.query.action === 'string' && request.query.action ? request.query.action : null;
  response.json(getLogs(db, limit, action));
});

app.use((request, response) => {
  response.status(404).json({ error: 'Không tìm thấy API' });
});

app.use((error, request, response, next) => {
  const status = error.status || 500;
  response.status(status).json({
    error: error.message || 'Lỗi server'
  });
});

app.listen(PORT, () => {
  console.log(`Smart garden API: http://localhost:${PORT}`);
  console.log(`Allowed frontend origin: ${CLIENT_ORIGIN}`);
});
