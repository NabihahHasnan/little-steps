// Unit tests for js/wishlist.js link reading (run: node tests/wishlist.test.cjs).
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict'),
  path = require('node:path');

const el = () => ({ addEventListener() {} });
const ctx = {
  window: { lsHH: { register() {}, tab() {} }, lsUI: { toast() {}, friendly: (e) => e.message } },
  document: { addEventListener() {} },
  location: { search: '', pathname: '/' },
  history: { replaceState() {} },
  URL,
  URLSearchParams,
  $: () => el(),
  paths: {},
  familyRender: () => '',
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/wishlist.js'), 'utf8'), ctx);
const { extractUrl, sourceOf, parseMaps, placeFromCaption, readPaste, mapsUrl, wazeUrl } =
  ctx.window.LittleStepsWishlistTest;

assert.equal(
  extractUrl('Check this out! https://vt.tiktok.com/ZSabc123/ so good'),
  'https://vt.tiktok.com/ZSabc123/',
);
assert.equal(extractUrl('(https://maps.app.goo.gl/xyz).'), 'https://maps.app.goo.gl/xyz');
assert.equal(extractUrl('Nasi lemak'), '');
assert.equal(sourceOf('https://www.tiktok.com/@a/video/1'), 'tiktok');
assert.equal(sourceOf('https://vt.tiktok.com/x'), 'tiktok');
assert.equal(sourceOf('https://www.instagram.com/reel/abc/'), 'instagram');
assert.equal(sourceOf('https://maps.app.goo.gl/abc'), 'maps');
assert.equal(sourceOf('https://www.google.com/maps/place/X/@3,101,17z'), 'maps');
assert.equal(sourceOf('https://www.google.com/search?q=x'), 'web');
console.log('PASS: finds the link in shared text and tells TikTok, Instagram and Maps apart.');

let m = parseMaps(
  'https://www.google.com/maps/place/Village+Park+Restaurant/@3.1349,101.6293,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x1!8m2!3d3.1351!4d101.6319',
);
assert.deepEqual({ ...m }, { name: 'Village Park Restaurant', lat: '3.1351', lng: '101.6319' });
m = parseMaps('https://maps.google.com/?q=Nasi+Kandar+Pelita%2C+Ampang');
assert.equal(m.name, 'Nasi Kandar Pelita, Ampang');
m = parseMaps('https://www.google.com/maps?q=3.15,101.71');
assert.deepEqual({ ...m }, { name: '', lat: '3.15', lng: '101.71' });
assert.equal(parseMaps('https://maps.app.goo.gl/abc').name, '');
console.log('PASS: Google Maps links give the place name and exact location.');

let c = placeFromCaption(
  'Sedap gila 🤤\n📍 Kedai Kopi Lai Foong, Jalan Tun HS Lee, KL #fyp #makan',
);
assert.deepEqual({ ...c }, { name: 'Kedai Kopi Lai Foong', area: 'Jalan Tun HS Lee, KL' });
c = placeFromCaption('Lokasi: Mee Udang Banjir - Kuala Sepetang');
assert.deepEqual({ ...c }, { name: 'Mee Udang Banjir', area: 'Kuala Sepetang' });
assert.equal(placeFromCaption('no place here #fyp').name, '');
console.log('PASS: place name and area from viral captions (📍 or Lokasi:).');

let p = readPaste(
  'Wajib try! 📍 Roti Bakar Hainan, Kopitiam Lama\nhttps://www.tiktok.com/@abc/video/123',
);
assert.equal(p.source, 'tiktok');
assert.equal(p.name, 'Roti Bakar Hainan');
assert.equal(readPaste('Sate Kajang Hj Samuri').name, 'Sate Kajang Hj Samuri');
assert.equal(readPaste('https://www.instagram.com/reel/x/').source, 'instagram');
console.log('PASS: pasted text becomes a filled-in place.');

assert.match(mapsUrl({ name: 'Sate Kajang', area: 'Kajang' }), /query=Sate%20Kajang%2C%20Kajang/);
assert.match(wazeUrl({ lat: '3.1', lng: '101.6' }), /ll=3.1,101.6&navigate=yes/);
console.log('PASS: Maps and Waze buttons point to the place.');
