'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect } from 'react';
import { useVehicleStore } from '../store/vehicleStore';
import { pollGamepad } from './gamepad';
import { attachKeyboard } from './keyboard';

/** Mounts keyboard listeners and polls the gamepad once per rendered frame. */
export function InputSystem() {
  useEffect(() => attachKeyboard(), []);

  useFrame(() => {
    const { connected } = pollGamepad();
    if (connected !== useVehicleStore.getState().gamepadConnected) {
      useVehicleStore.setState({ gamepadConnected: connected });
    }
  });

  return null;
}
