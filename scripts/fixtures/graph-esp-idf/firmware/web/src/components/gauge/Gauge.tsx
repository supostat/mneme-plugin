import { formatSpeed } from '../../format';

export function Gauge({ speed }: { speed: number }) {
  return <span>{formatSpeed(speed)}</span>;
}
