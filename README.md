# From web app to Android and iPhone builds

This is our own demo, not a client app. It shows how a small web app becomes a signed Android build and an unsigned iPhone build.

`web/` is a [booking form demo](https://volutiontechnology.com/demos/form-to-sheet/): plain HTML, CSS and JavaScript with sample data. It sends nothing. [Capacitor](https://capacitorjs.com) puts it inside an Android app and an iPhone app, and GitHub builds them.

## The Android build
Start it under Actions > android > Run workflow. It then:
1. installs the packages, runs the tests and copies `web/` into the Android project
2. builds the release files: an AAB (the format Google Play takes) and an APK (for a phone)
3. signs both with a key made in that run and deleted right after
4. starts the app on an Android emulator, presses two buttons and takes pictures

The time of each step is on the run's summary page.

## The iPhone build
Start it under Actions > ios > Run workflow. It builds the app for the iPhone simulator, starts it, presses the same two buttons and takes pictures. It also makes an archive for real iPhones, without a signature. That archive can't be installed or sent to Apple: the app's owner signs it with their own Apple account. No Apple account is used here.

## What it is not
- It is not in any store, and the throwaway key means these files can't be uploaded to one. A real app is signed with its owner's key.
- A green run doesn't mean Google or Apple would approve an app. A site inside an app shell can be refused if it does nothing more than the site.
- It is the easy case: no sign-in, no server, no payments.

## Changed for the phones
- Own name, package name, icon and start screen instead of the template's.
- On Android the only permission is internet access. On iPhone the app asks for none.
- The website's download button does nothing in an Android web view, so the app has a copy button.
- On iPhone the page stays clear of the clock and camera cut-out, and fields no longer make the screen zoom in.

Made by [Volution Technology](https://volutiontechnology.com). No licence is given for reuse; the parts from Capacitor keep their own.
