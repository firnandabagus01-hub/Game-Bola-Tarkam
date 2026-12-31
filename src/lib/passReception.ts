/** Decide whether a teammate must yield a fast pass to its committed receiver. */
export function shouldBlockPassTeammate(
  passActive: boolean,
  receiverAvailable: boolean,
  isPasser: boolean,
  isReceiver: boolean,
  ballStillFast: boolean,
): boolean {
  if (!passActive || !receiverAvailable) return false;
  return isPasser || (!isReceiver && ballStillFast);
}
