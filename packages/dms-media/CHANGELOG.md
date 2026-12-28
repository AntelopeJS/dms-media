# Changelog

## v0.16.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.15.0...v0.16.0)

### 🚀 Enhancements

- Move to dms 0.34, with the corrections of the review ([#407](https://github.com/AntelopeJS/dms-media/pull/407))

### 🔥 Performance

- **dms-media:** Read only the names when checking a file name is free ([#381](https://github.com/AntelopeJS/dms-media/pull/381))
- **dms-media:** Count today's failed uploads from their reports only ([#382](https://github.com/AntelopeJS/dms-media/pull/382))
- **dms-media:** Deliver an image size from the row already read ([#385](https://github.com/AntelopeJS/dms-media/pull/385))
- **dms-media:** Count a sorted folder's types from the rows it reads ([#383](https://github.com/AntelopeJS/dms-media/pull/383))
- **dms-media:** Refresh the loaded pages of a listing in one request ([#388](https://github.com/AntelopeJS/dms-media/pull/388))
- **dms-media:** Reload an asset field once when its tab comes back ([#390](https://github.com/AntelopeJS/dms-media/pull/390))
- **dms-media:** Count only the folders a search or the starred view shows ([#384](https://github.com/AntelopeJS/dms-media/pull/384))
- **dms-media:** Send the image editor its sizes with the file's details ([#394](https://github.com/AntelopeJS/dms-media/pull/394))
- **dms-media:** Ask only for the filmstrip thumbnails near the visible ones ([#395](https://github.com/AntelopeJS/dms-media/pull/395))
- **dms-media:** Read a file's neighbours once when one page holds them ([#396](https://github.com/AntelopeJS/dms-media/pull/396))
- **dms-media:** Hold the reads of a hidden Library or File tab ([#404](https://github.com/AntelopeJS/dms-media/pull/404))
- **dms-media:** Skip the files the nightly sweep has nothing to clean in ([#389](https://github.com/AntelopeJS/dms-media/pull/389))
- **dms-media:** Delete expired activity events in one query ([#391](https://github.com/AntelopeJS/dms-media/pull/391))
- **dms-media:** Read a file's folder only when the file inherits from it ([#392](https://github.com/AntelopeJS/dms-media/pull/392))
- **dms-media:** Open the file page without reading the folder tree ([#393](https://github.com/AntelopeJS/dms-media/pull/393))
- **dms-media:** Follow the folders of the uploads page without counting files ([#398](https://github.com/AntelopeJS/dms-media/pull/398))

### 🩹 Fixes

- **dms-media:** Fix the defects of a full review of the library ([#378](https://github.com/AntelopeJS/dms-media/pull/378))
- **dms-media:** Hold the library's writes to the rules of their folder ([#379](https://github.com/AntelopeJS/dms-media/pull/379))
- **dms-media:** Keep an upload the storage could not hand back ([#397](https://github.com/AntelopeJS/dms-media/pull/397))
- **dms-media:** Serve the size links of the file page without a detour ([#400](https://github.com/AntelopeJS/dms-media/pull/400))
- **dms-media:** Record starter folders and report the real read error ([#401](https://github.com/AntelopeJS/dms-media/pull/401))
- **dms-media:** Keep the newest thumbnail and tell the truth about gone files and private links ([#402](https://github.com/AntelopeJS/dms-media/pull/402))
- **interface-dms-media:** Publish the types with their documentation ([#403](https://github.com/AntelopeJS/dms-media/pull/403))
- **dms-media:** Refuse folders declared as each other's parent ([#399](https://github.com/AntelopeJS/dms-media/pull/399))

### 📖 Documentation

- **dms-media:** Name the 0.15.0 release with a caret range ([#372](https://github.com/AntelopeJS/dms-media/pull/372))

### 🏡 Chore

- **deps:** Update non-major dependencies ([#380](https://github.com/AntelopeJS/dms-media/pull/380))

### ✅ Tests

- **dms-media:** Give the zip memory test a connection of its own ([#386](https://github.com/AntelopeJS/dms-media/pull/386))
- **dms-media:** Speed up the module suite and delete tests others cover ([#406](https://github.com/AntelopeJS/dms-media/pull/406))

### 🤖 CI

- Model-check the formal specs once per run ([#373](https://github.com/AntelopeJS/dms-media/pull/373))

#### ⚠️ Breaking Changes

- Move to dms 0.34, with the corrections of the review ([#407](https://github.com/AntelopeJS/dms-media/pull/407))

  - **Update this module together with `@antelopejs/dms` 0.34**,
  `@antelopejs/interface-dms` 0.24 and `@antelopejs/core` 1.27.2.

### ❤️ Contributors

- Antony Rizzitelli

## v0.15.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.14.0...v0.15.0)

### 🚀 Enhancements

- Run on dms 0.33.0 and interface-dms 0.23.0 ([#369](https://github.com/AntelopeJS/dms-media/pull/369))

### 🩹 Fixes

- **dms-media:** Keep the upload record until the storage deletes the file ([#358](https://github.com/AntelopeJS/dms-media/pull/358))
- **docs:** Run the capture script on the current Helio demo ([#364](https://github.com/AntelopeJS/dms-media/pull/364))
- **dms-media:** Align file links, uploads, zips and library figures with the caller ([#368](https://github.com/AntelopeJS/dms-media/pull/368))

### 💅 Refactors

- **dms-media:** Import ACL types from the interface package ([#362](https://github.com/AntelopeJS/dms-media/pull/362))
- Use the shared automation registration lifecycle ([#359](https://github.com/AntelopeJS/dms-media/pull/359))

### 📖 Documentation

- **dms-media:** Rewrite the Media guide as six pages ([#360](https://github.com/AntelopeJS/dms-media/pull/360))

### 📦 Build

- **deps:** Update the AntelopeJS module locks ([#366](https://github.com/AntelopeJS/dms-media/pull/366))
- **deps:** Update the AntelopeJS module locks ([#367](https://github.com/AntelopeJS/dms-media/pull/367))

### 🏡 Chore

- **deps:** Update antelopejs packages ([#365](https://github.com/AntelopeJS/dms-media/pull/365))
- Check locales, exports and docs versions with the shared commands ([#363](https://github.com/AntelopeJS/dms-media/pull/363))

#### ⚠️ Breaking Changes

- Run on dms 0.33.0 and interface-dms 0.23.0 ([#369](https://github.com/AntelopeJS/dms-media/pull/369))

### ❤️ Contributors

- Antony Rizzitelli

## v0.14.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.13.3...v0.14.0)

### 🚀 Enhancements

- Run on dms 0.32.0 and interface-dms 0.22.0 ([#357](https://github.com/AntelopeJS/dms-media/pull/357))

### 🔥 Performance

- **dms-media:** Share the folder menus of the library ([#351](https://github.com/AntelopeJS/dms-media/pull/351))

### 🩹 Fixes

- **dms-media:** Let Enter and Space press the focused button ([#352](https://github.com/AntelopeJS/dms-media/pull/352))
- **dms-media:** Open a folder card with Space ([#353](https://github.com/AntelopeJS/dms-media/pull/353))
- **dms-media:** Preview the chosen file in the picker ([#354](https://github.com/AntelopeJS/dms-media/pull/354))
- **dms-media:** Keep the chosen file in a narrow picker ([#355](https://github.com/AntelopeJS/dms-media/pull/355))

### 📦 Build

- **deps:** Update the AntelopeJS module locks ([#356](https://github.com/AntelopeJS/dms-media/pull/356))

#### ⚠️ Breaking Changes

- Run on dms 0.32.0 and interface-dms 0.22.0 ([#357](https://github.com/AntelopeJS/dms-media/pull/357))

### ❤️ Contributors

- Antony Rizzitelli

## v0.13.3

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.13.2...v0.13.3)

### 🔥 Performance

- **dms-media:** Stop the server memory leak and speed up the library ([#349](https://github.com/AntelopeJS/dms-media/pull/349))

### 🩹 Fixes

- **dms-media:** Name the crop type as ES modules see it ([#350](https://github.com/AntelopeJS/dms-media/pull/350))

### 💅 Refactors

- **dms-media:** Remove the last four @ts-expect-error ([#346](https://github.com/AntelopeJS/dms-media/pull/346))

### 📦 Build

- **deps:** Update the AntelopeJS module locks ([#348](https://github.com/AntelopeJS/dms-media/pull/348))

### 🏡 Chore

- **deps:** Update antelopejs packages ([#347](https://github.com/AntelopeJS/dms-media/pull/347))

### ❤️ Contributors

- Antony Rizzitelli

## v0.13.2

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.13.1...v0.13.2)

### 🔥 Performance

- **dms-media:** Let the database order and cut the date and size views ([#344](https://github.com/AntelopeJS/dms-media/pull/344))

### 📦 Build

- **deps:** Update the AntelopeJS module locks ([#339](https://github.com/AntelopeJS/dms-media/pull/339))
- **deps:** Update the AntelopeJS module locks ([#341](https://github.com/AntelopeJS/dms-media/pull/341))
- Compile with TypeScript 7 and stop publishing the tests ([#343](https://github.com/AntelopeJS/dms-media/pull/343))

### 🏡 Chore

- **deps:** Update antelopejs packages ([#340](https://github.com/AntelopeJS/dms-media/pull/340))

### ❤️ Contributors

- Antony Rizzitelli

## v0.13.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.13.0...v0.13.1)

### 🩹 Fixes

- **deps:** Green the antelopejs packages bump (ANT-4117) ([#336](https://github.com/AntelopeJS/dms-media/pull/336))
- Design systems that restyle shape, type, shell and charts, with… ([#338](https://github.com/AntelopeJS/dms-media/pull/338))

### 📦 Build

- **deps:** Update the AntelopeJS module locks ([#330](https://github.com/AntelopeJS/dms-media/pull/330))

### 🏡 Chore

- **deps:** Update non-major dependencies ([#324](https://github.com/AntelopeJS/dms-media/pull/324))
- **frontend-vue:** Design systems that restyle shape, type, shell and… ([#334](https://github.com/AntelopeJS/dms-media/pull/334))

### ❤️ Contributors

- Antony Rizzitelli

## v0.13.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.12.1...v0.13.0)

### 🩹 Fixes

- **deps:** Accept interface-dms 0.21.0 and dms 0.31.0 ([#329](https://github.com/AntelopeJS/dms-media/pull/329))

### ❤️ Contributors

- Antony Rizzitelli

## v0.12.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.12.0...v0.12.1)

### 🚀 Enhancements

- **export:** Mockup UX rework in dms: side panels with a rail that… ([#327](https://github.com/AntelopeJS/dms-media/pull/327))

### 📦 Build

- **deps:** Update the AntelopeJS module locks ([#326](https://github.com/AntelopeJS/dms-media/pull/326))

### 🏡 Chore

- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.9 ([#321](https://github.com/AntelopeJS/dms-media/pull/321))
- **deps:** Update antelopejs packages ([#320](https://github.com/AntelopeJS/dms-media/pull/320))
- **deps:** Update node.js types ([#323](https://github.com/AntelopeJS/dms-media/pull/323))
- **deps:** Update pnpm to v10.34.10 ([#325](https://github.com/AntelopeJS/dms-media/pull/325))

### ❤️ Contributors

- Antony Rizzitelli

## v0.12.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.11.1...v0.12.0)

### 🏡 Chore

- **deps:** Dms, dms-frontend and api ready to release together on… ([#319](https://github.com/AntelopeJS/dms-media/pull/319))

### ❤️ Contributors

- Antony Rizzitelli

## v0.11.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.11.0...v0.11.1)

### 🚀 Enhancements

- Add the media rows to the tenant data export ([#316](https://github.com/AntelopeJS/dms-media/pull/316))

### 🏡 Chore

- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.7 ([#310](https://github.com/AntelopeJS/dms-media/pull/310))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.8 ([#317](https://github.com/AntelopeJS/dms-media/pull/317))

### ❤️ Contributors

- Antony Rizzitelli

## v0.11.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.10.1...v0.11.0)

### 🩹 Fixes

- **deps:** Update antelopejs packages ([#311](https://github.com/AntelopeJS/dms-media/pull/311))
- **media:** Erase a deleted user's rows on USER_DELETED ([#312](https://github.com/AntelopeJS/dms-media/pull/312))
- **deps:** Bump interface-dms to ~0.19.0 and dms to ~0.28.0 ([#314](https://github.com/AntelopeJS/dms-media/pull/314))

### 📦 Build

- **deps:** Update the AntelopeJS module locks ([#307](https://github.com/AntelopeJS/dms-media/pull/307))
- **deps:** Update the AntelopeJS module locks ([#308](https://github.com/AntelopeJS/dms-media/pull/308))
- **deps:** Update the AntelopeJS module locks ([#313](https://github.com/AntelopeJS/dms-media/pull/313))

### 🏡 Chore

- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.2 ([#305](https://github.com/AntelopeJS/dms-media/pull/305))
- **deps:** Update antelopejs packages ([#303](https://github.com/AntelopeJS/dms-media/pull/303))
- Bump tooling-configs to 0.11.4 and run knip in full ([#309](https://github.com/AntelopeJS/dms-media/pull/309))

### ✅ Tests

- Use JWT secrets of at least 32 bytes for auth-jwt 1.2.0 ([#306](https://github.com/AntelopeJS/dms-media/pull/306))

### ❤️ Contributors

- Antony Rizzitelli

## v0.10.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.10.0...v0.10.1)

### 🩹 Fixes

- **frontend-vue:** Make each ratio card its radio's hit target ([#304](https://github.com/AntelopeJS/dms-media/pull/304))

### 💅 Refactors

- **frontend-vue:** Check the front end with Knip and remove its dead exports ([#300](https://github.com/AntelopeJS/dms-media/pull/300))

### 📖 Documentation

- Drop AGENTS.md lines that restate a check or a script ([#301](https://github.com/AntelopeJS/dms-media/pull/301))

### 📦 Build

- **deps:** Update the AntelopeJS module locks ([#299](https://github.com/AntelopeJS/dms-media/pull/299))
- **deps:** Depend on the stable tooling-configs 0.11.1 ([#302](https://github.com/AntelopeJS/dms-media/pull/302))

### 🏡 Chore

- **playground:** Move mongodb and auth-jwt to the latest minors ([#298](https://github.com/AntelopeJS/dms-media/pull/298))

### ❤️ Contributors

- Antony Rizzitelli

## v0.10.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.9.4...v0.10.0)

### 🚀 Enhancements

- **dms-media:** Automation triggers, actions and data nodes for the media library ([#219](https://github.com/AntelopeJS/dms-media/pull/219))
- Promote work/2026-12-06-fix-the-bugs-and-gaps-found-in-the-2026-93556d1c to main ([#292](https://github.com/AntelopeJS/dms-media/pull/292))

### 🩹 Fixes

- **deps:** Repin interface-dms-automation to 0.7.5-next.265.gf36c2eb ([#294](https://github.com/AntelopeJS/dms-media/pull/294))
- Promote work/2026-12-04-design-system-rollout-land-alessaloisio-63196624 to main ([#276](https://github.com/AntelopeJS/dms-media/pull/276))

### 📦 Build

- **deps:** Update @antelopejs/tooling-configs to 0.10.21 ([#272](https://github.com/AntelopeJS/dms-media/pull/272))
- **deps:** Update the AntelopeJS module locks ([#282](https://github.com/AntelopeJS/dms-media/pull/282))
- **deps:** Update the AntelopeJS module locks ([#293](https://github.com/AntelopeJS/dms-media/pull/293))
- **deps:** Update the AntelopeJS module locks ([#296](https://github.com/AntelopeJS/dms-media/pull/296))

### 🏡 Chore

- **deps:** Update @antelopejs/tooling-configs to 0.10.20 ([#271](https://github.com/AntelopeJS/dms-media/pull/271))
- **deps:** Update antelopejs packages ([#274](https://github.com/AntelopeJS/dms-media/pull/274))
- **deps:** Update antelopejs tooling configs ([#275](https://github.com/AntelopeJS/dms-media/pull/275))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.22 ([#280](https://github.com/AntelopeJS/dms-media/pull/280))
- **deps:** Update non-major dependencies ([#289](https://github.com/AntelopeJS/dms-media/pull/289))
- **deps:** Update node.js types ([#290](https://github.com/AntelopeJS/dms-media/pull/290))

### ❤️ Contributors

- Antony Rizzitelli
- Thomas

## v0.9.4

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.9.3...v0.9.4)

### 🩹 Fixes

- **lint:** Satisfy antelopejs(no-inherited-key-lookup) ([#263](https://github.com/AntelopeJS/dms-media/pull/263))

### 📖 Documentation

- **dms-media:** Point the private signed-URL lifetime at privateLinkSeconds ([#258](https://github.com/AntelopeJS/dms-media/pull/258))

### 📦 Build

- **deps:** Update the AntelopeJS module locks ([#253](https://github.com/AntelopeJS/dms-media/pull/253))
- **deps:** Update @antelopejs/tooling-configs to 0.10.18 and fix its lint findings ([#254](https://github.com/AntelopeJS/dms-media/pull/254))
- **deps:** Update the AntelopeJS module locks ([#257](https://github.com/AntelopeJS/dms-media/pull/257))
- **deps:** Update antelopejs packages to core 1.25 ([#259](https://github.com/AntelopeJS/dms-media/pull/259))
- **deps:** Update the AntelopeJS module locks ([#262](https://github.com/AntelopeJS/dms-media/pull/262))
- **deps:** Update the AntelopeJS module locks ([#266](https://github.com/AntelopeJS/dms-media/pull/266))

### 🏡 Chore

- **deps:** Update dependency release-it to v21 ([#256](https://github.com/AntelopeJS/dms-media/pull/256))
- **deps:** Update antelopejs packages ([#260](https://github.com/AntelopeJS/dms-media/pull/260))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.19 ([#261](https://github.com/AntelopeJS/dms-media/pull/261))

### ❤️ Contributors

- Antony Rizzitelli

## v0.9.3

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.9.2...v0.9.3)

### 🩹 Fixes

- **deps:** Update non-major dependencies ([#237](https://github.com/AntelopeJS/dms-media/pull/237))

### 📦 Build

- **deps:** Move to @antelopejs/dms 0.25.2 ([#246](https://github.com/AntelopeJS/dms-media/pull/246))
- **deps:** Move to @antelopejs/tooling-configs 0.10.15 ([#247](https://github.com/AntelopeJS/dms-media/pull/247))
- **deps:** Update the AntelopeJS module locks ([#250](https://github.com/AntelopeJS/dms-media/pull/250))

### 🏡 Chore

- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.16 ([#249](https://github.com/AntelopeJS/dms-media/pull/249))
- **deps:** Update antelopejs packages ([#248](https://github.com/AntelopeJS/dms-media/pull/248))

### ❤️ Contributors

- Antony Rizzitelli

## v0.9.2

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.9.1...v0.9.2)

### 🚀 Enhancements

- Make the private signed-URL lifetime configurable ([#245](https://github.com/AntelopeJS/dms-media/pull/245))

### 📦 Build

- Update tooling-configs to 0.10.7 and pnpm to 10.34.9 with a 24-hour release age ([0c42a21](https://github.com/AntelopeJS/dms-media/commit/0c42a21dd117cc2fa16e02ee93c0fd96337d53de))
- **deps:** Refresh dms-frontend to 0.11.11 ([030d93a](https://github.com/AntelopeJS/dms-media/commit/030d93ace9f63f9b010ab5691e8c2d640d8fb9ad))
- **deps:** Update the AntelopeJS module locks ([#232](https://github.com/AntelopeJS/dms-media/pull/232))
- **deps:** Update the AntelopeJS module locks ([#241](https://github.com/AntelopeJS/dms-media/pull/241))
- **deps:** Move to @antelopejs/dms 0.25.0 ([#242](https://github.com/AntelopeJS/dms-media/pull/242))
- **deps:** Move to @antelopejs/tooling-configs 0.10.14 ([#244](https://github.com/AntelopeJS/dms-media/pull/244))

### 🏡 Chore

- **deps:** Update antelopejs tooling configs ([#230](https://github.com/AntelopeJS/dms-media/pull/230))
- **deps:** Update dependency rimraf to v6.1.4 ([#228](https://github.com/AntelopeJS/dms-media/pull/228))
- **deps:** Update antelopejs modules ([#227](https://github.com/AntelopeJS/dms-media/pull/227))
- **deps:** Update dependency @antelopejs/core to v1.24.9 ([#235](https://github.com/AntelopeJS/dms-media/pull/235))
- **deps:** Update dependency @types/chai to v5 ([#239](https://github.com/AntelopeJS/dms-media/pull/239))
- **deps:** Update dependency chai to v6 ([#240](https://github.com/AntelopeJS/dms-media/pull/240))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.12 ([#236](https://github.com/AntelopeJS/dms-media/pull/236))

### ✅ Tests

- Give each test and hook 10 s ([#229](https://github.com/AntelopeJS/dms-media/pull/229))

### 🤖 CI

- Bump tooling-configs to 0.10.11 and fix the CI drift ([#234](https://github.com/AntelopeJS/dms-media/pull/234))

### ❤️ Contributors

- Antony Rizzitelli
- dada-sudo

## v0.9.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.9.0...v0.9.1)

### 📦 Build

- **deps:** Update the AntelopeJS module locks ([#216](https://github.com/AntelopeJS/dms-media/pull/216))

### 🏡 Chore

- **deps:** Update antelopejs modules ([#222](https://github.com/AntelopeJS/dms-media/pull/222))

### ✅ Tests

- Drop the liveHold option pin now that whileOnScreen is required ([#220](https://github.com/AntelopeJS/dms-media/pull/220))

### ❤️ Contributors

- Antony Rizzitelli

## v0.9.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.8.3...v0.9.0)

### 📦 Build

- **deps:** Move off the dms previews and drop the dms-control names ([#212](https://github.com/AntelopeJS/dms-media/pull/212))
- **deps:** Move to zod 4 and interface-dms 0.16 ([#217](https://github.com/AntelopeJS/dms-media/pull/217))

### 🏡 Chore

- Lint every file under the org comment rule with tooling-configs 0.10 ([#218](https://github.com/AntelopeJS/dms-media/pull/218))

### 🤖 CI

- Re-sync the AntelopeJS pack for the release app ([#213](https://github.com/AntelopeJS/dms-media/pull/213))
- Stop forwarding the retired RELEASE_GITHUB_TOKEN ([#215](https://github.com/AntelopeJS/dms-media/pull/215))

#### ⚠️ Breaking Changes

- **deps:** Move to zod 4 and interface-dms 0.16 ([#217](https://github.com/AntelopeJS/dms-media/pull/217))

### ❤️ Contributors

- Antony Rizzitelli

## v0.8.3

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.8.2...v0.8.3)

### 🩹 Fixes

- **frontend:** Show why a linked folder's menu items are locked ([#206](https://github.com/AntelopeJS/dms-media/pull/206))
- **test:** Bind a free port for the module test stack ([#205](https://github.com/AntelopeJS/dms-media/pull/205))
- **frontend:** Show each type's count in the Filters type menu ([#208](https://github.com/AntelopeJS/dms-media/pull/208))
- **deps:** Depend on the stable @antelopejs/interface-dms and @antelopejs/dms

### 📦 Build

- **deps:** Depend on the interface-dms 0.15 preview for the release train ([#210](https://github.com/AntelopeJS/dms-media/pull/210))

### 🏡 Chore

- Promote next to main ([#198](https://github.com/AntelopeJS/dms-media/pull/198))
- Delete the verify harness and every reference to it ([#204](https://github.com/AntelopeJS/dms-media/pull/204))

### ✅ Tests

- **e2e:** Smoke on pull requests, the full suite in the merge queue, more flows covered ([#201](https://github.com/AntelopeJS/dms-media/pull/201))
- Port the dms-media inventory lines off dms-control and the verify harness ([#202](https://github.com/AntelopeJS/dms-media/pull/202))
- Run the e2e suite and CI without the verify skill folder or dms-control ([#203](https://github.com/AntelopeJS/dms-media/pull/203))
- **frontend:** Size the explorer import timeout for the DMS layer load ([#209](https://github.com/AntelopeJS/dms-media/pull/209))

### ❤️ Contributors

- Antony Rizzitelli

## v0.8.2

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.8.1...v0.8.2)

### 🩹 Fixes

- **deps:** Name the sibling interface with workspace:^ ([#192](https://github.com/AntelopeJS/dms-media/pull/192))
- **docs:** List the packed interface range in the README compat table ([#194](https://github.com/AntelopeJS/dms-media/pull/194))

### ❤️ Contributors

- Antony Rizzitelli

## v0.8.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.8.0...v0.8.1)

### 🔥 Performance

- **dms-media:** Count and sum the library's figures in the database query ([#188](https://github.com/AntelopeJS/dms-media/pull/188))
- **dms-media:** Filter and count the library listing in the database query ([#189](https://github.com/AntelopeJS/dms-media/pull/189))

### 🩹 Fixes

- **release:** Keep the docs' module version in step with the release ([#178](https://github.com/AntelopeJS/dms-media/pull/178))
- **dms-media:** Keep the picker's destination dialog inside its scope ([#184](https://github.com/AntelopeJS/dms-media/pull/184))
- **release:** Build the interface before the release lint ([#190](https://github.com/AntelopeJS/dms-media/pull/190))
- **deps:** Depend on the stable @antelopejs/tooling-configs

### 💅 Refactors

- **dms-media:** Adopt the shared assertDmsComponents check ([#179](https://github.com/AntelopeJS/dms-media/pull/179))

### 📦 Build

- **dms-media:** Move to mongodb 1.8.4 and the 15 November release line ([#180](https://github.com/AntelopeJS/dms-media/pull/180))
- Move to @antelopejs/tooling-configs 0.8 and the three-tier CI ([#181](https://github.com/AntelopeJS/dms-media/pull/181))

### ✅ Tests

- **e2e:** Run the verify skill's journeys as a Playwright suite in CI ([#186](https://github.com/AntelopeJS/dms-media/pull/186))

### ❤️ Contributors

- Antony Rizzitelli

## v0.8.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.7.3...v0.8.0)

### 🩹 Fixes

- **dms-media:** Key declared folders by a fixed id so two processes write one row ([#170](https://github.com/AntelopeJS/dms-media/pull/170))
- **dms-media:** Check the shape of stored JSON columns when reading them ([#171](https://github.com/AntelopeJS/dms-media/pull/171))
- **dms-media:** Key imported assets by a fixed id so two processes write one row ([#173](https://github.com/AntelopeJS/dms-media/pull/173))
- **dms-media:** Key binding folders by a fixed id so two processes write one row ([#174](https://github.com/AntelopeJS/dms-media/pull/174))
- **dms-media:** Name the dms 0.20 components the layer renders ([#177](https://github.com/AntelopeJS/dms-media/pull/177))

### 💅 Refactors

- **dms-media:** Name the Explorer block by the name the DMS serves it under ([#169](https://github.com/AntelopeJS/dms-media/pull/169))
- **dms-media:** Derive declared ids with the shared fixedId ([#175](https://github.com/AntelopeJS/dms-media/pull/175))

### 📦 Build

- **playground:** Mark the playground package private ([#167](https://github.com/AntelopeJS/dms-media/pull/167))
- **dms-media:** ⚠️  Move to interface-dms 0.14, dms 0.20 and the rest of the released line ([#176](https://github.com/AntelopeJS/dms-media/pull/176))

### 🏡 Chore

- **release:** @antelopejs/interface-dms-media v0.4.0 ([ce09f2f](https://github.com/AntelopeJS/dms-media/commit/ce09f2f))

### ✅ Tests

- **dms-media:** Split test callbacks over the function length limit ([#168](https://github.com/AntelopeJS/dms-media/pull/168))

### 🤖 CI

- Run the CI on Windows through ci-node.yml ([#172](https://github.com/AntelopeJS/dms-media/pull/172))

#### ⚠️ Breaking Changes

- **dms-media:** ⚠️  Move to interface-dms 0.14, dms 0.20 and the rest of the released line ([#176](https://github.com/AntelopeJS/dms-media/pull/176))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.7.3

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.7.2...v0.7.3)

### 🔥 Performance

- **dms-media:** Read only the counted fields of each asset for the library tree ([#164](https://github.com/AntelopeJS/dms-media/pull/164))

### 📦 Build

- **deps:** Move to @antelopejs/tooling-configs 0.5.0 ([#163](https://github.com/AntelopeJS/dms-media/pull/163))
- **deps:** Bump @antelopejs/tooling-configs to 0.5.1 ([#166](https://github.com/AntelopeJS/dms-media/pull/166))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.7.2

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.7.1...v0.7.2)

### 🚀 Enhancements

- **skills:** Add the verify-dms-media verification skill ([#113](https://github.com/AntelopeJS/dms-media/pull/113))

### 🔥 Performance

- **verify:** Detect the dashboard's hydration under its wrapper div ([#145](https://github.com/AntelopeJS/dms-media/pull/145))

### 🩹 Fixes

- **test:** Pin the test stacks' modules and install them from committed lock records ([#146](https://github.com/AntelopeJS/dms-media/pull/146))
- **verify:** Wait for the Activity page to hydrate before checking Live ([#159](https://github.com/AntelopeJS/dms-media/pull/159))
- **playground:** Build against one interface-dms copy ([#149](https://github.com/AntelopeJS/dms-media/pull/149))
- **docs:** Document GET /api/media/previews?ids= and check the HTTP surface against the routes ([#150](https://github.com/AntelopeJS/dms-media/pull/150))
- **history:** List every event of a file, not the latest 50 ([#156](https://github.com/AntelopeJS/dms-media/pull/156))
- **media:** Refuse moving a file onto a name the target folder holds ([#158](https://github.com/AntelopeJS/dms-media/pull/158))
- **upload:** Store an image over 32 MiB without its size instead of refusing it ([#148](https://github.com/AntelopeJS/dms-media/pull/148))
- **dms-media:** Refuse moving a file into a linked folder whose field does not take its type ([#157](https://github.com/AntelopeJS/dms-media/pull/157))
- **picker:** Send a linked field's picker uploads and drops to its linked folder ([#152](https://github.com/AntelopeJS/dms-media/pull/152))
- **dms-media:** Name the real publicBaseUrl default in its TSDoc ([#147](https://github.com/AntelopeJS/dms-media/pull/147))
- **uploads:** Show a batch finished elsewhere in Recent batches while Live ([#151](https://github.com/AntelopeJS/dms-media/pull/151))

### 📖 Documentation

- Sync the README with the released interface version ([#137](https://github.com/AntelopeJS/dms-media/pull/137))
- **extending:** Say the size example falls back to a private photo ([#155](https://github.com/AntelopeJS/dms-media/pull/155))
- **verify:** Drop the details drawer known finding now that dms 0.19.0 fixes it ([#160](https://github.com/AntelopeJS/dms-media/pull/160))
- **dms-media:** Name PHP among the types allowedMimetypes never admits ([#154](https://github.com/AntelopeJS/dms-media/pull/154))
- **readme:** Open with the AntelopeJS DMS module kit ([#162](https://github.com/AntelopeJS/dms-media/pull/162))

### 📦 Build

- **deps:** Bump @antelopejs packages to the 2026-11-06 releases ([#142](https://github.com/AntelopeJS/dms-media/pull/142))
- **deps:** Bump @antelopejs/dms to 0.18.2 and drop verify publish ([#161](https://github.com/AntelopeJS/dms-media/pull/161))

### 🏡 Chore

- Land the cleanup campaign on main ([#136](https://github.com/AntelopeJS/dms-media/pull/136))
- **release:** @antelopejs/interface-dms-media v0.3.2 ([2eb1905](https://github.com/AntelopeJS/dms-media/commit/2eb1905))
- Remove the .amp directory ([#138](https://github.com/AntelopeJS/dms-media/pull/138))
- **verify:** Remove seeded runs from the verification skill ([#139](https://github.com/AntelopeJS/dms-media/pull/139))
- **ci:** Remove the weekly mutation caller ([#140](https://github.com/AntelopeJS/dms-media/pull/140))
- **release:** @antelopejs/interface-dms-media v0.3.3 ([5ffbaa4](https://github.com/AntelopeJS/dms-media/commit/5ffbaa4))

### 🤖 CI

- Call ci-node.yml@v1 ([#141](https://github.com/AntelopeJS/dms-media/pull/141))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.7.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.7.0...v0.7.1)

### 📖 Documentation

- **github:** Send questions and ideas to Discord ([#108](https://github.com/AntelopeJS/dms-media/pull/108))

### 🏡 Chore

- Land the cleanup campaign on main ([#133](https://github.com/AntelopeJS/dms-media/pull/133))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.7.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.6.2...v0.7.0)

### 🩹 Fixes

- **playground:** Declare the frontend, and build against one file-storage interface ([#75](https://github.com/AntelopeJS/dms-media/pull/75))
- **media:** Use the core API error presenter ([#104](https://github.com/AntelopeJS/dms-media/pull/104))

### 📖 Documentation

- **readme:** Link the DMS in the opening line ([#98](https://github.com/AntelopeJS/dms-media/pull/98))
- **readme:** Use one Discord invite ([#96](https://github.com/AntelopeJS/dms-media/pull/96))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))
- Alessandro Aloisio ([@alessaloisio](http://github.com/alessaloisio))

## v0.6.2

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.6.1...v0.6.2)

### 🚀 Enhancements

- **frontend:** Enforce the backend boundary in production builds ([#81](https://github.com/AntelopeJS/dms-media/pull/81))

### 🩹 Fixes

- Read media previews with GET in bounded batches ([#95](https://github.com/AntelopeJS/dms-media/pull/95))

### 💅 Refactors

- Clean up the tests, comments, types and oversize files ([#79](https://github.com/AntelopeJS/dms-media/pull/79))
- **amp:** Narrow the forwarded location header with a JSDoc type guard ([#82](https://github.com/AntelopeJS/dms-media/pull/82))
- Clear the residual ratchet findings ([#84](https://github.com/AntelopeJS/dms-media/pull/84))

### 📖 Documentation

- **changelog:** Breaking changes of interface-dms-media 0.3.1 and dms-media 0.6.1 ([#74](https://github.com/AntelopeJS/dms-media/pull/74))

### 📦 Build

- **deps:** Bump @antelopejs/tooling-configs to 0.2.17 ([#83](https://github.com/AntelopeJS/dms-media/pull/83))

### 🏡 Chore

- Adopt the guardrail pack from tooling-configs 0.2.0 ([#76](https://github.com/AntelopeJS/dms-media/pull/76))
- Configure Renovate with the shared preset ([#77](https://github.com/AntelopeJS/dms-media/pull/77))

### ✅ Tests

- **skills:** Add eval cases for the dms-media skills ([#78](https://github.com/AntelopeJS/dms-media/pull/78))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.6.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.6.0...v0.6.1)

### ⚠️ Breaking changes

This patch release contains breaking changes. Ranges such as `^0.6.0` resolve to it.

- Requires `@antelopejs/dms` 0.11 (`>=0.11.0 <1.0.0`), `@antelopejs/interface-dms` `>=0.9.0 <1.0.0` and the renderer `@antelopejs/dms-frontend` 0.9 (`>=0.9.0 <0.10.0`). Projects on DMS 0.10 must stay on 0.6.0.
- Implements `@antelopejs/interface-dms-media` 0.3.1, which is itself breaking: `RetireMediaDeclaration`, `PruneMediaDeclarations` and `MediaAssetDeclaration.version` are removed, and `MediaDeclarationStatus` becomes `"created" | "kept"`. Declared content is written once, at tenant provisioning (`Hook.TENANT_BEING_PROVISIONED`), and never replayed ([#72](https://github.com/AntelopeJS/dms-media/pull/72)).
- Stored files are read and written with `ReadFile` / `WriteFile` from `@antelopejs/interface-file-storage` `>=0.1.6 <1.0.0`. Use a storage module implementing `ReadFile`: `@antelopejs/file-storage-local` 0.1.13 or `@antelopejs/file-storage-s3` 0.1.9 or later ([#68](https://github.com/AntelopeJS/dms-media/pull/68)).

### 🩹 Fixes

- Read and write stored files through the storage, not its public URL ([#68](https://github.com/AntelopeJS/dms-media/pull/68))

### 💅 Refactors

- **declared:** Write declared content once, at tenant provisioning ([#72](https://github.com/AntelopeJS/dms-media/pull/72))

### 📦 Build

- Run on @antelopejs/dms 0.11, interface-dms 0.9 and dms-frontend 0.9 ([#73](https://github.com/AntelopeJS/dms-media/pull/73))

### 🏡 Chore

- **release:** @antelopejs/interface-dms-media v0.3.1 ([f5a56ab](https://github.com/AntelopeJS/dms-media/commit/f5a56ab))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.6.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.5.1...v0.6.0)

### 🚀 Enhancements

- **frontend:** The frontend registration as a pure function, declared as dmsFrontend ([#66](https://github.com/AntelopeJS/dms-media/pull/66))
- **media:** Open the live pages on the DMS page toolbar ([#59](https://github.com/AntelopeJS/dms-media/pull/59))
- **frontend:** Open the narrow explorer's details in the DMS drawer ([#63](https://github.com/AntelopeJS/dms-media/pull/63))

### 🩹 Fixes

- **media:** Load image size previews through the dashboard origin ([#58](https://github.com/AntelopeJS/dms-media/pull/58))
- **media:** Render the media blocks with the page, no layout shift ([#60](https://github.com/AntelopeJS/dms-media/pull/60))

### 📖 Documentation

- **faq:** Upload through the dashboard when the backend is private ([#65](https://github.com/AntelopeJS/dms-media/pull/65))

### 📦 Build

- Run on @antelopejs/dms 0.10 and @antelopejs/dms-frontend 0.8 ([#71](https://github.com/AntelopeJS/dms-media/pull/71))

### ✅ Tests

- Render secret for dms 0.10, api 1.4.0 and core 1.17.0 in the test stack ([#70](https://github.com/AntelopeJS/dms-media/pull/70))

### ❤️ Contributors

- Maxime Westhoven <maxime@altab.be>
- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.5.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.5.0...v0.5.1)

### 🩹 Fixes

- **frontend:** Run on @antelopejs/dms-frontend 0.7 ([#62](https://github.com/AntelopeJS/dms-media/pull/62))

### 📖 Documentation

- Clarify learning paths and illustrate real outcomes ([#57](https://github.com/AntelopeJS/dms-media/pull/57))

### 🤖 CI

- Add the ubuntu job required by the branch rulesets ([#61](https://github.com/AntelopeJS/dms-media/pull/61))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.5.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.4.1...v0.5.0)

### 🚀 Enhancements

- Declare media folders and files from backend code ([#56](https://github.com/AntelopeJS/dms-media/pull/56))

### 📖 Documentation

- **media:** Align compatibility guidance for the 0.5 release ([d35b1c2](https://github.com/AntelopeJS/dms-media/commit/d35b1c2))

### 📦 Build

- Include shipped frontend in contributor workspace ([#53](https://github.com/AntelopeJS/dms-media/pull/53))
- **media:** Align implemented interface with the 0.3 release ([96d4a6f](https://github.com/AntelopeJS/dms-media/commit/96d4a6f))

### 🏡 Chore

- **release:** @antelopejs/interface-dms-media v0.3.0 ([4e4d7db](https://github.com/AntelopeJS/dms-media/commit/4e4d7db))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>
- Maxime Westhoven <maxime@altab.be>

## v0.4.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.4.0...v0.4.1)

### 💅 Refactors

- **frontend:** Leave the editor's image sizes to the browser with server: false ([#49](https://github.com/AntelopeJS/dms-media/pull/49))

### 📖 Documentation

- Add user guide, screenshots and dms-media skill ([#45](https://github.com/AntelopeJS/dms-media/pull/45))
- Streamline agent guidance ([#50](https://github.com/AntelopeJS/dms-media/pull/50))
- Establish the media consumer reference ([#51](https://github.com/AntelopeJS/dms-media/pull/51))
- Make dense guide sections easier to scan ([#52](https://github.com/AntelopeJS/dms-media/pull/52))

### 🏡 Chore

- Prepare media interface 0.2.2 release ([#54](https://github.com/AntelopeJS/dms-media/pull/54))
- **release:** @antelopejs/interface-dms-media v0.2.2 ([3635a16](https://github.com/AntelopeJS/dms-media/commit/3635a16))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>
- Alessandro Aloisio ([@alessaloisio](http://github.com/alessaloisio))

## v0.4.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.3.1...v0.4.0)

### 🚀 Enhancements

- ⚠️  Migrate to DMS 0.9 and renderer 0.6 ([#48](https://github.com/AntelopeJS/dms-media/pull/48))

#### ⚠️ Breaking Changes

- ⚠️  Migrate to DMS 0.9 and renderer 0.6 ([#48](https://github.com/AntelopeJS/dms-media/pull/48))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.3.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.3.0...v0.3.1)

### 📦 Build

- **deps:** Bump DMS to 0.8.0 and interface-dms to 0.6.0 ([#43](https://github.com/AntelopeJS/dms-media/pull/43))
- **deps:** Require @antelopejs/interface-dms-media 0.2.1 ([#44](https://github.com/AntelopeJS/dms-media/pull/44))

### 🏡 Chore

- **release:** @antelopejs/interface-dms-media v0.2.1 ([db14b3d](https://github.com/AntelopeJS/dms-media/commit/db14b3d))

### 🤖 CI

- Speed up pipeline ([#42](https://github.com/AntelopeJS/dms-media/pull/42))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.3.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.2.0...v0.3.0)

### 🚀 Enhancements

- **media:** ⚠️  Redesign the media library as a DMS module on DMS 0.7 ([#38](https://github.com/AntelopeJS/dms-media/pull/38))

### 📦 Build

- **deps:** Require @antelopejs/interface-dms-media 0.2.0 ([#41](https://github.com/AntelopeJS/dms-media/pull/41))

### 🏡 Chore

- **release:** @antelopejs/interface-dms-media v0.2.0 ([39afceb](https://github.com/AntelopeJS/dms-media/commit/39afceb))

#### ⚠️ Breaking Changes

- **media:** ⚠️  Redesign the media library as a DMS module on DMS 0.7 ([#38](https://github.com/AntelopeJS/dms-media/pull/38))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.2.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.1.4...v0.2.0)

### 🚀 Enhancements

- ⚠️  Move the public API to @antelopejs/interface-dms-media ([#34](https://github.com/AntelopeJS/dms-media/pull/34))

### 🩹 Fixes

- **playground:** Start the playground on a fresh clone ([#35](https://github.com/AntelopeJS/dms-media/pull/35))
- **frontend:** Typecheck the layer in CI and fix its type errors ([#36](https://github.com/AntelopeJS/dms-media/pull/36))

### 🏡 Chore

- **playground:** Run api ^1.3.1 and open module source ranges ([#33](https://github.com/AntelopeJS/dms-media/pull/33))

#### ⚠️ Breaking Changes

- ⚠️  Move the public API to @antelopejs/interface-dms-media ([#34](https://github.com/AntelopeJS/dms-media/pull/34))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.4

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.1.3...v0.1.4)

### 🚀 Enhancements

- **frontend-vue:** Declare the @antelopejs/dms-frontend releases the layer supports ([#28](https://github.com/AntelopeJS/dms-media/pull/28))

### ❤️ Contributors

- Alessandro Aloisio ([@alessaloisio](http://github.com/alessaloisio))

## v0.1.3

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.1.2...v0.1.3)

### 💅 Refactors

- **library:** Fill the panel instead of measuring the viewport ([#32](https://github.com/AntelopeJS/dms-media/pull/32))

### 🏡 Chore

- **lint:** Check @antelopejs/interface-* ranges ([#31](https://github.com/AntelopeJS/dms-media/pull/31))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.2

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.1.1...v0.1.2)

### 🩹 Fixes

- **db:** Fail closed on orphan folders and drop unused media indexes ([#25](https://github.com/AntelopeJS/dms-media/pull/25))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.1

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.1.0...v0.1.1)

### 🩹 Fixes

- **library:** Fit the assets page to the viewport instead of scrolling it ([#22](https://github.com/AntelopeJS/dms-media/pull/22))

### 🏡 Chore

- Remove PRD from repository ([#21](https://github.com/AntelopeJS/dms-media/pull/21))

### ❤️ Contributors

- Alessandro Aloisio ([@alessaloisio](http://github.com/alessaloisio))
- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.0

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.0.5...v0.1.0)

### 🩹 Fixes

- Route playground through public gateway ([#12](https://github.com/AntelopeJS/dms-media/pull/12))

### 💅 Refactors

- **build:** Merge tsconfig.build.json into tsconfig.json ([#16](https://github.com/AntelopeJS/dms-media/pull/16))
- **permissions:** ⚠️  Use the DMS default page permissions ([#20](https://github.com/AntelopeJS/dms-media/pull/20))

### 🏡 Chore

- **playground:** Configure dms frontend 0.2.1 ([#11](https://github.com/AntelopeJS/dms-media/pull/11))
- **agents:** Install Node 24 in setup script ([#13](https://github.com/AntelopeJS/dms-media/pull/13))
- **playground:** Derive api urls from config variables ([#14](https://github.com/AntelopeJS/dms-media/pull/14))

### 🤖 CI

- **release:** Release next from a dedicated branch and restore requireCommits ([#17](https://github.com/AntelopeJS/dms-media/pull/17))
- **release:** Reference the shared release workflows through v1 ([#18](https://github.com/AntelopeJS/dms-media/pull/18))

#### ⚠️ Breaking Changes

- **permissions:** ⚠️  Use the DMS default page permissions ([#20](https://github.com/AntelopeJS/dms-media/pull/20))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.0.5

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.0.4...v0.0.5)

### 💅 Refactors

- **frontend:** Use DMS client-only component ([#10](https://github.com/AntelopeJS/dms-media/pull/10))

### 🏡 Chore

- Update DMS CLI invocations ([#8](https://github.com/AntelopeJS/dms-media/pull/8))
- Add orb playground setup ([#9](https://github.com/AntelopeJS/dms-media/pull/9))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.0.4

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.0.3...v0.0.4)

### 💅 Refactors

- **frontend:** Import the SDK through #dms/frontend-module ([#7](https://github.com/AntelopeJS/dms-media/pull/7))

### 🏡 Chore

- Require @antelopejs/core 1.7 ([#5](https://github.com/AntelopeJS/dms-media/pull/5))
- Align community files with the organization defaults ([#6](https://github.com/AntelopeJS/dms-media/pull/6))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.0.3

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.0.2...v0.0.3)

## v0.0.2

[compare changes](https://github.com/AntelopeJS/dms-media/compare/v0.0.1...v0.0.2)

### 🏡 Chore

- Regenerate lockfiles against the published DMS packages ([#1](https://github.com/AntelopeJS/dms-media/pull/1))
- **release:** Skip the npm auth pre-flight for trusted publishing ([#2](https://github.com/AntelopeJS/dms-media/pull/2))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

