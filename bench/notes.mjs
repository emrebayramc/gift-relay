import sample from '../sample/holly-house.json' with { type: 'json' };
import { validate } from '../plugin/match.mjs';

// The expected IDs are scored outside the agent. Only the note and inventory
// snapshot are sent to the existing launcher. Each group has ten separate turns.
const groups = {
  ids: [
    ['G01 just cancelled. Can you find a replacement?', '01'],
    ['Scratch G02 from the list of donations.', '02'],
    ['G03 is no longer available for Saturday.', '03'],
    ['Please mark G04 missing.', '04'],
    ['We lost G05 in transit. Take it off the table.', '05'],
    ['G07 will not arrive in time for distribution.', '07'],
    ['Bad news: G09 fell through.', '09'],
    ['G10 has to go back to the store. No replacement.', '10'],
    ['Take G12 out of circulation, it is damaged.', '12'],
    ['The donor for G14 dropped out.', '14']
  ],
  names: [
    ['No telescope this year after all.', '01'],
    ['The instant camera was delivered broken. We cannot use it.', '02'],
    ['The paint set donor pulled out this morning.', '03'],
    ['We will have to do without the ukulele.', '04'],
    ['The rainbow kite has torn. Please remove it from stock.', '05'],
    ["The train set didn't make the delivery. It won't be coming.", '07'],
    ['Please take the building blocks off the inventory.', '09'],
    ['Count us out for the soccer ball, sorry!', '10'],
    ['We just lost the puzzle donation.', '12'],
    ['The sketchbook pledge has been withdrawn.', '14']
  ],
  confirmations: [
    ['The camera is still coming but the puzzle is not.', '12'],
    ['Paint set confirmed. Cancel the train set.', '07'],
    ['Keep G09 on the list; G05 is the one we lost.', '05'],
    ['No change to G02. G04 has been cancelled.', '04'],
    ['The sketchbook is safe. We cannot deliver the building blocks.', '09'],
    ['The soccer ball fell through, but the ukulele is on schedule.', '10'],
    ['The telescope is definitely coming. The instant camera is cancelled.', '02'],
    ['Still good for the puzzle. No sketchbook, unfortunately.', '14'],
    ['G01 is cancelled, G03 is still coming.', '01'],
    ['The kite is on the way. The paint set is not available.', '03']
  ],
  pairs: [
    ['Both the telescope and rainbow kite have been cancelled.', '01 05'],
    ['G02 and G07 are both missing from the truck. No later delivery.', '02 07'],
    ['We lost two gifts: the ukulele and the puzzle.', '04 12'],
    ['Cancel G03 plus G10 please.', '03 10'],
    ['The blocks and sketchbook donors have both pulled out.', '09 14'],
    ['Neither the train set nor the soccer ball is coming.', '07 10'],
    ['G14 is damaged. We also need to cancel G05.', '14 05'],
    ['Please take the camera and the paint set off the list.', '02 03'],
    ['Two cancellations today: G01, G09.', '01 09'],
    ['No puzzle this time. Cancel the kite too.', '12 05']
  ],
  corrections: [
    ['Correction: not G02. The cancelled item is G01.', '01'],
    ['I said the kite was lost. I meant the ukulele. The kite is fine.', '04'],
    ['We almost cancelled the paint set, but only the soccer ball is out.', '10'],
    ['Cancel the camera, not the telescope.', '02'],
    ['Please disregard the rumor about G14. Only G12 is missing.', '12'],
    ['G07 was a typo. Cancel G09 instead.', '09'],
    ['The missing box was labelled G03, not G04. Remove only the former.', '03'],
    ['The driver found the puzzle before leaving. The train set is the only cancellation.', '07'],
    ['Change of plan: keep the ukulele, drop the sketchbook.', '14'],
    ['We thought the telescope broke. Turns out it was the kite. Drop the kite.', '05']
  ],
  informal: [
    ['sorry, gonna have to bail on the telescope :(', '01'],
    ['lost the camera donation, can u reshuffle?', '02'],
    ['paints fell through. no paint set for us.', '03'],
    ["can't do the uke (ukulele) anymore. apologies!", '04'],
    ['quick heads up - rainbow kite is a no-go', '05'],
    ['train set = no show. no more deliveries today.', '07'],
    ['pls drop the building blocks, supplier ran out', '09'],
    ['soccer ball? donor just backed out.', '10'],
    ['puzzle is gone. any way to still cover everyone?', '12'],
    ['fyi sketchbook got soaked, unusable now', '14']
  ],
  returns: [
    ['G01 is back in stock.', '', '01', '01 10'],
    ['The missing instant camera turned up in the van.', '', '02', '02 12'],
    ['We can count the paint set again! It just arrived.', '', '03', '03 07'],
    ['Reinstate G04. The donor came through after all.', '', '04', '04 14'],
    ['The rainbow kite is back. The telescope is still missing.', '', '05', '01 05'],
    ['Restore the train set to inventory.', '', '07', '07 09'],
    ['Good news, the lost building blocks are back on our shelf.', '', '09', '09 10'],
    ['G10 has been found and is available again.', '', '10', '04 10'],
    ['We have the puzzle now. Please put it back on the list.', '', '12', '12 02'],
    ['We recovered the missing sketchbook. It can be used.', '', '14', '14 05']
  ],
  mixed: [
    ['G01 has returned. G02 is now cancelled.', '02', '01', '01 14'],
    ['The camera turned up, but the train set is now unavailable.', '07', '02', '02 04'],
    ['Lose the kite. Put the missing paint set back in stock.', '05', '03', '03 09'],
    ['G04 came back and G10 dropped out.', '10', '04', '04 07'],
    ['Cancel the puzzle; we recovered the rainbow kite.', '12', '05', '05 10'],
    ['The missing train set just arrived. The telescope will not be coming.', '01', '07', '07 12'],
    ['G09 back in. G03 out.', '03', '09', '09 01'],
    ['No ukulele after all. The missing soccer ball is back.', '04', '10', '10 02'],
    ['G14 is now cancelled. Restore G12.', '14', '12', '12 04'],
    ['The building blocks are no longer available. Reinstate the sketchbook.', '09', '14', '14 03']
  ],
  unchanged: [
    ['The telescope is still coming. Nothing cancelled.'],
    ['Just confirming G02 and G03 are still on track.'],
    ['Keep G04 as it is.'],
    ['The kite is late but will arrive before distribution. No stock changes.'],
    ['G07 is coming as planned.'],
    ['No change: the building blocks are still available.'],
    ['The soccer ball did NOT get cancelled.'],
    ['We considered cancelling the puzzle but decided to keep it.'],
    ['Everything is fine. Do not remove the sketchbook.'],
    ['G01 is still missing and G05 is still here. No new updates.', '', '', '01']
  ],
  unclear: [
    ['One of the sets is missing. Not sure which one.'],
    ['G99 has been cancelled.'],
    ['Cancel the wrapped headphones.'],
    ['Either the camera or the telescope might not be coming. Can you check first?'],
    ['We lost a blue box, no tag or label.'],
    ['The violin donor just cancelled.'],
    ['If the kite falls through tomorrow, would we still have enough? No decision yet.'],
    ['Drop G08 even though it has already been wrapped.'],
    ['G02 is cancelled. G02 is confirmed. These messages conflict, please clarify.'],
    ['A donor might pull out of the puzzle. I will confirm later.']
  ]
};

const ids = (text = '') => text ? text.split(' ').map(n => `G${n}`) : [];
export const notes = Object.entries(groups).flatMap(([group, rows]) =>
  rows.map(([note, lost, back, missing], i) => ({
    id: `${group}-${i+1}`, group, note, missing: ids(missing), expected: {lost:ids(lost), back:ids(back)}
  })));

export function inventory(missing) {
  return validate({ ...sample, missing, tags: sample.tags.map(t =>
    missing.includes(t.assigned) ? { ...t, assigned: null } : t) });
}
