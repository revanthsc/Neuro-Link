/**
 * Real Web Bluetooth integration for the ESP32 NEUROLINK Smart Glove.
 *
 * Implements explicit states:
 *   unavailable | idle | searching | connecting | connected |
 *   disconnected | permission-denied | no-devices | failed
 *
 * Never fakes a connection or silently falls back to simulated data.
 */

import { HARDWARE_CONFIG, parseSensorPayload } from '../config/hardware.js';
import { store } from '../store.js';

let activeDevice = null;
let activeCharacteristic = null;
let onPacketCallback = null;
let onDisconnectCallback = null;

export function isBluetoothSupported() {
  return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth);
}

export function setBluetoothHandlers({ onPacket, onDisconnect }) {
  onPacketCallback = onPacket;
  onDisconnectCallback = onDisconnect;
}

function handleNotification(event) {
  const value = event.target?.value;
  if (!value) return;
  const packet = parseSensorPayload(value);
  if (!packet) return;

  if (packet.battery != null) {
    store.setRuntime({ deviceBattery: Math.round(packet.battery) }, 'runtime');
  }
  store.setRuntime({ lastSyncedAt: packet.timestamp }, 'runtime-quiet');
  if (onPacketCallback) onPacketCallback(packet);
}

function handleGattDisconnected() {
  if (activeCharacteristic) {
    try {
      activeCharacteristic.removeEventListener('characteristicvaluechanged', handleNotification);
    } catch {
      // ignore
    }
  }
  activeCharacteristic = null;
  const prevName = activeDevice?.name || 'NEUROLINK Glove';

  store.setRuntime(
    {
      dataSource: 'disconnected',
      bluetoothState: 'disconnected',
      bluetoothMessage: `Lost Bluetooth connection to ${prevName}. Reconnect the glove or switch to demo mode manually.`,
      deviceBattery: null,
    },
    'connection'
  );
  if (onDisconnectCallback) onDisconnectCallback();
}

export async function connectGlove() {
  if (!isBluetoothSupported()) {
    store.setRuntime(
      {
        bluetoothState: 'unavailable',
        bluetoothMessage:
          'Web Bluetooth is not supported in this browser. Use a Chromium-based desktop or Android browser over HTTPS or localhost, or use Demo mode.',
      },
      'connection'
    );
    return false;
  }

  store.setRuntime(
    {
      bluetoothState: 'searching',
      bluetoothMessage: 'Waiting for you to select your ESP32 glove in the browser Bluetooth dialog…',
    },
    'connection'
  );

  try {
    const device = await navigator.bluetooth.requestDevice({
      filters: [
        { namePrefix: HARDWARE_CONFIG.deviceNamePrefix },
        { services: [HARDWARE_CONFIG.serviceUuid] },
      ],
      optionalServices: [HARDWARE_CONFIG.serviceUuid, HARDWARE_CONFIG.batteryServiceUuid],
    });

    if (!device) {
      store.setRuntime(
        {
          bluetoothState: 'no-devices',
          bluetoothMessage: 'No compatible NEUROLINK device was selected.',
        },
        'connection'
      );
      return false;
    }

    activeDevice = device;
    device.addEventListener('gattserverdisconnected', handleGattDisconnected);

    store.setRuntime(
      {
        bluetoothState: 'connecting',
        deviceName: device.name || 'NEUROLINK ESP32',
        bluetoothMessage: `Connecting to ${device.name || 'NEUROLINK ESP32'}…`,
      },
      'connection'
    );

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(HARDWARE_CONFIG.serviceUuid);
    const characteristic = await service.getCharacteristic(HARDWARE_CONFIG.sensorCharacteristicUuid);

    activeCharacteristic = characteristic;
    characteristic.addEventListener('characteristicvaluechanged', handleNotification);
    await characteristic.startNotifications();

    // Try reading standard Battery Service if exposed by firmware
    let batteryLevel = null;
    try {
      const battService = await server.getPrimaryService(HARDWARE_CONFIG.batteryServiceUuid);
      const battChar = await battService.getCharacteristic(HARDWARE_CONFIG.batteryCharacteristicUuid);
      const battVal = await battChar.readValue();
      batteryLevel = battVal.getUint8(0);
    } catch {
      batteryLevel = null;
    }

    store.setRuntime(
      {
        dataSource: 'live',
        bluetoothState: 'connected',
        deviceName: device.name || 'NEUROLINK ESP32',
        deviceBattery: batteryLevel,
        lastSyncedAt: Date.now(),
        bluetoothMessage: 'Receiving live sensor notifications from the glove.',
      },
      'connection'
    );
    return true;
  } catch (err) {
    const name = err?.name || '';
    const msg = err?.message || 'Bluetooth connection failed.';

    if (name === 'NotFoundError') {
      store.setRuntime(
        {
          bluetoothState: 'no-devices',
          bluetoothMessage:
            'No device was chosen or no advertising NEUROLINK glove was found nearby. Check that the ESP32 is powered on and advertising BLE.',
        },
        'connection'
      );
    } else if (name === 'SecurityError' || name === 'NotAllowedError') {
      store.setRuntime(
        {
          bluetoothState: 'permission-denied',
          bluetoothMessage:
            'Bluetooth access was denied or blocked by browser permissions. Allow Bluetooth access for this site and try again.',
        },
        'connection'
      );
    } else {
      store.setRuntime(
        {
          bluetoothState: 'failed',
          bluetoothMessage: `Could not complete BLE connection: ${msg}`,
        },
        'connection'
      );
    }
    return false;
  }
}

export function disconnectGlove() {
  if (activeDevice) {
    try {
      activeDevice.removeEventListener('gattserverdisconnected', handleGattDisconnected);
      if (activeDevice.gatt?.connected) {
        activeDevice.gatt.disconnect();
      }
    } catch {
      // ignore
    }
  }
  if (activeCharacteristic) {
    try {
      activeCharacteristic.removeEventListener('characteristicvaluechanged', handleNotification);
    } catch {
      // ignore
    }
  }
  activeDevice = null;
  activeCharacteristic = null;

  store.setRuntime(
    {
      dataSource: 'disconnected',
      bluetoothState: 'disconnected',
      deviceBattery: null,
      bluetoothMessage: 'Glove disconnected by user.',
    },
    'connection'
  );
  if (onDisconnectCallback) onDisconnectCallback();
}
