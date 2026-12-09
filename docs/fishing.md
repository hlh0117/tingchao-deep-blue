[简体中文](fishing.zh_CN.md) · **English**

# Listening to the Tide: A Promise with the Deep Blue

A local Windows Edge/Chrome fishing game. Right hand lifts the rod; left hand
rotates the reel. This branch contains the complete upstream project, the PC
game and controller firmware. The baseline demo remains reference source and
is not linked into this application.

## 0.7.5 Sea fishing

The game offers three marine locations, 32 saltwater species, and Abo float and lure fishing. Fight duration varies by species and weight. Input options are keyboard and mouse or two motion-enabled Passport controllers.

## 0.6.4 Centered catch weight

The species and weight of a landed fish appear side by side in a compact card at the top center.

## 0.6.3 Inside-out hook placement and landed fish clearance

The hook point passes from inside the mouth through the lip. The mouth mesh occludes the bend and barb, and the line attaches to the exposed eye. A landed fish is raised as needed using the swell under each body section, including its animated tail.

## 0.6.2 Stable wide view, fish fights and catch log

The camera keeps a fixed wide field of view during lifts. Wave heights at the bow, stern and both sides drive the boat's motion. The hull clips water inside the deck outline and preserves external foam. The three locations have distinct shallow-water, deep-water and reflection colors.

Heavy fish pull harder, take more line, recover and surge again. Fish scale tracks weight. The blank bends progressively toward the loaded line, with a firm grip and a tip that follows the line's departure direction. During a run from a fish of at least 10 kg, roughly 0.9 seconds of winding at 2.2 turns per second or faster while high-sticking or jerking triggers one 70% break check for the run. Ordinary line tension and cumulative load also affect breakage.

The upper-left catch log shows the latest fish and the session count. Expand it to see the species and weight of every fish, including repeat catches of the same species.

All 32 fish models have their own lip and mouth-corner landmarks. The cast selects a site and holds it through the fight and landing. The line ends at the eye of a small metal hook with the point seated in the lip. Billfish attach below the bill, and the ray attaches beneath the head.

About two seconds of repeated fast jerks on a loaded line triggers one 80% break check per sequence. Jump-prone species can breach and shake the hook repeatedly at long or short range after the first moments of the fight.

## 0.6.1: breaking waves and wet reef detail

Surface shading uses the slope and compression of the displaced wave surface. Foam starts at steep crests and trails in broken strands. Shoreline spray follows contact with the reef or bow, and the wet band remains briefly after a wave recedes. The reef uses two photographed scans, with filtered shallow-water transmission. Bow fittings and a panel seal add deck detail.

## 0.6.0: rod framing and three sea conditions

The first-person camera widens and tilts up as needed, with the hands and tackle moving slightly lower and forward during high lifts. Float casts use a consistent open-water lane to the left of the hands. Black-drift cues still submerge naturally. The three locations use separate sea colors, wind and swell, and their own photographic skies. Ocean patches share boundary vertices, rocks occlude water with mesh depth, and shoreline foam and spray follow wave contact. Offshore deck heave follows the local swell.

## 0.5.11: narrow rotor cover

The axial stroke is reduced from 0.102 to 0.068 reel model units. The rotor cover retains its original 0.12-unit radius and extends axially to overlap the spool skirt at both ends of travel. The visible assembly encloses the spindle area and preserves independent drag rotation.

## 0.5.9: line roller and spool oscillation

Emerald line follows the ceramic guides, wraps around the exterior groove of the line roller, and lands on the spool winding surface. The spool traverses almost linearly between smooth reversals. The visible latest wrap follows that motion, with separate paths for open-bail casting and drag payout. The traverse period is a game parameter.

## 0.5.7: two-finger crank grip

The original left-hand pinch is restored. A small local adjustment brings the finger pads against the spinning reel's 3D knob while preserving the wrist shape. The framing checks sample finger/knob contact through four crank positions and four lift angles.

## 0.5.6: crank grip and continuous forearms

The left hand closes around the crank knob and follows the crank center and joint. The runtime measures opaque contact with the side and bottom edges of the hand images and extends the lower forearms smoothly past the viewport.

## 0.5.5: closed grip

The right hand and the cork it touches share one generated contact plate, guided by the third user photograph. The renderer aligns both visible ends of the photographed grip with the 3D rod axis. The blank, reel and line remain animated 3D geometry. Forearm extension affects only the arm below the grip.

## 0.5.4: palm grip

The grip appears in the pocket between the palm and curled fingers. The hand mask opens only where that pocket overlaps the projected cork handle. Browser checks at low, middle and full lift verify that each revealed pixel lands on the handle.

## 0.5.3: reel outline and grip occlusion

The first user photo guides the curved gearbox, separate crank bearing collar, open rotor cheeks, perforated spool skirt and tall bail wire. The right grip aligns with the opening between the curled fingers. The hand silhouette now stays above the entire 3D pass, so no later equipment pass can overpaint the palm. The model approximates visible geometry from the available photograph.

## 0.5.2: reference-driven tackle and grip

User photographs guide the tapered blank, smaller ceramic guides, cork grip, locking seat, attached foot, metal gearbox cover, perforated spool skirt, fine cross-laid braid and swept crank. Rotor gearing, spool reciprocation and drag remain animated 3D parts.

The new `photoreal-right-spinning-grip-v3.png` was generated with imagegen using the previous atlas and the user's real grip references. Prompt constraints: slender adult female hand, relaxed wrist, long forearm, jelly-pink almond extensions, hearts and sparse crystals, transparent background and no equipment. The original atlas and left hand remain intact.

Depth order is now world, rear palm/forearm, transparent 3D tackle, front fingers and left hand. Both passes share one WebGL context and shadow maps. Fifty poses check mount contact, framing and pixel layer order; 48 additional poses check reel visibility and crank alignment. A straight wrist replaces the old forced screen-space tip/forearm angle; progressive bend and weight contrast remain. Hands are photographic plates, not complete 3D skeletal meshes; this is not a dimensionally certified manufacturer replica.

## 0.5.1: high-lift grip and more forgiving line risk

The rear grip is shorter and its radial size is fitted to the photographed fist. The hand plate no longer has an 820-pixel size ceiling: it scales with viewport height along with the projected 3D tackle, preventing oversized grip surfaces on larger displays. The 4–80 degree grip-lift range and the loaded rod curve are unchanged. A new 50-pose check covers 65–100% lift, unloaded/loaded rods and five viewport sizes through 3840×2160, sampling grip-neck and butt-cap occlusion by the palm. The existing 48 reel-framing poses remain covered.

Ordinary winding accumulates less line damage, heavy-surge shock exposure is lower, and repeated hard-jerk impulse damage is reduced. The random survival budget has a small fixed safety allowance plus an exponential random term, avoiding the old minimum-probability pileup. Tight brakes, sustained fast winding against payout and repeated violent pumping still break line probabilistically. Strength, fish force/endurance, twofold retrieve, hook-loss behaviour and firmware remain unchanged.

In 240 matched 22 kg GT trials without leaps, 16-second ordinary-winding breaks fell from 54 to 1; the longer 42-second fixture fell from 101 to 20. The new 16-second locked-brake and repeated-hard-jerk fixtures still produced 192 and 174 breaks. These are controlled comparison outcomes, not fixed per-cast odds. The prior model hash is retained in the report for reproduction.


## 0.5.0: calibration recovery and long-button conflict

The live 0.4.9 page showed DF86 ready, while the connected DEFE had not reported gyro-zero completion and its action-calibration buttons were disabled. After releasing the browser links, direct DEFE sampling received 337 valid, calibrated frames; reconnecting restored readiness, and the user's real conical gesture was accepted. Rod pose was recorded again after reconnection. These observations establish a recovered session, not the cause of every earlier delay.

A definite firmware conflict was found: 0.1.1 interprets long OK as a gyro-zero reset, while charged casting also holds OK. Firmware 0.1.2 ignores this reset while a controller notification session is active, retaining ready flags and button telemetry. Disconnected long OK still recalibrates.

Further live sampling found the direct stationary-calibration failure: a still DF86 had 0.38 dps gyro standard deviation but 1.375 dps adjacent jitter. The old 0.625 dps step gate repeatedly reset the counter; its longest accepted run was only 16 of the required 100 samples. The final detector retains the 0.8–1.2 g norm and 10 dps absolute-rate guards, rejects abrupt steps above 4 dps, and verifies a complete 100-sample window with per-axis gyro std at most 0.75 dps and acceleration std at most 0.0078125 g. A sanitized 100-sample real fixture passes the actual C implementation; wobble, impacts and freefall remain rejected. Firmware artifacts and physical acceptance are identified by the image hash, including the superseded first 0.1.2 build.

PC calibration status now distinguishes board-zero pending, missing live data and action learning. A reconnect button releases only that role and resubscribes to the same authorized controller; the other controller and saved rod pose are retained. The rod countdown has a timer fallback, and equipment status updates independently of rendering RAF, covering occluded/paused rendering. Browser regression explicitly suspends RAF and reconnects the reel. Existing game-balance and visual changes remain.

Browser device IDs rotated for the same selected Passport and previously overwrote a valid stored rod pose. Restoration now also accepts the exact saved `Lakeside-XXXX` name after the user selects that controller and its motion service is verified; names do not bypass device selection or assign another role. Stored vectors and span are validated, and an unready session cannot replace a valid pose for that controller. The user's last valid 82-degree pose was recovered from this application's saved settings and restored through localStorage, without editing the browser database.

Final firmware SHA256 is `2fc7c8ffe63404d177b289d8b91244dd7103ee78aca2be4d1d727e59e30a9633`. Both boards were flashed with hash verification after explicit consent. Simultaneous BLE acceptance captured 2180 DF86 and 2115 DEFE valid, calibrated frames; real long-OK holds of 2.172 and 2.016 seconds caused zero calibration drops. USB startup logs were not captured, so serial-log acceptance is not claimed. Long-term RF stability, gesture accuracy and subjective feel remain separate checks.


## 0.4.9: tides, cast charge and tackle references

Hold the rod Passport confirmation button, Enter, or the onscreen cast button to charge; release to cast. Charging saturates after 1.8 seconds and never auto-repeats. Float casts range from 14 to 36 metres; each lure uses its own minimum/maximum distance. Focus loss, pause, dialogs and stale controllers cancel charging. The Abo keeps approximately 11 CSS pixels of width at these float distances, including low tide and narrow windows.

An accelerated ebb lowers the water by 0.72 game metres over 12 minutes of active play, then holds low tide. This is a visual game cycle, not a local tide forecast. The same level drives CPU/GPU water, floats, fish, splashes and boats; pausing freezes the tide. Rocks remain stationary. A 512-square shore-height raster and exposed-rock fragment rejection reduce foam drawn over rocks; narrower contact foam replaces the broad opaque shore band.

Tackle geometry was revised after inspecting the [Shimano Miravel product photograph](https://fishshop.shimano.com/products/miravel-f) and [Lunamis spinning-rod design](https://fish.shimano.com/en-GB/product/rods/saltwaterpredator/seabass/a075f000047hba0qaa.html). The rod uses a finer taper, sculpted seat, locking hood and threads. The spinning reel has a sculpted open-web foot, revised housing, side trim, silver spool rims and a reshaped handle knob. Environment reflections and local self-shadows support the material rendering. Product photographs are research references only and are not embedded or redistributed. Taobao search was attempted but inaccessible; no authenticated Taobao inspection is claimed. These are original interactive meshes, not a scanned manufacturer model or a photograph substituted into the game. Visual realism remains a user acceptance item.

All 0.4.8 weight, multi-run, line-risk and fish-size changes remain active. Controller firmware and saved role assignments are unchanged.


## 0.4.8: weight, repeated runs and line risk

Weight now changes force, payout speed, endurance and visible body size. Heavy fish have repeated 1–10 second bouts separated by recovery, with species-specific endurance and a possible reserve burst near shore. Payout can outrun assisted retrieve during a strong run; recovery and fatigue still allow landing. These are gameplay approximations, not measured biological forces.

Float exploration and the first committed take begin within 5 seconds after landing (when a committed take occurs); randomized patterns, missed bites and the 70% timely black-float hook setting remain. No valid-bite HUD cue is added.

The rigid grip transitions continuously into a lightly flexed rear half and a more strongly loaded front half. Bend follows the actual line direction and depends on weight; the 45-degree front/forearm request is a visual reference, not a constant angle at every lift or fish bearing. Weight-based cube-root scaling and body-shape factors apply underwater, during jumps and on the catch display. Equal-distance comparisons do not resize each fish to fill the screen.

Line safety retains strength 96, but sustained winding against payout starts increasing risk above 0.9 handle revolutions/s. Strong surges, a tightened brake and repeated hard pumping add cumulative probabilistic risk; none guarantees a break. Initial hook-set protection and gentle pumping remain. Controller firmware is unchanged; physical feel and visual acceptance remain user checks.


## Play

Run `python tools/package_fishing.py`, then open `build/lakeside-pc/Lakeside.html`.
The included Windows launcher opens it in Edge. The HTML embeds code, models,
textures and the hand atlas; no downloads are required while playing.

Hold Enter and release to cast; hold Space to raise the rod and hold R or scroll over the lake to
simulate winding. P pauses. Wait for a bite, lift to hook, then coordinate both
hands. Direct retrieve is the default; the optional cooperative mode retains
8:1 low-rod / 1:1 raised-rod game efficiency. Hard
winding increases tension; repeated high load, winding against payout and prolonged
slack increase probabilistic line-break or hook-loss risk. Thirty-two marine species, stamina, surges, catches and retry are
implemented. Resistance is simulated; these devices have no force feedback.

## Connect and calibrate

Both devices use the same firmware and advertise `Lakeside-XXXX`. UP/DOWN change
on-screen rod/reel guidance; browser device pickers assign actual roles. One
device cannot fill both positions. Leave each stationary for approximately two
seconds to calibrate gyro bias; hold OK to recalibrate. No storage error triggers
automatic NVS erasure.

Select continuous motion in the PC equipment dialog. Connect both devices. Hold
the rod device screen sideways, long edge aligned with the rod; capture neutral
and raised positions at least 20 degrees apart. The displayed angle is a
normalized 0-70 degree gameplay value, not a calibrated inclinometer reading.
The default reel gesture is a conical wrist circle: the device tip traces a cone.
Gyro cycles and rotating gravity provide alternative learned planes; a few natural
circles automatically learn the current grip and variable speed. Optional manual
calibration is available. Fixed-facing arm circles remain a separate option;
reverse movement and stopping do not wind. An optional gyro-only mode instead
requires rotating the device itself once. Pure gyro cannot observe fixed-facing
translation; the natural-circle mode uses both sensors. Physical cycle accuracy
and comfortable radius remain user acceptance checks.

Both calibrated streams are required. Invalid, stale or disconnected input
pauses play; reconnect, recalibrate as needed and explicitly resume. Window focus
loss also pauses. Connecting from the browser does not flash firmware.

## Hardware and protocol

The supplied Tideline image's QMI initializer at `0x42057a74` calls the shared-bus
initializer at `0x42058f5a`, configuring SDA=10 and SCL=7 and probing 0x6a/0x6b.
This matches the BSP. The new driver reuses its bus, checks WHO_AM_I=0x05 and
configuration readback. QMI8658A Rev B sections 5.2/5.3 and output registers define
little endian, auto increment, 8g, 2048 deg/s, 112.1 Hz six-axis ODR. Before/after
timestamps reject torn burst reads; retries are bounded and duplicates rejected.
No new GPIO is configured.

Nominal 50 Hz, 20-byte GATT notifications fit the default BLE MTU. Service:
`f0100001-6c75-4c6f-746f-795469646531`; notify characteristic:
`f0100002-6c75-4c6f-746f-795469646531`.

| Byte | Meaning |
| --- | --- |
| 0 | Version 1 |
| 1 | Bit 0 valid; bit 1 bias calibrated |
| 2 | UP/DOWN/OK current levels in bits 0/1/2 |
| 3 | Battery percent; 255 unknown |
| 4-5 | Little-endian wrapping uint16 sequence |
| 6-7 | Little-endian wrapping uint16 monotonic milliseconds |
| 8-13 | Little-endian int16 accel XYZ, 4096 LSB/g |
| 14-19 | Little-endian int16 corrected gyro XYZ, 16 LSB/(deg/s) |

PC code checks length/version, sequence and time, integrates short consecutive
intervals, rejects reverse winding and applies a dead zone. Rod calibration learns
the gravity plane between the two positions, supporting different sensor mounting
directions, and rejects magnitudes outside 0.75-1.25g. Local BLE telemetry is
unencrypted and carries no credentials or identity data. Motion accuracy, bias,
dynamic acceleration, mounting and wrist ergonomics remain physical checks.

## Build and acceptance

Use ESP-IDF 5.5.3 and `./tools/validate.sh`. Added game and C bias/packet tests
run alongside existing regressions. Font inventory is
`assets/fonts/fishing_glyphs.txt`; `tools/generate_fishing_font.py` checks licensed
source cmap and generates both explicitly selected LVGL fonts. Source Han Sans
SC uses SIL OFL, included with the font.

The verified merged image is `build/FoloToy-AI-Passport-full.bin` for `0x0`,
with matching debug artifacts in `build/firmware/`. Merged flashing replaces the
game and may reset NVS/PHY. The default NVS/PHY/factory table does not declare
old Tideline identity/log partitions; this application does not write their old
regions. Do not erase the chip or flash without exact build/device approval.

Physical acceptance: boot/Chinese text, two simultaneous Windows subscriptions,
static drift, mounting directions, one/two/reverse turns, raised/low transmission,
bite/landing/break and disconnect recovery. Simulated input does not prove these.

## Marine visuals and behavior

Continuous irregular swell, wind chop and reflections cover an open ocean.
The spinning reel sits below the rod. At rest its shaft is straight with slight
downward tip sag; load bends the front section. Individually textured models
represent 32 marine species. This fictional practice ground combines different
oceans; power and stamina are game tuning, not biological measurements.

Bites combine taps, lifts, travel, false takes and black floats with variable
strike windows. Holding a raised rod does not hook automatically. Species differ
in surges, dives and leaps. Fish can take line while the player winds; adjustable
drag pays out with reverse spool rotation. Excessive lift during head shakes can
lose the hook. CC0 recordings provide close waves on rocks, distant surf, water
splashes and a real winding reel; procedural layers add rod whoosh. Continuous
drag uses the separately licensed real spinning-reel recording described below.
Near water is emphasized and wind rumble reduced. Sources are in
`assets/audio/fishing/sources.json`. Actual RAF intervals drive the FPS measurement.

Hands use generated photorealistic transparent image plates projected onto the
grip and moving crank. They are not fully articulated 3D human hands: fixed
finger poses and limited depth can remain visible during motion. Realism and
sound quality require user acceptance. Sources and limitations are recorded in
`assets/images/fishing/SOURCES.txt` and `assets/models/fish/SOURCES.txt`.

### Wide offshore revision

The view now uses a 72-degree vertical perspective lens. Hand plates scale with
the lens, and forearms extend toward the player without showing a cut edge.
The adult feminine hands use the user's selected translucent jelly-pink extended
nails, small hearts and sparse crystals. Exact built-in image-generation prompts
are retained with the image assets. This does not change the image-plate depth limitation.

The reel has a hanging foot, housing, wound-line spool, rotor/bail, line roller and
side crank. Retrieve rotates the rotor around an oscillating spool; payout turns
the spool backwards. The left grasp projects the actual crank-knob position.
`tests/test_fishing_view.cjs` checks framing, hand occlusion and alignment across
48 poses at three desktop resolutions.

A CC0 photographed cloud sky provides the environment and water reflection.
Six non-commensurate swell components share the same CPU/GPU height definition;
wind ripples, Fresnel response, highlights, splash rings and distance haze are
rendered in linear color with output conversion. A detailed near patch joins a
far annulus to avoid an artificial nearby water edge. This is an approximation,
not a full fluid solver or an Unreal Engine quality-equivalence claim.

The supplied Douyin clip is an environment reference only. Its playback was
interrupted by login/verification, so the whole clip has not been inspected.
Public Steam presentation was also consulted; none of that game's footage,
landscape assets or rendering code is included. Offshore sea fishing is retained.

The later real-sea reference was inspected at selected visible sections after
dismissing the optional login promotion. The setting now has coastal rocks in
the foreground, clear blue-green nearshore water, surf foam and low distant
islands, with open fishing water ahead. Poly Haven's CC0 Coast Rocks 05 supplies
photographic base color, normal and roughness maps; the original image bytes are
retained. Build-only meshoptimizer 0.22.0 reduces the scan from 771724 to 39994
triangles before compact GLB packing. See `assets/models/coast/source.json`.
A local 256-square height raster generated from the placed meshes controls
approximate depth, shallow-water opacity, tint and intersection foam. These
effects are not a full breaking-wave or refraction solver. The environment is
fictional, not a geographically exact recreation of the referenced island.

### Abo float and wrist revision

The float is now an orange-top, dark-base rounded egg/drop-shaped center-through
Abo float with ceramic hole rims, without an antenna. Manufacturer shape
references are recorded in the image-source inventory; no branding is copied.
Its visual size and 3B marking are game presentation, not calibrated tackle
specifications. Light pecks retain a visible top; a full black float submerges.
The equipment-free hand atlas removes baked-in handles so it does not duplicate
the 3D tackle. The approved jelly-pink manicure theme is retained; the long continuous
forearms are retained without a stretched or spliced extension. Model and pose previews remain subject to visual acceptance.

## Expanded marine play

The equipment dialog switches between Abo float fishing and five lure profiles:
metal jig (short lift, wind slack, fluttering fall), sinking minnow (retrieve and
twitch/pause), sinking pencil (sink, twitch/pause or varied retrieve), surface
pencil (rhythmic walk-the-dog) and popper (cup splash, pause). Space pulses simulate
short lifts; R retrieves. Lure casts travel approximately 35-90 game meters.
A 60% per-cast encounter opportunity still requires a suitable retrieve; empty
casts occur. This is a game balance choice, not a measured catch rate.

Fish arrivals vary from near-immediate to 15 seconds after the cast; false takes
and pauses precede some committed bites. The waiting/false-take durations were
halved at the user's request; valid strike windows are now 1.6-4.4 seconds with a 0.55-second late grace.
A fresh partial upward gesture can hook before the display finishes smoothing.
Holding the rod raised still does not hook automatically. Some fish
leave without a committed take. The Abo's fluorescent red-orange top and white/dark
separator contrast with gold reflections. A roughly 10 CSS-pixel width at ordinary
fishing distance is a display aid, not a physical tackle size claim.

Locations: rocky island shore, harbor breakwater and offshore boat deck. Switching
recalls the current rig and preserves catches. They share the cloud environment,
but use different sea states and audio levels. Procedural harbor/deck geometry
and an additional CC0 textured boat are recorded under `assets/models/props/`.

The rod can rise from about 4 to 80 degrees; load bends it toward the line.
Fish stay below the surface after a distant strike; species-dependent leaps
require a close fish, some fighting time and reduced stamina.
The rod controller OK button casts/recasts on a new press, with no held-button
repeat; it can also leave the equipment dialog once both streams and the rod pose
are ready. Crank/hand animation follows live input before a hook-up, including
the equipment preview. The latest grip is stored per permitted device ID locally;
ordinary wrist roll is handled by an axis projection rather than fixed tilt axes. The
spinning reel has one 3D handle, rotor/bail, line roller, reciprocating spool and
reverse drag rotation. Rotor motion follows crank input; fishing efficiency is
separate from mechanical rotation. Its 6.2 presentation ratio and geometry are
approximations, not a dimensionally exact replica of a commercial reel.

Close waves use choppy displacement and a denser near mesh; directional capillary
ripples are filtered with distance, and shoreline foam follows the local rocks.
This remains a browser-rendered scene, not camera footage or a full fluid solver.

Added species include Atlantic tarpon, European sea bass and GT. Thirty-one fish
use pinned CC0 models; tarpon is original geometry with a generated side texture,
not a scan or real photograph. All model-level sources are retained in
`assets/models/fish/sources.json`.

### Hardware calibration correction

Firmware 0.1.1-fishing accepts stationary acceleration magnitudes of 0.8-1.2g
for gyro-zero calibration, retaining low angular-rate/jitter and two-second gates.
Actual boards reported approximately 1.069-1.093g at rest, which the original
narrow gate rejected. This corrects gyro-zero readiness, not accelerometer scale.
Initial firmware was flashed to both devices with write verification. The corrected
firmware on DEFE produced 290 valid, calibrated packets in the first bounded test.
DF86 was then updated and also produced 290 valid, calibrated packets in its
bounded test. Both write checks passed. Physical gesture accuracy and end-to-end
play acceptance remain separate; connection alone is not successful calibration.

Technique/mechanical references (consulted, not redistributed):

- https://fish.shimano.com/en-AU/content/c/Articles/how-to/how-to-a-guide-to-shore-jigging.html
- https://daiwafishing.com.au/blogs/news/daiwa-fishing-tips-whiting-on-top-8211-chris-seeto
- https://daiwafishing.com.au/blogs/news/product-review-saltiga-over-there-80s
- https://blog.rapala.com/tips/jerk-the-shadow-rap-deep-off-shelves-for-early-winter-bass/
- https://fish.shimano.com/ja-JP/content/technology_en/spinningreel_concept/index.html
- https://patents.google.com/patent/EP2260700B1/en

## 0.4.2 easier retrieve and continuous drag

One physical crank turn now retrieves twice the previous line in float fights
and lure search; this assistance never doubles hand animation. Stamina drains
1.5 times as quickly as before. The displayed rotor ratio is 6.2:1.
An Abo black/slow-black take accepts a timely strike with 70% game probability;
false black takes also provide a real strike window of at least 2.2 seconds.
Tentative pecks and expired windows still require timing.
Fast wrist-cone motion no longer gets discarded above 300 dps; the estimator
supports up to six input cycles per second, stops and rejects reverse winding.
The grip anchor is in the thumb/index web, with corrected alignment; reel geometry
has a curved stem, tapered body, profiled spool skirt, fine braid, front drag knob
and swept crank. Hands remain projected plates with fixed fingers.

Continuous payout uses HandroMyburg's real Shimano Sienna 2000 recording,
[Various Fishing Rod Sounds](https://freesound.org/people/HandroMyburg/sounds/763511/),
licensed [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).
The unchanged MP3 is retained; runtime selects 20.55–22.45 s and crossfades a
normalized loop, with gain and pitch following payout. Personal noncommercial
prototype only; replace or separately license this recording before commercial
distribution. Other five recordings retain their individual CC0 licenses.
Ambient water remains audible on pause; trusted pointer/keyboard interaction
retries browser audio activation. Windows per-app mute remains an OS setting.

The user's Douyin reference was played normally and its 70.667 s audio signal
analysed; the early high-frequency drag lasts several seconds. This is signal
analysis, not subjective listening or an exact mechanical measurement. No
reference audio/video is included. Physical fast-wrist accuracy and visual/audio
realism still require the combined user trial.

## 0.4.3 weight-dependent runs and foreground drag

Fish force now includes the actual rolled weight as well as species power and
remaining stamina. Individual runs sample their duration once: short 1–2 s,
medium 3–4 s or long 6–10 s. Fish around/above 9 kg favor long bouts, especially
fast-running pelagic species; heavy bottom-oriented fish favor shorter bouts.
Runs have brief attack/release edges, sustained pressure and a recovery interval;
they are no longer fixed periodic sine pulses. Drag still only pays out when
fish pressure exceeds the selected brake, so a weak/tired fish need not take line.
These are game tuning values, not empirical fish-force measurements.
Twofold retrieve assistance remains; payout speed is capped at 2 game m/s so
stronger feedback does not make the easier mode an endless winding task.

Real drag gets a 350 Hz high-pass, 3.7 kHz presence and high-frequency detail.
While it plays, wave-bed gains drop to 18%, then recover smoothly. The mixed
foreground drag must measure at least three times normal ambience RMS in the
offline comparison; default and maximum game volume are checked for clipping,
along with continuous playback and fade-out. This does not establish subjective
sound quality or loudspeaker output; physical listening remains user acceptance.

## 0.4.4 calibration retries and a two-second pose capture

An early reel-confirm action previously disabled capture before fitting failed,
leaving a stale sample set that could never confirm despite continued motion.
Failed confirmation now keeps recording; a successful automatically learned fit
can be confirmed after stopping. Both feature channels stop only on success.
Rod buttons now count down two seconds before averaging a stable 250 ms hold,
giving the player time to leave the mouse and grip the controller naturally.
New endpoints commit atomically; an unsuccessful recalibration retains the last
valid rod mapping. Each controller has a separate live calibration status; the rod
shows current angle difference, while reel status distinguishes sampling, learned
and confirmed states. Firmware-zero readiness is not action calibration.
The actual neutral/raised and wrist-cone actions still need the player's trial.

## 0.4.5 line-loaded rod curvature

Grip elevation (4–80 degrees) and tip deflection are separate. The rod integrates
its tangent over a fixed 3.35 game-meter length, retaining a straight lower 16%
and progressively bending the remaining shaft toward the line's transverse pull.
Raised-rod drag targets a 30–40 degree tip turn relative to the grip axis; a rod
pointing directly along the line has less bending leverage. This is a game target,
not a universal measured action curve for real rods. Unloaded tip droop is about
two degrees; loading and unloading ease in/out instead of snapping. Each guide
and guide foot uses its local bent shaft tangent, with the line following them.
Fifteen load poses check fixed length, grip alignment, direction and tip angle;
the existing wide-camera/hand checks still apply. The saved motion calibration,
twofold retrieve assistance and bite probability are unchanged.

## 0.4.6 doubled fighting bend and tougher line

Fighting-rod tip turn doubles relative to 0.4.5, including ordinary loaded poses;
raised-rod payout targets roughly 60–80 degrees. Unloaded droop, grip elevation,
fixed length, local guide alignment and smooth recovery remain unchanged.
Line strength increases from 72 to 96 game units. Sustained-load damage starts
at 94% displayed tension, and routine winding up to 1.8 turns/s no longer adds
the separate winding-against-payout damage. Extreme winding and high brake/force
can still break the line. Abrupt upward pumping above four normalized lift units/s
adds shock and cumulative damage when the line is loaded, with a cooldown;
the initial hook-set is excluded. This is game balance, not a measured line rating.
Seeded scenarios compare normal winding, locked-brake winding and repeated hard
pumping. Results describe those controlled scenarios, not universal catch odds.

## 0.4.7 quieter interface and a louder foreground reel

The PC game is named **Listening to the Tide — A Promise with the Deep Blue**. Controller firmware and Lakeside BLE
names, the existing local binding key and native launch path remain compatible.
Default play removes both large side panels and the teaching copy. A small brand,
phase caption, cast/pause controls and compact tension/remaining-line indicators
leave the sea and tackle open. The Parameters button reveals the optional
instruments; detailed connection and technique instructions stay in Equipment.
Waiting, nibbling and valid-bite captions remain identical to avoid giving away
strike timing. Fish names and weights appear in the landing card.

The recorded drag is boosted and given its own fast compression/makeup stage,
plus a transparent-at-normal-levels output peak guard. Ordinary ambience retains
its gain settings. Offline RMS is checked above the previous version, as are
maximum-volume peaks and continuous playback. Equipment has separate four-second
drag and wave auditions; auditioning must not advance the fight or pay out line.
Subjective timbre and visual taste still need the player's acceptance.
