/**
 * Vesper Codex II — "Living Sanctuary".
 *
 * A fixed, GPU-cheap atmosphere layer behind the entire folio: slow-drifting
 * liturgical aurora, a barely-there desktop corona, a depth veil and a few
 * drifting candle motes. Pure CSS, zero JS, honours motion preferences.
 */
export function VesperAtmosphere() {
  return (
    <div aria-hidden="true" className="vesper-atmosphere">
      <div className="vesper-atmosphere__corona" />
      <div className="vesper-atmosphere__aurora" />
      <div className="vesper-atmosphere__veil" />
      <span className="vesper-mote vesper-mote--1" />
      <span className="vesper-mote vesper-mote--2" />
      <span className="vesper-mote vesper-mote--3" />
      <span className="vesper-mote vesper-mote--4" />
      <span className="vesper-mote vesper-mote--5" />
    </div>
  );
}
