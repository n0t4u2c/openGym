# StuFit Kids

A child's account sees a different app: today's workout, one exercise at a time with its
animation, a big Done button, a short rest, a star at the end. No weights to type, no
progression, no body weight, no coach, no exercise library. The full app sits behind a
grown-up PIN.

Where it lives: `frontend/src/views/kids/` (the screens), `frontend/src/lib/kids.js` (the
rules, tested in `kids.test.js`), `user.kid` on the server (`POST /api/admin/user/kid`), and
three hook points in the app: the route switch in `App.jsx`, `kidsUnlocked` in `store/useUI.js`,
`kidsPin` in the state defaults. Everything else is upstream openGym untouched.

## Setting a child up

1. Admin, Users: invite them like anyone else and let them register (a passkey on their
   tablet, or a password a parent keeps).
2. Admin, Users, their row: **Kids view**. From the next load their app is the kids view.
3. On their tablet, tap **Grown-ups** once and set the PIN (4 to 6 digits). That PIN opens the
   full app for one sitting. The green bar at the top brings the kids view back.
4. A parent manages their routines from the parent's own account, as their trainer:
   `TRAINERS=on` on the server (deploy/compose.yaml has it), then the child's account shares
   with the parent under Settings, Trainer, with **Plans & routines: Change directly**
   (docs/TRAINERS.md). The parent builds and edits the routines from Plan on their own phone.
   The week plan decides what "Today's workout" is; with no plan for the day, every routine
   is offered.

## What the child can do

- Start today's workout (or pick one, when nothing is planned).
- Tick a set with Done, or run the clock on a timed set.
- **Swap** an exercise for one of three kid-safe alternatives for the same muscle, picked by
  `lib/kids.js`: body weight, dumbbells, bands, kettlebell, balls, rope. No barbells, no
  machines, no loaded or Olympic movements. A swap shows in the saved workout as the exercise
  actually done.
- **Skip** an exercise for today.
- Stop a workout (it does not count).

Everything finishes through the normal finish path, so the parent sees the workout, the
streak and the stars count it (one star per finished workout).

## Not yet

- Translations: the kids strings are English in every language pack until translated.
- A separate "StuFit Kids" APK with its own icon. The normal StuFit APK shows the kids view
  on a kid account, which is enough for a tablet at home.
- Letting the child build their own routine from the kid-safe list (the parent does it now).
