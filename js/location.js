// Some embedded browsers expose the API but never finish the permission prompt.
function position(options) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject({ code: 3 }), options.timeout + 2000);
    const finish = (callback) => (value) => {
      clearTimeout(timeout);
      callback(value);
    };
    try {
      navigator.geolocation.getCurrentPosition(finish(resolve), finish(reject), options);
    } catch (error) {
      finish(reject)(error);
    }
  });
}

export async function deviceLocation(stillCurrent, retrying) {
  if (!window.isSecureContext)
    throw new Error('Open the site on localhost or HTTPS to use device location.');
  if (!navigator.geolocation)
    throw new Error('This browser has no location service. Try the same link in Chrome or Safari.');
  try {
    return await position({ maximumAge: 60000, enableHighAccuracy: false, timeout: 10000 });
  } catch (error) {
    if (!stillCurrent() || ![2, 3].includes(error.code)) throw error;
    retrying();
    return position({ maximumAge: 0, enableHighAccuracy: true, timeout: 15000 });
  }
}

export function locationError(error) {
  const messages = {
    1: 'Location access was denied. Allow Location for this site in your browser and enable Location Services for the browser in your device settings. In an embedded browser, try the same link in Chrome or Safari.',
    2: 'The device could not determine a position. Check Location Services and try again.',
    3: 'The location request timed out. Check for a permission prompt or open the same link in Chrome or Safari, then retry.',
  };
  return (
    (messages[error.code] || error.message || 'Device location is unavailable.') +
    ' You can still report using a landmark or latitude, longitude.'
  );
}

export function parseCoordinates(text) {
  const match = text.trim().match(/^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const [lat, lon] = match.slice(1).map(Number);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180)
    throw new Error('Enter latitude from −90 to 90 and longitude from −180 to 180.');
  return [lat, lon];
}
