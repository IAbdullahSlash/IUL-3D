# W08 · Observe five independent first visits

[Overview](README.md) · [Anonymous results](templates/visitors.csv) · [Offline field sheet](../walk-field-checks.html)

**Decision.** Can someone new find Block D, interrupt their route, talk and recover without outside help? A scripted browser knows which button to press. Only a first-time visitor can reveal whether the control is discoverable.

## Before each attempt

- Invite five people who have not used the atlas. Explain that the app is being evaluated and participation is voluntary. Use V01 to V05. Keep personal details out of the notes.
- Use the same verified deployment and starting view. In a fresh session open Walk at Gate 1 with no active route or journal. Keep the whole interface visible. Record device, orientation and any accessibility preferences. Avoid the guided performance test URL because it starts a different task.
- Hide the moderator checklist, prior answers and route diagram. Avoid demonstrating the controls. Give the person time to choose a method.

## Read this once

> Start at Gate 1 and find Block D. Take a detour, talk to someone, then finish your trip.

If asked to repeat the task, repeat it verbatim. Avoid naming Aisha, the canteen, Find or Route. If they ask for help, give the smallest useful hint and record the intervention. Allow them to stop at any time.

## What to record privately

| Moment | Observation |
| --- | --- |
| First move | Which input or control did they try? Was the next step visible? |
| Planning | Did they recognize the destination, the line, the arrow or an available guide? |
| Interruption | Where did they depart from the route? Did they start and finish a conversation? |
| Recovery | Did they rejoin independently, follow a guide, replan or need a hint? |
| Arrival | Did they identify Block D? Did a planned route announce arrival once? Did the place card match? |
| Debrief | Ask “Where did movement feel forced?” and “What did you expect to see at that point?” Record the scene and suggested cue. |

**Moderator reference.** Gate 1 to the modeled Block D entrance is about 197 m before detours. Aisha is near the start. A canteen detour is one possible choice. Using in-app guidance counts as independent navigation. Visitors can use other legitimate methods. Do not treat a different route or walking speed as failure.

## Score only after five complete observations

| Result | Meaning |
| --- | --- |
| Unaided | All requested steps completed with no moderator hint or intervention. |
| Assisted | Completed with an external hint, demonstration or rescue. |
| Unfinished | Did not complete the requested walk, detour and interaction. Record the missed part. |
| Unrecoverable stop | Separately mark Yes if the app left the user unable to continue through ordinary controls and a restart or external rescue was required. Record the exact symptoms. A brief wait for a pedestrian or momentary confusion alone does not qualify. |

**Target met** requires five recorded outcomes and five stop flags, at least four unaided completions and zero unrecoverable stops. Four unaided with one stop misses the target. Fewer than five complete records mean the trial is still in progress.

Save the notes, reopen them and check the score. If a prompt or obstacle repeatedly causes trouble, log the place, action, device, camera and current route in the [issue template](templates/issues.csv). Reproduce that moment after the session. Preserve original results and label any follow-up round separately. A participant who has seen the task is no longer a first-time participant.

For developers, see [interaction focus](../../src/walk-interactions.js), [NPC behavior](../../src/walk-npcs.js), [navigation state](../../src/navigation-session.js) and the [automated Aisha pilot](../../scripts/check-characters.mjs).
