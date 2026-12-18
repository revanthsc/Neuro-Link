/**
 * ESP32 Smart Glove BLE GATT configuration and payload parser.
 *
 * Edit the UUIDs below to match the ESP32 firmware running on the glove.
 * Supported notification payload formats:
 *   1) UTF-8 JSON object:
 *      {
 *        "flex": [thumb, index, middle, ring, little], // 0-100 % flexion (or raw 0-4095 ADC if calibrated)
 *        "grip": 24.5,                                 // grip pressure in N (or 0-100 % if uncalibrated)
 *        "imu": { "pitch": 0, "roll": 0, "yaw": 0, "gx": 0, "gy": 0, "gz": 0 },
 *        "battery": 85                                 // optional 0-100 %
 *      }
 *   2) Comma-separated UTF-8 string:
 *      "thumb,index,middle,ring,little,grip,pitch,roll,yaw,gx,gy,gz"
 */

export const HARDWARE_CONFIG = {
  deviceNamePrefix: 'NEUROLINK',
  serviceUuid: '4fafc201-1fb5-459e-8fcc-c5c9c331914b',
  sensorCharacteristicUuid: 'beb5483e-36e1-4688-b7f5-ea07361b26a8',
  batteryServiceUuid: 'battery_service',
  batteryCharacteristicUuid: 'battery_level',
  expectedSampleRateHz: 20,
};

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Parses a DataView emitted by the ESP32 sensor characteristic into a normalized reading.
 * Returns null if the packet cannot be parsed.
 */
export function parseSensorPayload(dataView) {
  try {
    const decoder = new TextDecoder('utf-8');
    const text = decoder.decode(dataView.buffer, { stream: false }).trim();
    if (!text) return null;

    if (text.startsWith('{')) {
      const obj = JSON.parse(text);
      const flexArr = Array.isArray(obj.flex) ? obj.flex : [];
      const imu = obj.imu || {};
      return {
        timestamp: Date.now(),
        fingers: {
          thumb: num(flexArr[0] ?? obj.thumb),
          index: num(flexArr[1] ?? obj.index),
          middle: num(flexArr[2] ?? obj.middle),
          ring: num(flexArr[3] ?? obj.ring),
          little: num(flexArr[4] ?? obj.little ?? obj.pinky),
        },
        grip: num(obj.grip ?? obj.pressure),
        wrist: {
          pitch: num(imu.pitch ?? obj.pitch),
          roll: num(imu.roll ?? obj.roll),
          yaw: num(imu.yaw ?? obj.yaw),
        },
        gyro: {
          x: num(imu.gx ?? obj.gx),
          y: num(imu.gy ?? obj.gy),
          z: num(imu.gz ?? obj.gz),
        },
        battery: obj.battery != null ? num(obj.battery, null) : null,
      };
    }

    // Fallback: CSV string
    const parts = text.split(',').map((s) => Number(s.trim()));
    if (parts.length >= 6 && parts.slice(0, 6).every((n) => Number.isFinite(n))) {
      return {
        timestamp: Date.now(),
        fingers: {
          thumb: parts[0],
          index: parts[1],
          middle: parts[2],
          ring: parts[3],
          little: parts[4],
        },
        grip: parts[5],
        wrist: {
          pitch: num(parts[6]),
          roll: num(parts[7]),
          yaw: num(parts[8]),
        },
        gyro: {
          x: num(parts[9]),
          y: num(parts[10]),
          z: num(parts[11]),
        },
        battery: null,
      };
    }
    return null;
  } catch {
    return null;
  }
}
