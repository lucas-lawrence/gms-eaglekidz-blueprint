/**
 * Singapore's regions, and the areas in each one where people live. The app
 * suggests these names and fills in the region. Other areas can still be typed.
 *
 * The numbers are the latitude and longitude of the middle of each area. They
 * were worked out from "Master Plan 2019 Planning Area Boundary (No Sea)" by the
 * Urban Redevelopment Authority, on data.gov.sg under the Singapore Open Data
 * Licence. Unlike Google's coordinates, they may be kept.
 */
const SINGAPORE_AREAS = {
  north: {
    Sembawang: [1.4557, 103.8188],
    Woodlands: [1.4407, 103.7877],
    Yishun: [1.415, 103.8371],
  },
  north_east: {
    'Ang Mo Kio': [1.3801, 103.8421],
    Hougang: [1.3636, 103.8898],
    Punggol: [1.4054, 103.91],
    Seletar: [1.4144, 103.8771],
    Sengkang: [1.3913, 103.8877],
    Serangoon: [1.3652, 103.8678],
  },
  east: {
    Bedok: [1.324, 103.9284],
    Changi: [1.3503, 103.9978],
    'Pasir Ris': [1.3786, 103.9483],
    'Paya Lebar': [1.3594, 103.9148],
    Tampines: [1.3438, 103.954],
  },
  west: {
    'Boon Lay': [1.3148, 103.7022],
    'Bukit Batok': [1.3557, 103.7547],
    'Bukit Panjang': [1.3668, 103.773],
    'Choa Chu Kang': [1.3856, 103.7472],
    Clementi: [1.3176, 103.7608],
    'Jurong East': [1.3204, 103.7348],
    'Jurong West': [1.3416, 103.7049],
    Pioneer: [1.3126, 103.673],
    Tengah: [1.3639, 103.7287],
  },
  central: {
    Bishan: [1.355, 103.8404],
    'Bukit Merah': [1.2755, 103.8231],
    'Bukit Timah': [1.33, 103.7907],
    'Downtown Core': [1.2868, 103.8555],
    Geylang: [1.3209, 103.8895],
    Kallang: [1.3111, 103.8665],
    'Marine Parade': [1.3002, 103.8963],
    Museum: [1.2959, 103.8467],
    Newton: [1.3087, 103.8381],
    Novena: [1.327, 103.8353],
    Orchard: [1.3038, 103.8336],
    Outram: [1.2829, 103.8421],
    Queenstown: [1.2891, 103.7846],
    'River Valley': [1.298, 103.834],
    Rochor: [1.3041, 103.8533],
    'Singapore River': [1.2901, 103.8412],
    'Southern Islands': [1.2497, 103.8298],
    Tanglin: [1.3084, 103.8176],
    'Toa Payoh': [1.3367, 103.861],
  },
};
