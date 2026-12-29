/**
 * The areas of Singapore where people live. The app suggests these names and
 * fills in the region. Other areas can still be typed.
 *
 * `middle` is the latitude and longitude of the middle of the area. They were
 * worked out from "Master Plan 2019 Planning Area Boundary (No Sea)" by the
 * Urban Redevelopment Authority, on data.gov.sg under the Singapore Open Data
 * Licence. Unlike Google's coordinates, they may be kept.
 */
const SINGAPORE_AREAS_ = {
  Sembawang: { region: 'north', middle: [1.4557, 103.8188] },
  Woodlands: { region: 'north', middle: [1.4407, 103.7877] },
  Yishun: { region: 'north', middle: [1.415, 103.8371] },
  'Ang Mo Kio': { region: 'north_east', middle: [1.3801, 103.8421] },
  Hougang: { region: 'north_east', middle: [1.3636, 103.8898] },
  Punggol: { region: 'north_east', middle: [1.4054, 103.91] },
  Seletar: { region: 'north_east', middle: [1.4144, 103.8771] },
  Sengkang: { region: 'north_east', middle: [1.3913, 103.8877] },
  Serangoon: { region: 'north_east', middle: [1.3652, 103.8678] },
  Bedok: { region: 'east', middle: [1.324, 103.9284] },
  Changi: { region: 'east', middle: [1.3503, 103.9978] },
  'Pasir Ris': { region: 'east', middle: [1.3786, 103.9483] },
  'Paya Lebar': { region: 'east', middle: [1.3594, 103.9148] },
  Tampines: { region: 'east', middle: [1.3438, 103.954] },
  'Boon Lay': { region: 'west', middle: [1.3148, 103.7022] },
  'Bukit Batok': { region: 'west', middle: [1.3557, 103.7547] },
  'Bukit Panjang': { region: 'west', middle: [1.3668, 103.773] },
  'Choa Chu Kang': { region: 'west', middle: [1.3856, 103.7472] },
  Clementi: { region: 'west', middle: [1.3176, 103.7608] },
  'Jurong East': { region: 'west', middle: [1.3204, 103.7348] },
  'Jurong West': { region: 'west', middle: [1.3416, 103.7049] },
  Pioneer: { region: 'west', middle: [1.3126, 103.673] },
  Tengah: { region: 'west', middle: [1.3639, 103.7287] },
  Bishan: { region: 'central', middle: [1.355, 103.8404] },
  'Bukit Merah': { region: 'central', middle: [1.2755, 103.8231] },
  'Bukit Timah': { region: 'central', middle: [1.33, 103.7907] },
  'Downtown Core': { region: 'central', middle: [1.2868, 103.8555] },
  Geylang: { region: 'central', middle: [1.3209, 103.8895] },
  Kallang: { region: 'central', middle: [1.3111, 103.8665] },
  'Marine Parade': { region: 'central', middle: [1.3002, 103.8963] },
  Museum: { region: 'central', middle: [1.2959, 103.8467] },
  Newton: { region: 'central', middle: [1.3087, 103.8381] },
  Novena: { region: 'central', middle: [1.327, 103.8353] },
  Orchard: { region: 'central', middle: [1.3038, 103.8336] },
  Outram: { region: 'central', middle: [1.2829, 103.8421] },
  Queenstown: { region: 'central', middle: [1.2891, 103.7846] },
  'River Valley': { region: 'central', middle: [1.298, 103.834] },
  Rochor: { region: 'central', middle: [1.3041, 103.8533] },
  'Singapore River': { region: 'central', middle: [1.2901, 103.8412] },
  'Southern Islands': { region: 'central', middle: [1.2497, 103.8298] },
  Tanglin: { region: 'central', middle: [1.3084, 103.8176] },
  'Toa Payoh': { region: 'central', middle: [1.3367, 103.861] },
};
