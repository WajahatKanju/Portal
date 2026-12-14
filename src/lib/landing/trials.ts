/** What we do to the shop engine on purpose. `proof` names a real test that passes. */
export const trials = [
	{ name: 'Tapped twice', attack: 'The same request arrives again and again', inputs: 5, results: 1,
		outcome: 'Counted once', proof: 'RestockInventory_ConcurrentDuplicate_AppliesOnce' },
	{ name: 'Power cut', attack: 'The sale is interrupted half way', inputs: 1, results: 1,
		outcome: 'Carries on where it stopped', proof: 'KillSaga_ResumeContinuesFromDone' },
	{ name: 'Same moment', attack: 'Many add to the same bill together', inputs: 5, results: 1,
		outcome: 'One bill, handled safely', proof: 'Battle_ConcurrentAddLineSameDraft' },
	{ name: 'A step fails', attack: 'Something goes wrong in the middle', inputs: 1, results: 0,
		outcome: 'Held stock is given back', proof: 'B1_CompensateReleasesWhatExecuteReserved' },
	{ name: 'Restart', attack: 'The app closes and opens again', inputs: 1, results: 1,
		outcome: 'The unfinished bill is still there', proof: 'Battle_RestartPreservesDraft' }
];
