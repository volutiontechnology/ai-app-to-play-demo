import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validate, reminderFor, buildWorkflow } from '../web/logic.js';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('an empty form gives an error for every required field', () => {
  assert.deepEqual(Object.keys(validate({})), ['name', 'email', 'service', 'date']);
});
test('the reminder goes out the day before at 09:00', () => {
  assert.equal(reminderFor('2027-03-10', '2027-03-01').label, '2027-03-09 at 09:00');
});
test('the sample workflow holds placeholders, never real credentials', () => {
  const ids = buildWorkflow().nodes.flatMap((n) => Object.values(n.credentials || {})).map((c) => c.id);
  assert.ok(ids.length > 0 && ids.every((id) => id === 'REPLACE_ME'));
});
test('the only Android permission is internet access', () => {
  const m = read('android/app/src/main/AndroidManifest.xml').match(/uses-permission[^>]*android:name="([^"]+)"/g) || [];
  assert.deepEqual(m.map((x) => x.match(/"([^"]+)"/)[1]), ['android.permission.INTERNET']);
});
test('package name and app name are ours, not a template', () => {
  assert.match(read('android/app/build.gradle'), /applicationId "com\.volutiontechnology\.formtosheetdemo"/);
  assert.match(read('android/app/src/main/res/values/strings.xml'), /Booking Form Demo/);
});
test('the iPhone app has our name and package name and asks for no permission', () => {
  const plist = read('ios/App/App/Info.plist'), project = read('ios/App/App.xcodeproj/project.pbxproj');
  assert.match(plist, /Booking Form Demo/);
  assert.doesNotMatch(plist, /UsageDescription/);
  const ids = [...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)].map((m) => m[1]);
  assert.ok(ids.length > 0 && ids.every((id) => id === 'com.volutiontechnology.formtosheetdemo'));
  assert.doesNotMatch(project, /DEVELOPMENT_TEAM/);
});
