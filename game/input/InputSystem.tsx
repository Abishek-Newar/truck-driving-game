'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { useVehicleStore } from '../store/vehicleStore';
import { pollGamepad } from './gamepad';
import { attachKeyboard } from './keyboard';
import { attachMouseLook } from './look';

/** Mounts keyboard and mouse-look listeners and polls the gamepad once per rendered frame. */
export function InputSystem() {
  const canvas = useThree((s) => s.gl.domElement);
  useEffect(() => attachKeyboard(), []);
  useEffect(() => attachMouseLook(canvas), [canvas]);

  useFrame(() => {
    const { connected } = pollGamepad();
    if (connected !== useVehicleStore.getState().gamepadConnected) {
      useVehicleStore.setState({ gamepadConnected: connected });
    }
  });

  return null;
}
