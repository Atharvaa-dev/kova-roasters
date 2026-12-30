import { FLOOR_TABLES } from '../data/cafeTables';

export { FLOOR_TABLES };

export default function FloorPlan2D({ selectedTable, onSelectTable, partySize = 2, remainingSeats = 20, reservedTables = [] }) {
  const slotFull = remainingSeats < partySize;
  const areas = [
    { key: 'WINDOW_SEAFACE', name: 'Seaface windows' },
    { key: 'COFFEE_BAR', name: 'Coffee bar' },
    { key: 'QUIET_BOOTH', name: 'Quiet booths' },
    { key: 'GARDEN_COURTYARD', name: 'Garden courtyard' },
  ];

  return (
    <div className="floorplan-wrap" role="region" aria-label="Accessible 2D café floor plan">
      <div className="plan-key" aria-label="Table status legend">
        <span>Fits your group</span>
        <span className="is-selected">Selected</span>
        {reservedTables.length > 0 && <span className="is-disabled">Reserved</span>}
        {(slotFull || FLOOR_TABLES.some(t => t.seats < partySize)) && (
          <span className="is-disabled">{slotFull ? 'Slot full' : 'Too small'}</span>
        )}
      </div>
      <div className="plan-areas">
        {areas.map(area => (
          <div key={area.key} className="plan-area" role="group" aria-label={area.name}>
            <strong>{area.name}</strong>
            <div className="plan-tables">
              {FLOOR_TABLES.filter(tb => tb.zone === area.key).map(tb => {
                const taken = reservedTables.includes(tb.code);
                const fits = !taken && !slotFull && tb.seats >= partySize;
                const active = selectedTable === tb.code && fits;
                const status = taken ? 'reserved' : active ? 'selected' : slotFull ? 'slot full' : fits ? 'fits your group' : 'too small for party';
                return (
                  <button
                    type="button"
                    key={tb.code}
                    aria-label={`${tb.label}, ${tb.seats} seats, ${status}`}
                    aria-pressed={active}
                    aria-disabled={!fits}
                    disabled={!fits}
                    title={`${tb.label} · ${status}`}
                    onClick={() => onSelectTable?.(tb)}
                  >
                    <b>{active && '✓ '}{tb.code}</b>
                    <span>{taken ? 'Reserved' : `${tb.seats} seats`}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
