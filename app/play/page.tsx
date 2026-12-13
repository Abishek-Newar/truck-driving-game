import type { Metadata } from 'next';
import { GameLoader } from './GameLoader';

export const metadata: Metadata = {
  title: 'Play — Open Haul',
};

export default function PlayPage() {
  return <GameLoader />;
}
