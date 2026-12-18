import { z } from 'zod';

/** What a trailer can carry. All names are invented. */
const cargoSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** Load mass (kg), added to the empty trailer. */
  massKg: z.number().min(0).max(22000),
  /** 0 = indestructible, 1 = very fragile: scales the damage from hits. */
  fragility: z.number().min(0).max(1),
  /** Pay per km of route, before the mass bonus. */
  payPerKm: z.number().positive(),
  /** Stripe colour on the trailer. */
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  /** Driver level needed before this cargo is offered. */
  minLevel: z.number().int().min(1).default(1),
});

export type CargoDef = z.infer<typeof cargoSchema>;

const cargoData = [
  { id: 'logs', name: 'Logs', massKg: 18000, fragility: 0.1, payPerKm: 950, color: '#8a5a32' },
  {
    id: 'timber',
    name: 'Sawn timber',
    massKg: 15000,
    fragility: 0.25,
    payPerKm: 1000,
    color: '#d4a463',
  },
  { id: 'gravel', name: 'Gravel', massKg: 20000, fragility: 0.05, payPerKm: 850, color: '#9d978c' },
  {
    id: 'stone',
    name: 'Stone blocks',
    massKg: 19000,
    fragility: 0.2,
    payPerKm: 950,
    color: '#c9c3b5',
  },
  {
    id: 'containers',
    name: 'Shipping container',
    massKg: 16000,
    fragility: 0.3,
    payPerKm: 1050,
    color: '#2f6fb3',
  },
  {
    id: 'fuelDrums',
    name: 'Fuel drums',
    massKg: 10000,
    fragility: 0.6,
    payPerKm: 1300,
    color: '#c0392b',
    minLevel: 2,
  },
  { id: 'grain', name: 'Grain', massKg: 14000, fragility: 0.1, payPerKm: 900, color: '#e0c25a' },
  {
    id: 'produce',
    name: 'Fresh produce',
    massKg: 8000,
    fragility: 0.5,
    payPerKm: 1150,
    color: '#4e9a3e',
  },
  {
    id: 'steelCoils',
    name: 'Steel coils',
    massKg: 20000,
    fragility: 0.15,
    payPerKm: 1000,
    color: '#6b7680',
  },
  {
    id: 'machinery',
    name: 'Machinery',
    massKg: 12000,
    fragility: 0.45,
    payPerKm: 1250,
    color: '#e38b2c',
    minLevel: 2,
  },
  {
    id: 'goods',
    name: 'Consumer goods',
    massKg: 9000,
    fragility: 0.4,
    payPerKm: 1100,
    color: '#7c5cb8',
  },
  {
    id: 'glass',
    name: 'Glassware',
    massKg: 6000,
    fragility: 1,
    payPerKm: 1600,
    color: '#7fd3e0',
    minLevel: 3,
  },
  {
    id: 'electronics',
    name: 'Electronics',
    massKg: 5000,
    fragility: 0.8,
    payPerKm: 1500,
    color: '#2e3a59',
    minLevel: 4,
  },
] as const satisfies readonly z.input<typeof cargoSchema>[];

export const cargoTypes: readonly CargoDef[] = z.array(cargoSchema).parse(cargoData);

export type CargoId = (typeof cargoData)[number]['id'];

export const cargoById: ReadonlyMap<string, CargoDef> = new Map(cargoTypes.map((c) => [c.id, c]));

export function getCargo(id: string): CargoDef {
  const cargo = cargoById.get(id);
  if (!cargo) throw new Error(`Unknown cargo ${id}`);
  return cargo;
}
