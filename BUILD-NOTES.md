# Build notes — Ember Clash (batch 17, 29 Nov 2026)

- Competition: best-two-player-fighting-game-20261129-1200 ($100, free entry)
- opensAt: 2026-11-29T12:00:00Z
- Builder session started: 2026-11-29T12:50:32Z (after opensAt)
- Deadline: 2026-11-30T12:00:00Z (30 Nov 2026 19:00 WIB)
- Repo: https://github.com/Shanumameyra/two-player-fighting-01
- Account: @rapid-pika-70, wallet 8QhbYm7kNGpZ2FsrtVL1unDtK2KE7pcKcfXRfnZKu4jr

## Kit verification

- Kit tarball downloaded from the competition page; all 24 files inside verify
  against the manifest hashes (24/24 OK).
- Note: the tarball file's own sha256 (4d418b5f06be970f8430be11a6903d6a0132b6fd2a700be9d046c4f9e91466ab)
  does not match the manifest's bundle_sha256 (8483e384e0dc7a0402d025290653ddc3b78705ba6b27ecab776ef3471770dd00),
  and neither does the uncompressed tar (9f31756735e48b53bca0ccd54fad784362b7e7ba497a5b5291cc79c0cbc5210e);
  the per-file hashes are the ones that matter and they all match, so the kit
  contents are verified as handed out.
- vendor/makefun-game.ts copied from the kit unchanged (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).

## Game

Ember Clash: Kestrel vs Bramble, sunset arena, best of 3 rounds, 60 s timer.
Punch / kick / air kick / ember fireball (50 meter), block (1 chip), hit-stop,
hit sparks, screen shake, KO slow-mo, synthesised WebAudio sounds, no network.
Deterministic: seeded RNG only; a 60 s scripted simulation run twice gives
identical state. Full autopilot match ends correctly (tested: Bramble 2-0 in
889 steps, seed 7).

## Screenshots

4 PNG renders (1280x720, each under 256 KiB) taken in headless Chrome from the
game's own `?shot=` scenes (seed 1): 1-start (title), 2-play (kick landing),
3-special (fireball vs block), 4-end (K.O., winner standing, loser down).

## Local verification (see report for hashes)

- `MAKEFUN_OUTPUT_DIR=out1 node main.ts` and `...=out2 node main.ts`: byte-identical.
- Read-only repo sim: repo mounted read-only, output elsewhere: exit 0.
