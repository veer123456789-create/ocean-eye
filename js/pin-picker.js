// The preview belongs to the form. Permanent incident markers belong to prepared reports.
export function createPinPicker(map, onConfirm) {
  const get = (id) => document.getElementById(id);
  const panel = get('pinControls');
  const opener = get('pickPin');
  let preview = null;

  function place(latlng) {
    const position = latlng.wrap();
    if (preview) preview.setLatLng(position);
    else preview = L.marker(position, { interactive: false, keyboard: false }).addTo(map);
    get('candidateCoords').textContent = position.lat.toFixed(6) + ', ' + position.lng.toFixed(6);
    get('usePin').disabled = false;
  }

  function close() {
    preview?.remove();
    preview = null;
    panel.hidden = true;
    opener.setAttribute('aria-expanded', 'false');
    get('map').classList.remove('picking-pin');
  }

  map?.on('click', (event) => {
    if (!panel.hidden) place(event.latlng);
  });
  get('centerPin').addEventListener('click', () => place(map.getCenter()));
  get('usePin').addEventListener('click', () => {
    if (!preview) return;
    const { lat, lng } = preview.getLatLng();
    close();
    onConfirm([Number(lat.toFixed(6)), Number(lng.toFixed(6))]);
    opener.focus();
  });
  get('cancelPin').addEventListener('click', () => {
    close();
    opener.focus();
  });

  opener.hidden = !map;
  return {
    close,
    get active() {
      return !panel.hidden;
    },
    open(existing) {
      if (!map) return;
      close();
      panel.hidden = false;
      opener.setAttribute('aria-expanded', 'true');
      get('map').classList.add('picking-pin');
      get('candidateCoords').textContent = 'Choose a point to preview its coordinates.';
      get('usePin').disabled = true;
      if (existing) {
        map.setView(existing, Math.max(map.getZoom(), 13));
        place(L.latLng(existing));
      }
      get('map-section').scrollIntoView({ block: 'center' });
      get('map').focus({ preventScroll: true });
    },
  };
}
