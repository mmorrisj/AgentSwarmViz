import { useTooltip } from './tooltipStore';

/** The tooltip that follows the pointer over scene elements. */
export function Tooltip() {
  const tip = useTooltip((s) => s.tip);
  if (!tip) return null;
  return (
    <div className="tooltip" role="status" style={{ left: tip.x, top: tip.y }}>
      <strong>{tip.title}</strong>
      <span>{tip.detail}</span>
    </div>
  );
}
