# Seed Pod: design

Date: 20 December 2026. Status: approved.

## Intent

Add a cluster bomb, a classic of the genre, under our own name and with our own look. It gives a reason to aim at snails that stand close together.

## Weapon

| Item | Rule |
|---|---|
| Name | Seed Pod, key 4 |
| Flight | As the Grenade: charged, ignores wind, bounces, 3 second fuse |
| Burst | A small explosion, then 5 seeds thrown upwards in a fixed fan |
| Seeds | Fall under gravity, ignore wind, explode on touching ground or a snail |
| Seed arming | Seeds ignore snails for a moment after the burst, so they spread before they can detonate |
| Starting values | Burst: radius 30, damage 20. Each seed: radius 22, damage 18. To be tuned by play |
| Ammunition | 2 per team per match. The other three weapons stay unlimited |

The fan is fixed, with no random numbers, so the same shot in the same conditions gives the same result.

## Changes

- **Simulation:** a new weapon, seeds spawned when the pod bursts, and a Seed Pod count for each team. Firing with none left is refused.
- **Player:** the weapon button shows the count and is disabled at zero. The selection then returns to Mortar.
- **Bot:** considers the Seed Pod while it has one, and plays out its best Seed Pod shots in full, because the point of impact alone says little about where seeds land. Seeds are sensitive to the aim, so each shot is scored as its average across the bot's likely aiming error. It uses one when that scores best.
- **Look:** a green pod and small brown seeds, drawn in code.
- **README:** controls and weapons tables.

## Not included

Aiming the seeds, ammunition crates, other limited weapons, or the bot saving pods for a better moment.

## Approaches

| Option | Trade-off |
|---|---|
| **Cluster bomb (chosen)** | Aimed like existing weapons; needs one projectile to become several |
| Air strike | Needs a new way of aiming for the player and the bot |
| Dynamite | Little code, but the turn ends on firing, so the snail cannot escape |

## Testing

Unit tests first for the burst, the ammunition limit and the bot's use of the weapon. The existing bot strength tests must still pass, and planning must stay within 2 seconds. Then a match played by hand.
