const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = process.env.SQLITE_PATH || path.join(DATA_DIR, 'smart_garden.sqlite');

function now() {
  return new Date().toISOString();
}

function toBool(value) {
  return value === 1 || value === true;
}

function boolToInt(value) {
  return value ? 1 : 0;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number(value)));
}

function initDatabase() {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS plant_types (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      min_soil_moisture REAL NOT NULL,
      max_soil_moisture REAL NOT NULL,
      nutrient_dose REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS zones (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      plant_type_id INTEGER NOT NULL,
      soil_moisture REAL NOT NULL DEFAULT 0,
      valve_status INTEGER NOT NULL DEFAULT 0,
      irrigation_status TEXT NOT NULL DEFAULT 'idle',
      FOREIGN KEY (plant_type_id) REFERENCES plant_types(id)
    );

    CREATE TABLE IF NOT EXISTS system_status (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      temperature REAL NOT NULL DEFAULT 0,
      air_humidity REAL NOT NULL DEFAULT 0,
      water_level REAL NOT NULL DEFAULT 100,
      ph_value REAL NOT NULL DEFAULT 6.5,
      ec_value REAL NOT NULL DEFAULT 1.2,
      pump_status INTEGER NOT NULL DEFAULT 0,
      auto_mode INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sensor_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      zone_id INTEGER NOT NULL,
      soil_moisture REAL NOT NULL,
      temperature REAL NOT NULL,
      air_humidity REAL NOT NULL,
      water_level REAL NOT NULL,
      ec_value REAL NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (zone_id) REFERENCES zones(id)
    );

    CREATE TABLE IF NOT EXISTS commands (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      pump INTEGER NOT NULL DEFAULT 0,
      valve_a INTEGER NOT NULL DEFAULT 0,
      valve_b INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      zone_id INTEGER,
      action TEXT NOT NULL,
      mode TEXT NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (zone_id) REFERENCES zones(id)
    );
  `);

  seedDatabase(db);
  return db;
}

function seedDatabase(db) {
  const plantCount = db.prepare('SELECT COUNT(*) AS count FROM plant_types').get().count;
  if (plantCount === 0) {
    const insertPlant = db.prepare(
      'INSERT INTO plant_types (id, name, min_soil_moisture, max_soil_moisture, nutrient_dose) VALUES (?, ?, ?, ?, ?)'
    );
    insertPlant.run(1, 'Rau cải', 45, 70, 5);
    insertPlant.run(2, 'Xà lách', 50, 75, 4);
    insertPlant.run(3, 'Rau muống', 60, 85, 6);
    insertPlant.run(4, 'Cà chua', 40, 65, 8);
  }

  const zoneCount = db.prepare('SELECT COUNT(*) AS count FROM zones').get().count;
  if (zoneCount === 0) {
    const insertZone = db.prepare(
      'INSERT INTO zones (id, name, plant_type_id, soil_moisture, valve_status, irrigation_status) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertZone.run(1, 'Khu A', 1, 55, 0, 'idle');
    insertZone.run(2, 'Khu B', 2, 62, 0, 'idle');
  }

  const timestamp = now();
  db.prepare(
    `INSERT OR IGNORE INTO system_status
      (id, temperature, air_humidity, water_level, ph_value, ec_value, pump_status, auto_mode, updated_at)
      VALUES (1, 28, 70, 80, 6.5, 1.4, 0, 1, ?)`
  ).run(timestamp);
  db.prepare('INSERT OR IGNORE INTO commands (id, pump, valve_a, valve_b, updated_at) VALUES (1, 0, 0, 0, ?)').run(
    timestamp
  );

  const logCount = db.prepare('SELECT COUNT(*) AS count FROM activity_logs').get().count;
  if (logCount === 0) {
    addLog(db, null, 'system', 'seed', 'success', 'Khởi tạo dữ liệu mẫu cho demo');
  }
}

function addLog(db, zoneId, action, mode, status, note) {
  db.prepare(
    'INSERT INTO activity_logs (zone_id, action, mode, status, note, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(zoneId, action, mode, status, note, now());
}

function mapPlantType(row) {
  return {
    id: row.id,
    name: row.name,
    minSoilMoisture: row.min_soil_moisture,
    maxSoilMoisture: row.max_soil_moisture,
    nutrientDose: row.nutrient_dose
  };
}

function mapZone(row) {
  return {
    id: row.id,
    name: row.name,
    plantTypeId: row.plant_type_id,
    soilMoisture: row.soil_moisture,
    valveStatus: toBool(row.valve_status),
    irrigationStatus: row.irrigation_status,
    plantType: {
      id: row.plant_type_id,
      name: row.plant_type_name,
      minSoilMoisture: row.min_soil_moisture,
      maxSoilMoisture: row.max_soil_moisture,
      nutrientDose: row.nutrient_dose
    }
  };
}

function mapSystem(row) {
  return {
    temperature: row.temperature,
    airHumidity: row.air_humidity,
    waterLevel: row.water_level,
    phValue: row.ph_value,
    ecValue: row.ec_value,
    pumpStatus: toBool(row.pump_status),
    autoMode: toBool(row.auto_mode),
    updatedAt: row.updated_at
  };
}

function mapCommands(row) {
  return {
    pump: toBool(row.pump),
    valveA: toBool(row.valve_a),
    valveB: toBool(row.valve_b),
    updatedAt: row.updated_at
  };
}

function mapHistory(row) {
  return {
    id: row.id,
    zoneId: row.zone_id,
    soilMoisture: row.soil_moisture,
    temperature: row.temperature,
    airHumidity: row.air_humidity,
    waterLevel: row.water_level,
    ecValue: row.ec_value,
    createdAt: row.created_at
  };
}

function mapLog(row) {
  return {
    id: row.id,
    zoneId: row.zone_id,
    action: row.action,
    mode: row.mode,
    status: row.status,
    note: row.note,
    createdAt: row.created_at
  };
}

function getPlantTypes(db) {
  return db
    .prepare('SELECT * FROM plant_types ORDER BY id')
    .all()
    .map(mapPlantType);
}

function getZones(db) {
  return db
    .prepare(
      `SELECT
        z.*,
        p.name AS plant_type_name,
        p.min_soil_moisture,
        p.max_soil_moisture,
        p.nutrient_dose
      FROM zones z
      JOIN plant_types p ON p.id = z.plant_type_id
      ORDER BY z.id`
    )
    .all()
    .map(mapZone);
}

function getSystemStatus(db) {
  return mapSystem(db.prepare('SELECT * FROM system_status WHERE id = 1').get());
}

function getCommands(db) {
  return mapCommands(db.prepare('SELECT * FROM commands WHERE id = 1').get());
}

function getHistory(db, limit = 120) {
  return db
    .prepare('SELECT * FROM sensor_history ORDER BY created_at DESC, id DESC LIMIT ?')
    .all(limit)
    .reverse()
    .map(mapHistory);
}

function getLogs(db, limit = 100, action = null) {
  if (action) {
    return db
      .prepare('SELECT * FROM activity_logs WHERE action = ? ORDER BY created_at DESC, id DESC LIMIT ?')
      .all(action, limit)
      .map(mapLog);
  }

  return db
    .prepare('SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT ?')
    .all(limit)
    .map(mapLog);
}

function getStatusLabel(system, zones) {
  if (system.waterLevel < 5) return 'Thiếu nước nghiêm trọng';
  if (system.waterLevel < 15) return 'Thiếu nước';
  if (system.pumpStatus || zones.some((zone) => zone.valveStatus)) return 'Đang tưới';
  if (zones.some((zone) => zone.soilMoisture < zone.plantType.minSoilMoisture)) return 'Cần tưới';
  return 'Bình thường';
}

function getDashboard(db) {
  const system = getSystemStatus(db);
  const zones = getZones(db);
  const commands = getCommands(db);
  const history = getHistory(db, 120);

  return {
    system,
    commands,
    zones,
    plantTypes: getPlantTypes(db),
    latestSensor: history.at(-1) || null,
    history,
    logs: getLogs(db, 80),
    statusLabel: getStatusLabel(system, zones)
  };
}

function setAutoMode(db, enabled) {
  db.prepare('UPDATE system_status SET auto_mode = ?, updated_at = ? WHERE id = 1').run(boolToInt(enabled), now());
}

function updateCommands(db, commands, mode = 'manual') {
  const timestamp = now();
  const pump = Boolean(commands.pump || commands.valveA || commands.valveB);

  db.prepare('UPDATE commands SET pump = ?, valve_a = ?, valve_b = ?, updated_at = ? WHERE id = 1').run(
    boolToInt(pump),
    boolToInt(commands.valveA),
    boolToInt(commands.valveB),
    timestamp
  );
  db.prepare('UPDATE system_status SET pump_status = ?, updated_at = ? WHERE id = 1').run(boolToInt(pump), timestamp);
  db.prepare('UPDATE zones SET valve_status = ?, irrigation_status = ? WHERE id = 1').run(
    boolToInt(commands.valveA),
    commands.valveA ? mode : 'idle'
  );
  db.prepare('UPDATE zones SET valve_status = ?, irrigation_status = ? WHERE id = 2').run(
    boolToInt(commands.valveB),
    commands.valveB ? mode : 'idle'
  );
}

function updateSystemFromSensor(db, payload) {
  const current = getSystemStatus(db);
  const temperature = Number.isFinite(Number(payload.temperature)) ? Number(payload.temperature) : current.temperature;
  const airHumidity = Number.isFinite(Number(payload.airHumidity)) ? Number(payload.airHumidity) : current.airHumidity;
  const waterLevel = Number.isFinite(Number(payload.waterLevel))
    ? clamp(payload.waterLevel, 0, 100)
    : current.waterLevel;
  const ecValue = Number.isFinite(Number(payload.ecValue)) ? Math.max(0, Number(payload.ecValue)) : current.ecValue;
  const phValue = Number.isFinite(Number(payload.phValue)) ? clamp(payload.phValue, 0, 14) : current.phValue;

  db.prepare(
    `UPDATE system_status
      SET temperature = ?, air_humidity = ?, water_level = ?, ph_value = ?, ec_value = ?, updated_at = ?
      WHERE id = 1`
  ).run(temperature, airHumidity, waterLevel, phValue, ecValue, now());

  return getSystemStatus(db);
}

function recordSensorData(db, payload) {
  const system = updateSystemFromSensor(db, payload);
  const zones = Array.isArray(payload.zones) ? payload.zones : [];
  const updateZone = db.prepare('UPDATE zones SET soil_moisture = ? WHERE id = ?');
  const insertHistory = db.prepare(
    `INSERT INTO sensor_history
      (zone_id, soil_moisture, temperature, air_humidity, water_level, ec_value, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  for (const zone of zones) {
    const zoneId = Number(zone.zoneId);
    const soilMoisture = clamp(zone.soilMoisture, 0, 100);

    if (zoneId !== 1 && zoneId !== 2) continue;

    updateZone.run(soilMoisture, zoneId);
    insertHistory.run(
      zoneId,
      soilMoisture,
      system.temperature,
      system.airHumidity,
      system.waterLevel,
      system.ecValue,
      now()
    );
  }

  addLog(db, null, 'sensor_data', 'device', 'success', 'ESP32 đã gửi dữ liệu cảm biến');
  applySafetyAndAutoMode(db);
}

function applySafetyAndAutoMode(db) {
  const system = getSystemStatus(db);
  const zones = getZones(db);
  const currentCommands = getCommands(db);

  if (system.waterLevel < 5) {
    updateCommands(db, { pump: false, valveA: false, valveB: false }, 'safety');
    addLog(db, null, 'warning', 'auto', 'danger', 'Thiếu nước nghiêm trọng, đã tắt toàn bộ bơm và van');
    return;
  }

  if (system.waterLevel < 15) {
    addLog(db, null, 'warning', 'auto', 'warning', 'Bồn nước sắp cạn');
  }

  if (!system.autoMode) {
    updateCommands(db, currentCommands, 'manual');
    return;
  }

  const desired = {
    valveA: currentCommands.valveA,
    valveB: currentCommands.valveB
  };

  for (const zone of zones) {
    const key = zone.id === 1 ? 'valveA' : 'valveB';
    if (zone.soilMoisture < zone.plantType.minSoilMoisture) {
      if (!desired[key]) {
        addLog(db, zone.id, 'irrigation', 'auto', 'on', `Tưới tự động ${zone.name}`);
      }
      desired[key] = true;
    }

    if (zone.soilMoisture >= zone.plantType.maxSoilMoisture) {
      if (desired[key]) {
        addLog(db, zone.id, 'irrigation', 'auto', 'off', `Dừng tưới tự động ${zone.name}`);
      }
      desired[key] = false;
    }
  }

  updateCommands(db, { pump: desired.valveA || desired.valveB, valveA: desired.valveA, valveB: desired.valveB }, 'auto');
}

function updatePlantType(db, id, payload) {
  const current = db.prepare('SELECT * FROM plant_types WHERE id = ?').get(id);
  if (!current) return null;

  const name = typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : current.name;
  const minSoil = Number.isFinite(Number(payload.minSoilMoisture))
    ? clamp(payload.minSoilMoisture, 0, 100)
    : current.min_soil_moisture;
  const maxSoil = Number.isFinite(Number(payload.maxSoilMoisture))
    ? clamp(payload.maxSoilMoisture, minSoil, 100)
    : current.max_soil_moisture;
  const dose = Number.isFinite(Number(payload.nutrientDose))
    ? Math.max(0, Number(payload.nutrientDose))
    : current.nutrient_dose;

  db.prepare(
    'UPDATE plant_types SET name = ?, min_soil_moisture = ?, max_soil_moisture = ?, nutrient_dose = ? WHERE id = ?'
  ).run(name, minSoil, maxSoil, dose, id);
  addLog(db, null, 'config', 'user', 'success', `Cập nhật ngưỡng cho ${name}`);
  applySafetyAndAutoMode(db);

  return db.prepare('SELECT * FROM plant_types WHERE id = ?').get(id);
}

function updateZone(db, id, payload) {
  const current = db.prepare('SELECT * FROM zones WHERE id = ?').get(id);
  if (!current) return null;

  const name = typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : current.name;
  const plantTypeId = Number.isInteger(Number(payload.plantTypeId)) ? Number(payload.plantTypeId) : current.plant_type_id;
  const plantType = db.prepare('SELECT id FROM plant_types WHERE id = ?').get(plantTypeId);

  if (!plantType) {
    const error = new Error('Loại cây không tồn tại');
    error.status = 400;
    throw error;
  }

  db.prepare('UPDATE zones SET name = ?, plant_type_id = ? WHERE id = ?').run(name, plantTypeId, id);
  addLog(db, id, 'config', 'user', 'success', `Cập nhật cấu hình ${name}`);
  applySafetyAndAutoMode(db);

  return db.prepare('SELECT * FROM zones WHERE id = ?').get(id);
}

function setWaterLevel(db, value) {
  db.prepare('UPDATE system_status SET water_level = ?, updated_at = ? WHERE id = 1').run(clamp(value, 0, 100), now());
}

function setEcValue(db, value) {
  db.prepare('UPDATE system_status SET ec_value = ?, updated_at = ? WHERE id = 1').run(Math.max(0, Number(value)), now());
}

module.exports = {
  initDatabase,
  addLog,
  boolToInt,
  clamp,
  getCommands,
  getDashboard,
  getHistory,
  getLogs,
  getPlantTypes,
  getSystemStatus,
  getZones,
  recordSensorData,
  setAutoMode,
  setEcValue,
  setWaterLevel,
  updateCommands,
  updatePlantType,
  updateZone,
  applySafetyAndAutoMode,
  mapPlantType
};
